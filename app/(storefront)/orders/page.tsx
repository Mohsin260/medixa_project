'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { formatPaymentMethodLabel } from '@/lib/payments/format-payment-method';

interface OrderItem {
  id: string;
  title: string;
  sku: string;
  size?: string;
  color?: string;
  image?: string | null;
  price: number;
  quantity: number;
}

interface CustomerOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
  subtotal: number;
  shippingFee: number;
  shipFullName: string;
  shipCity: string;
  shipProvince: string;
  items: OrderItem[];
}

export default function OrderHistoryPage() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [userName, setUserName] = useState('');
  const [orders, setOrders] = useState<CustomerOrder[]>([]);

  useEffect(() => {
    let ignore = false;
    async function loadOrders() {
      try {
        const meRes = await fetch('/api/user/me', { cache: 'no-store' });
        const meData = await meRes.json();
        if (ignore) return;

        if (!meData?.authenticated || !meData.user) {
          setAuthenticated(false);
          return;
        }

        setAuthenticated(true);
        setUserName(meData.user.name || meData.user.email || 'Customer');

        const ordersRes = await fetch('/api/user/orders', { cache: 'no-store' });
        if (ordersRes.ok) {
          const ordersData = await ordersRes.json();
          if (!ignore && Array.isArray(ordersData.orders)) {
            setOrders(ordersData.orders);
          }
        }
      } catch {
        // Ignore
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadOrders();
    return () => {
      ignore = true;
    };
  }, []);

  const getStatusStyle = (status: string) => {
    const s = status.toUpperCase();
    if (s === 'DELIVERED') return { bg: '#d1fae5', color: '#065f46' };
    if (s === 'SHIPPED') return { bg: '#dbeafe', color: '#1e40af' };
    if (s === 'CONFIRMED' || s === 'PROCESSING') return { bg: '#e0e7ff', color: '#3730a3' };
    if (s === 'CANCELLED') return { bg: '#fee2e2', color: '#991b1b' };
    return { bg: '#fef3c7', color: '#92400e' };
  };

  return (
    <>
      <Header />

      <main style={{ background: '#f8fafc', minHeight: '72vh', padding: '44px 0 76px' }}>
        <div className="container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '80px 0', color: '#6b7280', fontSize: 14 }}>
              Loading your order history…
            </div>
          ) : !authenticated ? (
            <div
              style={{
                maxWidth: 500,
                margin: '30px auto',
                background: '#ffffff',
                borderRadius: 16,
                padding: '40px 28px',
                textAlign: 'center',
                border: '1px solid #e5e7eb',
                boxShadow: '0 6px 24px rgba(15, 23, 42, 0.05)',
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  background: '#eef1f8',
                  color: '#052263',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  marginBottom: 16,
                }}
              >
                <i className="fa fa-lock" aria-hidden="true" />
              </div>
              <h1 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 800, color: '#111827' }}>
                Sign In to View Order History
              </h1>
              <p style={{ margin: '0 0 22px', fontSize: 13, color: '#4b5563', lineHeight: 1.6 }}>
                Sign in to your Medixa account to see all your past orders, payment receipts, and live shipment tracking.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                <Link
                  href="/auth/sign-in?redirectTo=%2Forders"
                  style={{
                    background: '#052263',
                    color: '#ffffff',
                    padding: '12px 24px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/sign-up?redirectTo=%2Forders"
                  style={{
                    background: '#f3f4f6',
                    color: '#374151',
                    border: '1px solid #d1d5db',
                    padding: '12px 22px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  Create Account
                </Link>
              </div>
            </div>
          ) : (
            <div style={{ maxWidth: 920, margin: '0 auto' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                  marginBottom: 24,
                }}
              >
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: '#052263', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                    {userName} · Customer Portal
                  </p>
                  <h1 style={{ margin: '4px 0 0', fontSize: 26, fontWeight: 800, color: '#111827' }}>
                    Order History
                  </h1>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Link
                    href="/track-order"
                    style={{
                      background: '#ffffff',
                      color: '#052263',
                      border: '1px solid #cbd5e1',
                      padding: '10px 16px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    Track Your Order
                  </Link>
                  <Link
                    href="/account"
                    style={{
                      background: '#052263',
                      color: '#ffffff',
                      padding: '10px 16px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    My Account
                  </Link>
                </div>
              </div>

              {orders.length === 0 ? (
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: 14,
                    padding: '48px 24px',
                    textAlign: 'center',
                    border: '1px solid #e5e7eb',
                  }}
                >
                  <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: '#111827' }}>
                    No orders found yet
                  </h2>
                  <p style={{ margin: '0 0 20px', fontSize: 13, color: '#6b7280' }}>
                    Once you place an order, it will appear here with live tracking updates.
                  </p>
                  <Link
                    href="/shop"
                    style={{
                      background: '#052263',
                      color: '#ffffff',
                      padding: '11px 22px',
                      borderRadius: 8,
                      fontSize: 13,
                      fontWeight: 700,
                      textDecoration: 'none',
                      display: 'inline-block',
                    }}
                  >
                    Browse Medical Scrubs
                  </Link>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {orders.map((ord) => {
                    const badge = getStatusStyle(ord.status);
                    return (
                      <div
                        key={ord.id}
                        style={{
                          background: '#ffffff',
                          border: '1px solid #e5e7eb',
                          borderRadius: 14,
                          overflow: 'hidden',
                          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
                        }}
                      >
                        <div
                          style={{
                            padding: '14px 20px',
                            background: '#f8fafc',
                            borderBottom: '1px solid #e5e7eb',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 10,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: 15, color: '#052263' }}>{ord.orderNumber}</strong>
                            <span style={{ fontSize: 12, color: '#64748b' }}>
                              {new Date(ord.createdAt).toLocaleDateString('en-PK', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                            <span
                              style={{
                                background: badge.bg,
                                color: badge.color,
                                padding: '3px 10px',
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 700,
                              }}
                            >
                              {ord.status}
                            </span>
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: '#111827' }}>
                            Rs {ord.total.toLocaleString('en-PK')}
                          </div>
                        </div>

                        <div style={{ padding: '16px 20px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                            {ord.items.map((it) => (
                              <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                {it.image ? (
                                  <Image
                                    src={it.image}
                                    alt={it.title}
                                    width={48}
                                    height={48}
                                    style={{ borderRadius: 8, objectFit: 'cover', border: '1px solid #e5e7eb' }}
                                  />
                                ) : (
                                  <div style={{ width: 48, height: 48, borderRadius: 8, background: '#f1f5f9' }} />
                                )}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{it.title}</div>
                                  <div style={{ fontSize: 12, color: '#64748b' }}>
                                    {it.color || 'Standard'} / {it.size || 'M'} · Qty: {it.quantity}
                                  </div>
                                </div>
                                <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>
                                  Rs {(it.price * it.quantity).toLocaleString('en-PK')}
                                </div>
                              </div>
                            ))}
                          </div>

                          <div
                            style={{
                              paddingTop: 12,
                              borderTop: '1px solid #f1f5f9',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 10,
                            }}
                          >
                            <span style={{ fontSize: 12, color: '#64748b' }}>
                              {formatPaymentMethodLabel(ord.paymentMethod)} · {ord.paymentStatus} · Deliver to: {ord.shipFullName} ({ord.shipCity}, {ord.shipProvince})
                            </span>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <Link
                                href={`/track-order?q=${encodeURIComponent(ord.orderNumber)}`}
                                style={{
                                  background: '#052263',
                                  color: '#ffffff',
                                  padding: '7px 14px',
                                  borderRadius: 6,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  textDecoration: 'none',
                                }}
                              >
                                Track Order →
                              </Link>
                              <Link
                                href={`/orders/${encodeURIComponent(ord.orderNumber)}/invoice`}
                                style={{
                                  background: '#f8fafc',
                                  color: '#334155',
                                  border: '1px solid #cbd5e1',
                                  padding: '7px 14px',
                                  borderRadius: 6,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  textDecoration: 'none',
                                }}
                              >
                                View Invoice
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
