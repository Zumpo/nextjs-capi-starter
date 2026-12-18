'use client';

import { useState, type FormEvent } from 'react';
import { zumpoIdentify, zumpoTrack } from '@zumpo/tracking/next';

interface CheckoutReceipt {
  readonly eventId: string;
  readonly orderId: string;
  readonly capturedClickIds: readonly string[];
  readonly serverOk: boolean;
  readonly error?: string;
}

function createOrderId(): string {
  return `ord_${Date.now().toString(36)}`;
}

export default function CheckoutDemoPage() {
  const [email, setEmail] = useState('buyer@example.com');
  const [amount, setAmount] = useState('149');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<CheckoutReceipt | null>(null);

  async function handleCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setReceipt(null);

    const orderId = createOrderId();
    const value = Number(amount) || 149;

    // 1. Identify and fire the browser tag event through the first-party /zt/e proxy.
    //    `zumpoTrack` returns the deterministic eventId shared with the server CAPI call.
    if (email.trim()) {
      zumpoIdentify({ email: email.trim() });
    }
    const eventId = zumpoTrack('Purchase', {
      orderId,
      value,
      currency: 'USD',
    });

    // 2. Send the exact same eventId to POST /api/checkout for server-side
    //    Meta CAPI, Google Ads, and TikTok deduplication.
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          orderId,
          eventId,
          email: email.trim(),
          value,
          currency: 'USD',
          sourceUrl: window.location.href,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        eventId?: string;
        capturedClickIds?: string[];
        error?: string;
      };

      setReceipt({
        eventId: data.eventId ?? eventId,
        orderId,
        capturedClickIds: data.capturedClickIds ?? [],
        serverOk: Boolean(data.ok),
        error: data.error,
      });
    } catch (error) {
      setReceipt({
        eventId,
        orderId,
        capturedClickIds: [],
        serverOk: false,
        error: error instanceof Error ? error.message : 'Network error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '56px 24px' }}>
      <p style={{ color: '#34d399', fontSize: 13, fontWeight: 600, letterSpacing: '0.06em' }}>
        ZUMPO FIRST-PARTY CAPI STARTER
      </p>
      <h1 style={{ fontSize: 34, margin: '8px 0 12px', lineHeight: 1.2 }}>
        Next.js App Router /zt Proxy + CAPI Deduplication
      </h1>
      <p style={{ color: '#a1a1aa', fontSize: 16, lineHeight: 1.6, marginBottom: 32 }}>
        Triggers a browser event through <code>/zt/e</code> and a matching server-side conversion
        via <code>/api/checkout</code> using the exact same <code>event_id</code> for Meta CAPI,
        Google Ads, and TikTok Events API.
      </p>

      <form
        onSubmit={handleCheckout}
        style={{
          display: 'grid',
          gap: 16,
          padding: 24,
          borderRadius: 12,
          border: '1px solid #27272a',
          backgroundColor: '#18181b',
        }}
      >
        <label style={{ display: 'grid', gap: 6, fontSize: 14 }}>
          Customer Email (hashed server-side by Zumpo)
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid #3f3f46',
              backgroundColor: '#09090b',
              color: '#fafafa',
            }}
          />
        </label>

        <label style={{ display: 'grid', gap: 6, fontSize: 14 }}>
          Order Value (USD)
          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid #3f3f46',
              backgroundColor: '#09090b',
              color: '#fafafa',
            }}
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          style={{
            padding: '12px 16px',
            borderRadius: 8,
            border: 'none',
            backgroundColor: '#10b981',
            color: '#052e16',
            fontWeight: 700,
            cursor: submitting ? 'wait' : 'pointer',
          }}
        >
          {submitting ? 'Forwarding Purchase Event...' : 'Complete Demo Checkout'}
        </button>
      </form>

      {receipt ? (
        <section
          style={{
            marginTop: 24,
            padding: 20,
            borderRadius: 12,
            border: '1px solid #27272a',
            backgroundColor: '#18181b',
          }}
        >
          <h2 style={{ fontSize: 16, margin: '0 0 12px' }}>Deduplication Receipt</h2>
          <pre
            style={{
              margin: 0,
              padding: 14,
              borderRadius: 8,
              backgroundColor: '#09090b',
              overflowX: 'auto',
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            {JSON.stringify(receipt, null, 2)}
          </pre>
        </section>
      ) : null}
    </main>
  );
}
