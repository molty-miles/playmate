# Farcaster Integration Fixes

This document summarizes the fixes applied to resolve Farcaster integration issues.

## Issues Fixed

### 1. 404 Error on Farcaster Manifest

**Problem:** `/.well-known/farcaster.json` was returning 404, preventing proper Farcaster miniapp integration.

**Solution:**
- Created API route at `src/app/.well-known/farcaster.json/route.ts` that dynamically serves the Farcaster manifest
- Added static manifest file at `public/.well-known/farcaster.json` as fallback
- Manifest includes:
  - `accountAssociation` for domain verification
  - `frame` configuration with launch action
  - `miniApp` metadata (name, version, description, icon, homeUrl)

**Files Created:**
- `apps/frontend/src/app/.well-known/farcaster.json/route.ts`
- `apps/frontend/public/.well-known/farcaster.json`

### 2. Deprecated @farcaster/frame-sdk

**Problem:** Build warnings about deprecated `@farcaster/frame-sdk` package.

**Solution:**
- Migrated from `@farcaster/frame-sdk` to `@farcaster/miniapp-sdk` (v0.1.10)
- Updated imports in `src/lib/farcaster.tsx`
- Updated verification script `scripts/verify-farcaster.ts`
- Updated documentation in `FARCASTER_MINIAPP_DEPLOYMENT.md`

**Files Modified:**
- `apps/frontend/package.json`
- `apps/frontend/src/lib/farcaster.tsx`
- `apps/frontend/scripts/verify-farcaster.ts`
- `FARCASTER_MINIAPP_DEPLOYMENT.md`

### 3. localStorage SSR Error

**Problem:** `ReferenceError: localStorage is not defined` during server-side rendering build process.

**Solution:**
- Added `isClient` flag to `GameStateCache` class
- Added `typeof window !== 'undefined'` checks before all localStorage access
- Made constructor, storage load, persist, clear, and cleanup functions SSR-safe
- Cache functionality is only initialized on the client side

**Files Modified:**
- `apps/frontend/src/lib/gameStateCache.ts`

### 4. Improved Embed Preview

**Problem:** Poor embed preview for Farcaster and social media.

**Solution:**
- Enhanced Open Graph metadata in `layout.tsx`:
  - Added detailed image metadata (width, height, alt text)
  - Added siteName and locale
  - Improved descriptions
  - Added Twitter creator tag
- Created dynamic OpenGraph image at `/opengraph-image` (1200x630)
- Created dynamic favicon at `/icon` (32x32)
- Created dynamic Apple icon at `/apple-icon` (180x180)
- Enhanced PWA manifest with:
  - More descriptive text
  - Categories and shortcuts
  - Proper icon purposes

**Files Created:**
- `apps/frontend/src/app/opengraph-image.tsx`
- `apps/frontend/src/app/icon.tsx`
- `apps/frontend/src/app/apple-icon.tsx`

**Files Modified:**
- `apps/frontend/src/app/layout.tsx`
- `apps/frontend/public/manifest.json`

### 5. SEO Improvements

**Solution:**
- Created `robots.txt` route handler
- Created `sitemap.xml` route handler

**Files Created:**
- `apps/frontend/src/app/robots.ts`
- `apps/frontend/src/app/sitemap.ts`

## Testing

Build completes successfully without errors:
```bash
pnpm build
# ✓ Compiled successfully
# Route (app)                              Size      First Load JS
# ├ ○ /.well-known/farcaster.json          0 B       0 B
# ├ ƒ /opengraph-image                     0 B       0 B
# ├ ○ /robots.txt                          0 B       0 B
# └ ○ /sitemap.xml                         0 B       0 B
```

## Verification Checklist

- [x] `@farcaster/miniapp-sdk` installed and imported
- [x] Farcaster manifest available at `/.well-known/farcaster.json`
- [x] No localStorage errors during SSR
- [x] Build completes without deprecation warnings
- [x] OpenGraph metadata properly configured
- [x] Dynamic OG image generated
- [x] Robots.txt and sitemap generated
- [x] PWA manifest enhanced

## Deployment Notes

When deploying to production:

1. Ensure `NEXT_PUBLIC_APP_URL` environment variable is set to your production URL
2. The Farcaster manifest will automatically use the correct domain
3. All meta tags and images will use the production URL
4. Test the manifest at: `https://your-domain.com/.well-known/farcaster.json`
5. Verify embed preview by sharing the URL in Farcaster

## References

- [Farcaster MiniApp SDK](https://github.com/farcasterxyz/miniapp-sdk)
- [Farcaster MiniApp Documentation](https://miniapps.farcaster.xyz/)
- [Next.js Metadata API](https://nextjs.org/docs/app/building-your-application/optimizing/metadata)
