'use client';

import { useState, useEffect, useRef, type FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Upload, CheckCircle2, FileText, Trash2, Pencil, X } from 'lucide-react';
import { useCart, useCartStore } from '@/lib/cart';
import {
  trackBeginCheckout,
  trackPaymentStep,
  trackPurchase,
  trackShippingStep,
  type CheckoutItem,
} from '@/lib/gtm-checkout';
import styles from './checkout.module.css';

interface StorePaymentSettings {
  whatsapp: string;
  codEnabled: boolean;
  codNote: string;
  jazzcashEnabled: boolean;
  jazzcashAccountTitle: string;
  jazzcashAccountNumber: string;
  jazzcashNote: string;
  bankEnabled: boolean;
  bankAccountTitle: string;
  bankName: string;
  bankIban: string;
  bankNote: string;
  requireLoginForCheckout: boolean;
  standardDeliveryFee: number;
  freeShippingThreshold: number;
  estimatedDeliveryDays: string;
}

const DEFAULT_STORE_SETTINGS: StorePaymentSettings = {
  whatsapp: '+92 343 5114065',
  codEnabled: true,
  codNote:
    'Cash on Delivery is available in Lahore & Islamabad. Customers from other cities, please avail the bank transfer facility. Pay in cash when your order arrives at your doorstep.',
  jazzcashEnabled: true,
  jazzcashAccountTitle: 'Medixa Essentials',
  jazzcashAccountNumber: '0343 5114065',
  jazzcashNote: 'Send payment to our JazzCash account and upload your payment receipt screenshot below.',
  bankEnabled: true,
  bankAccountTitle: 'Medixa Essentials',
  bankName: 'MEEZAN BANK',
  bankIban: 'PK14MEZN0003200115070230',
  bankNote:
    'After making the payment, kindly upload your receipt screenshot below and send the payment slip on WhatsApp.',
  requireLoginForCheckout: false,
  standardDeliveryFee: 250,
  freeShippingThreshold: 10000,
  estimatedDeliveryDays: '3-5 Working Days',
};

const PAKISTAN_PROVINCES = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Islamabad Capital Territory',
  'Gilgit-Baltistan',
  'Azad Jammu and Kashmir',
] as const;

const STORAGE_KEY = 'medixa_checkout_data_v2';

type JazzCashAvailability = {
  configured: boolean;
  enabled: boolean;
  mode: 'sandbox' | 'live';
};

/**
 * Starts a normal browser POST navigation. Used for the JazzCash hand-off so
 * the gateway password is never handled by client-side application code.
 */
