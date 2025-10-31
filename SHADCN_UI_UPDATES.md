# Shadcn UI Component Updates

## Summary
This document outlines the comprehensive UI updates made to integrate shadcn UI components throughout the application, replace navigation patterns with carousels, implement avatar-based wallet representation, and update the theme color scheme.

## Changes Made

### 1. New Shadcn UI Components Added

#### a. Slider Component (`src/components/ui/slider.tsx`)
- **Purpose**: Replace FAB (Floating Action Button) in practice mode with an intuitive slider for AI difficulty selection
- **Features**:
  - Smooth drag interaction with hover effects
  - Responsive sizing (h-3 track, h-6 thumb)
  - Enhanced visual feedback (shadow, scale on hover)
  - Accessibility support (keyboard navigation, focus rings)

#### b. Carousel Component (`src/components/ui/carousel.tsx`)
- **Purpose**: Replace swipeable sections with shadcn carousel for consistent navigation
- **Features**:
  - Built on embla-carousel-react
  - Keyboard navigation (arrow keys)
  - Programmatic control via API
  - Previous/Next navigation buttons
  - Full accessibility support (ARIA roles)

#### c. Avatar Component (`src/components/ui/avatar.tsx`)
- **Purpose**: Visual representation of wallet connections and user profiles
- **Features**:
  - Image fallback support
  - Automatic loading states
  - Customizable sizes
  - Farcaster profile picture integration ready

### 2. CarouselSection Component (`src/components/CarouselSection.tsx`)

**Purpose**: Custom wrapper component that replaces SwipeableSection throughout the app

**Features**:
- Tab navigation buttons for each section
- Dot indicators showing current position
- Smooth carousel transitions
- Full height layout support
- Mobile-optimized scrolling

**Used in**:
- `Lobby.tsx` - Create match / Join by invite
- `ActiveGames.tsx` - In Progress / Waiting games
- `Dashboard.tsx` - Achievements / Recent Matches

### 3. Practice Mode UI Updates (`FreePlayLobby.tsx`)

#### Removed:
- Floating Action Button (FAB) menu
- Modal-style difficulty selection
- Practice Actions popup

#### Added:
- **Intuitive Slider**: AI difficulty selector with visual feedback
- **Color-coded backgrounds**:
  - Easy: Blue gradient (`linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)`)
  - Medium: Yellow gradient (`linear-gradient(135deg, #FBBF24 0%, #F59E0B 100%)`)
  - Hard: Red gradient (`linear-gradient(135deg, #EF4444 0%, #DC2626 100%)`)
- **Real-time feedback**: Difficulty label and description update as slider moves
- **Helper functions**:
  ```typescript
  difficultyToSliderValue(difficulty: AIDifficulty): number
  sliderValueToDifficulty(value: number): AIDifficulty
  ```

### 4. Avatar Implementation (`app/page.tsx`)

#### Desktop Navigation:
- Avatar with wallet address display
- Shows Farcaster profile picture when available
- Fallback to address initials (first 2 hex chars)
- Dropdown menu for wallet details and logout

#### Mobile Navigation:
- Compact avatar + truncated address
- Same dropdown functionality
- Responsive sizing (h-6 w-6 on mobile, h-8 w-8 on desktop)

#### Farcaster Integration (Ready):
```typescript
/**
 * Farcaster Profile Picture Integration
 * TODO: Replace null with actual Farcaster profile picture URL
 * 
 * When Farcaster authentication is implemented:
 * 1. Fetch user's Farcaster profile from backend API
 * 2. Extract profile picture URL from Farcaster user data
 * 3. Use it here: const farcasterProfilePicture = userProfile?.pfp_url
 * 
 * For non-Farcaster users, this will remain null and show the fallback avatar
 * with the address initials instead.
 */
```

### 5. Theme Color Updates (`app/globals.css`)

#### Theme 1 - "Retro" (Slate-based)
**Primary Color**: Slate-300 HSL(212.7, 26.8%, 83.9%)
**Accent Color**: Warm Orange HSL(24, 100%, 50%)

