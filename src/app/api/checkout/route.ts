import type { Schemas } from '@zumpo/sdk';
import { forwardPurchaseConversion } from '@/lib/tracking';

export const dynamic = 'force-dynamic';

interface CheckoutBody {
  orderId?: string;
  eventId?: string;
  email?: string;
  value?: number;
  currency?: string;
  sourceUrl?: string;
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

  try {
    const result = await forwardPurchaseConversion(request, {
      orderId,
      eventId: body.eventId,
      email: body.email?.trim() || undefined,
      value,
      currency,
      sourceUrl: body.sourceUrl,
    });

    return Response.json({
      ok: true,
      eventId: result.eventId,
      orderId: result.orderId,
      capturedClickIds: result.capturedClickIds,
      destinationCount: result.destinationCount,
      zumpoResponse: result.response,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to forward CAPI event.';
    return Response.json({ ok: false, error: message }, { status: 502 });
  }
}