function submitHiddenForm(action: string, fields: Record<string, string>) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = action;
  form.acceptCharset = 'UTF-8';
  form.style.display = 'none';

  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
}

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const [cartHydrated, setCartHydrated] = useState(false);

  useEffect(() => {
    setCartHydrated(useCartStore.persist.hasHydrated());
    const unsub = useCartStore.persist.onFinishHydration(() => {
      setCartHydrated(true);
    });
    return () => unsub();
  }, []);

  // Payment states: 'BANK_DEPOSIT' (default on medixa.pk) | 'COD' | 'JAZZCASH'
  const [paymentMethod, setPaymentMethod] = useState<'BANK_DEPOSIT' | 'COD' | 'JAZZCASH'>('BANK_DEPOSIT');
  const [storeSettings, setStoreSettings] = useState<StorePaymentSettings>(DEFAULT_STORE_SETTINGS);

  const standardDeliveryFee = storeSettings.standardDeliveryFee;
  const freeShippingThreshold = storeSettings.freeShippingThreshold;
  const qualifiesForFreeShipping = freeShippingThreshold > 0 && subtotal >= freeShippingThreshold;
  const deliveryFee = subtotal === 0 || qualifiesForFreeShipping ? 0 : standardDeliveryFee;
  const total = subtotal + deliveryFee;

  // JazzCash readiness + gateway hand-off state
  const [jazzcashAvailability, setJazzcashAvailability] = useState<JazzCashAvailability | null>(null);
  const [redirectingToGateway, setRedirectingToGateway] = useState(false);

  // Payment Receipt Screenshot Form state (for Bank Deposit & JazzCash)
  const receiptInputRef = useRef<HTMLInputElement>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptFileType, setReceiptFileType] = useState('');
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [receiptDragging, setReceiptDragging] = useState(false);
  const [receiptFullName, setReceiptFullName] = useState('');
  const [receiptEmail, setReceiptEmail] = useState('');
  const [receiptWhatsapp, setReceiptWhatsapp] = useState('');
  const [copiedJazzCash, setCopiedJazzCash] = useState(false);
  const [whatsappHint, setWhatsappHint] = useState('');
  const [showReceiptForm, setShowReceiptForm] = useState(false);
  const [submittingReceipt, setSubmittingReceipt] = useState(false);
  const [receiptSubmitted, setReceiptSubmitted] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [newsOffers, setNewsOffers] = useState(true);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address1, setAddress1] = useState('');
  const [address2, setAddress2] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState<string>('Punjab');
  const [postalCode, setPostalCode] = useState('');
  const [phone, setPhone] = useState('');
  const [saveInfo, setSaveInfo] = useState(true);
  const [whatsappOffers, setWhatsappOffers] = useState(true);

  // Billing address state: 'same' | 'different'
  const [billingSame, setBillingSame] = useState(true);
  const [billFirstName, setBillFirstName] = useState('');
  const [billLastName, setBillLastName] = useState('');
  const [billAddress1, setBillAddress1] = useState('');
  const [billAddress2, setBillAddress2] = useState('');
  const [billCity, setBillCity] = useState('');
  const [billProvince, setBillProvince] = useState<string>('Punjab');
  const [billPostalCode, setBillPostalCode] = useState('');
  const [billPhone, setBillPhone] = useState('');

  // Additional order notes
  const [notes, setNotes] = useState('');

  // UI state
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [activeMobileDrawer, setActiveMobileDrawer] = useState<'delivery' | 'payment' | 'billing' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copiedBank, setCopiedBank] = useState(false);

  // Placed Order state
  const [placed, setPlaced] = useState(false);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [placedTotal, setPlacedTotal] = useState(0);

  // Post-purchase account creation state (Shopify hybrid pattern)
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [settingsChecked, setSettingsChecked] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const [accountCreationError, setAccountCreationError] = useState<string | null>(null);

  // Restore saved customer data
  useEffect(() => {
    fetch('/api/user/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated) {
          setIsLoggedIn(true);
          if (data.user?.email) {
            setEmail((prev) => prev || String(data.user.email));
          }
          if (data.user?.name) {
            const parts = String(data.user.name).trim().split(' ');
            if (parts[0]) setFirstName((prev) => prev || parts[0]);
            if (parts.slice(1).join(' ')) setLastName((prev) => prev || parts.slice(1).join(' '));
          }
        }
      })
      .catch(() => { })
      .finally(() => {
        setAuthChecked(true);
      });

    queueMicrotask(() => {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const d = JSON.parse(cached);
          if (d && typeof d === 'object') {
            if (d.email && d.email.toLowerCase() !== 'admin@medixa.pk') setEmail(d.email);
            if (d.firstName && !d.firstName.toLowerCase().includes('admin')) setFirstName(d.firstName);
            if (d.lastName) setLastName(d.lastName);
            if (d.address1) setAddress1(d.address1);
            if (d.address2) setAddress2(d.address2);
            if (d.city) setCity(d.city);
            if (d.province) setProvince(d.province);
            if (d.postalCode) setPostalCode(d.postalCode);
            if (d.phone) setPhone(d.phone);
          }
        }
      } catch {
        // Ignore
      }
    });

    fetch('/api/user/saved-address')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.address) {
          const a = data.address;
          if (a.email && a.email.toLowerCase() !== 'admin@medixa.pk') setEmail(a.email);
          const parts = (a.name || '').split(' ');
          if (parts[0] && !parts[0].toLowerCase().includes('admin')) setFirstName(parts[0]);
          if (parts.slice(1).join(' ')) setLastName(parts.slice(1).join(' '));
          if (a.street) setAddress1(a.street);
          if (a.city) setCity(a.city);
          if (a.state) setProvince(a.state);
          if (a.phone) setPhone(a.phone);
        }
      })
      .catch(() => { });
  }, []);

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.settings) return;
        const s = data.settings;
        const next: StorePaymentSettings = {
          whatsapp: String(s.whatsapp || DEFAULT_STORE_SETTINGS.whatsapp),
          codEnabled: s.codEnabled !== false,
          codNote: String(s.codNote || DEFAULT_STORE_SETTINGS.codNote),
          jazzcashEnabled: s.jazzcashEnabled !== false,
          jazzcashAccountTitle: String(s.jazzcashAccountTitle || DEFAULT_STORE_SETTINGS.jazzcashAccountTitle),
          jazzcashAccountNumber: String(s.jazzcashAccountNumber || DEFAULT_STORE_SETTINGS.jazzcashAccountNumber),
          jazzcashNote: String(s.jazzcashNote || DEFAULT_STORE_SETTINGS.jazzcashNote),
          bankEnabled: s.bankEnabled !== false,
          bankAccountTitle: String(s.bankAccountTitle || DEFAULT_STORE_SETTINGS.bankAccountTitle),
          bankName: String(s.bankName || DEFAULT_STORE_SETTINGS.bankName),
          bankIban: String(s.bankIban || DEFAULT_STORE_SETTINGS.bankIban),
          bankNote: String(s.bankNote || DEFAULT_STORE_SETTINGS.bankNote),
          requireLoginForCheckout: Boolean(s.requireLoginForCheckout),
          standardDeliveryFee: Number.isFinite(Number(s.standardDeliveryFee))
            ? Number(s.standardDeliveryFee)
            : DEFAULT_STORE_SETTINGS.standardDeliveryFee,
          freeShippingThreshold: Number.isFinite(Number(s.freeShippingThreshold))
            ? Number(s.freeShippingThreshold)
            : DEFAULT_STORE_SETTINGS.freeShippingThreshold,
          estimatedDeliveryDays: String(s.estimatedDeliveryDays || DEFAULT_STORE_SETTINGS.estimatedDeliveryDays),
        };
        setStoreSettings(next);

        setPaymentMethod((prev) => {
          if (prev === 'BANK_DEPOSIT' && !next.bankEnabled) {
            if (next.codEnabled) return 'COD';
            if (next.jazzcashEnabled) return 'JAZZCASH';
          }
          if (prev === 'COD' && !next.codEnabled) {
            if (next.bankEnabled) return 'BANK_DEPOSIT';
            if (next.jazzcashEnabled) return 'JAZZCASH';
          }
          if (prev === 'JAZZCASH' && !next.jazzcashEnabled) {
            if (next.bankEnabled) return 'BANK_DEPOSIT';
            if (next.codEnabled) return 'COD';
          }
          return prev;
        });
      })
      .catch(() => { })
      .finally(() => {
        setSettingsChecked(true);
      });

    fetch('/api/payments/jazzcash/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setJazzcashAvailability({
          configured: Boolean(data.configured),
          enabled: data.enabled !== false,
          mode: data.mode === 'live' ? 'live' : 'sandbox',
        });
      })
      .catch(() => { })
      .finally(() => {
        setSettingsChecked(true);
      });
  }, []);

  const handleCopyBank = () => {
    const text = `Account Title: ${storeSettings.bankAccountTitle}\nBank: ${storeSettings.bankName}\nIBAN: ${storeSettings.bankIban}\nWhatsApp: ${storeSettings.whatsapp}`;
    navigator.clipboard?.writeText(text);
    setCopiedBank(true);
    setTimeout(() => setCopiedBank(false), 2500);
  };

  const handleCopyJazzCash = () => {
    const text = `Account Title: ${storeSettings.jazzcashAccountTitle}\nJazzCash Number: ${storeSettings.jazzcashAccountNumber}\nWhatsApp: ${storeSettings.whatsapp}`;
    navigator.clipboard?.writeText(text);
    setCopiedJazzCash(true);
    setTimeout(() => setCopiedJazzCash(false), 2500);
  };

  const handleReceiptUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setReceiptError('');
    setWhatsappHint('');

    if (file.size > 5 * 1024 * 1024) {
      setReceiptError('File is too large. Maximum size is 5MB.');
      return;
    }

    setReceiptFile(file);
    setReceiptUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/orders/receipt', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload receipt.');
      }
      setReceiptUrl(data.url || '');
      setReceiptFileName(data.filename || file.name);
      setReceiptFileType(file.type || '');
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : 'Failed to upload receipt.');
    } finally {
      setReceiptUploading(false);
      if (receiptInputRef.current) {
        receiptInputRef.current.value = '';
      }
    }
  };

  const copyImageFileToClipboard = async (file: File): Promise<boolean> => {
    if (
      typeof window === 'undefined' ||
      !file.type.startsWith('image/') ||
      !navigator.clipboard?.write ||
      typeof ClipboardItem === 'undefined'
    ) {
      return false;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(bitmap, 0, 0);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((blob) => resolve(blob), 'image/png'),
      );
      if (!pngBlob) return false;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      return true;
    } catch {
      return false;
    }
  };

  const handleSendWhatsAppSlip = async (
    methodLabel: string,
    refOrderNumber?: string | null,
    preCopiedImg?: boolean,
  ) => {
    const digits = storeSettings.whatsapp.replace(/[^\d]/g, '') || '923435114065';
    const customerFull = receiptFullName.trim() || `${firstName} ${lastName}`.trim() || 'Customer';
    const customerEmailVal = receiptEmail.trim() || email.trim() || 'N/A';
    const customerWa = receiptWhatsapp.trim() || phone.trim() || 'N/A';
    const amountVal = placed ? placedTotal : total;

    const lines = [
      `Hi Medixa, here is my ${methodLabel} payment slip:`,
      refOrderNumber ? `Order Ref: ${refOrderNumber}` : null,
      `Full Name: ${customerFull}`,
      `Email Address: ${customerEmailVal}`,
      `WhatsApp Number: ${customerWa}`,
      `Amount: Rs ${amountVal.toLocaleString('en-PK')}`,
    ].filter(Boolean);

    const messageText = lines.join('\n');

    // Copy screenshot image to clipboard so customer can paste (Ctrl+V) directly in WhatsApp Web
    let copiedImg = Boolean(preCopiedImg);
    if (!copiedImg && receiptFile) {
      copiedImg = await copyImageFileToClipboard(receiptFile);
    }

    if (copiedImg) {
      setWhatsappHint('WhatsApp Web opened & receipt screenshot copied! Press Ctrl+V in WhatsApp to paste the image.');
    } else if (receiptFile) {
      setWhatsappHint('WhatsApp Web opened! Please attach your receipt image in the WhatsApp chat.');
    }

    const isMobile =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const waUrl = isMobile
      ? `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(messageText)}`
      : `https://web.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(messageText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleSubmitPaymentReceipt = async (e: FormEvent) => {
    e.preventDefault();
    setReceiptError('');

    if (!receiptUrl) {
      setReceiptError('Please upload your payment receipt screenshot or PDF first.');
      return;
    }

    const senderName = receiptFullName.trim() || `${firstName} ${lastName}`.trim();
    const senderEmail = receiptEmail.trim() || email.trim();
    const senderWhatsapp = receiptWhatsapp.trim() || phone.trim();

    if (!senderName || !senderEmail || !senderWhatsapp) {
      setReceiptError('Please enter your Full Name, Email Address, and WhatsApp Number.');
      return;
    }

    // Copy image to clipboard immediately while user click gesture is active
    const copiedImg = receiptFile ? await copyImageFileToClipboard(receiptFile) : false;

    setSubmittingReceipt(true);
    try {
      if (orderNumber) {
        const res = await fetch('/api/orders/receipt', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderNumber,
            receiptUrl,
            senderName,
            senderEmail,
            senderWhatsapp,
            paymentOption: paymentMethod,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to save payment receipt.');
        }
      }

      setReceiptSubmitted(true);
      await handleSendWhatsAppSlip(
        paymentMethod === 'JAZZCASH' ? 'JazzCash' : 'Bank Deposit',
        orderNumber,
        copiedImg,
      );
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : 'Failed to submit payment details.');
    } finally {
      setSubmittingReceipt(false);
    }
  };

  useEffect(() => {
    if (authChecked && settingsChecked && storeSettings.requireLoginForCheckout && !isLoggedIn && !placed) {
      window.location.replace('/auth/sign-in?redirectTo=%2Fcheckout');
    }
  }, [authChecked, settingsChecked, storeSettings.requireLoginForCheckout, isLoggedIn, placed]);

  // Track begin_checkout once when checkout loads with items (Strict Mode safe)
  const beginCheckoutFiredRef = useRef(false);
  useEffect(() => {
    if (beginCheckoutFiredRef.current || placed || items.length === 0) return;
    if (!settingsChecked || !authChecked) return;
    if (storeSettings.requireLoginForCheckout && !isLoggedIn) return;

    beginCheckoutFiredRef.current = true;
    const gtmItems: CheckoutItem[] = items.map((it) => ({
      item_id: it.slug,
      item_name: it.title,
      item_variant: `${it.color} / ${it.size}`,
      price: it.price,
      quantity: it.quantity,
    }));
    trackBeginCheckout('PKR', total, gtmItems);
  }, [items, total, placed, settingsChecked, authChecked, storeSettings.requireLoginForCheckout, isLoggedIn]);

  useEffect(() => {
    if (!activeMobileDrawer) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMobileDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [activeMobileDrawer]);

  const requiresReceipt = paymentMethod === 'BANK_DEPOSIT' || paymentMethod === 'JAZZCASH';
  const missingReceipt = requiresReceipt && !receiptUrl;

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();

    if (!items.length) {
      setError('Your shopping cart is empty.');
      return;
    }

    if (requiresReceipt && !receiptUrl) {
      const msg = 'Please upload your payment receipt screenshot before completing your order.';
      setReceiptError(msg);
      setError(msg);
      setActiveMobileDrawer('payment');
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address (required for order tracking and history).');
      return;
    }

    if (!firstName || !address1 || !city || !phone) {
      setError('Please fill out all required contact and delivery fields.');
      setActiveMobileDrawer('delivery');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const shippingAddress = {
        street: address2 ? `${address1.trim()}, ${address2.trim()}` : address1.trim(),
        city: city.trim(),
        state: province,
        postalCode: postalCode.trim(),
      };

      const billingAddress = billingSame
        ? shippingAddress
        : {
          street: billAddress2 ? `${billAddress1.trim()}, ${billAddress2.trim()}` : billAddress1.trim(),
          city: billCity.trim(),
          state: billProvince,
          postalCode: billPostalCode.trim(),
        };

      const billFullName = billingSame
        ? fullName
        : `${billFirstName.trim()} ${billLastName.trim()}`.trim() || fullName;

      // Save to localStorage if saveInfo is enabled
      if (saveInfo && email.toLowerCase() !== 'admin@medixa.pk') {
        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              email,
              firstName,
              lastName,
              address1,
              address2,
              city,
              province,
              postalCode,
              phone,
            }),
          );
        } catch {
          // Ignore
        }
      }

      const gtmItems: CheckoutItem[] = items.map((it) => ({
        item_id: it.slug,
        item_name: it.title,
        item_variant: `${it.color} / ${it.size}`,
        price: it.price,
        quantity: it.quantity,
      }));
      const shippingTier = deliveryFee === 0 ? 'Free Shipping' : 'Standard Nationwide Delivery';
      const paymentType =
        paymentMethod === 'BANK_DEPOSIT'
          ? 'Bank Deposit'
          : paymentMethod === 'JAZZCASH'
            ? 'JazzCash'
            : 'COD';
      trackShippingStep('PKR', total, shippingTier, gtmItems);
      trackPaymentStep('PKR', total, paymentType, gtmItems);

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: fullName,
          customerEmail: email,
          customerPhone: phone,
          shippingAddress,
          billingAddress: {
            ...billingAddress,
            name: billFullName,
            phone: billingSame ? phone : billPhone || phone,
          },
          newsletter: newsOffers || whatsappOffers,
          notes,
          paymentMethod,
          receiptUrl,
          receiptWhatsapp: receiptWhatsapp.trim() || phone.trim(),
          receiptName: receiptFullName.trim() || fullName,
          receiptEmail: receiptEmail.trim() || email.trim(),
          items: items.map((it) => ({
            productId: it.slug,
            slug: it.slug,
            title: it.title,
            image: it.image,
            price: it.price,
            quantity: it.quantity,
            size: it.size,
            color: it.color,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete order. Please try again.');
      }

      trackPurchase(String(data.orderNumber), 'PKR', total, deliveryFee, gtmItems);

      setOrderNumber(data.orderNumber);
      setPlacedTotal(total);
      setPlaced(true);
      clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error placing order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (accountPassword.length < 8) {
      setAccountCreationError('Password must be at least 8 characters.');
      return;
    }

    setCreatingAccount(true);
    setAccountCreationError(null);

    try {
      const { authClient } = await import('@/lib/auth/client');
      const { error: signUpError } = await authClient.signUp.email({
        email,
        password: accountPassword,
        name: `${firstName} ${lastName}`.trim() || 'Valued Customer',
      });

      if (signUpError) {
        setAccountCreationError(
          signUpError.message || 'Could not create account. Please try signing in instead.',
        );
        return;
      }

      setAccountCreated(true);
      setIsLoggedIn(true);
    } catch {
      setAccountCreationError('Failed to create account. Please try again.');
    } finally {
      setCreatingAccount(false);
    }
  };

  const renderReceiptForm = (methodLabel: string) => (
    <div className={styles.receiptCard}>
      <h3 className={styles.receiptCardTitle}>Confirm Your Payment</h3>
      <p className={styles.receiptCardSub}>
        Upload your {methodLabel} payment receipt screenshot and send the slip on WhatsApp so we can verify your order quickly.
      </p>

      <div className={styles.receiptFieldGroup}>
        <div className={styles.field}>
          <label className={styles.inputLabel} htmlFor="receipt-full-name">
            Full Name
          </label>
          <input
            id="receipt-full-name"
            type="text"
            className={styles.inputField}
            placeholder="Dr. Ayesha Khan"
            value={receiptFullName || `${firstName} ${lastName}`.trim()}
            onChange={(e) => setReceiptFullName(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.inputLabel} htmlFor="receipt-email">
            Email Address
          </label>
          <input
            id="receipt-email"
            type="email"
            className={styles.inputField}
            placeholder="name@example.com"
            value={receiptEmail || email}
            onChange={(e) => setReceiptEmail(e.target.value)}
          />
        </div>

        <div className={`${styles.field} ${styles.receiptFieldFull}`}>
          <label className={styles.inputLabel} htmlFor="receipt-whatsapp">
            WhatsApp Number
          </label>
          <input
            id="receipt-whatsapp"
            type="tel"
            className={styles.inputField}
            placeholder="+92 300 1234567"
            value={receiptWhatsapp || phone}
            onChange={(e) => setReceiptWhatsapp(e.target.value)}
          />
        </div>

        <div className={`${styles.field} ${styles.receiptFieldFull}`}>
          <span className={styles.inputLabel}>Upload Payment Receipt</span>
          <input
            ref={receiptInputRef}
            id="receipt"
            type="file"
            accept="image/*,.pdf"
            className="sr-only"
            style={{ display: 'none' }}
            onChange={(e) => handleReceiptUpload(e.target.files?.[0])}
          />

          {!receiptUrl ? (
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload payment receipt"
              onClick={() => receiptInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  receiptInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setReceiptDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setReceiptDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setReceiptDragging(false);
                handleReceiptUpload(e.dataTransfer.files?.[0]);
              }}
              className={`${styles.receiptDropzone} ${receiptDragging ? styles.receiptDropzoneActive : ''}`}
            >
              <Upload size={28} style={{ color: '#052263', marginBottom: 8 }} aria-hidden="true" />
              <div style={{ fontSize: 13, color: '#475569' }}>
                <span style={{ fontWeight: 600, color: '#052263' }}>
                  {receiptUploading ? 'Uploading receipt…' : 'Upload a file'}
                </span>{' '}
                {!receiptUploading && 'or drag and drop'}
              </div>
              <p style={{ fontSize: 11, color: '#64748b', margin: '4px 0 0' }}>
                PNG, JPG, WEBP, PDF up to 5MB
              </p>
            </div>
          ) : (
            <div className={styles.receiptPreviewWrap}>
              {receiptFileType === 'application/pdf' || receiptUrl.toLowerCase().endsWith('.pdf') ? (
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 6,
                    background: '#ffffff',
                    border: '1px solid #a7f3d0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#052263',
                    flexShrink: 0,
                  }}
                >
                  <FileText size={22} />
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={receiptUrl} alt="Payment receipt preview" className={styles.receiptThumb} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#065f46' }}>
                  <CheckCircle2 size={14} />
                  <span>Receipt Uploaded</span>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: 11, color: '#047857', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {receiptFileName || 'Payment receipt'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReceiptFile(null);
                  setReceiptUrl('');
                  setReceiptFileName('');
                  setReceiptFileType('');
                  setWhatsappHint('');
                }}
                aria-label="Remove receipt"
                style={{
                  background: '#ffffff',
                  border: '1px solid #fecaca',
                  color: '#dc2626',
                  borderRadius: 6,
                  padding: '6px 8px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}

          {receiptError && (
            <p style={{ margin: '6px 0 0', fontSize: 12, color: '#dc2626', fontWeight: 600 }}>{receiptError}</p>
          )}

          {!receiptUrl && !receiptError && (
            <p style={{ margin: '8px 0 0', fontSize: 12, color: '#b45309', fontWeight: 500 }}>
              * Required: Please upload your {methodLabel} payment receipt screenshot above before submitting your order.
            </p>
          )}
        </div>
      </div>
    </div>
  );

  const checkoutBlocked =
    !placed &&
    (!settingsChecked || !authChecked || (storeSettings.requireLoginForCheckout && !isLoggedIn));

  if (checkoutBlocked) {
    return (
      <div className={styles.checkoutWrapper}>
        <header className={styles.checkoutHeader}>
          <div className={styles.headerInner}>
            <Link href="/" className={styles.logoLink} title="Navigate to Medixa Online Store">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://cdn.shopify.com/s/files/1/0632/1052/0675/files/Med-04_x320.png?v=1787402987"
                alt="Medixa Pakistan"
                className={styles.logoImg}
              />
              <span className={styles.logoText}>Medixa Checkout</span>
            </Link>
          </div>
        </header>
        <main
          style={{
            maxWidth: 460,
            margin: '60px auto',
            padding: '32px 24px',
            background: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: 14,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              background: '#eef1f8',
              color: '#052263',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            <i className="fa fa-lock" aria-hidden="true" />
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: '#111827' }}>
            {storeSettings.requireLoginForCheckout && authChecked && !isLoggedIn
              ? 'Sign in required for checkout'
              : 'Loading checkout…'}
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: 13, color: '#4b5563', lineHeight: 1.5 }}>
            {storeSettings.requireLoginForCheckout && authChecked && !isLoggedIn
              ? 'Redirecting you to sign in to your Medixa account…'
              : 'Checking checkout settings and session…'}
          </p>
          {storeSettings.requireLoginForCheckout && authChecked && !isLoggedIn && (
            <Link
              href="/auth/sign-in?redirectTo=%2Fcheckout"
              className={styles.completeOrderBtn}
              style={{ display: 'inline-flex', width: 'auto', padding: '11px 22px', textDecoration: 'none' }}
            >
              Sign In to Continue
            </Link>
          )}
        </main>
      </div>
    );
  }

  if (!placed && cartHydrated && items.length === 0) {
    return (
      <div className={styles.checkoutWrapper}>
        <header className={styles.checkoutHeader}>
          <div className={styles.headerInner}>
            <Link href="/" className={styles.logoLink} title="Navigate to Medixa Online Store">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://cdn.shopify.com/s/files/1/0632/1052/0675/files/Med-04_x320.png?v=1787402987"
                alt="Medixa Pakistan"
                className={styles.logoImg}
              />
              <span className={styles.logoText}>Medixa Checkout</span>
            </Link>
          </div>
        </header>
        <main
          style={{
            maxWidth: 460,
            margin: '60px auto',
            padding: '36px 24px',
            background: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: 14,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: '#eef1f8',
              color: '#021F61',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 22,
              marginBottom: 14,
            }}
          >
            <i className="fa fa-shopping-bag" aria-hidden="true" />
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 700, color: '#111827' }}>
            Your cart is empty
          </h2>
          <p style={{ margin: '0 0 22px', fontSize: 13, color: '#4b5563', lineHeight: 1.5 }}>
            Please add a product to your cart before proceeding to checkout.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
            <Link
              href="/shop"
              className={styles.completeOrderBtn}
              style={{ display: 'inline-flex', width: 'auto', padding: '11px 22px', textDecoration: 'none' }}
            >
              Browse Products
            </Link>
            <Link
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '11px 20px',
                borderRadius: 8,
                border: '1px solid #d1d5db',
                // color: '#374151',
                fontSize: 14,
                fontWeight: 600,
                textDecoration: 'none',
                background: '#f9fafb',
              }}
            >
              Back to Home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={styles.checkoutWrapper}>
      {/* Top Header */}
      <header className={styles.checkoutHeader}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.logoLink} title="Navigate to Medixa Online Store">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://cdn.shopify.com/s/files/1/0632/1052/0675/files/Med-04_x320.png?v=1787402987"
              alt="Medixa Pakistan"
              className={styles.logoImg}
            />
            <span className={styles.logoText}>Medixa Checkout</span>
          </Link>

          <Link href="/cart" className={styles.cartLink} title="Shopping Cart">
            <i className="fa fa-shopping-bag" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Mobile Sticky Order Summary Toggle */}
      {!placed && (
        <>
          <div
            className={styles.mobileSummaryBar}
            onClick={() => setMobileSummaryOpen(!mobileSummaryOpen)}
            role="button"
            tabIndex={0}
            aria-expanded={mobileSummaryOpen}
          >
            <div className={styles.mobileSummaryInner}>
              <span className={styles.mobileToggleText}>
                <i className="fa fa-shopping-cart" aria-hidden="true" />
                <span>{mobileSummaryOpen ? 'Hide order summary' : 'Show order summary'}</span>
                <i className={`fa fa-chevron-${mobileSummaryOpen ? 'up' : 'down'}`} style={{ fontSize: 11 }} />
              </span>
              <span className={styles.mobileTotalAmount}>Rs {total.toLocaleString('en-PK')}</span>
            </div>
          </div>

          {mobileSummaryOpen && (
            <div className={styles.mobileSummaryContent}>
              <div className={styles.itemList}>
                {items.map((it) => (
                  <div key={it.id} className={styles.itemRow}>
                    <div className={styles.itemMedia}>
                      {it.image && (
                        <Image
                          src={it.image}
                          alt={it.title}
                          width={64}
                          height={64}
                          className={styles.itemImage}
                        />
                      )}
                      <span className={styles.itemBadge}>{it.quantity}</span>
                    </div>
                    <div className={styles.itemInfo}>
                      <h4 className={styles.itemTitle}>{it.title}</h4>
                      <p className={styles.itemVariant}>
                        {it.color} / {it.size}
                      </p>
                    </div>
                    <div className={styles.itemPrice}>
                      Rs {(it.price * it.quantity).toLocaleString('en-PK')}
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.calcRow}>
                <span>Subtotal</span>
                <span>Rs {subtotal.toLocaleString('en-PK')}</span>
              </div>
              <div className={styles.calcRow}>
                <span>Shipping</span>
                <span>{deliveryFee === 0 ? 'Free' : `Rs ${deliveryFee.toLocaleString('en-PK')}`}</span>
              </div>
              <div className={styles.calcRowTotal}>
                <span className={styles.totalLabel}>Total</span>
                <div className={styles.totalRight}>
                  <span className={styles.currencyCode}>PKR</span>
                  <span className={styles.totalAmount}>Rs {total.toLocaleString('en-PK')}</span>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Main Checkout View / Order Placed View */}
      {placed ? (
        <main className={styles.successContainer}>
          <div className={styles.successIcon}>
            <i className="fa fa-check" />
          </div>
          <h1 className={styles.successTitle}>Thank you for your order!</h1>
          {orderNumber && (
            <p className={styles.successReference}>Order Reference: {orderNumber}</p>
          )}
          <p className={styles.successText}>
            Your order has been placed successfully. A confirmation message and tracking details have
            been logged.{' '}
            {(paymentMethod === 'BANK_DEPOSIT' || paymentMethod === 'JAZZCASH') &&
              receiptUrl &&
              'Your payment receipt has been attached to your order for verification by our team.'}
          </p>

          {/* Temporarily disabled: WhatsApp slip sending option
          {(paymentMethod === 'BANK_DEPOSIT' || paymentMethod === 'JAZZCASH') && (
            <div style={{ marginBottom: 16 }}>
              <button
                type="button"
                onClick={() =>
                  handleSendWhatsAppSlip(
                    paymentMethod === 'JAZZCASH' ? 'JazzCash' : 'Bank Deposit',
                    orderNumber,
                  )
                }
                className={styles.btnWhatsappSlip}
                style={{ padding: '11px 20px', fontSize: 13 }}
              >
                <i className="fa fa-whatsapp" aria-hidden="true" />
                Send Payment Slip on WhatsApp ({storeSettings.whatsapp})
              </button>

              {whatsappHint && (
                <p style={{ margin: '8px 0 0', fontSize: 12, color: '#15803d', fontWeight: 500 }}>
                  {whatsappHint}
                </p>
              )}
            </div>
          )}
          */}

          <div className={styles.successCard}>
            <span style={{ fontSize: 14, color: '#4b5563' }}>Payment Total</span>
            <strong style={{ fontSize: 18, color: '#052263' }}>
              Rs {placedTotal.toLocaleString('en-PK')}
            </strong>
          </div>

          {/* Hybrid Post-Purchase Account Creation Card */}
          {!isLoggedIn && !accountCreated && (
            <div className={styles.accountCreationBox}>
              <div className={styles.accountCreationHeader}>
                <div className={styles.accountCreationIcon}>
                  <i className="fa fa-user-plus" aria-hidden="true" />
                </div>
                <div>
                  <h3 className={styles.accountCreationTitle}>Create an Account to Track Orders</h3>
                  <div className={styles.accountEmailBadge}>
                    <i className="fa fa-envelope" aria-hidden="true" /> {email}
                  </div>
                </div>
              </div>
              <p className={styles.accountCreationText}>
                Save your shipping details and easily track real-time fulfillment and parcel delivery for this and future orders.
              </p>
              <form onSubmit={handleCreateAccount} className={styles.accountCreationForm}>
                <input
                  type="password"
                  className={styles.accountPasswordInput}
                  placeholder="Set password (min 8 chars)"
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  minLength={8}
                  required
                />
                <button
                  type="submit"
                  disabled={creatingAccount}
                  className={styles.accountSubmitBtn}
                >
                  {creatingAccount ? 'Creating...' : 'Create Account'}
                </button>
              </form>
              {accountCreationError && (
                <div className={styles.accountErrorMsg}>{accountCreationError}</div>
              )}
            </div>
          )}

          {/* Account Created / Logged In Notification */}
          {(accountCreated || isLoggedIn) && (
            <div className={styles.accountSuccessBanner}>
              <div>
                <strong>✓ Account Active:</strong> All details & tracking for this order are saved to your customer portal.
              </div>
              <Link
                href="/account"
                className={styles.accountSubmitBtn}
                style={{ padding: '8px 14px', fontSize: 12, textDecoration: 'none' }}
              >
                Go to My Orders →
              </Link>
            </div>
          )}

          <div className={styles.successActions}>
            {orderNumber && (
              <>
                <a
                  href={`/api/orders/${encodeURIComponent(orderNumber)}/pdf`}
                  download={`Medixa-Order-${orderNumber}.pdf`}
                  className={styles.completeOrderBtn}
                  style={{ width: 'auto', padding: '12px 20px', fontSize: 14 }}
                >
                  <i className="fa fa-download" aria-hidden="true" /> Download Order PDF
                </a>

                <a
                  href={`/orders/${encodeURIComponent(orderNumber)}/invoice?print=1`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.btnSecondarySmall}
                  style={{ padding: '12px 20px', fontSize: 14 }}
                >
                  <i className="fa fa-print" aria-hidden="true" /> Print Order
                </a>

                <a
                  href={`/track-order?q=${encodeURIComponent(orderNumber)}`}
                  className={styles.btnSecondarySmall}
                  style={{ padding: '12px 20px', fontSize: 14, border: '1px solid #d1d5db', color: '#374151' }}
                >
                  Track Order Live →
                </a>
              </>
            )}
            <Link
              href="/"
              className={styles.btnSecondarySmall}
              style={{ padding: '12px 20px', fontSize: 14, border: '1px solid #d1d5db', color: '#374151' }}
            >
              Continue Shopping
            </Link>
          </div>
        </main>
      ) : (
        <form onSubmit={handleSubmitOrder} className={styles.layoutGrid} noValidate>
          <div
            className={`${styles.mobileDrawerBackdrop} ${activeMobileDrawer ? styles.mobileDrawerBackdropOpen : ''
              }`}
            onClick={() => setActiveMobileDrawer(null)}
            aria-hidden="true"
          />

          {/* Left Form Column */}
          <div className={styles.formColumn}>
            {/* Section 1: Contact */}
            <section className={styles.section} aria-label="Contact">
              <div className={styles.sectionHeader}>
                {/* <h2 className={styles.sectionTitle}>Contact</h2> */}
                {/* <Link href="/login" className={styles.signinLink}>
                  Sign in
                </Link> */}
              </div>

              {/* <div className={styles.field}>
                <label className={styles.inputLabel} htmlFor="contact-email">
                  Email <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  id="contact-email"
                  type="email"
                  className={styles.inputField}
                  required
                  placeholder="Email address (required for order tracking)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>

              <label className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  className={styles.checkboxInput}
                  checked={newsOffers}
                  onChange={(e) => setNewsOffers(e.target.checked)}
                />
                <span className={styles.checkboxLabel}>Email me with news and offers</span>
              </label> */}
            </section>

            {/* Section 2: Delivery */}
            <section className={styles.section} aria-label="Delivery And Personal Details">
              <button
                type="button"
                className={styles.mobileAccordionBar}
                onClick={() => setActiveMobileDrawer('delivery')}
                aria-expanded={activeMobileDrawer === 'delivery'}
              >
                <div className={styles.mobileAccordionLeft}>
                  <span className={styles.mobileAccordionBadge}>1</span>
                  <div style={{ minWidth: 0 }}>
                    <div className={styles.mobileAccordionTitle}>Delivery &amp; Shipping</div>
                    <p className={styles.mobileAccordionMeta}>
                      {firstName
                        ? `${firstName}${city ? ` · ${city}, ${province}` : ''}`
                        : 'Tap pencil to enter shipping details'}
                    </p>
                  </div>
                </div>
                <span className={styles.mobilePencilBtn} aria-hidden="true">
                  <Pencil size={15} />
                </span>
              </button>

              <div className={styles.desktopSectionHead}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>Delivery And Personal Details</h2>
                </div>
              </div>

              <div
                className={`${styles.mobileAccordionBody} ${activeMobileDrawer === 'delivery' ? styles.mobileDrawerBodyOpen : ''
                  }`}
              >
                <div className={styles.mobileDrawerHeader}>
                  <div className={styles.mobileDrawerHandle} />
                  <div className={styles.mobileDrawerHeaderRow}>
                    <h3 className={styles.mobileDrawerHeading}>Delivery &amp; Shipping</h3>
                    <button
                      type="button"
                      onClick={() => setActiveMobileDrawer(null)}
                      className={styles.mobileDrawerCloseBtn}
                      aria-label="Close delivery drawer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                <div className={styles.mobileDrawerScrollContent}>
                  <div className={styles.fieldGrid}>
                    {/* Country/Region */}
                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label className={styles.inputLabel} htmlFor="shipping-country">
                        Country/Region
                      </label>
                      <select
                        id="shipping-country"
                        name="countryCode"
                        className={styles.selectField}
                        defaultValue="PK"
                      >
                        <option value="PK">Pakistan</option>
                      </select>
                    </div>

                    {/* First Name & Last Name */}
                    <div className={styles.field}>
                      <label className={styles.inputLabel} htmlFor="first-name">
                        First name <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        id="first-name"
                        type="text"
                        className={styles.inputField}
                        required
                        placeholder="First name"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        autoComplete="given-name"
                      />
                    </div>

                    <div className={styles.field}>
                      <label className={styles.inputLabel} htmlFor="last-name">
                        Last name <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        id="last-name"
                        type="text"
                        className={styles.inputField}
                        required
                        placeholder="Last name"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        autoComplete="family-name"
                      />
                    </div>

                    <div className={styles.field}>
                      <label className={styles.inputLabel} htmlFor="contact-email">
                        Email <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        className={styles.inputField}
                        required
                        placeholder="Email address (required for order tracking)"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                      />
                    </div>
                    <label className={styles.checkboxRow}>
                      <input
                        type="checkbox"
                        className={styles.checkboxInput}
                        checked={newsOffers}
                        onChange={(e) => setNewsOffers(e.target.checked)}
                      />
                      <span className={styles.checkboxLabel}>Email me with news and offers</span>
                    </label>


                    {/* Street Address */}
                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label className={styles.inputLabel} htmlFor="shipping-address1">
                        Address <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        id="shipping-address1"
                        type="text"
                        className={styles.inputField}
                        required
                        placeholder="Address (House number, street, area)"
                        value={address1}
                        onChange={(e) => setAddress1(e.target.value)}
                        autoComplete="street-address"
                      />
                    </div>

                    {/* Apartment, Suite (optional) */}
                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label className={styles.inputLabel} htmlFor="shipping-address2">
                        Apartment, suite, etc. (optional)
                      </label>
                      <input
                        id="shipping-address2"
                        type="text"
                        className={styles.inputField}
                        placeholder="Apartment, suite, unit, etc."
                        value={address2}
                        onChange={(e) => setAddress2(e.target.value)}
                      />
                    </div>

                    {/* City & Postal Code */}
                    <div className={styles.field}>
                      <label className={styles.inputLabel} htmlFor="shipping-city">
                        City <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        id="shipping-city"
                        type="text"
                        className={styles.inputField}
                        required
                        placeholder="City (e.g. Lahore, Karachi, Islamabad)"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        autoComplete="address-level2"
                      />
                    </div>

                    <div className={styles.field}>
                      <label className={styles.inputLabel} htmlFor="shipping-postalCode">
                        Postal code (optional)
                      </label>
                      <input
                        id="shipping-postalCode"
                        type="text"
                        className={styles.inputField}
                        placeholder="Postal code"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        autoComplete="postal-code"
                      />
                    </div>

                    {/* Province */}
                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label className={styles.inputLabel}>Province <span style={{ color: '#dc2626' }}>*</span></label>
                      <select
                        className={styles.selectField}
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                        required
                      >
                        {PAKISTAN_PROVINCES.map((prov) => (
                          <option key={prov} value={prov}>
                            {prov}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Phone */}
                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <label className={styles.inputLabel} htmlFor="shipping-phone">
                        Phone <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        id="shipping-phone"
                        type="tel"
                        className={styles.inputField}
                        required
                        placeholder="03XX XXXXXXX"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        autoComplete="tel"
                      />
                      <span className={styles.fieldHelper}>In case we need to contact you about your order</span>
                    </div>
                  </div>

                  {/* Delivery Checkboxes */}
                  <label className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      className={styles.checkboxInput}
                      checked={saveInfo}
                      onChange={(e) => setSaveInfo(e.target.checked)}
                    />
                    <span className={styles.checkboxLabel}>Save this information for next time</span>
                  </label>

                  <label className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      className={styles.checkboxInput}
                      checked={whatsappOffers}
                      onChange={(e) => setWhatsappOffers(e.target.checked)}
                    />
                    <span className={styles.checkboxLabel}>Message me on WhatsApp with news and offers</span>
                  </label>

                  {/* Shipping Method (inside Delivery) */}
                  <div style={{ marginTop: 20 }}>
                    <h3 className={styles.sectionTitle} style={{ fontSize: 15, marginBottom: 10 }}>
                      Shipping method
                    </h3>
                    <div className={styles.shippingBox}>
                      <div className={styles.shippingOption}>
                        <div className={styles.shippingRadioGroup}>
                          <input type="radio" checked readOnly className={styles.paymentRadio} />
                          <div>
                            <div className={styles.shippingTitle}>
                              {qualifiesForFreeShipping || standardDeliveryFee === 0
                                ? 'Free Shipping'
                                : 'Standard Nationwide Delivery'}
                            </div>
                            <div className={styles.shippingSub}>
                              Dispatched via TCS / PostEx ({storeSettings.estimatedDeliveryDays})
                            </div>
                            {standardDeliveryFee > 0 && freeShippingThreshold > 0 && !qualifiesForFreeShipping && (
                              <div
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: '#15803d',
                                  marginTop: 3,
                                }}
                              >
                                Free shipping on orders over Rs {freeShippingThreshold.toLocaleString('en-PK')}
                              </div>
                            )}
                          </div>
                        </div>
                        <span className={styles.shippingPrice}>
                          {qualifiesForFreeShipping || standardDeliveryFee === 0
                            ? 'Free'
                            : `Rs ${standardDeliveryFee.toLocaleString('en-PK')}`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.mobileDrawerFooter}>
                  <button
                    type="button"
                    onClick={() => setActiveMobileDrawer(null)}
                    className={styles.mobileDrawerDoneBtn}
                  >
                    Save &amp; Continue
                  </button>
                </div>
              </div>
            </section>

            {/* Section 4: Payment */}
            <section className={styles.section} aria-label="Payment">
              <button
                type="button"
                className={styles.mobileAccordionBar}
                onClick={() => setActiveMobileDrawer('payment')}
                aria-expanded={activeMobileDrawer === 'payment'}
              >
                <div className={styles.mobileAccordionLeft}>
                  <span className={styles.mobileAccordionBadge}>2</span>
                  <div style={{ minWidth: 0 }}>
                    <div className={styles.mobileAccordionTitle}>Payment</div>
                    <p className={styles.mobileAccordionMeta}>
                      {paymentMethod === 'BANK_DEPOSIT'
                        ? `Bank Account${receiptUrl ? ' · Receipt uploaded' : ' · Tap pencil to upload receipt'}`
                        : paymentMethod === 'JAZZCASH'
                          ? `JazzCash${receiptUrl ? ' · Receipt uploaded' : ' · Tap pencil to upload receipt'}`
                          : 'Cash on Delivery (COD)'}
                    </p>
                  </div>
                </div>
                <span className={styles.mobilePencilBtn} aria-hidden="true">
                  <Pencil size={15} />
                </span>
              </button>

              <div className={styles.desktopSectionHead}>
                <h2 className={styles.sectionTitle}>Payment</h2>
                <p className={styles.sectionSubtitle}>All transactions are secure and encrypted.</p>
              </div>

              <div
                className={`${styles.mobileAccordionBody} ${activeMobileDrawer === 'payment' ? styles.mobileDrawerBodyOpen : ''
                  }`}
              >
                <div className={styles.mobileDrawerHeader}>
                  <div className={styles.mobileDrawerHandle} />
                  <div className={styles.mobileDrawerHeaderRow}>
                    <h3 className={styles.mobileDrawerHeading}>Payment Method</h3>
                    <button
                      type="button"
                      onClick={() => setActiveMobileDrawer(null)}
                      className={styles.mobileDrawerCloseBtn}
                      aria-label="Close payment drawer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                <div className={styles.mobileDrawerScrollContent}>
                  <div className={styles.paymentContainer}>
                    {/* 1. Bank Deposit (Dynamic Admin Credentials + Receipt Form) */}
                    {storeSettings.bankEnabled && (
                      <div className={styles.paymentItem}>
                        <div
                          className={`${styles.paymentHeader} ${paymentMethod === 'BANK_DEPOSIT' ? styles.paymentHeaderSelected : ''}`}
                          onClick={() => setPaymentMethod('BANK_DEPOSIT')}
                        >
                          <div className={styles.paymentLabelWrap}>
                            <input
                              type="radio"
                              id="pay-bank"
                              name="paymentMethod"
                              value="BANK_DEPOSIT"
                              checked={paymentMethod === 'BANK_DEPOSIT'}
                              onChange={() => setPaymentMethod('BANK_DEPOSIT')}
                              className={styles.paymentRadio}
                            />
                            <label htmlFor="pay-bank" className={styles.paymentLabelText}>
                              Bank Account (Bank Deposit)
                            </label>
                          </div>
                          <div className={styles.paymentIcons}>
                            <i className="fa fa-university" aria-hidden="true" />
                          </div>
                        </div>

                        {paymentMethod === 'BANK_DEPOSIT' && (
                          <div className={styles.paymentCollapse}>
                            <div className={styles.bankNoticeCard}>
                              <div style={{ fontWeight: 700, color: '#052263', marginBottom: 10 }}>
                                Bank Account Information:
                              </div>
                              <div className={styles.bankRow}>
                                <span className={styles.bankLabel}>Account Title:</span>
                                <span className={styles.bankValue}>{storeSettings.bankAccountTitle}</span>
                              </div>
                              <div className={styles.bankRow}>
                                <span className={styles.bankLabel}>Bank:</span>
                                <span className={styles.bankValue}>{storeSettings.bankName}</span>
                              </div>
                              <div className={styles.bankRow}>
                                <span className={styles.bankLabel}>IBAN / Account #:</span>
                                <span className={styles.bankValue}>{storeSettings.bankIban}</span>
                              </div>

                              <p className={styles.bankNoticeText}>
                                {storeSettings.bankNote}
                                <br />
                                WhatsApp: <strong style={{ color: '#052263' }}>{storeSettings.whatsapp}</strong>
                              </p>

                              <div className={styles.bankActionButtons}>
                                <button
                                  type="button"
                                  onClick={handleCopyBank}
                                  className={styles.btnSecondarySmall}
                                >
                                  <i className="fa fa-clone" aria-hidden="true" />
                                  {copiedBank ? 'Details Copied!' : 'Copy Bank Details'}
                                </button>
                              </div>
                            </div>

                            {renderReceiptForm('Bank Deposit')}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 2. Cash on Delivery (COD) */}
                    {storeSettings.codEnabled && (
                      <div className={styles.paymentItem}>
                        <div
                          className={`${styles.paymentHeader} ${paymentMethod === 'COD' ? styles.paymentHeaderSelected : ''}`}
                          onClick={() => setPaymentMethod('COD')}
                        >
                          <div className={styles.paymentLabelWrap}>
                            <input
                              type="radio"
                              id="pay-cod"
                              name="paymentMethod"
                              value="COD"
                              checked={paymentMethod === 'COD'}
                              onChange={() => setPaymentMethod('COD')}
                              className={styles.paymentRadio}
                            />
                            <label htmlFor="pay-cod" className={styles.paymentLabelText}>
                              Cash on Delivery (COD)
                            </label>
                          </div>
                          <div className={styles.paymentIcons}>
                            <i className="fa fa-money" aria-hidden="true" />
                          </div>
                        </div>

                        {paymentMethod === 'COD' && (
                          <div className={styles.paymentCollapse}>
                            <p style={{ margin: 0 }}>{storeSettings.codNote}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* 3. JazzCash (Dynamic Admin Credentials + Receipt Form) */}
                    {storeSettings.jazzcashEnabled && (
                      <div className={styles.paymentItem}>
                        <div
                          className={`${styles.paymentHeader} ${paymentMethod === 'JAZZCASH' ? styles.paymentHeaderSelected : ''}`}
                          onClick={() => setPaymentMethod('JAZZCASH')}
                        >
                          <div className={styles.paymentLabelWrap}>
                            <input
                              type="radio"
                              id="pay-jazzcash"
                              name="paymentMethod"
                              value="JAZZCASH"
                              checked={paymentMethod === 'JAZZCASH'}
                              onChange={() => setPaymentMethod('JAZZCASH')}
                              className={styles.paymentRadio}
                            />
                            <label htmlFor="pay-jazzcash" className={styles.paymentLabelText}>
                              JazzCash
                            </label>
                          </div>
                          <div className={styles.paymentIcons}>
                            <i className="fa fa-mobile" style={{ fontSize: 18 }} aria-hidden="true" />
                          </div>
                        </div>

                        {paymentMethod === 'JAZZCASH' && (
                          <div className={styles.paymentCollapse}>
                            <div className={styles.bankNoticeCard}>
                              <div style={{ fontWeight: 700, color: '#052263', marginBottom: 10 }}>
                                JazzCash Account Information:
                              </div>
                              <div className={styles.bankRow}>
                                <span className={styles.bankLabel}>Account Title:</span>
                                <span className={styles.bankValue}>{storeSettings.jazzcashAccountTitle}</span>
                              </div>
                              <div className={styles.bankRow}>
                                <span className={styles.bankLabel}>JazzCash Number / IBAN:</span>
                                <span className={styles.bankValue}>{storeSettings.jazzcashAccountNumber}</span>
                              </div>

                              <p className={styles.bankNoticeText}>
                                {storeSettings.jazzcashNote}
                                <br />
                                WhatsApp: <strong style={{ color: '#052263' }}>{storeSettings.whatsapp}</strong>
                              </p>

                              <div className={styles.bankActionButtons}>
                                <button
                                  type="button"
                                  onClick={handleCopyJazzCash}
                                  className={styles.btnSecondarySmall}
                                >
                                  <i className="fa fa-clone" aria-hidden="true" />
                                  {copiedJazzCash ? 'Details Copied!' : 'Copy JazzCash Details'}
                                </button>
                              </div>
                            </div>

                            {renderReceiptForm('JazzCash')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className={styles.mobileDrawerFooter}>
                  <button
                    type="button"
                    onClick={() => setActiveMobileDrawer(null)}
                    className={styles.mobileDrawerDoneBtn}
                  >
                    Done
                  </button>
                </div>
              </div>
            </section>

            {/* Section 5: Billing Address */}
            <section className={styles.section} aria-label="Billing address">
              <button
                type="button"
                className={styles.mobileAccordionBar}
                onClick={() => setActiveMobileDrawer('billing')}
                aria-expanded={activeMobileDrawer === 'billing'}
              >
                <div className={styles.mobileAccordionLeft}>
                  <span className={styles.mobileAccordionBadge}>3</span>
                  <div style={{ minWidth: 0 }}>
                    <div className={styles.mobileAccordionTitle}>Billing address</div>
                    <p className={styles.mobileAccordionMeta}>
                      {billingSame ? 'Same as shipping address' : billCity || 'Custom billing address'}
                    </p>
                  </div>
                </div>
                <span className={styles.mobilePencilBtn} aria-hidden="true">
                  <Pencil size={15} />
                </span>
              </button>

              <div className={styles.desktopSectionHead}>
                <h2 className={styles.sectionTitle} style={{ marginBottom: 14 }}>
                  Billing address
                </h2>
              </div>

              <div
                className={`${styles.mobileAccordionBody} ${activeMobileDrawer === 'billing' ? styles.mobileDrawerBodyOpen : ''
                  }`}
              >
                <div className={styles.mobileDrawerHeader}>
                  <div className={styles.mobileDrawerHandle} />
                  <div className={styles.mobileDrawerHeaderRow}>
                    <h3 className={styles.mobileDrawerHeading}>Billing Address</h3>
                    <button
                      type="button"
                      onClick={() => setActiveMobileDrawer(null)}
                      className={styles.mobileDrawerCloseBtn}
                      aria-label="Close billing drawer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                <div className={styles.mobileDrawerScrollContent}>
                  <div className={styles.billingGroup}>
                    <label
                      className={`${styles.billingOption} ${billingSame ? styles.billingOptionActive : ''}`}
                    >
                      <input
                        type="radio"
                        name="billingSelector"
                        checked={billingSame}
                        onChange={() => setBillingSame(true)}
                        className={styles.paymentRadio}
                      />
                      <span className={styles.paymentLabelText}>Same as shipping address</span>
                    </label>

                    <label
                      className={`${styles.billingOption} ${!billingSame ? styles.billingOptionActive : ''}`}
                    >
                      <input
                        type="radio"
                        name="billingSelector"
                        checked={!billingSame}
                        onChange={() => setBillingSame(false)}
                        className={styles.paymentRadio}
                      />
                      <span className={styles.paymentLabelText}>Use a different billing address</span>
                    </label>

                    {!billingSame && (
                      <div className={styles.billingCollapse}>
                        <div className={styles.fieldGrid}>
                          <div className={`${styles.field} ${styles.fieldFull}`}>
                            <label className={styles.inputLabel} htmlFor="billing-country">
                              Country/Region
                            </label>
                            <select
                              id="billing-country"
                              name="billingCountryCode"
                              className={styles.selectField}
                              defaultValue="PK"
                            >
                              <option value="PK">Pakistan</option>
                            </select>
                          </div>

                          <div className={styles.field}>
                            <label className={styles.inputLabel}>First name</label>
                            <input
                              type="text"
                              className={styles.inputField}
                              placeholder="First name"
                              value={billFirstName}
                              onChange={(e) => setBillFirstName(e.target.value)}
                            />
                          </div>

                          <div className={styles.field}>
                            <label className={styles.inputLabel}>Last name</label>
                            <input
                              type="text"
                              className={styles.inputField}
                              placeholder="Last name"
                              value={billLastName}
                              onChange={(e) => setBillLastName(e.target.value)}
                            />
                          </div>

                          <div className={`${styles.field} ${styles.fieldFull}`}>
                            <label className={styles.inputLabel}>Address</label>
                            <input
                              type="text"
                              className={styles.inputField}
                              placeholder="Address"
                              value={billAddress1}
                              onChange={(e) => setBillAddress1(e.target.value)}
                            />
                          </div>

                          <div className={`${styles.field} ${styles.fieldFull}`}>
                            <label className={styles.inputLabel}>Apartment, suite, etc. (optional)</label>
                            <input
                              type="text"
                              className={styles.inputField}
                              placeholder="Apartment, suite, etc."
                              value={billAddress2}
                              onChange={(e) => setBillAddress2(e.target.value)}
                            />
                          </div>

                          <div className={styles.field}>
                            <label className={styles.inputLabel}>City</label>
                            <input
                              type="text"
                              className={styles.inputField}
                              placeholder="City"
                              value={billCity}
                              onChange={(e) => setBillCity(e.target.value)}
                            />
                          </div>

                          <div className={styles.field}>
                            <label className={styles.inputLabel}>Postal code (optional)</label>
                            <input
                              type="text"
                              className={styles.inputField}
                              placeholder="Postal code"
                              value={billPostalCode}
                              onChange={(e) => setBillPostalCode(e.target.value)}
                            />
                          </div>

                          <div className={`${styles.field} ${styles.fieldFull}`}>
                            <label className={styles.inputLabel}>Province</label>
                            <select
                              className={styles.selectField}
                              value={billProvince}
                              onChange={(e) => setBillProvince(e.target.value)}
                            >
                              {PAKISTAN_PROVINCES.map((prov) => (
                                <option key={prov} value={prov}>
                                  {prov}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className={`${styles.field} ${styles.fieldFull}`}>
                            <label className={styles.inputLabel}>Phone (optional)</label>
                            <input
                              type="tel"
                              className={styles.inputField}
                              placeholder="Phone"
                              value={billPhone}
                              onChange={(e) => setBillPhone(e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className={styles.mobileDrawerFooter}>
                  <button
                    type="button"
                    onClick={() => setActiveMobileDrawer(null)}
                    className={styles.mobileDrawerDoneBtn}
                  >
                    Done
                  </button>
                </div>
              </div>
            </section>

            {/* Section 6: Additional Order Notes */}
            <section className={styles.section} aria-label="Order Notes">
              <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>
                Order Notes (Optional)
              </h2>
              <textarea
                className={styles.textareaField}
                rows={3}
                placeholder="Special instructions for hospital delivery, department, or shift timings"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </section>

            {/* Section 7: Complete Order CTA */}
            <div className={styles.completeOrderSection}>
              <button
                type="submit"
                disabled={submitting || redirectingToGateway || receiptUploading || missingReceipt}
                className={styles.completeOrderBtn}
              >
                {submitting || redirectingToGateway ? (
                  <>
                    <i className="fa fa-spinner fa-spin" aria-hidden="true" />
                    <span>
                      {redirectingToGateway ? 'Redirecting to JazzCash…' : 'Processing order…'}
                    </span>
                  </>
                ) : missingReceipt ? (
                  <>
                    <i className="fa fa-upload" aria-hidden="true" />
                    <span>Upload Payment Receipt Above to Complete Order</span>
                  </>
                ) : (
                  <>
                    <i className="fa fa-lock" aria-hidden="true" />
                    <span>{`Complete order · Rs ${total.toLocaleString('en-PK')}`}</span>
                  </>
                )}
              </button>

              {missingReceipt && (
                <div className={styles.errorMessage} role="alert">
                  <i className="fa fa-exclamation-circle" aria-hidden="true" />
                  <span>
                    Please upload your {paymentMethod === 'JAZZCASH' ? 'JazzCash' : 'Bank Deposit'} payment receipt screenshot above before submitting your order.
                  </span>
                </div>
              )}

              {error && (
                <div className={styles.errorMessage} role="alert">
                  <i className="fa fa-exclamation-circle" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <p className={styles.trustFootnote}>
                <i className="fa fa-shield" aria-hidden="true" />
                All transactions are secure and encrypted.
              </p>
            </div>

            {/* Footer Policies Links */}
            <footer className={styles.footerPolicies}>
              <Link href="/terms-of-service">Terms and policies</Link>
              <Link href="/privacy-policy">Privacy policy</Link>
              <Link href="/refund-policy">Refund policy</Link>
              <Link href="/shipping-policy">Shipping policy</Link>
            </footer>
          </div>

          {/* Right Summary Column (Sticky on Desktop) */}
          <aside className={styles.summaryColumn} aria-label="Order summary">
            <h2 className={styles.summaryHeader}>Order summary</h2>

            <div className={styles.itemList}>
              {items.map((it) => (
                <div key={it.id} className={styles.itemRow}>
                  <div className={styles.itemMedia}>
                    {it.image && (
                      <Image
                        src={it.image}
                        alt={it.title}
                        width={64}
                        height={64}
                        className={styles.itemImage}
                      />
                    )}
                    <span className={styles.itemBadge}>{it.quantity}</span>
                  </div>
                  <div className={styles.itemInfo}>
                    <h4 className={styles.itemTitle}>{it.title}</h4>
                    <p className={styles.itemVariant}>
                      {it.color} / {it.size}
                    </p>
                  </div>
                  <div className={styles.itemPrice}>
                    Rs {(it.price * it.quantity).toLocaleString('en-PK')}
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.calcDivider} />

            <div className={styles.calcRow}>
              <span>Subtotal</span>
              <span>Rs {subtotal.toLocaleString('en-PK')}</span>
            </div>

            <div className={styles.calcRow}>
              <span>Shipping</span>
              <span style={{ fontWeight: 600, color: deliveryFee === 0 ? '#052263' : '#111827' }}>
                {deliveryFee === 0 ? 'Free' : `Rs ${deliveryFee.toLocaleString('en-PK')}`}
              </span>
            </div>

            <div className={styles.calcRowTotal}>
              <span className={styles.totalLabel}>Total</span>
              <div className={styles.totalRight}>
                <span className={styles.currencyCode}>PKR</span>
                <span className={styles.totalAmount}>Rs {total.toLocaleString('en-PK')}</span>
              </div>
            </div>
          </aside>
        </form>
      )}

      {redirectingToGateway && (
        <div className={styles.gatewayOverlay} role="status" aria-live="polite">
          <div className={styles.gatewayOverlayCard}>
            <div className={styles.gatewaySpinner} aria-hidden="true" />
            <h2 className={styles.gatewayOverlayTitle}>Taking you to JazzCash…</h2>
            <p className={styles.gatewayOverlayText}>
              Your order has been created. Complete the payment on the secure JazzCash page and
              you will be brought back to Medixa automatically.
            </p>
            <p className={styles.gatewayOverlayHint}>
              If nothing happens after a few seconds, check that your browser is not blocking
              redirects and try again.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
