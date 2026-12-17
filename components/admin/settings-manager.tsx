'use client';

import { useEffect, useState } from 'react';
import {
  Banknote,
  Building,
  Building2,
  ChevronDown,
  CircleAlert,
  Loader2,
  Save,
  Smartphone,
  Truck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function SettingsManager({ onNotify }: { onNotify?: (msg: string) => void }) {
  const [storeName, setStoreName] = useState('Medixa Pakistan');
  const [tagline, setTagline] = useState('Precision-engineered medical apparel for healthcare professionals who demand excellence in medical scrubs across Pakistan.');
  const [supportEmail, setSupportEmail] = useState('info@medixa.pk');
  const [supportPhone, setSupportPhone] = useState('+92 343 511 4065');
  const [whatsapp, setWhatsapp] = useState('+92 343 511 4065');
  const [address, setAddress] = useState('Karachi & Lahore, Pakistan');
  const [instagramUrl, setInstagramUrl] = useState('https://instagram.com/medixa.pk');
  const [facebookUrl, setFacebookUrl] = useState('https://facebook.com/medixa.pk');

  const [deliveryFee, setDeliveryFee] = useState('250');
  const [freeShippingThreshold, setFreeShippingThreshold] = useState('10000');
  const [deliveryDays, setDeliveryDays] = useState('3-5 Working Days');

  const [codEnabled, setCodEnabled] = useState(true);
  const [requireLoginForCheckout, setRequireLoginForCheckout] = useState(false);
  const [codNote, setCodNote] = useState(
    'Cash on Delivery is available in Lahore & Islamabad. Customers from other cities, please avail the bank transfer facility. Pay in cash when your order arrives at your doorstep.',
  );

  const [jazzcashEnabled, setJazzcashEnabled] = useState(true);
  const [jazzcashAccountTitle, setJazzcashAccountTitle] = useState('Medixa Essentials');
  const [jazzcashAccountNumber, setJazzcashAccountNumber] = useState('0343 5114065');
  const [jazzcashNote, setJazzcashNote] = useState(
    'Send payment to our JazzCash account and upload your payment receipt screenshot below.',
  );

  const [bankEnabled, setBankEnabled] = useState(true);
  const [bankAccountTitle, setBankAccountTitle] = useState('Medixa Essentials');
  const [bankName, setBankName] = useState('MEEZAN BANK');
  const [bankIban, setBankIban] = useState('PK14MEZN0003200115070230');
  const [bankNote, setBankNote] = useState(
    'After making the payment, kindly upload your receipt screenshot below and send the payment slip on WhatsApp.',
  );

  const [openGateway, setOpenGateway] = useState<'cod' | 'jazzcash' | 'bank' | null>('jazzcash');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch('/api/admin/settings')
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: { settings?: Record<string, unknown> }) => {
        if (!ignore && data.settings) {
          const s = data.settings;
          if (s.storeName) setStoreName(String(s.storeName));
          if (s.tagline) setTagline(String(s.tagline));
          if (s.supportEmail) setSupportEmail(String(s.supportEmail));
          if (s.supportPhone) setSupportPhone(String(s.supportPhone));
          if (s.whatsapp) setWhatsapp(String(s.whatsapp));
          if (s.address) setAddress(String(s.address));
          if (s.instagramUrl) setInstagramUrl(String(s.instagramUrl));
          if (s.facebookUrl) setFacebookUrl(String(s.facebookUrl));
          if (s.standardDeliveryFee !== undefined) setDeliveryFee(String(s.standardDeliveryFee));
          if (s.freeShippingThreshold !== undefined) setFreeShippingThreshold(String(s.freeShippingThreshold));
          if (s.estimatedDeliveryDays) setDeliveryDays(String(s.estimatedDeliveryDays));
          if (s.codEnabled !== undefined) setCodEnabled(Boolean(s.codEnabled));
          if (s.requireLoginForCheckout !== undefined) setRequireLoginForCheckout(Boolean(s.requireLoginForCheckout));
          if (s.codNote) setCodNote(String(s.codNote));
          if (s.jazzcashEnabled !== undefined) setJazzcashEnabled(Boolean(s.jazzcashEnabled));
          if (s.jazzcashAccountTitle) setJazzcashAccountTitle(String(s.jazzcashAccountTitle));
          if (s.jazzcashAccountNumber) setJazzcashAccountNumber(String(s.jazzcashAccountNumber));
          if (s.jazzcashNote) setJazzcashNote(String(s.jazzcashNote));
          if (s.bankEnabled !== undefined) setBankEnabled(Boolean(s.bankEnabled));
          if (s.bankAccountTitle) setBankAccountTitle(String(s.bankAccountTitle));
          if (s.bankName) setBankName(String(s.bankName));
          if (s.bankIban) setBankIban(String(s.bankIban));
          if (s.bankNote) setBankNote(String(s.bankNote));
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Error loading settings');
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload = {
        storeName,
        tagline,
        supportEmail,
        supportPhone,
        whatsapp,
        address,
        instagramUrl,
        facebookUrl,
        standardDeliveryFee: Number(deliveryFee),
        freeShippingThreshold: Number(freeShippingThreshold),
        estimatedDeliveryDays: deliveryDays,
        codEnabled,
        requireLoginForCheckout,
        codNote,
        jazzcashEnabled,
        jazzcashAccountTitle,
        jazzcashAccountNumber,
        jazzcashNote,
        bankEnabled,
        bankAccountTitle,
        bankName,
        bankIban,
        bankNote,
      };

      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error('Failed to save settings');
      onNotify?.('Store settings updated successfully.');
    } catch {
      setError('Error saving settings. Check network connection.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#e7ecf0] bg-white p-12 text-center shadow-[0_4px_18px_rgba(19,27,46,0.04)]">
        <Loader2 size={24} className="mx-auto animate-spin text-[#052263]" />
        <span className="mt-2 block text-xs text-[#7c8996]">Loading store configuration…</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* General Store Details */}
      <div className="rounded-2xl border border-[#e7ecf0] bg-white p-6 shadow-[0_4px_18px_rgba(19,27,46,0.04)]">
        <div className="flex items-center gap-3 pb-4 border-b border-[#edf1f5]">
          <div className="flex size-10 items-center justify-center rounded-xl bg-[#e9ecf4] text-[#052263]">
            <Building size={20} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#131b2e]">General Storefront Information</h3>
            <p className="text-xs text-[#7f8b97]">Branding, support channels and business metadata</p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 text-xs">
          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Store Display Name</label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Support Email</label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Contact Phone</label>
            <input
              type="tel"
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">WhatsApp Orders Number</label>
            <input
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Store Hub / Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. Karachi & Lahore, Pakistan"
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Instagram Profile URL</label>
            <input
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="https://instagram.com/medixa.pk"
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Facebook Page URL</label>
            <input
              type="url"
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              placeholder="https://facebook.com/medixa.pk"
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-[#293447] mb-1.5">Store Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>
        </div>
      </div>

      {/* Shipping & Delivery */}
      <div className="rounded-2xl border border-[#e7ecf0] bg-white p-6 shadow-[0_4px_18px_rgba(19,27,46,0.04)]">
        <div className="flex items-center gap-3 pb-4 border-b border-[#edf1f5]">
          <div className="flex size-10 items-center justify-center rounded-xl bg-[#e9ecf4] text-[#052263]">
            <Truck size={20} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#131b2e]">Shipping & Nationwide Logistics</h3>
            <p className="text-xs text-[#7f8b97]">Delivery rates, transit expectations, and thresholds</p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3 text-xs">
          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Standard Delivery Fee (PKR)</label>
            <input
              type="number"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Free Shipping Over (PKR)</label>
            <input
              type="number"
              value={freeShippingThreshold}
              onChange={(e) => setFreeShippingThreshold(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#293447] mb-1.5">Estimated Delivery Window</label>
            <input
              type="text"
              value={deliveryDays}
              onChange={(e) => setDeliveryDays(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-[#fafcfd] px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
            />
          </div>
        </div>
      </div>

      {/* Payment Gateways & Options (Accordions) */}
      <div className="rounded-2xl border border-[#e7ecf0] bg-white p-6 shadow-[0_4px_18px_rgba(19,27,46,0.04)]">
        <div className="flex items-center gap-3 pb-4 border-b border-[#edf1f5]">
          <div className="flex size-10 items-center justify-center rounded-xl bg-[#e9ecf4] text-[#052263]">
            <Banknote size={20} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#131b2e]">Payment Gateways &amp; Options</h3>
            <p className="text-xs text-[#7f8b97]">
              Configure credentials, instructions, and enable/disable payment methods shown on checkout
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3 text-xs">
          {/* Customer Login Gate for Checkout */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#e5ebf1] bg-[#f8fafc] p-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-[#202a3c]">Require Customer Login Before Checkout</p>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                    requireLoginForCheckout ? 'bg-[#eaf7f0] text-[#1b7a54]' : 'bg-[#f1f4f7] text-[#6d7a88]',
                  )}
                >
                  {requireLoginForCheckout ? 'Login Required' : 'Guest Checkout ON'}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#788694]">
                When ON, visitors must sign in before visiting checkout or placing an order. When OFF, guest checkout is allowed.
              </p>
            </div>
            <label className="relative inline-flex shrink-0 cursor-pointer items-center">
              <input
                type="checkbox"
                checked={requireLoginForCheckout}
                onChange={(e) => setRequireLoginForCheckout(e.target.checked)}
                className="peer sr-only"
              />
              <div className="h-5 w-9 rounded-full bg-[#d3dce6] transition peer-checked:bg-[#052263] after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-all peer-checked:after:translate-x-4" />
            </label>
          </div>

          {/* 1. Cash on Delivery (COD) Accordion */}
          <div className="overflow-hidden rounded-xl border border-[#e5ebf1] bg-white transition">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setOpenGateway(openGateway === 'cod' ? null : 'cod')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenGateway(openGateway === 'cod' ? null : 'cod');
                }
              }}
              className="flex items-center justify-between gap-3 p-4 cursor-pointer hover:bg-[#fafcfd] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#f2f5f9] text-[#052263]">
                  <Banknote size={17} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#202a3c]">Cash on Delivery (COD)</p>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        codEnabled ? 'bg-[#eaf7f0] text-[#1b7a54]' : 'bg-[#f1f4f7] text-[#6d7a88]',
                      )}
                    >
                      {codEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#788694] truncate">
                    Pay with cash upon nationwide delivery across Pakistan.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                <label className="relative inline-flex cursor-pointer items-center">
                  <input
                    type="checkbox"
                    checked={codEnabled}
                    onChange={(e) => setCodEnabled(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="h-5 w-9 rounded-full bg-[#d3dce6] transition peer-checked:bg-[#052263] after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-all peer-checked:after:translate-x-4" />
                </label>
                <button
                  type="button"
                  onClick={() => setOpenGateway(openGateway === 'cod' ? null : 'cod')}
                  aria-label="Toggle COD settings"
                  className="rounded-lg p-1 text-[#637282] hover:bg-[#eef2f6]"
                >
                  <ChevronDown
                    size={16}
                    className={cn('transition-transform duration-200', openGateway === 'cod' && 'rotate-180')}
                  />
                </button>
              </div>
            </div>

            {openGateway === 'cod' && (
              <div className="border-t border-[#edf1f5] bg-[#fafcfd] p-4 space-y-3">
                <div>
                  <label className="block font-semibold text-[#293447] mb-1.5">
                    Customer Checkout Note
                  </label>
                  <textarea
                    rows={2}
                    value={codNote}
                    onChange={(e) => setCodNote(e.target.value)}
                    placeholder="Instructions or city availability for Cash on Delivery..."
                    className="w-full rounded-xl border border-[#dbe4eb] bg-white p-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 2. JazzCash Accordion */}
          <div className="overflow-hidden rounded-xl border border-[#e5ebf1] bg-white transition">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setOpenGateway(openGateway === 'jazzcash' ? null : 'jazzcash')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenGateway(openGateway === 'jazzcash' ? null : 'jazzcash');
                }
              }}
              className="flex items-center justify-between gap-3 p-4 cursor-pointer hover:bg-[#fafcfd] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#f2f5f9] text-[#052263]">
                  <Smartphone size={17} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#202a3c]">JazzCash</p>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        jazzcashEnabled ? 'bg-[#eaf7f0] text-[#1b7a54]' : 'bg-[#f1f4f7] text-[#6d7a88]',
                      )}
                    >
                      {jazzcashEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#788694] truncate">
                    {jazzcashAccountTitle} · {jazzcashAccountNumber}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                <label className="relative inline-flex cursor-pointer items-center">
                  <input
                    type="checkbox"
                    checked={jazzcashEnabled}
                    onChange={(e) => setJazzcashEnabled(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="h-5 w-9 rounded-full bg-[#d3dce6] transition peer-checked:bg-[#052263] after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-all peer-checked:after:translate-x-4" />
                </label>
                <button
                  type="button"
                  onClick={() => setOpenGateway(openGateway === 'jazzcash' ? null : 'jazzcash')}
                  aria-label="Toggle JazzCash settings"
                  className="rounded-lg p-1 text-[#637282] hover:bg-[#eef2f6]"
                >
                  <ChevronDown
                    size={16}
                    className={cn('transition-transform duration-200', openGateway === 'jazzcash' && 'rotate-180')}
                  />
                </button>
              </div>
            </div>

            {openGateway === 'jazzcash' && (
              <div className="border-t border-[#edf1f5] bg-[#fafcfd] p-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-[#293447] mb-1.5">
                      Account Title
                    </label>
                    <input
                      type="text"
                      value={jazzcashAccountTitle}
                      onChange={(e) => setJazzcashAccountTitle(e.target.value)}
                      placeholder="e.g. Medixa Essentials"
                      className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-white px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#293447] mb-1.5">
                      JazzCash Number / IBAN
                    </label>
                    <input
                      type="text"
                      value={jazzcashAccountNumber}
                      onChange={(e) => setJazzcashAccountNumber(e.target.value)}
                      placeholder="e.g. 0343 5114065"
                      className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-white px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#293447] mb-1.5">
                    Payment Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={jazzcashNote}
                    onChange={(e) => setJazzcashNote(e.target.value)}
                    placeholder="Instructions displayed to customers when selecting JazzCash..."
                    className="w-full rounded-xl border border-[#dbe4eb] bg-white p-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Bank Account Accordion */}
          <div className="overflow-hidden rounded-xl border border-[#e5ebf1] bg-white transition">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setOpenGateway(openGateway === 'bank' ? null : 'bank')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenGateway(openGateway === 'bank' ? null : 'bank');
                }
              }}
              className="flex items-center justify-between gap-3 p-4 cursor-pointer hover:bg-[#fafcfd] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#f2f5f9] text-[#052263]">
                  <Building2 size={17} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#202a3c]">Bank Account (Bank Deposit)</p>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        bankEnabled ? 'bg-[#eaf7f0] text-[#1b7a54]' : 'bg-[#f1f4f7] text-[#6d7a88]',
                      )}
                    >
                      {bankEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#788694] truncate">
                    {bankName} · {bankAccountTitle} ({bankIban})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                <label className="relative inline-flex cursor-pointer items-center">
                  <input
                    type="checkbox"
                    checked={bankEnabled}
                    onChange={(e) => setBankEnabled(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="h-5 w-9 rounded-full bg-[#d3dce6] transition peer-checked:bg-[#052263] after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-all peer-checked:after:translate-x-4" />
                </label>
                <button
                  type="button"
                  onClick={() => setOpenGateway(openGateway === 'bank' ? null : 'bank')}
                  aria-label="Toggle Bank Account settings"
                  className="rounded-lg p-1 text-[#637282] hover:bg-[#eef2f6]"
                >
                  <ChevronDown
                    size={16}
                    className={cn('transition-transform duration-200', openGateway === 'bank' && 'rotate-180')}
                  />
                </button>
              </div>
            </div>

            {openGateway === 'bank' && (
              <div className="border-t border-[#edf1f5] bg-[#fafcfd] p-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-[#293447] mb-1.5">
                      Account Title
                    </label>
                    <input
                      type="text"
                      value={bankAccountTitle}
                      onChange={(e) => setBankAccountTitle(e.target.value)}
                      placeholder="e.g. Medixa Essentials"
                      className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-white px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#293447] mb-1.5">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. MEEZAN BANK"
                      className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-white px-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-[#293447] mb-1.5">
                      IBAN / Account Number
                    </label>
                    <input
                      type="text"
                      value={bankIban}
                      onChange={(e) => setBankIban(e.target.value)}
                      placeholder="e.g. PK14MEZN0003200115070230"
                      className="h-10 w-full rounded-xl border border-[#dbe4eb] bg-white px-3 font-mono text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#293447] mb-1.5">
                    Payment Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={bankNote}
                    onChange={(e) => setBankNote(e.target.value)}
                    placeholder="Instructions displayed to customers when selecting Bank Account..."
                    className="w-full rounded-xl border border-[#dbe4eb] bg-white p-3 text-[#1d2739] outline-none focus:ring-2 focus:ring-[#052263]/15"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          <CircleAlert size={16} className="shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={saving}
          className="bg-[#052263] text-white hover:bg-[#031849] shadow-sm px-6 h-11"
        >
          {saving ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Saving settings…</span>
            </>
          ) : (
            <>
              <Save size={16} />
              <span>Save store settings</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
