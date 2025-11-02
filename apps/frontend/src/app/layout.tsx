import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  title: "Onchain Checkers",
  description: "Skill-based real-money checkers on Base. Play for real money with USDC stakes.",
  metadataBase: new URL(appUrl),
  manifest: "/manifest.json",
  openGraph: {
    title: "Onchain Checkers",
    description: "Skill-based real-money checkers on Base. Play for real money with USDC stakes.",
    url: appUrl,
    siteName: "Onchain Checkers",
    images: [
      {
        url: "/opengraph-image",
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
    images: ["/opengraph-image"],
    creator: "@onchain_checkers",
  },
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  other: {
    // Farcaster Mini App metadata
    "fc:miniapp": JSON.stringify({
      version: "1",
      name: "Onchain Checkers",
      iconUrl: `${appUrl}/logo.png`,
      homeUrl: appUrl,
      imageUrl: `${appUrl}/opengraph-image`,
      button: {
        title: "Play Checkers",
        action: {
          type: "launch_miniapp"
        }
      }
    }),
    "fc:frame": "vNext",
    "fc:frame:image": `${appUrl}/opengraph-image`,
    "fc:frame:image:aspect_ratio": "1.91:1",
    "fc:frame:button:1": "Play Checkers",
    "fc:frame:button:1:action": "link",
    "fc:frame:button:1:target": appUrl,
    "og:image:width": "1200",
    "og:image:height": "630",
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
