# Farcaster MiniApp Deployment Guide

This guide explains how to deploy Onchain Checkers as a Farcaster MiniApp.

## Overview

Onchain Checkers is now configured as a Farcaster MiniApp, allowing users to play directly within the Farcaster ecosystem. The integration provides:

- Seamless Farcaster user authentication
- User profile integration (profile pictures, display names)
- Embedded gameplay within Farcaster clients
- Frame metadata for social sharing

## Prerequisites

1. A deployed instance of the app (frontend and backend)
2. A public HTTPS URL for your deployment
3. Access to Farcaster developer tools

## Configuration Steps

### 1. Environment Variables

Set the following environment variables in your production deployment:

```bash
# Your production app URL (must be HTTPS)
NEXT_PUBLIC_APP_URL=https://your-app-domain.com

# Backend API URL
NEXT_PUBLIC_API_URL=https://your-backend-domain.com

# Wallet Connect Project ID (if not already set)
NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=your_project_id

# Chain ID (Base Mainnet: 8453, Base Sepolia: 84532)
NEXT_PUBLIC_CHAIN_ID=8453
```

### 2. Deploy Your App

Deploy both the frontend and backend to your hosting provider:

**Frontend (Next.js):**
```bash
cd apps/frontend
pnpm build
pnpm start
```

Recommended hosting:
- Vercel (automatic Next.js optimization)
- Netlify
- Railway
- Self-hosted with PM2/Docker

**Backend (Express):**
```bash
cd apps/backend
pnpm build
pnpm start
```

Recommended hosting:
- Railway
- Render
- Heroku
- Self-hosted with PM2/Docker

### 3. Register Your MiniApp with Farcaster

1. Visit the Farcaster MiniApp developer portal
2. Register your app with the following details:
   - **Name:** Onchain Checkers
   - **Description:** Skill-based real-money checkers on Base
   - **URL:** https://your-app-domain.com
   - **Icon:** Upload `/public/logo.png` (241KB PNG)

3. Configure Frame metadata:
   - The app automatically includes Open Graph and Frame metadata
   - Frame image: `/logo.png`
   - Frame button: "Play Checkers"

### 4. Test Your Integration

Test your MiniApp integration:

1. **In Browser:**
   - Visit your production URL directly
   - Should work as a standalone web app

2. **In Farcaster Client:**
   - Share your app URL in a Farcaster cast
   - The frame metadata should display correctly
   - Click "Play Checkers" to open the MiniApp

3. **Profile Integration:**
   - When opened within Farcaster, user profiles should load automatically
   - Profile pictures and display names should appear in the UI

## Technical Implementation

### Farcaster SDK Integration

The app uses `@farcaster/miniapp-sdk` for Farcaster integration:

**Key Components:**
- `src/lib/farcaster.tsx` - Farcaster context provider
- `src/app/layout.tsx` - Metadata and Open Graph configuration
- `src/app/providers.tsx` - SDK initialization and auth integration
- `src/app/page.tsx` - Profile integration (avatars, display names)
- `src/app/.well-known/farcaster.json/route.ts` - Farcaster manifest endpoint

**Features:**
```typescript
// Detect Farcaster context
const { isFarcaster, user, context } = useFarcasterContext();

// Access user data
if (isFarcaster && user) {
  const profilePicture = user.pfpUrl;
  const displayName = user.displayName || user.username;
  const fid = user.fid; // Farcaster ID
}
```

### Frame Headers Configuration

The app includes proper headers for embedding:

```javascript
// next.config.js
headers: [
  {
    key: 'X-Frame-Options',
    value: 'ALLOWALL',
  },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors *",
  },
]
```

### Metadata Configuration

Open Graph and Frame metadata in `layout.tsx`:

```typescript
export const metadata: Metadata = {
  title: "Onchain Checkers",
  description: "Skill-based real-money checkers on Base",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL),
  manifest: "/manifest.json",
  openGraph: {
    title: "Onchain Checkers",
    description: "Skill-based real-money checkers on Base",
    images: ["/logo.png"],
    type: "website",
  },
  other: {
    "fc:frame": "vNext",
    "fc:frame:image": "/logo.png",
    "fc:frame:button:1": "Play Checkers",
    "fc:frame:button:1:action": "link",
    "fc:frame:button:1:target": process.env.NEXT_PUBLIC_APP_URL,
  },
};
```

## Manifest Configuration

The app includes a PWA manifest at `/public/manifest.json`:

```json
{
  "name": "Onchain Checkers",
  "short_name": "Checkers",
  "description": "Skill-based real-money checkers on Base",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#0f172a",
  "theme_color": "#3b82f6",
  "icons": [
    {
      "src": "/logo.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

## Logo Requirements

The logo (`/public/logo.png`) is used for:
- App icon in Farcaster
- Frame image for social sharing
- PWA icon
- Open Graph image

**Specifications:**
- Format: PNG
- Size: 241KB
- Dimensions: 512x512px (recommended)
- Transparent background supported

## User Authentication Flow

### Non-Farcaster Users
1. User visits the app
2. Prompted to connect wallet
3. Uses wallet address as identifier

### Farcaster Users
1. User opens app within Farcaster
2. SDK automatically detects Farcaster context
3. Retrieves user profile (FID, username, display name, profile picture)
4. User still connects wallet for blockchain transactions
5. Both Farcaster ID and wallet address sent to backend for identification

## Backend Integration

The backend receives Farcaster authentication data:

```typescript
// Socket authentication
socket.on("authenticate", (data) => {
  const { farcaster_id, wallet_address } = data;
  // farcaster_id will be the user's FID if in Farcaster context
  // otherwise falls back to wallet address
});
```

## Troubleshooting

### Frame Not Loading
- Ensure HTTPS is configured
- Check `X-Frame-Options` and CSP headers
- Verify `NEXT_PUBLIC_APP_URL` is set correctly

### Profile Picture Not Showing
- Check that user is authenticated in Farcaster
- Verify SDK initialization in browser console
- Check network requests for profile data

### Wallet Connection Issues
- Ensure WalletConnect is properly configured
- Check that the app supports Base chain
- Verify `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` is set

### SDK Initialization Errors
- Check browser console for errors
- Ensure the app is running in an iframe within Farcaster
- Verify SDK version compatibility

## Production Checklist

- [ ] Set `NEXT_PUBLIC_APP_URL` to production HTTPS URL
- [ ] Configure backend API URL
- [ ] Test wallet connections on Base Mainnet
- [ ] Verify Farcaster frame metadata loads correctly
- [ ] Test app in Farcaster client
- [ ] Verify profile pictures and display names load
- [ ] Test game creation and joining within Farcaster
- [ ] Ensure WebSocket connections work through Farcaster
- [ ] Test USDC staking and payouts
- [ ] Monitor error logs for SDK issues

## References

- [Farcaster MiniApp Documentation](https://miniapps.farcaster.xyz/)
- [Base MiniApp Quickstart](https://docs.base.org/mini-apps/quickstart/migrate-existing-apps)
- [Farcaster MiniApp SDK](https://github.com/farcasterxyz/miniapp-sdk)
- [Next.js Deployment](https://nextjs.org/docs/deployment)

## Support

For issues specific to:
- **Farcaster integration:** Check Farcaster developer Discord
- **App functionality:** Open an issue on GitHub
- **Deployment:** Consult your hosting provider's documentation
