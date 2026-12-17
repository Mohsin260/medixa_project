import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/require-admin';
import { db } from '@/lib/db';

export async function GET() {
  const authCheck = await requireAdmin();
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  try {
    // 1. Fetch all users from Neon Auth
    const neonUsers = await db.$queryRaw<
      Array<{
        id: string;
        name: string | null;
        email: string;
        role: string | null;
        emailVerified: boolean | null;
        createdAt: Date;
      }>
    >`SELECT id, name, email, role, "emailVerified", "createdAt" 
      FROM neon_auth."user" 
      ORDER BY "createdAt" DESC`;

    // 2. Fetch Prisma users & all orders to build complete customer profiles + order history
    const [prismaUsers, allOrders] = await Promise.all([
      db.user.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          status: true,
          createdAt: true,
        },
      }),
      db.order.findMany({
        select: {
          id: true,
          orderNumber: true,
          email: true,
          phone: true,
          shipFullName: true,
          status: true,
          paymentStatus: true,
          paymentMethod: true,
          total: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const ordersByEmail = new Map<
      string,
      Array<{
        id: string;
        orderNumber: string;
        status: string;
        paymentStatus: string;
        paymentMethod: string;
        total: number;
        createdAt: string;
      }>
    >();

    for (const o of allOrders) {
      const key = o.email.toLowerCase().trim();
      const list = ordersByEmail.get(key) || [];
      list.push({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        total: Number(o.total),
        createdAt: o.createdAt.toISOString(),
      });
      ordersByEmail.set(key, list);
    }

    const prismaMap = new Map(prismaUsers.map((u) => [u.email.toLowerCase(), u]));
    const seenEmails = new Set<string>();

    const neonFormatted = neonUsers.map((u) => {
      const emailKey = u.email.toLowerCase();
      seenEmails.add(emailKey);
      const p = prismaMap.get(emailKey);
      const custOrders = ordersByEmail.get(emailKey) || [];
      const totalSpent = custOrders.reduce((sum, ord) => sum + ord.total, 0);

      return {
        id: u.id,
        name: u.name || p?.name || 'Unnamed',
        email: u.email,
        role: (u.role || 'user').toLowerCase(),
        emailVerified: Boolean(u.emailVerified),
        createdAt: u.createdAt.toISOString(),
        phone: p?.phone || null,
        status: p?.status || 'ACTIVE',
        orderCount: custOrders.length,
        totalSpent,
        orders: custOrders,
      };
    });

    // Include Prisma-only customers / guest-checkout visitors
    const visitorUsers = prismaUsers
      .filter((p) => !seenEmails.has(p.email.toLowerCase()))
      .map((p) => {
        const emailKey = p.email.toLowerCase();
        seenEmails.add(emailKey);
        const custOrders = ordersByEmail.get(emailKey) || [];
        const totalSpent = custOrders.reduce((sum, ord) => sum + ord.total, 0);
        return {
          id: p.id,
          name: p.name || 'Guest Customer',
          email: p.email,
          role: p.role === 'ADMIN' ? 'admin' : p.role === 'EDITOR' ? 'editor' : 'user',
          emailVerified: false,
          createdAt: p.createdAt.toISOString(),
          phone: p.phone || null,
          status: p.status || 'ACTIVE',
          orderCount: custOrders.length,
          totalSpent,
          orders: custOrders,
        };
      });

    const users = [...neonFormatted, ...visitorUsers];

    return NextResponse.json({ users });
  } catch (err) {
    console.error('Failed to list users:', err);
    return NextResponse.json({ error: 'Failed to retrieve users' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authCheck = await requireAdmin();
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    email?: string;
    password?: string;
    role?: string;
  };

  const { name, email, password, role = 'user' } = body;

  if (!email || !password) {
    return NextResponse.json(
      { error: 'Email and temporary password are required.' },
      { status: 400 },
    );
  }

  const requestedRole = role.trim().toLowerCase();
  const assignedNeonRole =
    requestedRole === 'admin' ? 'admin' : requestedRole === 'editor' ? 'editor' : 'user';
  const assignedPrismaRole =
    assignedNeonRole === 'admin' ? 'ADMIN' : assignedNeonRole === 'editor' ? 'EDITOR' : 'CUSTOMER';

  if (password.length < 8) {
    return NextResponse.json(
      { error: 'Password must be at least 8 characters long.' },
      { status: 400 },
    );
  }

  const baseUrl = process.env.NEON_AUTH_BASE_URL?.replace(/\/$/, '');
  if (!baseUrl) {
    return NextResponse.json({ error: 'Neon Auth configuration is missing.' }, { status: 500 });
  }

  try {
    // 1. Create account in Neon Auth
    const res = await fetch(`${baseUrl}/sign-up/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: request.nextUrl.origin,
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
        name: name?.trim() || email.split('@')[0],
      }),
    });

    const resData = (await res.json().catch(() => ({}))) as {
      user?: { id: string; email: string };
      message?: string;
      code?: string;
    };

    if (!res.ok) {
      return NextResponse.json(
        { error: resData.message || resData.code || 'Failed to create user in auth system.' },
        { status: res.status },
      );
    }

    // 2. Set role and mark verified for internal team members
    if (assignedNeonRole !== 'user') {
      await db.$executeRaw`
        UPDATE neon_auth."user" 
        SET role = ${assignedNeonRole}, "emailVerified" = true 
        WHERE email = ${email.trim().toLowerCase()}
      `;
    }

    // 3. Upsert in Prisma User table
    await db.user.upsert({
      where: { email: email.trim().toLowerCase() },
      update: {
        name: name?.trim() || email.split('@')[0],
        role: assignedPrismaRole,
        status: 'ACTIVE',
      },
      create: {
        email: email.trim().toLowerCase(),
        name: name?.trim() || email.split('@')[0],
        role: assignedPrismaRole,
        status: 'ACTIVE',
      },
    });

    return NextResponse.json({
      success: true,
      user: {
        id: resData.user?.id,
        email: email.trim().toLowerCase(),
        name: name?.trim(),
        role: assignedNeonRole,
      },
    });
  } catch (err) {
    console.error('Create user error:', err);
    return NextResponse.json(
      { error: 'An unexpected error occurred while creating user.' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const authCheck = await requireAdmin();
  if (!authCheck.authorized) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    role?: 'admin' | 'editor' | 'user';
  };

  const { email, role } = body;

  if (!email || !role) {
    return NextResponse.json({ error: 'Email and new role are required.' }, { status: 400 });
  }

  const requestedRole = role.toLowerCase();
  const targetRole =
    requestedRole === 'admin' ? 'admin' : requestedRole === 'editor' ? 'editor' : 'user';
  const targetPrismaRole =
    targetRole === 'admin' ? 'ADMIN' : targetRole === 'editor' ? 'EDITOR' : 'CUSTOMER';

  // Prevent admin from accidentally demoting themselves if they are the only admin
  if (email.toLowerCase() === authCheck.user.email.toLowerCase() && targetRole !== 'admin') {
    return NextResponse.json(
      { error: 'You cannot demote your own administrator account.' },
      { status: 400 },
    );
  }

  try {
    await db.$executeRaw`
      UPDATE neon_auth."user" 
      SET role = ${targetRole} 
      WHERE email = ${email.trim().toLowerCase()}
    `;

    await db.user.updateMany({
      where: { email: email.trim().toLowerCase() },
      data: {
        role: targetPrismaRole,
      },
    });

    return NextResponse.json({
      success: true,
      email: email.trim().toLowerCase(),
      role: targetRole,
    });
  } catch (err) {
    console.error('Update role error:', err);
    return NextResponse.json({ error: 'Failed to update user role.' }, { status: 500 });
  }
}
