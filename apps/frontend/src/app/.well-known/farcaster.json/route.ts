import { NextResponse } from 'next/server';

export async function GET() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://onchain-checkers.vercel.app';
  
  const manifest = {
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
