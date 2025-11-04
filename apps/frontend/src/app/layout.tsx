import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://onchain-checkers.vercel.app";
const normalizedAppUrl = appUrl.endsWith("/") ? appUrl.slice(0, -1) : appUrl;
const previewImageUrl = `${normalizedAppUrl}/preview-1200x630.png`;
const iconUrl = `${normalizedAppUrl}/icon-512.png`;

export const metadata: Metadata = {
  title: "Onchain Checkers",
  description: "Skill-based real-money checkers on Base. Play for real money with USDC stakes.",
  metadataBase: new URL(normalizedAppUrl),
  manifest: "/manifest.json",
  openGraph: {
    title: "Onchain Checkers",
    description: "Skill-based real-money checkers on Base. Play for real money with USDC stakes.",
    url: normalizedAppUrl,
    siteName: "Onchain Checkers",
    images: [
      {
        url: previewImageUrl,
        width: 1200,
        height: 630,
        alt: "Onchain Checkers - Play for Real Money",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Onchain Checkers",
    description: "Skill-based real-money checkers on Base. Play for real money with USDC stakes.",
    images: [previewImageUrl],
    creator: "@onchain_checkers",
  },
  icons: {
    icon: iconUrl,
    apple: iconUrl,
  },
  other: {
    // Farcaster Mini App metadata
    "fc:miniapp": JSON.stringify({
      version: "1",
      name: "Onchain Checkers",
      iconUrl,
      homeUrl: normalizedAppUrl,
      imageUrl: previewImageUrl,
      button: {
        title: "Play Checkers",
        action: {
          type: "launch_miniapp"
        }
      }
    }),
    "fc:frame": "vNext",
    "fc:frame:image": previewImageUrl,
    "fc:frame:image:aspect_ratio": "1.91:1",
    "fc:frame:button:1": "Play Checkers",
    "fc:frame:button:1:action": "link",
    "fc:frame:button:1:target": normalizedAppUrl,
    "og:image:width": "1200",
    "og:image:height": "630",
    "og:image:type": "image/png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
