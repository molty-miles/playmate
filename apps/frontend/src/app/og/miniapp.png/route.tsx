import { ImageResponse } from 'next/og';

export const runtime = 'edge';

/**
 * Farcaster Mini App Embed Image (3:2 aspect ratio)
 * Generates 1200x800 PNG with checkers-logo.png centered
 *
 * Per Farcaster spec:
 * - Must be 3:2 aspect ratio (1200x800 recommended)
 * - Must return Content-Type: image/png
 * - Should have Cache-Control for performance
 */
export async function GET() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://onchain-checkers.vercel.app';
  const logoUrl = `${appUrl}/checkers-logo.png`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #6B4226 0%, #4a2f1a 100%)',
        }}
      >
        {/* Centered logo */}
        <img
          src={logoUrl}
          alt="Onchain Checkers"
          width="400"
          height="400"
          style={{
            borderRadius: '20px',
          }}
        />
      </div>
    ),
    {
      width: 1200,
      height: 800,
      headers: {
        'Cache-Control': 'public, immutable, no-transform, max-age=300',
      },
    }
  );
}
