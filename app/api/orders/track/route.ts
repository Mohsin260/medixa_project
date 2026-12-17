import { NextRequest, NextResponse } from 'next/server';
import { connection } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth/server';
import { resolveOrderPaymentMethod } from '@/lib/payments/format-payment-method';

export async function GET(request: NextRequest) {
  await connection();

  const { data: session } = await getAuthSession();
  if (!session?.user) {
    return NextResponse.json(
      { error: 'Please sign in to track your order.', requireLogin: true },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const orderNumber = searchParams.get('orderNumber')?.trim();
  const query = searchParams.get('query')?.trim();

  const target = orderNumber || query;
  if (!target) {
    return NextResponse.json({ error: 'Order number is required.' }, { status: 400 });
  }

  try {
    const sessionUserId = session.user.id ? String(session.user.id) : null;
    const sessionEmail = session.user.email ? String(session.user.email).toLowerCase().trim() : null;

    let dbUser: { id: string; email: string; role: string } | null = null;
    if (sessionUserId) {
      dbUser = await db.user.findUnique({
        where: { id: sessionUserId },
        select: { id: true, email: true, role: true },
      });
    }
    if (!dbUser && sessionEmail) {
      dbUser = await db.user.findUnique({
        where: { email: sessionEmail },
        select: { id: true, email: true, role: true },
      });
    }

    const sessionRole = String((session.user as { role?: string }).role || '')
      .trim()
      .toLowerCase();
    const isStaff =
      ['admin', 'editor', 'shop_manager', 'shop-manager', 'manager'].includes(sessionRole) ||
      dbUser?.role === 'ADMIN' ||
      dbUser?.role === 'EDITOR';
    const targetUserId = dbUser?.id || sessionUserId;
    const targetEmail = dbUser?.email || sessionEmail;

    const ownershipFilter: Array<Record<string, unknown>> = [];
    if (targetUserId) ownershipFilter.push({ userId: targetUserId });
    if (targetEmail) ownershipFilter.push({ email: { equals: targetEmail, mode: 'insensitive' } });

    const order = await db.order.findFirst({
      where: {
        AND: [
          {
            OR: [
              { orderNumber: { equals: target, mode: 'insensitive' } },
              { id: target },
            ],
          },
          ...(isStaff ? [] : ownershipFilter.length > 0 ? [{ OR: ownershipFilter }] : [{ id: '__none__' }]),
        ],
      },
      include: {
        items: true,
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: 'No order found under your account with this tracking ID.' },
        { status: 404 },
      );
    }

    const resolvedPaymentMethod = resolveOrderPaymentMethod(order);

    // Return sanitized public tracking info
    return NextResponse.json({
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: resolvedPaymentMethod,
      createdAt: order.createdAt,
      total: order.total,
      subtotal: order.subtotal,
      shippingFee: order.shippingFee,
      shipCity: order.shipCity,
      shipProvince: order.shipProvince,
      customerName: order.shipFullName,
      items: order.items.map((item) => ({
        title: item.title,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
        price: item.price,
      })),
    });
  } catch (error) {
    console.error('Error tracking order:', error);
    return NextResponse.json({ error: 'Failed to look up order status.' }, { status: 500 });
  }
}

