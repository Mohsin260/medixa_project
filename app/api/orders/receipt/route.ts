import { NextRequest, NextResponse } from 'next/server';
import { uploadObject, getObjectUrl } from '@/lib/storage';
import { db } from '@/lib/db';
import { PaymentMethod } from '@/generated/prisma/client';
import fs from 'fs';
import path from 'path';

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get('key');
  if (!key || !key.startsWith('receipts/')) {
    return NextResponse.json({ error: 'Invalid receipt key' }, { status: 400 });
  }

  try {
    const signedUrl = await getObjectUrl(key, 86400 * 7);
    return NextResponse.redirect(signedUrl);
  } catch {
    return NextResponse.json({ error: 'Receipt not found' }, { status: 404 });
  }
}

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Missing receipt file' }, { status: 400 });
    }

    const allowed = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/avif',
      'application/pdf',
    ];
    if (!allowed.includes(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Please upload PNG, JPG, WEBP, or PDF.' },
        { status: 415 },
      );
    }

    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json({ error: 'File too large (max 5MB)' }, { status: 413 });
    }

    const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const key = `receipts/${Date.now()}-${cleanName}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    let publicUrl = '';

    try {
      await uploadObject(key, bytes, file.type);
      try {
        publicUrl = await getObjectUrl(key, 86400 * 30);
      } catch {
        publicUrl = `/api/orders/receipt?key=${encodeURIComponent(key)}`;
      }
    } catch {
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'receipts');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      const localFilename = `${Date.now()}-${cleanName}`;
      const filePath = path.join(uploadsDir, localFilename);
      fs.writeFileSync(filePath, bytes);
      publicUrl = `/uploads/receipts/${localFilename}`;
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      filename: file.name,
    });
  } catch (err) {
    console.error('Receipt upload error:', err);
    return NextResponse.json({ error: 'Failed to upload receipt' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const orderNumber = String(body.orderNumber || '').trim();
    const receiptUrl = String(body.receiptUrl || '').trim();
    const senderName = String(body.senderName || '').trim();
    const senderEmail = String(body.senderEmail || '').trim().toLowerCase();
    const senderWhatsapp = String(body.senderWhatsapp || '').trim();
    const paymentOption = String(body.paymentOption || 'BANK_DEPOSIT').trim();

    if (!orderNumber || !receiptUrl) {
      return NextResponse.json(
        { error: 'Order number and receipt URL are required.' },
        { status: 400 },
      );
    }

    const order = await db.order.findUnique({
      where: { orderNumber },
      select: { id: true, notes: true, total: true, paymentMethod: true, shipFullName: true, email: true, phone: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    const receiptNote = `[Receipt: ${receiptUrl}${senderWhatsapp ? ` | WhatsApp: ${senderWhatsapp}` : ''}]`;
    const updatedNotes = order.notes ? `${order.notes} ${receiptNote}` : receiptNote;

    await db.$transaction([
      db.order.update({
        where: { id: order.id },
        data: { notes: updatedNotes },
      }),
      db.paymentTransaction.create({
        data: {
          orderId: order.id,
          method: order.paymentMethod || PaymentMethod.COD,
          gatewayRef: receiptUrl,
          status: 'UNPAID',
          amount: order.total,
          rawResponse: {
            paymentOption,
            receiptUrl,
            senderName: senderName || order.shipFullName,
            senderEmail: senderEmail || order.email,
            senderWhatsapp: senderWhatsapp || order.phone,
          },
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Attach receipt to order error:', err);
    return NextResponse.json({ error: 'Failed to attach receipt to order' }, { status: 500 });
  }
}
