# Next.js First-Party CAPI Starter (Meta, Google Ads & TikTok)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FZumpo%2Fnextjs-capi-starter&env=ZUMPO_API_KEY,ZUMPO_PROFILE_ID,ZUMPO_SITE_KEY,NEXT_PUBLIC_ZUMPO_SITE_KEY&envDescription=Your%20Zumpo%20API%20key%2C%20profile%20ID%2C%20and%20tracking%20site%20key&envLink=https%3A%2F%2Fdocs.zumpo.io)

Drop-in Next.js App Router template for **first-party server-side conversion tracking** and **browser + server `event_id` deduplication** across Meta Conversions API (CAPI), Google Ads Enhanced Conversions, and TikTok Events API.

Built with [`@zumpo/tracking`](https://docs.zumpo.io) and [`@zumpo/sdk`](https://docs.zumpo.io).

[Try the interactive demo](https://capi-event-lab.vercel.app/). It compares matching and mismatched event IDs locally without submitting a payment or tracking request.

## Architecture

```text
Browser (your-domain.com)
  ├── GET  /zt/z.js   ──▶ app/zt/[...path]/route.ts (@zumpo/tracking/next/proxy)
  ├── POST /zt/e      ──▶ Rewritten first-party collector (no third-party script blockers)
  │                       Strips app auth/session cookies; forwards only allowlisted ad cookies
  └── POST /api/checkout
        │  Reuses the eventId returned by the browser call to `zumpoTrack('Purchase', ...)`
        ▼
      app/api/checkout/route.ts
        ├── Extracts _zid, _fbp, _fbc, _ttp, gclid, ttclid, client IP & User-Agent
        └── Forwards server-side Purchase event via @zumpo/sdk -> Meta CAPI / Google Ads / TikTok
```

## Why This Works Better Than Browser-Only Pixels

1. **First-party `/zt` catch-all proxy (`app/zt/[...path]/route.ts`)**:
   - Serves the collector script from your own domain (`/zt/z.js`) and posts events to `/zt/e`, avoiding Safari ITP truncation and third-party tracker blockers.
   - Enforces a streaming 16 KiB payload limit, allowlists only ad/collector cookies (`_z*`, `_fbp`, `_fbc`, `_ttp`, `_gcl_*`, etc.), and signs `Zumpo-Forwarded` with HMAC-SHA256 when `ZUMPO_PROXY_SECRET` is configured.
2. **Deterministic `event_id` deduplication**:
   - The browser passes the ID returned by `zumpoTrack` to `POST /api/checkout`. If a server-only request omits it, the handler derives a stable fallback from the order ID.
   - Matching IDs help destinations that support deduplication identify repeated events.
3. **Server-side PII normalization & hashing**:
   - Raw customer email and click IDs are sent over TLS to Zumpo, which normalizes and SHA-256 hashes identifiers per destination specification.

## Quick Start

### 1. Clone and install

```bash
git clone https://github.com/Zumpo/nextjs-capi-starter.git
cd nextjs-capi-starter
npm install
cp .env.example .env.local
```

### 2. Configure environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `ZUMPO_API_KEY` | Yes | Workspace API key (`sk_...`) for server-side `POST /v1/events` |
| `ZUMPO_PROFILE_ID` | Yes | Zumpo profile ID owning your connected ad destinations |
| `ZUMPO_SITE_KEY` | Yes | Site key used by the server `/zt/[...path]` proxy route |
| `NEXT_PUBLIC_ZUMPO_SITE_KEY` | Yes | Same site key for mounting `<ZumpoTracking proxyPath="/zt" />` in `layout.tsx` |
| `ZUMPO_PROXY_SECRET` | No | Optional HMAC-SHA256 secret signing the `Zumpo-Forwarded` header |
| `META_CAPI_ACCOUNT_ID` / `META_CAPI_DESTINATION_ID` | No | Optional explicit Meta CAPI destination routing |
| `GOOGLE_ADS_ACCOUNT_ID` / `GOOGLE_ADS_DESTINATION_ID` | No | Optional explicit Google Ads destination routing |
| `TIKTOK_CAPI_ACCOUNT_ID` / `TIKTOK_CAPI_DESTINATION_ID` | No | Optional explicit TikTok Events API destination routing |

> When explicit destination variables are left blank, Zumpo automatically fans out conversions according to your workspace's active Event Forwarding Rules.

### 3. Run locally

```bash
npm run dev
```

Visit `http://localhost:3000`, click **Complete Demo Checkout**, and inspect the shared `eventId` fired from both the browser tag (`/zt/e`) and the server route (`/api/checkout`).

## Project Structure

```text
src/
├── lib/
│   └── tracking.ts               # Deterministic event_id + server-side CAPI forwarder
└── app/
    ├── layout.tsx                # Mounts <ZumpoTracking proxyPath="/zt" />
    ├── page.tsx                  # Interactive checkout deduplication demo
    ├── zt/[...path]/route.ts     # First-party /zt/z.js & /zt/e proxy
    └── api/checkout/route.ts     # Server-side conversion forwarding route
```

## License

MIT