```css
--bg-primary: linear-gradient(135deg, 
  hsl(212.7, 26.8%, 40%) 0%, 
  hsl(212.7, 26.8%, 50%) 50%, 
  hsl(212.7, 26.8%, 60%) 100%
);
--btn-primary-bg: linear-gradient(135deg, 
  hsl(24, 100%, 50%) 0%, 
  hsl(24, 100%, 40%) 100%
);
```

**Design Philosophy**: Clean, professional slate gray with warm orange accents for CTAs and highlights. High contrast for readability.

#### Theme 2 - "Aqua" (Fuchsia-based)
**Primary Color**: Fuchsia-300 HSL(291.1, 93.1%, 82.9%)
**Accent Color**: Teal HSL(186, 94%, 60%)

```css
--bg-primary: linear-gradient(135deg, 
  hsl(291.1, 93.1%, 50%) 0%, 
  hsl(291.1, 93.1%, 60%) 50%, 
  hsl(291.1, 93.1%, 70%) 100%
);
--btn-primary-bg: linear-gradient(135deg, 
  hsl(186, 94%, 60%) 0%, 
  hsl(186, 94%, 50%) 100%
);
```

**Design Philosophy**: Vibrant fuchsia purple with complementary teal accents. Modern, eye-catching, maintains excellent contrast.

### 6. Component Usage Examples

#### Using the Slider (Practice Mode):
```tsx
<Slider
  value={sliderValue}
  onValueChange={handleSliderChange}
  max={100}
  step={1}
  className="w-full"
/>
```

#### Using CarouselSection:
```tsx
<CarouselSection
  sections={[
    <Section1Content key="section1" />,
    <Section2Content key="section2" />,
  ]}
  sectionLabels={["Section 1", "Section 2"]}
/>
```

#### Using Avatar:
```tsx
<Avatar className="h-8 w-8">
  <AvatarImage 
    src={farcasterProfilePicture || undefined} 
    alt={truncatedAddress} 
  />
  <AvatarFallback className="text-xs font-bold text-white">
    {avatarFallback}
  </AvatarFallback>
</Avatar>
```

## Package Dependencies Added

```json
{
  "@radix-ui/react-slider": "^latest",
  "@radix-ui/react-avatar": "^latest"
}
```

Note: `embla-carousel-react` was already installed.

## Files Modified

1. **New Files**:
   - `src/components/ui/slider.tsx`
   - `src/components/ui/carousel.tsx`
   - `src/components/ui/avatar.tsx`
   - `src/components/CarouselSection.tsx`

2. **Modified Files**:
   - `src/components/FreePlayLobby.tsx` - Slider-based difficulty selector
   - `src/components/Lobby.tsx` - CarouselSection integration
   - `src/components/ActiveGames.tsx` - CarouselSection integration
   - `src/components/Dashboard.tsx` - CarouselSection integration
   - `src/app/page.tsx` - Avatar implementation
   - `src/app/globals.css` - Theme color updates

## Testing & Validation

✅ Build successful (`pnpm build`)
✅ No TypeScript errors
✅ All components properly typed
✅ Responsive design maintained
✅ Accessibility features preserved

## Future Enhancements

1. **Farcaster Integration**: 
   - Add backend API endpoint for Farcaster profile data
   - Implement profile picture caching
   - Handle profile picture loading states

2. **Slider Enhancements**:
   - Add haptic feedback on value change (mobile)
   - Animate color transitions between difficulty levels
   - Add sound effects for difficulty changes

3. **Carousel Improvements**:
   - Add autoplay option for certain sections
   - Implement swipe gestures for desktop (mouse drag)
   - Add animation effects between slides

## Migration Guide

If you need to add CarouselSection to new pages:

1. Import the component:
```tsx
import { CarouselSection } from "@/components/CarouselSection";
```

2. Replace SwipeableSection usage:
```tsx
// Before
<SwipeableSection sections={...} sectionLabels={...} />

// After
<CarouselSection sections={...} sectionLabels={...} />
```

3. Ensure each section is wrapped in a `<div key="unique-key">` element

## Notes

- All changes maintain backwards compatibility
- No breaking changes to existing functionality
- Theme switching continues to work seamlessly
- Mobile and desktop experiences both optimized
- Clean, consistent UI across all pages
