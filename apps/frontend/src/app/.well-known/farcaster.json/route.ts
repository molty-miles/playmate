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
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://playmate-dev.vercel.app';

  // Account association - CRITICAL: Get these from Farcaster dashboard's "Generate account association" button
  // This is why you're seeing "account association invalid" error!
  const accountAssociation = {
    header: process.env.FARCASTER_ACCOUNT_ASSOCIATION_HEADER || 'eyJmaWQiOjMyMzI5NSwidHlwZSI6ImN1c3RvZHkiLCJrZXkiOiIweDk4ODY0RUREZjkzMjNFZWZFQkY2NDQ0QzI0OWFhMDMzYjU2OTUwN0EifQ',
    payload: process.env.FARCASTER_ACCOUNT_ASSOCIATION_PAYLOAD || 'eyJkb21haW4iOiJwbGF5bWF0ZS1kZXYudmVyY2VsLmFwcCJ9',
    signature: process.env.FARCASTER_ACCOUNT_ASSOCIATION_SIGNATURE || 'mBcAYia3IIp3gH6qYgoUAXRk04XdcGQpFPIbcPREgIMSRv3K5TPsX5P3E+rdrGnNL914yb9keza38hOyhTzMqhs='
  };

  const manifest = {
    accountAssociation,
    miniapp: {
      version: "1",
      name: "Playmate",
      iconUrl: `${appUrl}/icon-1024.png`,
      homeUrl: appUrl,
      imageUrl: `${appUrl}/og/miniapp.png`,
      buttonTitle: "Play now",
      subtitle: "Stake, Play, Win",
      primaryCategory: "games",
      description: "Play Checkers & Chess on Base and win real money. You can also host chess and checkers tournamnets with your friends",
      splashImageUrl: `${appUrl}/splash-200.png`,
      splashBackgroundColor: "#6B4226"
    }
  };

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
