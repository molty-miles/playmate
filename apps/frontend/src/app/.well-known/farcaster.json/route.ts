import { NextResponse } from 'next/server';

export async function GET() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://onchain-checkers.vercel.app';
  
  const manifest = {
    accountAssociation: {
      header: "eyJmaWQiOjEsInR5cGUiOiJjdXN0b2R5Iiwia2V5IjoiMHgwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIn0",
      payload: "eyJkb21haW4iOiJvbmNoYWluLWNoZWNrZXJzLnZlcmNlbC5hcHAifQ",
      signature: "MHg..."
    },
    frame: {
      version: "next",
      name: "Onchain Checkers",
      iconUrl: `${appUrl}/logo.png`,
      homeUrl: appUrl,
      imageUrl: `${appUrl}/logo.png`,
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
    },
    miniApp: {
      name: "Onchain Checkers",
      version: "1.0.0",
      description: "Skill-based real-money checkers on Base",
      icon: `${appUrl}/logo.png`,
      homeUrl: appUrl
    }
  };

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
