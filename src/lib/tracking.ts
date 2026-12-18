import { createHash } from 'node:crypto';
import { extractTrackingContext, generateEventId } from '@zumpo/tracking/next';
import { ZumpoClient, type Schemas, type TrackResult } from '@zumpo/sdk';

export interface PurchaseCheckoutInput {
  readonly orderId: string;
  readonly eventId?: string;
  readonly email?: string;
  readonly value: number;
  readonly currency: NonNullable<Schemas['EventInputDto']['currency']>;
  readonly sourceUrl?: string;
}

export interface PurchaseForwardResult {
  readonly eventId: string;
  readonly orderId: string;
  readonly destinationCount: number;
  readonly capturedClickIds: readonly string[];
  readonly response: TrackResult['response'];
}

/**
 * Produces a deterministic event_id from an order ID so browser pixel hits
 * and server CAPI calls always share the exact same deduplication key.
 */
export function buildDeterministicEventId(orderId: string): string {
  const normalized = orderId.trim();
  if (!normalized) return generateEventId();
  const digest = createHash('sha256').update(`purchase:${normalized}`).digest('hex').slice(0, 24);
  return `evt_${digest}`;
}

function resolveConfiguredDestinations(): Schemas['EventDestinationInputDto'][] | undefined {
  const candidates: Array<{ accountId?: string; destinationId?: string }> = [
    {
      accountId: process.env.META_CAPI_ACCOUNT_ID,
      destinationId: process.env.META_CAPI_DESTINATION_ID,
    },
    {
      accountId: process.env.GOOGLE_ADS_ACCOUNT_ID,
      destinationId: process.env.GOOGLE_ADS_DESTINATION_ID,
    },
    {
      accountId: process.env.TIKTOK_CAPI_ACCOUNT_ID,
      destinationId: process.env.TIKTOK_CAPI_DESTINATION_ID,
    },
  ];

  const resolved: Schemas['EventDestinationInputDto'][] = [];
  for (const item of candidates) {
    const accountId = item.accountId?.trim();
    const destinationId = item.destinationId?.trim();
    if (accountId && destinationId) {
      resolved.push({ accountId, destinationId });
    }
  }
  return resolved.length > 0 ? resolved : undefined;
}

let cachedClient: ZumpoClient | undefined;
function getClient(): ZumpoClient {
  cachedClient ??= new ZumpoClient();
  return cachedClient;
}

/**
 * Forwards a server-side Purchase conversion to Zumpo (`POST /v1/events`),
 * enriching the event with first-party cookies (_zmp_id, _fbp, _fbc, _ttp),
 * ad click IDs (gclid, ttclid), client IP, and User-Agent from the request.
 */
export async function forwardPurchaseConversion(
  request: Request,
  input: PurchaseCheckoutInput,
): Promise<PurchaseForwardResult> {
  const profileId = process.env.ZUMPO_PROFILE_ID?.trim();
  if (!profileId) {
    throw new Error('ZUMPO_PROFILE_ID is required to forward server-side CAPI events.');
  }

  const eventId = input.eventId?.trim() || buildDeterministicEventId(input.orderId);
  const context = extractTrackingContext(request.headers, undefined, {
    pageUrl: input.sourceUrl ?? request.headers.get('referer') ?? undefined,
  });

  // Synthesize Meta _fbc when only fbclid is present on the landing URL.
  const fbc =
    context.fbc ??
    (context.fbclid ? `fb.1.${Math.floor(Date.now() / 1000)}.${context.fbclid}` : undefined);

  const destinations = resolveConfiguredDestinations();
  const capturedClickIds = [
    context.fbp ? 'fbp' : null,
    fbc ? 'fbc' : null,
    context.gclid ? 'gclid' : null,
    context.ttp ? 'ttp' : null,
    context.ttclid ? 'ttclid' : null,
  ].filter((name): name is string => name !== null);

  const result = await getClient().track('Purchase', {
    profileId,
    eventId,
    orderId: input.orderId,
    value: input.value,
    currency: input.currency,
    actionSource: 'web',
    sourceUrl: input.sourceUrl ?? context.pageUrl,
    idempotencyKey: eventId,
    ...(destinations ? { destinations } : {}),
    user: {
      ...(input.email ? { email: input.email } : {}),
      ...(context.clientIp ? { ip: context.clientIp } : {}),
      ...(context.userAgent ? { userAgent: context.userAgent } : {}),
      ...(context.visitorId ? { visitorId: context.visitorId } : {}),
      ...(context.fbp ? { fbp: context.fbp } : {}),
      ...(fbc ? { fbc } : {}),
      ...(context.gclid ? { gclid: context.gclid } : {}),
      ...(context.ttp ? { ttp: context.ttp } : {}),
      ...(context.ttclid ? { ttclid: context.ttclid } : {}),
    },
    properties: {
      orderId: input.orderId,
      deduplicationSource: 'nextjs-capi-starter',
    },
  });

  return {
    eventId: result.eventId,
    orderId: input.orderId,
    destinationCount: destinations?.length ?? 0,
    capturedClickIds,
    response: result.response,
  };
}
