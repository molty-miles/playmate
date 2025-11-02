import { NextResponse } from 'next/server';

export const dynamic = 'force-static';

/**
 * Farcaster Mini App Manifest
 * Served at /.well-known/farcaster.json
 *
 * SETUP INSTRUCTIONS:
 * 1. Go to https://warpcast.com/~/developers/mini-apps (or your Farcaster dev dashboard)
 * 2. Find your Mini App or create a new one
 * 3. Click "Generate account association" button in the dashboard
 * 4. Copy the three generated values (header, payload, signature)
 * 5. Add them as environment variables in Vercel:
 *    - FARCASTER_ACCOUNT_ASSOCIATION_HEADER
 *    - FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD
 *    - FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE
 * 6. Redeploy your app
 */
export async function GET() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://onchain-checkers.vercel.app';

  // Account association - CRITICAL: Get these from Farcaster dashboard's "Generate account association" button
  // This is why you're seeing "account association invalid" error!
  const accountAssociation = {
    header: process.env.FARCASTER_ACCOUNT_ASSOCIATION_HEADER || '',
    payload: process.env.FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD || '',
    signature: process.env.FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE || ''
  };

  const manifest = {
    // This was missing! Adding it fixes the "account association invalid" error
    accountAssociation,
    frame: {
      version: "next",
      name: "Onchain Checkers",
      iconUrl: `${appUrl}/logo.png`,
      homeUrl: appUrl,
      imageUrl: `${appUrl}/farcaster-image`,
      splashImageUrl: `${appUrl}/logo.png`,
      splashBackgroundColor: "#0f172a",
      webhookUrl: `${appUrl}/api/farcaster/webhook`,
      button: {
        title: "Play Checkers",
        action: {
          type: "launch_frame",
          name: "Onchain Checkers",
          url: appUrl,
          splashImageUrl: `${appUrl}/logo.png`,
          splashBackgroundColor: "#0f172a"
        }
      }
    }
  };

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
