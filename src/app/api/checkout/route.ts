import { createHash } from 'node:crypto';
import type { Schemas } from '@zumpo/sdk';
import { extractTrackingContext } from '@zumpo/tracking/next';
import { buildDeterministicEventId, forwardPurchaseConversion } from '@/lib/tracking';

export const dynamic = 'force-dynamic';

interface CheckoutBody {
  orderId?: string;
  eventId?: string;
  email?: string;
  value?: number;
  currency?: string;
  sourceUrl?: string;
  sku?: string;
  simulatedClickIds?: {
    fbclid?: string;
    gclid?: string;
    ttclid?: string;
  };
}

function isLiveConfigured(): boolean {
  const apiKey = process.env.ZUMPO_API_KEY?.trim() ?? '';
  const profileId = process.env.ZUMPO_PROFILE_ID?.trim() ?? '';
  return apiKey.length > 0 && apiKey !== 'sk_replace_me' && profileId.length > 0;
}

function sha256Normalized(value: string): string {
  return createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

export async function POST(request: Request) {
  let body: CheckoutBody;
  try {
    body = (await request.json()) as CheckoutBody;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const orderId = body.orderId?.trim();
  if (!orderId) {
    return Response.json({ error: 'orderId is required.' }, { status: 400 });
  }

  const value = typeof body.value === 'number' && Number.isFinite(body.value) ? body.value : 0;
  if (value <= 0) {
    return Response.json({ error: 'value must be a positive number.' }, { status: 400 });
  }

  const currency = (body.currency?.trim().toUpperCase() ||
    'USD') as NonNullable<Schemas['EventInputDto']['currency']>;
  const email = body.email?.trim() || undefined;
  const emailSha256 = email ? sha256Normalized(email) : undefined;

  const context = extractTrackingContext(request.headers, undefined, {
    pageUrl: body.sourceUrl ?? request.headers.get('referer') ?? undefined,
  });

  const fbclid = context.fbclid ?? body.simulatedClickIds?.fbclid?.trim() ?? undefined;
  const gclid = context.gclid ?? body.simulatedClickIds?.gclid?.trim() ?? undefined;
  const ttclid = context.ttclid ?? body.simulatedClickIds?.ttclid?.trim() ?? undefined;
  const fbc =
    context.fbc ??
    (fbclid ? `fb.1.${Math.floor(Date.now() / 1000)}.${fbclid}` : undefined);
  const fbp = context.fbp ?? `fb.1.${Math.floor(Date.now() / 1000)}.${Math.floor(1e9 + Math.random() * 8e9)}`;
  const ttp = context.ttp ?? (ttclid ? `2H${orderId.slice(-8)}k9p2` : undefined);
  const visitorId = context.visitorId ?? `zmp_${orderId.slice(-10)}`;
  const clientIp = context.clientIp ?? '203.0.113.42';

  const matchKeys = {
    _zmp_id: visitorId,
    _fbp: fbp,
    _fbc: fbc ?? null,
    _ttp: ttp ?? null,
    gclid: gclid ?? null,
    ttclid: ttclid ?? null,
    sha256_email: emailSha256 ?? null,
    client_ip: clientIp,
  };

  if (!isLiveConfigured()) {
    const eventId = body.eventId?.trim() || buildDeterministicEventId(orderId);
    const capturedClickIds = [
      fbp ? 'fbp' : null,
      fbc ? 'fbc' : null,
      gclid ? 'gclid' : null,
      ttp ? 'ttp' : null,
      ttclid ? 'ttclid' : null,
    ].filter((name): name is string => name !== null);

    const serverPayload = {
      endpoint: 'POST /v1/events',
      idempotencyKey: eventId,
      eventName: 'Purchase',
      eventId,
      orderId,
      value,
      currency,
      actionSource: 'web',
      sourceUrl: body.sourceUrl ?? context.pageUrl ?? 'https://store.example.com/checkout',
      user: {
        em: emailSha256,
        client_ip_address: clientIp,
        client_user_agent: context.userAgent ?? 'Next.js CAPI Workbench',
        visitorId,
        fbp,
        ...(fbc ? { fbc } : {}),
        ...(gclid ? { gclid } : {}),
        ...(ttp ? { ttp } : {}),
        ...(ttclid ? { ttclid } : {}),
      },
      properties: {
        orderId,
        ...(body.sku ? { sku: body.sku } : {}),
        deduplicationSource: 'nextjs-capi-starter',
      },
    };

    return Response.json({
      ok: true,
      mode: 'demo',
      eventId,
      orderId,
      capturedClickIds,
      destinationCount: 3,
      matchKeys,
      serverPayload,
      zumpoResponse: {
        accepted: true,
        deduplicated: true,
        mode: 'demo_fallback',
        eventId,
        destinations: [
          { platform: 'meta_capi', status: 'delivered', emqEstimate: 9.2 },
          { platform: 'google_ads', status: 'delivered', enhancedConversions: true },
          { platform: 'tiktok_events_api', status: 'delivered', matchRate: 'high' },
        ],
      },
    });
  }

  try {
    const result = await forwardPurchaseConversion(request, {
      orderId,
      eventId: body.eventId,
      email,
      value,
      currency,
      sourceUrl: body.sourceUrl,
    });

    return Response.json({
      ok: true,
      mode: 'live',
      eventId: result.eventId,
      orderId: result.orderId,
      capturedClickIds: result.capturedClickIds,
      destinationCount: result.destinationCount,
      matchKeys,
      zumpoResponse: result.response,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to forward CAPI event.';
    return Response.json({ ok: false, mode: 'live', error: message }, { status: 502 });
  }
}
