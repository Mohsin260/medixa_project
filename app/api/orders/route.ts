import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth/server';
import { PaymentMethod } from '@/generated/prisma/client';
import { getJazzCashStatus } from '@/lib/payments/jazzcash';
import { isJazzCashEnabled } from '@/lib/payments/jazzcash-settings';
import { createOrderPaymentToken, canIssuePaymentTokens } from '@/lib/payments/payment-token';
import { getCachedPublicSettings } from '@/lib/server/public-cache';
import { sendAdminOrderNotificationEmail } from '@/lib/email';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Invalid checkout payload' }, { status: 400 });
  }

  const {
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress,
    billingAddress,
    newsletter = false,
    items = [],
    paymentMethod = 'COD',
    notes = '',
    receiptUrl = '',
    receiptWhatsapp = '',
    receiptName = '',
    receiptEmail = '',
  } = body;

  const trimmedName = String(customerName || '').trim();
  const trimmedEmail = String(customerEmail || '').trim().toLowerCase();
  const trimmedPhone = String(customerPhone || '').trim();
  const trimmedReceiptUrl = String(receiptUrl || '').trim();
  const trimmedReceiptWhatsapp = String(receiptWhatsapp || trimmedPhone).trim();

  if (!trimmedName || !trimmedEmail || !trimmedPhone || items.length === 0) {
    return NextResponse.json(
      { error: 'Customer name, email, phone, and items are required.' },
      { status: 400 },
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return NextResponse.json(
      { error: 'Please provide a valid email address.' },
      { status: 400 },
    );
  }

  const normalizedMethod = String(paymentMethod || 'COD').toUpperCase();

  if (
    (normalizedMethod === 'BANK_DEPOSIT' || normalizedMethod === 'JAZZCASH') &&
    !trimmedReceiptUrl
  ) {
    return NextResponse.json(
      { error: 'Please upload your payment receipt screenshot before placing your order.' },
      { status: 400 },
    );
  }

  // Check if JazzCash is enabled in store settings when selected
  if (normalizedMethod === 'JAZZCASH' && !(await isJazzCashEnabled())) {
    return NextResponse.json(
      {
        error: 'JazzCash is currently disabled. Please choose Bank Deposit or Cash on Delivery.',
      },
      { status: 503 },
    );
  }

  const useGatewayRedirect =
    normalizedMethod === 'JAZZCASH' &&
    !trimmedReceiptUrl &&
    getJazzCashStatus(request.nextUrl.origin).configured &&
    canIssuePaymentTokens();

  // 1. Resolve user ID safely and ensure it genuinely exists in Prisma User table
  let validUserId: string | null = null;
  let isAuthenticatedSession = false;

  try {
    const { data: session } = await getAuthSession();
    const sessionUserId = session?.user?.id ? String(session.user.id) : null;
    const sessionEmail = session?.user?.email ? String(session.user.email).toLowerCase().trim() : null;
    isAuthenticatedSession = Boolean(sessionUserId || sessionEmail);

    const loginSetting = await db.storeSetting.findUnique({
      where: { key: 'requireLoginForCheckout' },
    });
    if (loginSetting?.value === true && !isAuthenticatedSession) {
      return NextResponse.json(
        { error: 'Please sign in to your account before completing checkout.', requireLogin: true },
        { status: 401 },
      );
    }

    // Check if user exists in db.user by session id
    if (sessionUserId) {
      const userById = await db.user.findUnique({
        where: { id: sessionUserId },
        select: { id: true, role: true },
      });
      if (userById && userById.role === 'CUSTOMER') {
        validUserId = userById.id;
      }
    }

    // Fallback: check db.user by session email
    if (!validUserId && sessionEmail && sessionEmail !== 'admin@medixa.pk') {
      const userBySessionEmail = await db.user.findUnique({
        where: { email: sessionEmail },
        select: { id: true, role: true },
      });
      if (userBySessionEmail && userBySessionEmail.role === 'CUSTOMER') {
        validUserId = userBySessionEmail.id;
      }
    }

    // Fallback: check db.user by checkout customer email
    if (!validUserId && trimmedEmail && trimmedEmail !== 'admin@medixa.pk') {
      const userByEmail = await db.user.findUnique({
        where: { email: trimmedEmail },
        select: { id: true, name: true, phone: true, role: true },
      });
      if (userByEmail && userByEmail.role === 'CUSTOMER') {
        validUserId = userByEmail.id;
        if (!userByEmail.name || !userByEmail.phone) {
          await db.user.update({
            where: { id: userByEmail.id },
            data: {
              name: userByEmail.name || trimmedName,
              phone: userByEmail.phone || trimmedPhone,
            },
          }).catch(() => {});
        }
      } else if (!userByEmail) {
        const createdCustomer = await db.user.create({
          data: {
            email: trimmedEmail,
            name: trimmedName,
            phone: trimmedPhone,
            role: 'CUSTOMER',
          },
          select: { id: true },
        }).catch(() => null);
        if (createdCustomer) {
          validUserId = createdCustomer.id;
        }
      }
    }
  } catch (err) {
    console.warn('Safe user resolution warning during checkout:', err);
    validUserId = null;
  }

  const orderNumber = `MX-${Math.floor(100000 + Math.random() * 900000)}`;

  try {
    let subtotal = 0;
    const orderItemsData = items.map((it: {
      productId?: string;
      slug?: string;
      title?: string;
      image?: string;
      price: number;
      quantity: number;
      size?: string;
      color?: string;
    }) => {
      const lineTotal = Number(it.price) * Number(it.quantity);
      subtotal += lineTotal;
      return {
        title: it.title || 'Medical Scrub Suit',
        sku: `${(it.slug || 'MX').toUpperCase()}-${it.size || 'M'}`,
        size: it.size || 'M',
        color: it.color || 'Standard',
        image: it.image || null,
        price: Number(it.price),
        quantity: Number(it.quantity) || 1,
        subtotal: lineTotal,
      };
    });

    const settingsMap = await getCachedPublicSettings().catch(() => ({} as Record<string, unknown>));
    const standardDeliveryFee = Number.isFinite(Number(settingsMap.standardDeliveryFee))
      ? Number(settingsMap.standardDeliveryFee)
      : 250;
    const freeShippingThreshold = Number.isFinite(Number(settingsMap.freeShippingThreshold))
      ? Number(settingsMap.freeShippingThreshold)
      : 10000;
    const shippingFee =
      freeShippingThreshold > 0 && subtotal >= freeShippingThreshold ? 0 : standardDeliveryFee;
    const total = subtotal + shippingFee;

    const shipAddr = (shippingAddress as Record<string, string>) || {};
    const billAddr = (billingAddress as Record<string, string>) || shipAddr;

    let dbPaymentMethod: PaymentMethod = PaymentMethod.COD;
    if (normalizedMethod === 'JAZZCASH') {
      dbPaymentMethod = PaymentMethod.JAZZCASH;
    } else {
      dbPaymentMethod = PaymentMethod.COD;
    }

    const methodTag =
      normalizedMethod === 'BANK_DEPOSIT'
        ? '[Payment: Bank Deposit]'
        : normalizedMethod === 'JAZZCASH'
          ? '[Payment: JazzCash]'
          : '';
    const receiptTag = trimmedReceiptUrl
      ? `[Receipt: ${trimmedReceiptUrl}${trimmedReceiptWhatsapp ? ` | WhatsApp: ${trimmedReceiptWhatsapp}` : ''}]`
      : '';
    const combinedNotes = [methodTag, receiptTag, notes].filter(Boolean).join(' ').trim();

    const order = await db.order.create({
      data: {
        orderNumber,
        userId: validUserId,
        email: trimmedEmail,
        phone: trimmedPhone,
        shipFullName: trimmedName,
        shipLine1: shipAddr.street || 'Pakistan Address',
        shipCity: shipAddr.city || 'Karachi',
        shipProvince: shipAddr.state || 'Sindh',
        billFullName: trimmedName,
        billLine1: billAddr.street || shipAddr.street || 'Pakistan Address',
        billCity: billAddr.city || shipAddr.city || 'Karachi',
        billProvince: billAddr.state || shipAddr.state || 'Sindh',
        status: 'PENDING',
        paymentMethod: dbPaymentMethod,
        paymentStatus: 'UNPAID',
        subtotal,
        shippingFee,
        total,
        notes: combinedNotes,
        items: {
          create: orderItemsData,
        },
        ...(trimmedReceiptUrl || normalizedMethod === 'BANK_DEPOSIT' || normalizedMethod === 'JAZZCASH'
          ? {
              transactions: {
                create: {
                  method: dbPaymentMethod,
                  gatewayRef: trimmedReceiptUrl || null,
                  status: 'UNPAID',
                  amount: total,
                  rawResponse: {
                    paymentOption: normalizedMethod,
                    receiptUrl: trimmedReceiptUrl || null,
                    senderName: String(receiptName || trimmedName).trim(),
                    senderEmail: String(receiptEmail || trimmedEmail).trim(),
                    senderWhatsapp: trimmedReceiptWhatsapp,
                  },
                },
              },
            }
          : {}),
      },
      include: {
        items: true,
        transactions: true,
      },
    });

    // 3. Persist shipping address for this user if registered
    if (validUserId && shipAddr.street) {
      try {
        const existingAddress = await db.address.findFirst({
          where: {
            userId: validUserId,
            line1: shipAddr.street,
            city: shipAddr.city,
          },
        });

        if (!existingAddress) {
          const hasDefault = await db.address.findFirst({
            where: { userId: validUserId, isDefaultShipping: true },
          });

          await db.address.create({
            data: {
              userId: validUserId,
              fullName: trimmedName,
              phone: trimmedPhone,
              line1: shipAddr.street,
              city: shipAddr.city || 'Karachi',
              province: shipAddr.state || 'Sindh',
              isDefaultShipping: !hasDefault,
              isDefaultBilling: !hasDefault,
            },
          });
        }
      } catch (addrErr) {
        console.warn('Address persistence non-fatal error:', addrErr);
      }
    }

    // 4. Save newsletter subscriber if opted in
    if (newsletter && trimmedEmail) {
      try {
        await db.newsletterSubscriber.upsert({
          where: { email: trimmedEmail },
          update: {},
          create: { email: trimmedEmail },
        });
      } catch (newsErr) {
        console.warn('Newsletter subscriber non-fatal error:', newsErr);
      }
    }

    // 5. Send order notification email to medixascrubs@gmail.com via Resend (non-blocking)
    await sendAdminOrderNotificationEmail({
      orderNumber: order.orderNumber,
      customerName: trimmedName,
      customerEmail: trimmedEmail,
      customerPhone: trimmedPhone,
      shippingAddress: {
        street: shipAddr.street || 'Pakistan Address',
        city: shipAddr.city || 'Karachi',
        state: shipAddr.state || 'Sindh',
      },
      paymentMethod: normalizedMethod,
      subtotal,
      shippingFee,
      total,
      notes: combinedNotes,
      receiptUrl: trimmedReceiptUrl || null,
      receiptWhatsapp: trimmedReceiptWhatsapp || null,
      items: orderItemsData.map((it: { title: string; size: string; color: string; quantity: number; subtotal: number }) => ({
        title: it.title,
        size: it.size,
        color: it.color,
        quantity: it.quantity,
        subtotal: it.subtotal,
      })),
    });

    const paymentToken =
      useGatewayRedirect && order.paymentMethod === PaymentMethod.JAZZCASH
        ? createOrderPaymentToken({
            orderId: order.id,
            orderNumber: order.orderNumber,
            amount: Number(order.total),
          })
        : null;

    return NextResponse.json({
      success: true,
      orderNumber: order.orderNumber,
      orderId: order.id,
      total: Number(order.total),
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      paymentToken,
    });
  } catch (err) {
    console.error('Storefront order placement error:', err);
    return NextResponse.json({ error: 'Failed to place order. Please try again.' }, { status: 500 });
  }
}
