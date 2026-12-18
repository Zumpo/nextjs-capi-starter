import { CapiWorkbench } from '@/components/capi-workbench';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const apiKey = process.env.ZUMPO_API_KEY?.trim() ?? '';
  const profileId = process.env.ZUMPO_PROFILE_ID?.trim() ?? '';
  const siteKey = process.env.NEXT_PUBLIC_ZUMPO_SITE_KEY?.trim() ?? '';

  const liveConfigured = apiKey.length > 0 && apiKey !== 'sk_replace_me' && profileId.length > 0;
  const destinationsConfigured = {
    meta: Boolean(
      process.env.META_CAPI_ACCOUNT_ID?.trim() && process.env.META_CAPI_DESTINATION_ID?.trim(),
    ),
    google: Boolean(
      process.env.GOOGLE_ADS_ACCOUNT_ID?.trim() && process.env.GOOGLE_ADS_DESTINATION_ID?.trim(),
    ),
    tiktok: Boolean(
      process.env.TIKTOK_CAPI_ACCOUNT_ID?.trim() && process.env.TIKTOK_CAPI_DESTINATION_ID?.trim(),
    ),
  };

  return (
    <CapiWorkbench
      liveConfigured={liveConfigured}
      hasSiteKey={siteKey.length > 0}
      destinationsConfigured={destinationsConfigured}
    />
  );
}
