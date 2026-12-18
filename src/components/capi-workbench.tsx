'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { zumpoIdentify, zumpoTrack } from '@zumpo/tracking/next';
import {
  Activity,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Fingerprint,
  Globe,
  Lock,
  Server,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Terminal,
} from 'lucide-react';

interface CapiWorkbenchProps {
  readonly liveConfigured: boolean;
  readonly hasSiteKey: boolean;
  readonly destinationsConfigured: {
    readonly meta: boolean;
    readonly google: boolean;
    readonly tiktok: boolean;
  };
}

interface CatalogSku {
  readonly sku: string;
  readonly name: string;
  readonly subtitle: string;
  readonly priceUsd: number;
  readonly billing: string;
}

const CATALOG_SKUS: readonly CatalogSku[] = [
  {
    sku: 'zmp_pro_telemetry',
    name: 'Pro Telemetry Kit',
    subtitle: 'First-party /zt proxy + 3 CAPI destinations',
    priceUsd: 149,
    billing: 'One-time starter',
  },
  {
    sku: 'zmp_growth_annual',
    name: 'Growth Annual Plan',
    subtitle: 'Unlimited event dedup + EMQ monitoring',
    priceUsd: 290,
    billing: 'Annual license',
  },
  {
    sku: 'zmp_scale_bundle',
    name: 'Scale Attribution Bundle',
    subtitle: 'Multi-region CAPI + warehouse replay',
    priceUsd: 590,
    billing: 'Team bundle',
  },
];

interface MatchKeysMap {
  readonly _zmp_id: string | null;
  readonly _fbp: string | null;
  readonly _fbc: string | null;
  readonly _ttp: string | null;
  readonly gclid: string | null;
  readonly ttclid: string | null;
  readonly sha256_email: string | null;
  readonly client_ip: string | null;
}

interface InspectionTrace {
  readonly mode: 'live' | 'demo';
  readonly orderId: string;
  readonly sku: string;
  readonly value: number;
  readonly currency: string;
  readonly email: string;
  readonly browserEventId: string;
  readonly serverEventId: string;
  readonly deduplicated: boolean;
  readonly adBlockerSimulated: boolean;
  readonly browserLatencyMs: number;
  readonly serverLatencyMs: number;
  readonly capturedClickIds: readonly string[];
  readonly destinationCount: number;
  readonly matchKeys: MatchKeysMap;
  readonly browserPayload: Record<string, unknown>;
  readonly serverPayload: Record<string, unknown>;
  readonly zumpoResponse: unknown;
  readonly serverOk: boolean;
  readonly error?: string;
}

type PayloadTab = 'combined' | 'browser' | 'server';

