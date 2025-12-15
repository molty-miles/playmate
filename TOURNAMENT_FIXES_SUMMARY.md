# Tournament Display and Date Validation Fixes

## Summary
This document details the fixes implemented for two critical tournament issues:
1. **Invalid Date Display** - Tournament start dates showing as "Invalid Date"
2. **Incorrect Game Type Display** - All tournaments showing "Checkers" regardless of actual game type

## Changes Made

### 1. Backend Changes - `apps/backend/src/routes/tournaments.ts`

#### Added `gameType` to Frontend Transformation
**Line 64:** Added `gameType` field to the `transformTournamentForFrontend` function to include game type in API responses.

```typescript
gameType: tournament.game_type,
```

This ensures that when tournaments are fetched from the database, the `game_type` field (snake_case) is properly transformed to `gameType` (camelCase) for frontend consumption.

---

### 2. Frontend Changes - `apps/frontend/src/components/TournamentLobby.tsx`

#### A. Updated Tournament Interface
**Line 25:** Added `gameType` field to the Tournament interface:

```typescript
gameType: "chess" | "checkers";
```

#### B. Imported Game Type Icons
**Line 8:** Added Crown and Disc icons for Chess and Checkers respectively:

```typescript
import { Trophy, Users, Clock, Coins, Loader2, Calendar, Crown, Disc } from "lucide-react";
```

#### C. Fixed Date Validation in formatDate Function
**Lines 87-88:** Added validation to check if the Date object is valid before formatting:

```typescript
const formatDate = (dateString: string | null) => {
    if (!dateString) return "TBD";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "TBD";  // ← NEW: Validates date before formatting
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};
```

**Fix Details:**
- Checks if `date.getTime()` returns `NaN` (indicating an invalid date)
- Returns "TBD" for invalid dates instead of displaying "Invalid Date"
- Prevents date parsing errors from breaking the UI

#### D. Added Game Type Display in Tournament Cards
**Lines 192-203:** Replaced the generic calendar display with a game-specific icon and label:

```typescript
<div className="flex items-center gap-1.5 text-[color:var(--text-muted)]">
    {tournament.gameType === "chess" ? (
        <Crown className="h-3.5 w-3.5 text-blue-500" />
    ) : (
        <Disc className="h-3.5 w-3.5 text-red-500" />
    )}
    <span>{tournament.gameType === "chess" ? "Chess" : "Checkers"}</span>
</div>
<div className="flex items-center gap-1.5 text-[color:var(--text-muted)] col-span-2">
    <Calendar className="h-3.5 w-3.5" />
    <span>Starts: {formatDate(tournament.startTime)}</span>
</div>
```

**Display Logic:**
- Chess tournaments: Blue Crown icon + "Chess" label
- Checkers tournaments: Red Disc icon + "Checkers" label
- Start date moved to a separate row with "Starts:" prefix for clarity

---

### 3. Frontend Changes - `apps/frontend/src/components/TournamentDetails.tsx`

#### A. Imported Game Type Icons
**Line 8:** Added Crown and Disc icons:

```typescript
import { Trophy, Users, Clock, Coins, Loader2, ArrowLeft, Calendar, Target, Crown, Disc } from "lucide-react";
```

#### B. Updated Tournament Interface
**Lines 52-53:** Added both camelCase and snake_case variants for backend compatibility:

```typescript
gameType?: "chess" | "checkers";
game_type?: "chess" | "checkers"; // snake_case from backend
```

#### C. Added Game Type Display in Info Grid
**Lines 255-270:** Added a new "Game" column in the tournament details grid:

```typescript
<div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
    <div className="flex flex-col gap-1">
        <span className="text-[color:var(--text-muted)] text-xs">Game</span>
        <div className="flex items-center gap-1.5 font-semibold">
            {(tournament.gameType || tournament.game_type) === "chess" ? (
                <>
                    <Crown className="h-4 w-4 text-blue-500" />
                    <span>Chess</span>
                </>
            ) : (
                <>
                    <Disc className="h-4 w-4 text-red-500" />
                    <span>Checkers</span>
                </>
            )}
        </div>
    </div>
    {/* ... other info fields ... */}
</div>
```

**Changes:**
- Grid changed from 4 columns to 5 columns to accommodate game type
- Supports both `gameType` and `game_type` field names for flexibility
- Consistent icon colors: Blue for Chess, Red for Checkers

---

### 4. Frontend Changes - `apps/frontend/src/components/CreateTournamentWizard.tsx`

#### A. Added Start Time Validation
**Lines 64-81:** Added validation to ensure start time is in the future if provided:

```typescript
// Date validation: startTime must be in the future if provided
if (data.startTime && data.startTime.trim() !== "") {
    const startDate = new Date(data.startTime);
    const now = new Date();
    if (isNaN(startDate.getTime())) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid date format",
            path: ["startTime"],
        });
    } else if (startDate <= now) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Start time must be in the future",
            path: ["startTime"],
        });
    }
}
```

**Validation Rules:**
1. Start time is optional - empty values are allowed
2. If provided, the date format must be valid
3. If provided, the date must be in the future (not past or present)
4. User-friendly error messages guide correction

