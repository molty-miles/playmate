# Neo-Brutalist Design System

This directory contains the core components for the Playmate "Neo-Brutalist Neo-Macintosh" UI refresh.

## Core Principles

1.  **High Contrast**: Pure Black (`#000000`) on Platinum (`#E1E1E1`) or White (`#FFFFFF`).
2.  **Hard Edges**: Use `border-2 border-neo-black` on almost everything. No rounded corners (`rounded-none`) unless simulating a specific retro element.
3.  **Physical Shadows**: `shadow-neo` (8px offset) or `shadow-neo-sm` (4px offset). No blurs.
4.  **Typography**: 
    *   Headings: `font-bold uppercase tracking-wider` (Space Grotesk)
    *   Data/Code: `font-mono` (Space Mono)

## Components

### `<MacWindow>`
A container component that mimics a classic OS window.
- **Props**: `title` (string), `children` (ReactNode), `onClose`, `onMinimize`.
- **Usage**: Wrap main content areas (Lobbies, Forms) in this.

### `<BrutalistButton>`
A high-contrast button with hard shadows and "press" interaction.
- **Props**: Standard button props + `active` (boolean).
- **Usage**: Primary actions, tabs, toggles.

### `<BrutalistInput>`
A terminal-style input field.
- **Props**: Standard input props.
- **Usage**: Forms, search bars.

### `<MacMenuBar>`
The global top navigation bar.
- **Usage**: Placed once in `layout.tsx` or `page.tsx` (currently in `page.tsx`).

## Tailwind Tokens

- Colors: `neo-black`, `neo-white`, `neo-platinum`
- Shadows: `shadow-neo`, `shadow-neo-sm`
- Fonts: `font-sans` (Space Grotesk), `font-mono` (Space Mono)

## Examples

```tsx
<MacWindow title="SYSTEM CONTROL">
  <div className="p-4 space-y-4">
    <h2 className="font-bold uppercase">Status: ONLINE</h2>
    <BrutalistButton onClick={doSomething}>
      EXECUTE
    </BrutalistButton>
  </div>
</MacWindow>
```