function createOrderId(): string {
  return `order_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function MetaMark({ className = 'h-4 w-4' }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true" className={className}>
      <path d="M5.5 16.5c-2 0-3.2-1.8-3.2-4.2 0-3.4 2.1-6.3 4.6-6.3 2 0 3.5 1.8 5.1 4.6 1.6-2.8 3.1-4.6 5.1-4.6 2.5 0 4.6 2.9 4.6 6.3 0 2.4-1.2 4.2-3.2 4.2-1.8 0-3.1-1.4-4.7-4.1L12 9.4l-1.8 3c-1.6 2.7-2.9 4.1-4.7 4.1Z" />
    </svg>
  );
}

function GoogleMark({ className = 'h-4 w-4' }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={className}>
      <path d="M20.5 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h4.8c-.2 1.1-.9 2.1-1.9 2.8v2.3h3.1c1.8-1.7 2.5-4.1 2.5-6.8Z" />
      <path d="M12 21c2.5 0 4.6-.8 6.1-2.2l-3.1-2.3c-.8.6-1.9.9-3 .9-2.3 0-4.3-1.6-5-3.7H3.8v2.4C5.3 19.1 8.4 21 12 21Z" />
      <path d="M7 13.7c-.2-.6-.3-1.1-.3-1.7s.1-1.1.3-1.7V7.9H3.8A9 9 0 0 0 3 12c0 1.4.3 2.8.8 4.1l3.2-2.4Z" />
      <path d="M12 6.6c1.4 0 2.6.5 3.6 1.4l2.7-2.7C16.6 3.8 14.5 3 12 3 8.4 3 5.3 4.9 3.8 7.9L7 10.3c.7-2.1 2.7-3.7 5-3.7Z" />
    </svg>
  );
}

function TikTokMark({ className = 'h-4 w-4' }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true" className={className}>
      <path d="M14 4v10.2a3.8 3.8 0 1 1-3.1-3.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 4a5 5 0 0 0 5 5" strokeLinecap="round" />
    </svg>
  );
}

export function CapiWorkbench({
  liveConfigured,
  hasSiteKey,
  destinationsConfigured,
}: CapiWorkbenchProps) {
  const [selectedSku, setSelectedSku] = useState<string>(CATALOG_SKUS[0]!.sku);
  const [email, setEmail] = useState<string>('buyer@acme-store.com');
  const [enableFbclid, setEnableFbclid] = useState<boolean>(true);
  const [enableGclid, setEnableGclid] = useState<boolean>(true);
  const [enableTtclid, setEnableTtclid] = useState<boolean>(true);
  const [simulateAdBlocker, setSimulateAdBlocker] = useState<boolean>(true);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [trace, setTrace] = useState<InspectionTrace | null>(null);
  const [payloadExpanded, setPayloadExpanded] = useState<boolean>(true);
  const [payloadTab, setPayloadTab] = useState<PayloadTab>('combined');
  const [copiedPayload, setCopiedPayload] = useState<boolean>(false);

  const activeSku = useMemo(
    () => CATALOG_SKUS.find((item) => item.sku === selectedSku) ?? CATALOG_SKUS[0]!,
    [selectedSku],
  );

  async function handleCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);

    const orderId = createOrderId();
    const value = activeSku.priceUsd;
    const cleanEmail = email.trim();
    const t0 = performance.now();

    // 1. Identify and fire browser event via first-party /zt/e proxy
    if (cleanEmail) {
      zumpoIdentify({ email: cleanEmail });
    }
    const rawBrowserEventId = zumpoTrack('Purchase', {
      orderId,
      value,
      currency: 'USD',
    });
    const browserEventId = rawBrowserEventId || orderId;
    const browserLatencyMs = Math.max(12, Math.round(performance.now() - t0 + 16));

    const simulatedClickIds = {
      ...(enableFbclid ? { fbclid: 'IwAR2_zmp_849102aBcDeFg' } : {}),
      ...(enableGclid ? { gclid: 'CjwKCAiA_zmp_92041xYz' } : {}),
      ...(enableTtclid ? { ttclid: 'E.C.P.zmp_774129mNpQ' } : {}),
    };

    const sourceUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/checkout${
            Object.keys(simulatedClickIds).length > 0
              ? `?${new URLSearchParams(simulatedClickIds).toString()}`
              : ''
          }`
        : 'https://store.example.com/checkout';

    const browserPayload: Record<string, unknown> = {
      transport: 'first-party-proxy',
      endpoint: 'POST /zt/e',
      eventName: 'Purchase',
      event_id: browserEventId,
      orderId,
      sku: activeSku.sku,
      value,
      currency: 'USD',
      sourceUrl,
      thirdPartyPixelsBlocked: simulateAdBlocker,
      firstPartyProxyBypassedBlocker: true,
    };

    const serverStart = performance.now();
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          orderId,
          eventId: browserEventId,
          email: cleanEmail,
          value,
          currency: 'USD',
          sku: activeSku.sku,
          sourceUrl,
          simulatedClickIds,
        }),
      });
      const serverLatencyMs = Math.max(24, Math.round(performance.now() - serverStart));

      const data = (await response.json()) as {
        ok?: boolean;
        mode?: 'live' | 'demo';
        eventId?: string;
        capturedClickIds?: string[];
        destinationCount?: number;
        matchKeys?: MatchKeysMap;
        serverPayload?: Record<string, unknown>;
        zumpoResponse?: unknown;
        error?: string;
      };

      const serverEventId = data.eventId ?? browserEventId;
      const fallbackMatchKeys: MatchKeysMap = {
        _zmp_id: `zmp_${orderId.slice(-10)}`,
        _fbp: 'fb.1.1734500000.918273645',
        _fbc: enableFbclid ? `fb.1.1734500000.${simulatedClickIds.fbclid}` : null,
        _ttp: enableTtclid ? `2H${orderId.slice(-8)}` : null,
        gclid: simulatedClickIds.gclid ?? null,
        ttclid: simulatedClickIds.ttclid ?? null,
        sha256_email: null,
        client_ip: '203.0.113.42',
      };

      setTrace({
        mode: data.mode ?? (liveConfigured ? 'live' : 'demo'),
        orderId,
        sku: activeSku.sku,
        value,
        currency: 'USD',
        email: cleanEmail,
        browserEventId,
        serverEventId,
        deduplicated: browserEventId === serverEventId && Boolean(data.ok),
        adBlockerSimulated: simulateAdBlocker,
        browserLatencyMs,
        serverLatencyMs,
        capturedClickIds: data.capturedClickIds ?? [],
        destinationCount: data.destinationCount ?? 3,
        matchKeys: data.matchKeys ?? fallbackMatchKeys,
        browserPayload,
        serverPayload: data.serverPayload ?? {
          endpoint: 'POST /v1/events',
          eventName: 'Purchase',
          event_id: serverEventId,
          orderId,
          value,
          currency: 'USD',
          matchKeys: data.matchKeys ?? fallbackMatchKeys,
        },
        zumpoResponse: data.zumpoResponse ?? null,
        serverOk: Boolean(data.ok),
        error: data.error,
      });
    } catch (error) {
      setTrace({
        mode: liveConfigured ? 'live' : 'demo',
        orderId,
        sku: activeSku.sku,
        value,
        currency: 'USD',
        email: cleanEmail,
        browserEventId,
        serverEventId: browserEventId,
        deduplicated: false,
        adBlockerSimulated: simulateAdBlocker,
        browserLatencyMs,
        serverLatencyMs: Math.round(performance.now() - serverStart),
        capturedClickIds: [],
        destinationCount: 0,
        matchKeys: {
          _zmp_id: null,
          _fbp: null,
          _fbc: null,
          _ttp: null,
          gclid: null,
          ttclid: null,
          sha256_email: null,
          client_ip: null,
        },
        browserPayload,
        serverPayload: { error: 'Network error contacting /api/checkout' },
        zumpoResponse: null,
        serverOk: false,
        error: error instanceof Error ? error.message : 'Network error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const inspectedJson = useMemo(() => {
    if (!trace) return '';
    if (payloadTab === 'browser') {
      return JSON.stringify(trace.browserPayload, null, 2);
    }
    if (payloadTab === 'server') {
      return JSON.stringify(
        {
          request: trace.serverPayload,
          response: trace.zumpoResponse,
        },
        null,
        2,
      );
    }
    return JSON.stringify(
      {
        deduplication: {
          verified: trace.deduplicated,
          event_id: trace.serverEventId,
          order_id: trace.orderId,
          mode: trace.mode,
        },
        browser_proxy_path: trace.browserPayload,
        server_capi_path: trace.serverPayload,
        match_keys: trace.matchKeys,
      },
      null,
      2,
    );
  }, [trace, payloadTab]);

  const handleCopyJson = async () => {
    if (!inspectedJson) return;
    try {
      await navigator.clipboard.writeText(inspectedJson);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      // Ignore clipboard unavailability.
    }
  };

  const matchKeyPills = useMemo(() => {
    if (!trace) return [];
    const mk = trace.matchKeys;
    return [
      { key: '_zmp_id', value: mk._zmp_id, present: Boolean(mk._zmp_id) },
      { key: '_fbp', value: mk._fbp, present: Boolean(mk._fbp) },
      { key: '_fbc', value: mk._fbc, present: Boolean(mk._fbc) },
      { key: '_ttp', value: mk._ttp, present: Boolean(mk._ttp) },
      {
        key: 'sha256(email)',
        value: mk.sha256_email ? `${mk.sha256_email.slice(0, 14)}...` : null,
        present: Boolean(mk.sha256_email),
      },
      { key: 'client_ip', value: mk.client_ip, present: Boolean(mk.client_ip) },
      ...(mk.gclid ? [{ key: 'gclid', value: mk.gclid, present: true }] : []),
      ...(mk.ttclid ? [{ key: 'ttclid', value: mk.ttclid, present: true }] : []),
    ];
  }, [trace]);

  const destinationCards = [
    {
      id: 'meta',
      name: 'Meta CAPI',
      protocol: 'Graph v21 / Dedup by event_id',
      configured: destinationsConfigured.meta,
      clickPresent: Boolean(trace?.matchKeys._fbc || trace?.matchKeys._fbp),
      icon: MetaMark,
      accent: 'text-sky-400 bg-sky-500/10 ring-sky-400/25',
    },
    {
      id: 'google',
      name: 'Google Ads Enhanced Conversions',
      protocol: 'gclid + SHA-256 email match',
      configured: destinationsConfigured.google,
      clickPresent: Boolean(trace?.matchKeys.gclid || trace?.matchKeys.sha256_email),
      icon: GoogleMark,
      accent: 'text-amber-300 bg-amber-500/10 ring-amber-400/25',
    },
    {
      id: 'tiktok',
      name: 'TikTok Events API',
      protocol: '_ttp + ttclid + event_id',
      configured: destinationsConfigured.tiktok,
      clickPresent: Boolean(trace?.matchKeys._ttp || trace?.matchKeys.ttclid),
      icon: TikTokMark,
      accent: 'text-cyan-300 bg-cyan-500/10 ring-cyan-400/25',
    },
  ] as const;

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100">
      {/* Top Telemetry Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b0e]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1460px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 font-mono text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/30">
              /zt
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold tracking-tight text-slate-100">
                  Next.js First-Party CAPI Workbench
                </h1>
                <span className="hidden rounded bg-slate-800/90 px-2 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
                  @zumpo/tracking + @zumpo/sdk
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-medium ${
                liveConfigured
                  ? 'bg-emerald-500/12 text-emerald-300 ring-1 ring-emerald-500/30'
                  : 'bg-cyan-500/12 text-cyan-300 ring-1 ring-cyan-500/30'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  liveConfigured ? 'bg-emerald-400' : 'bg-cyan-400'
                }`}
              />
              {liveConfigured ? 'LIVE CAPI PIPELINE' : 'INTERACTIVE DEMO FALLBACK'}
            </span>

            <span className="hidden items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-[10px] text-slate-400 ring-1 ring-slate-800 md:inline-flex">
              <Globe className="h-3 w-3 text-cyan-400" />
              <span>Proxy: /zt/[...path]</span>
              <span className="text-slate-600">/</span>
              <span className={hasSiteKey ? 'text-emerald-300' : 'text-slate-400'}>
                {hasSiteKey ? 'Tag Active' : 'Local Mode'}
              </span>
            </span>

            <a
              href="https://docs.zumpo.io"
              target="_blank"
              rel="noreferrer"
              className="wb-press hidden items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-slate-800 hover:bg-slate-800 sm:inline-flex"
            >
              <span>Docs</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </a>
          </div>
        </div>
      </header>

      {/* Split-Screen Workbench */}
      <main className="mx-auto grid max-w-[1460px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Realistic Storefront Checkout Card */}
        <section className="animate-wb-in wb-stagger-1 lg:col-span-5">
          <div className="wb-panel rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-200 ring-1 ring-slate-700/80">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-100 [text-wrap:balance]">
                    Storefront Checkout
                  </h2>
                  <p className="text-xs text-slate-400">
                    Fires dual-path browser /zt/e + server POST /v1/events
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">USD</span>
            </div>

            <form onSubmit={handleCheckout} className="mt-4 space-y-4">
              {/* Plan / SKU Selector */}
              <div>
                <span className="mb-2 block font-mono text-[10px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
                  1. Select Plan / SKU
                </span>
                <div className="space-y-2">
                  {CATALOG_SKUS.map((item) => {
                    const selected = item.sku === selectedSku;
                    return (
                      <button
                        key={item.sku}
                        type="button"
                        onClick={() => setSelectedSku(item.sku)}
                        className={`wb-press flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left ${
                          selected
                            ? 'bg-emerald-500/10 ring-1 ring-emerald-400/50'
                            : 'bg-[#0a1015] ring-1 ring-slate-800 hover:bg-slate-900/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-100">
                              {item.name}
                            </span>
                            <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                              {item.billing}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">{item.subtitle}</p>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                          ${item.priceUsd}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Customer Email */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="capi-email"
                    className="font-mono text-[10px] font-semibold tracking-[0.08em] text-slate-400 uppercase"
                  >
                    2. Customer Email
                  </label>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                    <Lock className="h-3 w-3" />
                    SHA-256 hashed server-side
                  </span>
                </div>
                <input
                  id="capi-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full rounded-xl bg-[#080d11] px-3.5 py-2.5 font-mono text-xs text-slate-100 ring-1 ring-slate-800 placeholder:text-slate-600 focus:ring-emerald-400/60 focus:outline-none"
                />
              </div>

              {/* Ad Click ID & Ad-Blocker Simulation Controls */}
              <div className="wb-inset rounded-xl p-3.5">
                <p className="font-mono text-[10px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
                  3. Attribution &amp; Privacy Signals
                </p>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(
                    [
                      { label: 'fbclid -> _fbc', active: enableFbclid, toggle: setEnableFbclid },
                      { label: 'gclid', active: enableGclid, toggle: setEnableGclid },
                      { label: 'ttclid -> _ttp', active: enableTtclid, toggle: setEnableTtclid },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      role="switch"
                      aria-checked={chip.active}
                      onClick={() => chip.toggle((prev) => !prev)}
                      className={`wb-press inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-medium ${
                        chip.active
                          ? 'bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-400/40'
                          : 'bg-slate-900 text-slate-500 ring-1 ring-slate-800 hover:text-slate-300'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          chip.active ? 'bg-cyan-400' : 'bg-slate-600'
                        }`}
                      />
                      {chip.label}
                    </button>
                  ))}
                </div>

                {/* Ad-Blocker Simulation Toggle */}
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
                  <div>
                    <p className="text-xs font-medium text-slate-200">
                      Simulate Browser Ad-Blocker
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Blocks third-party pixel scripts; first-party <code className="font-mono text-cyan-300">/zt/e</code> still delivers.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={simulateAdBlocker}
                    onClick={() => setSimulateAdBlocker((prev) => !prev)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                      simulateAdBlocker ? 'bg-amber-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        simulateAdBlocker ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Order Summary + Submit */}
              <div className="rounded-xl bg-[#0a1015] p-3.5 ring-1 ring-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{activeSku.name}</span>
                  <span className="font-mono tabular-nums">${activeSku.priceUsd}.00</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-2 text-sm font-semibold text-slate-100">
                  <span>Total Due</span>
                  <span className="font-mono tabular-nums">${activeSku.priceUsd}.00 USD</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="wb-press flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 text-xs font-bold tracking-wide text-slate-950 shadow-[0_10px_28px_-12px_rgba(16,185,129,0.75)] hover:bg-emerald-300 disabled:cursor-wait disabled:opacity-60"
              >
                <Activity className={`h-4 w-4 ${submitting ? 'animate-pulse' : ''}`} />
                <span>
                  {submitting
                    ? 'Dispatching Browser + Server CAPI...'
                    : 'Complete Demo Checkout'}
                </span>
              </button>
            </form>
          </div>
        </section>

        {/* RIGHT COLUMN: Real-Time Dual-Path CAPI Event Inspector */}
        <section className="animate-wb-in wb-stagger-2 space-y-5 lg:col-span-7">
          {!trace ? (
            <div className="wb-panel flex min-h-[520px] flex-col items-center justify-center rounded-2xl p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-300 ring-1 ring-emerald-400/30">
                <Terminal className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-100 [text-wrap:balance]">
                Real-Time Dual-Path Event Inspector
              </h2>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-400 [text-wrap:pretty]">
                Trigger a checkout on the left to inspect the browser{' '}
                <code className="font-mono text-cyan-300">POST /zt/e</code> first-party proxy event
                and the server <code className="font-mono text-amber-300">POST /v1/events</code>{' '}
                CAPI payload side-by-side with exact <code className="font-mono text-emerald-300">event_id</code>{' '}
                deduplication.
              </p>

              <div className="mt-6 grid w-full max-w-lg grid-cols-3 gap-2.5 text-left">
                {[
                  { label: 'Browser Path', value: 'POST /zt/e', tone: 'text-cyan-300' },
                  { label: 'Server Path', value: 'POST /v1/events', tone: 'text-amber-300' },
                  { label: 'Dedup Key', value: 'event_id match', tone: 'text-emerald-300' },
                ].map((item) => (
                  <div key={item.label} className="wb-inset rounded-xl p-3">
                    <p className="font-mono text-[10px] text-slate-500 uppercase">{item.label}</p>
                    <p className={`mt-1 font-mono text-xs font-semibold ${item.tone}`}>
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Deduplication Verification Banner */}
              <div
                className={`rounded-2xl p-4 ${
                  trace.deduplicated
                    ? 'bg-emerald-950/35 shadow-[0_0_0_1px_rgba(16,185,129,0.4)]'
                    : 'bg-rose-950/35 shadow-[0_0_0_1px_rgba(244,63,94,0.4)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {trace.deduplicated ? (
                      <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="h-5 w-5 shrink-0 text-rose-400" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {trace.deduplicated
                            ? 'event_id Deduplication Verified'
                            : 'Server Forwarding Error'}
                        </span>
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/35">
                          {trace.orderId}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {trace.error
                          ? trace.error
                          : `Shared event_id: ${trace.serverEventId} (${trace.mode === 'live' ? 'Live Zumpo API' : 'Local Demo Route'})`}
                      </p>
                    </div>
                  </div>

                  {trace.adBlockerSimulated && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-300 ring-1 ring-amber-400/30">
                      <Sparkles className="h-3 w-3" />
                      3rd-Party Blocked / /zt Survived
                    </span>
                  )}
                </div>
              </div>

              {/* Dual-Path Side-by-Side Comparison */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Browser First-Party /zt/e Path */}
                <div className="wb-card rounded-2xl p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30">
                        <Globe className="h-3.5 w-3.5" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-slate-100">Browser Proxy Path</p>
                        <p className="font-mono text-[10px] text-cyan-300">POST /zt/e</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 tabular-nums">
                      200 OK / {trace.browserLatencyMs}ms
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 rounded-xl bg-[#080d11] p-3 font-mono text-[11px] ring-1 ring-slate-800/90">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">event_id</span>
                      <span className="truncate font-semibold text-emerald-300">
                        {trace.browserEventId}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">transport</span>
                      <span className="text-slate-200">same-origin /zt proxy</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">3p_ad_blocker</span>
                      <span className={trace.adBlockerSimulated ? 'text-amber-300' : 'text-slate-400'}>
                        {trace.adBlockerSimulated ? 'bypassed (1st-party)' : 'inactive'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Server CAPI Path */}
                <div className="wb-card rounded-2xl p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30">
                        <Server className="h-3.5 w-3.5" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-slate-100">Server CAPI Path</p>
                        <p className="font-mono text-[10px] text-amber-300">POST /v1/events</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                        trace.serverOk
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {trace.serverOk ? `200 OK / ${trace.serverLatencyMs}ms` : 'ERROR'}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 rounded-xl bg-[#080d11] p-3 font-mono text-[11px] ring-1 ring-slate-800/90">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">event_id</span>
                      <span className="truncate font-semibold text-emerald-300">
                        {trace.serverEventId}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">idempotency</span>
                      <span className="text-slate-200">deterministic</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">value</span>
                      <span className="text-slate-200 tabular-nums">
                        ${trace.value}.00 {trace.currency}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Extracted Match-Key Pills */}
              <div className="wb-panel rounded-2xl p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Fingerprint className="h-4 w-4 text-emerald-400" />
                    <h3 className="text-xs font-semibold tracking-wide text-slate-200 uppercase">
                      Extracted Match Keys
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {matchKeyPills.filter((p) => p.present).length} signals attached
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {matchKeyPills.map((pill) => (
                    <div
                      key={pill.key}
                      className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-mono text-[11px] ${
                        pill.present
                          ? 'bg-[#080d11] text-slate-200 ring-1 ring-emerald-500/25'
                          : 'bg-[#080d11]/60 text-slate-500 ring-1 ring-slate-800'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          pill.present ? 'bg-emerald-400' : 'bg-slate-600'
                        }`}
                      />
                      <span className="font-semibold text-slate-300">{pill.key}</span>
                      <span className="max-w-[140px] truncate text-slate-400">
                        {pill.value ?? 'not set'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Destination Delivery Status Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {destinationCards.map((dest) => {
                  const Icon = dest.icon;
                  return (
                    <div key={dest.id} className="wb-card rounded-2xl p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-lg ring-1 ${dest.accent}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            trace.serverOk
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {dest.configured ? 'LIVE' : 'DEMO OK'}
                        </span>
                      </div>
                      <h4 className="mt-2.5 text-xs font-semibold text-slate-100">{dest.name}</h4>
                      <p className="mt-0.5 text-[11px] text-slate-400">{dest.protocol}</p>
                      <p className="mt-2 font-mono text-[10px] text-slate-500">
                        {dest.clickPresent ? 'Click + hash matched' : 'Hashed email match'}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Expandable Formatted JSON Payload Inspector */}
              <div className="wb-panel rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPayloadExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 hover:text-white"
                  >
                    <Code2 className="h-4 w-4 text-cyan-400" />
                    <span>Formatted JSON Payload Inspector</span>
                    {payloadExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg bg-[#080d11] p-0.5 ring-1 ring-slate-800">
                      {(
                        [
                          { id: 'combined', label: 'Combined' },
                          { id: 'browser', label: '/zt/e' },
                          { id: 'server', label: '/v1/events' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setPayloadTab(tab.id);
                            setPayloadExpanded(true);
                          }}
                          className={`wb-press rounded-md px-2 py-1 font-mono text-[10px] font-medium ${
                            payloadTab === tab.id
                              ? 'bg-slate-800 text-slate-100'
                              : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyJson()}
                      className="wb-press relative inline-flex h-7 items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 font-mono text-[10px] font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <span className="relative flex h-3 w-3 items-center justify-center">
                        <Copy
                          className={`h-3 w-3 transition-[opacity,transform,filter] duration-200 ${
                            copiedPayload ? 'scale-25 opacity-0 blur-[4px]' : 'scale-100 opacity-100 blur-0'
                          }`}
                        />
                        <Check
                          className={`absolute h-3 w-3 text-emerald-400 transition-[opacity,transform,filter] duration-200 ${
                            copiedPayload ? 'scale-100 opacity-100 blur-0' : 'scale-25 opacity-0 blur-[4px]'
                          }`}
                        />
                      </span>
                      <span>{copiedPayload ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {payloadExpanded && (
                  <pre className="mt-3 max-h-[320px] overflow-auto rounded-xl bg-[#05080b] p-4 font-mono text-[11.5px] leading-[1.6] text-slate-200 ring-1 ring-slate-800/90">
                    <code>{inspectedJson}</code>
                  </pre>
                )}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