#### B. Improved Start Time Processing in handleDeploy
**Lines 326-333:** Added proper validation before converting to Unix timestamp:

```typescript
// Calculate startTime - only if valid date string is provided
let startTimeUnix = 0n;
if (data.startTime && data.startTime.trim() !== "") {
    const startDate = new Date(data.startTime);
    if (!isNaN(startDate.getTime())) {
        startTimeUnix = BigInt(Math.floor(startDate.getTime() / 1000));
    }
}
```

**Benefits:**
- Handles empty string values properly (defaults to 0n)
- Validates date before conversion
- Prevents NaN or invalid timestamps from being sent to the contract

#### C. Added Helper Text for Start Time Input
**Line 518:** Added instructional text below the datetime input:

```typescript
<p className="text-xs text-gray-400">Leave empty for immediate start, or select a future date/time</p>
```

#### D. Enhanced Review Step with Game Type and Start Time
**Lines 661-695:** Added game type display and improved start time formatting in the review step:

```typescript
<div className="flex justify-between">
    <span className="text-gray-400">Game:</span>
    <span className="flex items-center gap-1">
        {formData.gameType === "chess" ? (
            <><Crown className="h-3 w-3 text-blue-500" /> Chess</>
        ) : (
            <><Disc className="h-3 w-3 text-red-500" /> Checkers</>
        )}
    </span>
</div>
{/* ... */}
<div className="flex justify-between">
    <span className="text-gray-400">Start Time:</span>
    <span>
        {formData.startTime ? 
            new Date(formData.startTime).toLocaleString("en-US", { 
                month: "short", 
                day: "numeric", 
                year: "numeric",
                hour: "2-digit", 
                minute: "2-digit" 
            }) 
            : "Immediate"}
    </span>
</div>
```

**Display Logic:**
- Shows game type with appropriate icon and color
- Displays formatted start time or "Immediate" if not set
- Provides clear, user-friendly preview before creation

---

## Testing Recommendations

### 1. Date Validation Testing
- [ ] Create a tournament without a start time (should default to "Immediate" or "TBD")
- [ ] Create a tournament with a past date (should show validation error)
- [ ] Create a tournament with a future date (should display correctly)
- [ ] View existing tournaments with null/invalid start dates (should show "TBD")

### 2. Game Type Display Testing
- [ ] Create a Chess tournament and verify it shows Chess icon and label
- [ ] Create a Checkers tournament and verify it shows Checkers icon and label
- [ ] View tournament lobby and verify all tournaments show correct game types
- [ ] View tournament details page and verify game type is displayed in info grid

### 3. Visual Testing
- [ ] Verify Chess tournaments show blue Crown icon
- [ ] Verify Checkers tournaments show red Disc icon
- [ ] Check that tournament cards are properly formatted with all info visible
- [ ] Verify tournament details grid displays 5 columns correctly on desktop

---

## Expected Behavior

### Before Fixes
- ❌ Start dates showed "Invalid Date" for new tournaments
- ❌ All tournaments displayed "Checkers" regardless of actual game type
- ❌ No validation for past dates when creating tournaments

### After Fixes
- ✅ Invalid or null dates display as "TBD"
- ✅ Future dates display in user-friendly format (e.g., "Dec 20, 8:00 PM")
- ✅ Chess tournaments show Chess icon and label
- ✅ Checkers tournaments show Checkers icon and label
- ✅ Creating tournaments with past dates shows validation error
- ✅ Tournament review step shows all details including game type and start time

---

## File Changes Summary

| File | Lines Changed | Description |
|------|--------------|-------------|
| `apps/backend/src/routes/tournaments.ts` | +1 | Added gameType to API response |
| `apps/frontend/src/components/TournamentLobby.tsx` | +16 | Added game type display and date validation |
| `apps/frontend/src/components/TournamentDetails.tsx` | +24 | Added game type to details view |
| `apps/frontend/src/components/CreateTournamentWizard.tsx` | +54 | Added date validation and improved review display |
| **Total** | **95 lines** | **4 files modified** |

---

## Impact Assessment

### User Experience Improvements
1. **Clarity**: Users can now clearly see which game (Chess/Checkers) each tournament uses
2. **Reliability**: Invalid dates no longer break the UI - they show "TBD" instead
3. **Validation**: Users are prevented from creating tournaments with past dates
4. **Visual Design**: Color-coded icons make it easier to scan tournament types at a glance

### Technical Improvements
1. **Data Integrity**: Proper date validation prevents invalid data from reaching the smart contract
2. **Type Safety**: TypeScript interfaces now include gameType field
3. **Backend Consistency**: camelCase transformation ensures consistent API responses
4. **Error Handling**: Graceful fallbacks for invalid or missing data

---

## Additional Notes

- The backend database already had the `game_type` field - this fix just exposes it to the frontend
- Date validation uses JavaScript's native `Date.getTime()` method for reliability
- Icons are from the lucide-react library already in use throughout the app
- Color scheme follows existing conventions (blue for primary actions, red for checkers)
