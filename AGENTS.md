# AGENTS.md — Kanon Light Project Guide & Constraints

This document defines the architecture, design principles, tech stack, roadmap, and boundaries for AI agents and developers working on **Kanon Light**.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack (Strict — Do Not Substitute)](#2-tech-stack-strict--do-not-substitute)
3. [Design Tokens & Styling Rules](#3-design-tokens--styling-rules)
4. [Component Inventory (`src/components/`)](#4-component-inventory-srccomponents)
   - [4.1 Display & Text Cleaners (`src/lib/utils.ts`)](#41-display--text-cleaners-srclibutilsts)
5. [Development Phases (0 to 16)](#5-development-phases-0-to-16)
6. [Database & Authentication Architecture (Phase 2)](#6-database--authentication-architecture-phase-2)
7. [Catalog & Importer Architecture (Phase 3 & Extensions)](#7-catalog--importer-architecture-phase-3--extensions)
8. [Search & Detail Architecture (Phase 4)](#8-search--detail-architecture-phase-4)
9. [Ratings, Library & Reviews Architecture (Phase 5)](#9-ratings-library--reviews-architecture-phase-5)
10. [Following, Collections, Text Posts & Public Timeline Architecture (Phase 6 / Stage 1)](#10-following-collections-text-posts--public-timeline-architecture-phase-6--stage-1)
11. [In-App Notifications & Real-Time Delivery (Phase 7)](#11-in-app-notifications--real-time-delivery-phase-7)
12. [Community & Hub Architecture (Kanongram & Trailers)](#12-community--hub-architecture-kanongram--trailers)
    - [12.1 Kanongram Hub Architecture & Top Section Strip](#121-kanongram-hub-architecture--top-section-strip)
    - [12.2 Canonical Trailers Surface & "New Releases" Tracking (`trailer_first_seen_at`)](#122-canonical-trailers-surface--new-releases-tracking-trailer_first_seen_at)
13. [Content Security Policy (CSP) & Security Boundaries](#13-content-security-policy-csp--security-boundaries)
14. [Database Migrations (0000–0039)](#14-database-migrations-00000039)
15. [NOT-BUILDING-YET List (Strict Prohibition)](#15-not-building-yet-list-strict-prohibition)
16. ["Where to Watch / Where to Read" & Streaming Links Architecture](#16-where-to-watch--where-to-read--streaming-links-architecture)
17. [Verdict Share & Social Export Architecture](#17-verdict-share--social-export-architecture)
18. [Direct Messages, Mutual Groups & User Blocking Architecture (Phase 10)](#18-direct-messages-mutual-groups--user-blocking-architecture-phase-10)
19. [Universal Post Sharing to Chat Architecture (Phase 11)](#19-universal-post-sharing-to-chat-architecture-phase-11)
20. [Dynamic Motion Redesign & Depth Tokens (Phase 12)](#20-dynamic-motion-redesign--depth-tokens-phase-12)
21. [Generated Cover Art Architecture (`src/components/ui/generated-cover.tsx`)](#21-generated-cover-art-architecture-srccomponentsuigenerated-covertsx)
22. [News Architecture & Ingestion System (Phase 13)](#22-news-architecture--ingestion-system-phase-13)
23. [Admin Dashboard, Moderation System & Standing Rule (Phase 14)](#23-admin-dashboard-moderation-system--standing-rule-phase-14)
24. [Comments on Reviews & Collections Architecture (Phase 15)](#24-comments-on-reviews--collections-architecture-phase-15)
25. [Collections Directory (/collections)](#25-collections-directory-collections)
26. [Social Proof: "Liked by people you follow"](#26-social-proof-liked-by-people-you-follow)
27. [Guest Experience & Action Gating Architecture](#27-guest-experience--action-gating-architecture)
28. [Known Follow-ups & Deferred Items](#28-known-follow-ups--deferred-items)
29. [Verification Commands](#29-verification-commands)
30. [SEO Architecture & Search Indexing Controls](#30-seo-architecture--search-indexing-controls)
31. [Taste Circle Matching Engine Architecture](#31-taste-circle-matching-engine-architecture)
32. [Taste Cards Architecture (/card)](#32-taste-cards-architecture-card)
33. [Security Fixes After the External Review](#33-security-fixes-after-the-external-review)
34. [Badges V1 Architecture](#34-badges-v1-architecture)
35. [Academy (pilot) architecture](#35-academy-pilot-architecture)
36. [Platform v2 (switches, social, season, economy, safety)](#36-platform-v2-switches-social-season-economy-safety)

---

## 1. Project Overview

**Kanon Light** is a modern social web platform built for anime, manga, and manhwa fans (ratings, media library tracking, user reviews, customizable profiles, and a future taste-matching discovery engine).

---

## 2. Tech Stack (Strict — Do Not Substitute)

- **Framework**: Next.js (App Router, latest version)
- **Language**: TypeScript (`strict: true` enabled)
- **Styling**: Tailwind CSS + shadcn/ui architecture
- **Typography**: Two-font system loaded via `next/font` (Inter for UI, Sora for Headings and Brand Wordmarks, Tabular numbers for data)
- **Animation**: Motion (`motion/react` v13+) with energetic spring physics over linear easing, and strict `prefers-reduced-motion` compliance. Standardized single animation dependency (`framer-motion` package removed).
- **Theme**: `next-themes` (Dark theme default + Rebuilt warm Light theme; single Mint accent `#2EF2A8` / `--primary`)
- **Database & Auth**: Supabase (PostgreSQL + Auth) via `@supabase/ssr`
- **ORM & Migrations**: Drizzle ORM + `drizzle-kit`
- **Code Quality**: ESLint + Prettier (with Tailwind plugin)
- **Package Manager**: `pnpm`

---

## 3. Design Tokens & Styling Rules

**Aesthetic Core (2026 redesign)**: A professional media platform look on deep blue-black surfaces (Aurora default `#07080E`), 20px rounded cards, glass panels (`glass`, `glass-strong`) over a slowly drifting aurora backdrop (`app-aurora`), gradient brand fills (`bg-gradient-brand`, `text-gradient-brand`) and soft accent glow (`glow-soft`, `glow-primary`) on hero, primary and hover states. Motion uses the CSS utilities `animate-fade-up`, `animate-float`, `animate-aurora`, `animate-gradient-pan` and the scroll-driven `reveal`; all of them switch off under `prefers-reduced-motion`. Text on the accent fill is near-black, WCAG AAA.

### Switchable Palettes (Settings → Appearance)

- Three palettes, each with a dark and a light block in `tokens.css`: **Aurora Mint** (default, base `:root` / `.dark` / light blocks), **Nebula Violet** (`html[data-palette="nebula"]`) and **Ember** (`html[data-palette="ember"]`). Light variants use `html[data-palette=...]:not(.dark)`.
- The choice lives in `localStorage` (`kl-palette`), per browser, not per account. `PALETTE_INIT_SCRIPT` (`src/lib/palette.ts`) runs inline in `<head>` so there is no flash. UI: `AppearanceSettings` (Settings → Appearance tab) and `PaletteMenu` (header theme popover), both in `src/components/theme/palette-picker.tsx`.
- The logo follows the palette: `BrandMark variant="auto"` fills the ring with a per-instance SVG gradient of `--logo-a` → `--logo-b`, and `BrandLogo` paints "LIGHT" with `text-gradient-brand`. Fixed variants (`dark`, `light`, `mono`) and `.export-theme` stay mint.
- Palettes never change the six verdict colours, `.export-theme`, or neutral `--shadow-*` tokens. Every palette theme is contrast-checked by `design-tokens-guard.test.ts`.

All values live in `src/styles/tokens.css` and are mapped to Tailwind in the `@theme` block of `src/app/globals.css`. `tokens.css` has three blocks: `:root` (dark defaults), the light block (`.light, [data-theme="light"], html:not(.dark)`) and the dark block (`.dark, [data-theme="dark"]`, the class next-themes sets). Every token must be defined in both themes. Enforced by `src/styles/design-tokens-guard.test.ts`, which also computes text contrast for both themes and rejects coloured (glow) shadows.

### Brand Identity & Accent

- **Mint Accent**: `#2EF2A8` (`--primary`, both themes)
- **Primary Hover**: Dark `#5CF7BE` (lighter mint), Light `#1FD992` (`--primary-hover`)
- **Primary Foreground**: Dark `#0B0A12`, Light `#0D0D0E` (`--primary-foreground`; > 10.5:1 on `--primary` and `--primary-hover` in both themes)
- **Accent Soft**: `rgba(46, 242, 168, 0.12)` Dark, `rgba(46, 242, 168, 0.18)` Light (`--accent-soft` / `--primary-subtle`)
- **Accent Foreground & Ring**: Dark `#2EF2A8`, Light `#06684A` (`--accent-fg`, `--ring`; > 11:1 dark, > 5.9:1 light on every surface)
- **Violet Accent Family** (secondary accent, never a verdict meaning): `--violet` fill/border Dark `#8A63FF`, Light `#6D48E6`; `--violet-fg` text/icons Dark `#B7A2FF`, Light `#5B3FC4`
- **Info**: Dark `#6DB9FF`, Light `#1A5D9E` (`--info`)
- **Brand Red**: `#C54646` (`--brand-red`, fills only; not a text colour on dark)
- **Six Verdict Tier Colors (FIXED & INDEPENDENT OF ACCENT)**: six separate hues (green, purple, blue, yellow, orange, red), never shades of one another. Fills are the same in both themes; text tokens differ per theme.

| Tier   | Fill (`--verdict-*`) | Dark text (`--verdict-*-text`) | Light text |
| ------ | -------------------- | ------------------------------ | ---------- |
| GOAT   | `#3DDC84`            | `#3DDC84`                      | `#116B34`  |
| Peak   | `#B57BFF`            | `#B57BFF`                      | `#6B2FCF`  |
| Solid  | `#4C9BFF`            | `#4C9BFF`                      | `#1A5BB5`  |
| Decent | `#F2CC3D`            | `#F2CC3D`                      | `#735600`  |
| Pass   | `#FF8A3D`            | `#FF8A3D`                      | `#A3460B`  |
| Skip   | `#FF5A65`            | `#FF5A65`                      | `#B4161F`  |

- **CRITICAL RULE**: The six verdict colours stay fixed and independent. They must NEVER be reused for media types, post pills, avatars, the violet accent, or any other non-verdict meaning. Whenever a verdict colour is used as text, use `--verdict-*-text`. Labels come from `src/lib/verdict-config.ts` (GOAT, Peak, Solid, Decent, Pass, Skip).
- **Distinct Post Type Badge Colors (Non-Verdict & Collision-Free)**:
  - Dark: Review `#2ef2a8`, Verdict Share `#3b82f6`, Collection `#eab308`, Badge `#d946ef`, Text Post `#94a3b8` (`--post-*`)
  - Light: Review `#06684a`, Verdict Share `#1d4ed8`, Collection `#854d0e`, Badge `#a21caf`, Text Post `#475569`
- **Semantic Status Tokens**:
  - Success: Dark `#84CC16`, Light `#3F6212`. Reinforced with icon + label.
  - Danger: Dark `#F87171` (one value in `:root`, `.dark` and `.export-theme`; 5.8–7.1:1 on every dark surface), Light `#B91C1C`. `--danger-subtle`: Dark `rgba(248, 113, 113, 0.12)`.
  - Warning: Dark `#F59E0B`, Light `#92400E`.
- **Media Type Badges**: Anime, manga, manhwa, and novel use neutral token styling (`bg-surface/90 text-text border-border/80 rounded-md font-mono font-bold tracking-wider`) clearly distinct from verdict colours.

### Dark Mode Tokens (Default, violet-dark)

| Token               | Value     | Use                                                |
| ------------------- | --------- | -------------------------------------------------- |
| `--background-deep` | `#07060D` | Deepest backdrop (Taste HUD, full-screen overlays) |
| `--background`      | `#0B0A12` | Page background                                    |
| `--surface`         | `#12101C` | Panels, header                                     |
| `--surface-2`       | `#191626` | Cards, inputs, rows                                |
| `--elevated`        | `#221E33` | Popovers, dialogs, active pills                    |
| `--border`          | `#2D2842` | Default 1px border                                 |
| `--border-strong`   | `#3A3456` | Pills, ghost buttons, outlined filters             |
| `--border-hover`    | `#6B5FA8` | Hover and selected borders                         |
| `--text`            | `#F2F2F3` | Primary text (14.4–17.6:1)                         |
| `--text-soft`       | `#DAD8E6` | Pill labels, secondary headings (11.5–14.0:1)      |
| `--text-secondary`  | `#A9A7B8` | Secondary text (6.8–8.4:1)                         |
| `--muted`           | `#8C8C94` | Muted text (4.8–5.9:1)                             |

### Light Mode Tokens

| Token               | Value     | Notes       |
| ------------------- | --------- | ----------- |
| `--background-deep` | `#ECECEA` |             |
| `--background`      | `#F8F8F7` |             |
| `--surface`         | `#FFFFFF` |             |
| `--surface-2`       | `#F0F0EE` |             |
| `--elevated`        | `#FFFFFF` |             |
| `--border`          | `#E2E2DF` |             |
| `--border-strong`   | `#C9C9C4` |             |
| `--border-hover`    | `#6B5FA8` |             |
| `--text`            | `#0D0D0E` | 17.0–19.4:1 |
| `--text-soft`       | `#2E2C3A` | 12.0–13.7:1 |
| `--text-secondary`  | `#55555C` | 6.5–7.4:1   |
| `--muted`           | `#6B6B74` | 4.6–5.3:1   |

- **Primary on Light**: Button background is `#2EF2A8` with `#0D0D0E` text (> 13:1). Text, icons and focus rings on light surfaces use `--accent-fg` / `--ring` (`#06684A`). Never use raw mint text on white surfaces.

### Elevation & Depth Tokens

- **Dark Mode Shadows** (neutral black only, no colour glow):
  - `--shadow-sm`: `0 1px 2px 0 rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.03)`
  - `--shadow-md`: `0 4px 16px -2px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)`
  - `--shadow-lg`: `0 10px 24px -4px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.08)`
  - `--shadow-overlay`: `0 24px 60px -12px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.06)` (menus, modals, sheets)
- **Light Mode Shadows**:
  - `--shadow-sm`: `0 1px 3px 0 rgba(13, 13, 14, 0.05), 0 1px 2px -1px rgba(13, 13, 14, 0.03)`
  - `--shadow-md`: `0 4px 12px -2px rgba(13, 13, 14, 0.08), 0 2px 6px -1px rgba(13, 13, 14, 0.04)`
  - `--shadow-lg`: `0 12px 28px -4px rgba(13, 13, 14, 0.1), 0 4px 10px -2px rgba(13, 13, 14, 0.05)`
  - `--shadow-overlay`: `0 24px 60px -12px rgba(13, 13, 14, 0.18), 0 4px 12px -4px rgba(13, 13, 14, 0.06)`
- **Glow lives only in `--glow-*` tokens** (`--glow-primary`, `--glow-soft`), applied through the `glow-*` utilities. `--shadow-*` tokens stay neutral (guard enforced).

### Radii Tokens (Rounded Modern Scale)

- **Cards**: `20px` (`--radius-card`)
- **Hero panels**: `24px` (`--radius-hero`, `rounded-hero`)
- **Menus / world menu**: `18px` (`--radius-menu`, `rounded-menu`)
- **Posters**: `16px` (`--radius-poster`, `rounded-poster`)
- **Rows / mosaics / list items**: `14px` (`--radius-row`, `rounded-row`)
- **Panels / Dialogs**: `12px` (`--radius-panel`, `rounded-xl`)
- **Inputs / Textareas**: `12px` (`--radius-input`, `rounded-xl`)
- **Chips**: `8px` (`--radius-chip`, `rounded-lg`)
- **Buttons / Pills**: `9999px` (`--radius-button`, `--radius-pill`, `rounded-full`)
- **Shadcn Base**: `12px` (`--radius`)
- **Avatars**: Circular (`rounded-full`)

### Typography Utilities

- **Eyebrow** (`eyebrow` utility in `globals.css`): 12px, weight 600, letter-spacing `0.16em`, uppercase, colour `--accent-fg` (mint in dark, deep mint in light).

### Export Theme

- `.export-theme` pins the violet-dark values (surfaces, borders, text, `--primary-hover`, `--danger`, the violet family and `--info`) with `!important`, so exported share cards look identical in light and dark mode.

### Mandatory Token & Styling Rules

1. **ZERO RAW HEX IN COMPONENTS**: Always use token utility classes (`bg-surface-2`, `text-primary`, `border-border`, `text-primary-foreground`, `focus-visible:ring-ring`, `text-accent-fg`, etc.) or CSS variables (`var(--border)`). Never hardcode hex codes inside JSX / TSX or CSS classes.
2. **TWO-FONT SYSTEM**: Inter (UI / body / numbers with `tabular-nums`) and Sora (Headings / Wordmark) via `next/font`.
3. **MOCK DATA HYGIENE**: Mock data lives exclusively in `src/lib/mock`. Components receive data strictly via props; components never import from `src/lib/mock`.
4. **NO EXTERNAL IMAGES/ASSETS**: All covers and placeholders are rendered via pure CSS/SVG gradients.
5. **ROUNDED CARDS & TYPE PILLS**: Cards use 20px rounded radius with 1px border. Card left-border stripes are strictly replaced by rounded pill badges per post type (`PostTypeBadge`), maintaining the 5-way semantic distinction without confusing verdict colours.
6. **ACCESSIBILITY CONTRAST**: Text on mint meets WCAG AAA (> 10.5:1). Every text token (`--text`, `--text-soft`, `--text-secondary`, `--muted`, `--accent-fg`, `--danger`, `--info`, `--violet-fg`, `--verdict-*-text`) meets >= 4.5:1 on `--background`, `--surface`, `--surface-2` and `--elevated` in both themes (checked by `design-tokens-guard.test.ts`). Focus rings use `--ring` / `focus-visible:ring-ring`, providing >= 3:1 graphical contrast.
7. **GLASS & GLOW RULE** (replaces the old matte rule): Panels may use the `glass` utilities; hero, primary buttons and hover states may use `glow-*`. Coloured glow comes only from `--glow-*` tokens; `--shadow-*` tokens stay neutral and are reserved for floating components (dialogs, popovers, dropdowns, tooltips, toasts, menus). Keep text on glass at >= 4.5:1 (glass tokens are near-opaque for that reason).
8. **ACCENT-FG & RING CONTRACT**: All focus rings use `--ring` via `focus-visible:ring-ring` (Dark: Mint `#2EF2A8`, Light: Deep Mint `#06684A`). All accent text and icons on neutral surfaces use `text-accent-fg` instead of `text-primary`. `text-primary` is reserved for fills (`bg-primary`, `border-primary`) or text on near-black contrasting surfaces (`bg-primary-foreground`). Never use `text-primary` for text or icons on neutral or light surfaces. Enforced repo-wide by `src/styles/text-primary-guard.test.ts`.
9. **VERDICT ACCESSIBILITY CONTRACT**: The six verdict fill colours stay fixed (table above). Whenever a verdict colour is used as text (e.g. `VerdictBadge`, `VERDICT_CONFIG`), it uses the dedicated theme-safe text tokens (`--verdict-*-text` / `text-verdict-*-text`), which meet >= 4.5:1 on every surface in both themes. Fills, dots, borders, and export cards keep the fixed tier colours. Enforced by `src/features/ratings/verdict-isolation.test.ts`.
10. **ADMIN & POLISH SYSTEM RETHEME**: All admin pages (`/admin`, `/admin/users`, `/admin/catalog`, `/admin/reports`, `/admin/content`, `/admin/news`, `/admin/academy`), empty states, and dialogs follow the rounded modern design system: 20px rounded cards (`rounded-[var(--radius-card)]`), 12px panels and inputs (`rounded-xl`), 9999px pills and action buttons (`rounded-full`), semantic status pills (`success`, `danger`, `warning` with WCAG AA compliant text), and zero coloured left-border stripes.

### How to Change the Accent Color

To swap the brand accent (e.g. from Mint to another colour), edit only the accent token group in `src/styles/tokens.css`, in `:root`, the light block, the dark block and `.export-theme`:

- `--primary`: The base accent fill colour (e.g. `#2EF2A8`)
- `--primary-hover`: The hover state colour (e.g. dark `#5CF7BE`, light `#1FD992`)
- `--primary-foreground`: Text colour on accent fill (near-black for bright accents, `#FFFFFF` for dark accents, maintaining >= 4.5:1 WCAG AA)
- `--primary-subtle` & `--accent-soft`: Accent at ~12-18% alpha (e.g. `rgba(46, 242, 168, 0.12)`)
- `--accent-fg`: Text and icon colour for accent elements on neutral surfaces.
  - In dark mode, match `--primary` (e.g. `#2EF2A8`).
  - In light mode, if `--primary` is light (e.g. yellow or mint), set `--accent-fg` to a high-contrast companion shade (e.g. `#06684A` Deep Mint) so text on white passes WCAG AA (> 4.5:1).
- `--ring`: Focus ring indicator colour.
  - In dark mode, match `--primary` (e.g. `#2EF2A8`).
  - In light mode, match `--accent-fg` (e.g. `#06684A`) to guarantee sharp focus visibility on light backgrounds.
- Do NOT edit the six verdict colours (`--verdict-goat`, `--verdict-peak`, `--verdict-solid`, `--verdict-decent`, `--verdict-pass`, `--verdict-skip`), which stay strictly independent.
- Run `pnpm test src/styles` afterwards: the guard test recomputes every contrast ratio.

### Brand Assets & Logo System (`public/brand/`)

The Kanon Light brand identity uses a geometric emblem consisting of a ring with sunburst rays and an anchor stem:

- **Files in `public/brand/`**:
  - `logo-mark.svg`: Canonical mark for dark backgrounds (`--accent-fg` rays/ring + `--text` stem).
  - `logo-mark-light.svg`: Mark for light backgrounds (`--accent-fg` rays/ring + `--text` stem).
  - `logo-mark-mono.svg`: Monochrome variant (`currentColor`).
  - `favicon-mark.svg`: Simplified 3-ray geometry with thicker strokes for small sizes (<= 32px).
  - `app-icon.svg`: Rounded dark square app icon.
- **Application Assets**:
  - `src/app/favicon.ico` (multi-res 16, 32, 48), `public/apple-touch-icon.png` (180x180), and `public/og-image.png` (1200x630 dark background).
- **Component Usage**:
  - `<BrandMark size={...} variant="auto" | "dark" | "light" | "mono" />`: Inline SVG renderer with zero hydration flash using CSS tokens (`var(--accent-fg)` and `var(--text)`).
  - **The 32px Rule**: For rendered sizes <= 32px (e.g. the mobile header mark, browser favicons, admin headers), `<BrandMark />` automatically switches to the simplified 3-ray geometry (`favicon-mark.svg`) for legibility. Full 6-ray mark is strictly for > 32px.
  - `<BrandLogo />`: Primary lockup combining `<BrandMark />` with "KANON" wordmark in `font-display` and "LIGHT" in `text-accent-fg`. Used in the header, auth screens, 404/loading pages, and verdict export cards (`markVariant="dark"` inside `.export-theme`).
  - **Kanongram Squircle Isolation**: The legacy squircle (`/kanongram-logo.png`) is strictly restricted to the Kanongram social section. It is NEVER used as the main app emblem.

---

## 4. Component Inventory (`src/components/`)

- **Primitives (`src/components/ui/`)**: `BrandMark`, `BrandLogo`, `Button`, `IconButton`, `Input`, `Textarea`, `Tabs`, `Badge`, `TypeBadge` (solid dark base `#0B0C10` with high contrast against all cover palettes), `VerdictBadge` (distinct rounded pill with colored indicator dot and label), `RatingBadge`, `GenreChip`, `Card`, `Dialog`, `Popover`, `DropdownMenu`, `Tooltip`, `Skeleton`, `UserAvatar` (initials with deterministic token color), `Toast`, `EmptyState`, `Pagination`, `LoadMore`, `SegmentedControl`, `SampleDataNote` (centralized mock preview indicator).
- **Domain Components (`src/components/ui/`)**:
  - `TitleCard`: CSS gradient poster placeholder, metadata, hover lift.
  - `TitleRow` & `TitleGrid`: Responsive carousel row with navigation buttons and multi-column grid.
  - `VerdictSelector`: 4-tier verdict picker (_Skip_, _Decent_, _Recommended_, _Masterpiece_) defined centrally in `src/lib/verdict-config.ts`.
  - `VerdictMeter`: Semicircle arc gauge with flat solid matte arc track (`var(--accent-fg)` on `var(--surface-2)` background track), centered weighted score + "/10", "Aggregated" indicator, and 4-tier fixed semantic breakdown legend (`Skip`, `Decent`, `Recommended`, `Masterpiece`) below. Low-vote fallback state (< 3 ratings) preserved.
  - `StatusSelect`: Library status menu (_Watching/Reading_, _Completed_, _Plan to_, _On Hold_, _Dropped_).
  - `ReviewCard`: Review card with spoiler blur toggle, like counter, and a11y screen-reader protection.
- **Feed Components (`src/components/feed/`)**:
  - `PostCardShell`: Standardized outer wrapper enforcing the unified 3-part layout (Header row with author + time + `PostTypeBadge`, Content area, and Footer row with `LikeButton`, `SharePostDialog`, and CTA). Uses rounded 20px card frame and distinct pill badge chips (no left-border stripes):
    - Review: `PostTypeBadge` with mint pill
    - Verdict Share: `PostTypeBadge` with blue pill
    - Collection: `PostTypeBadge` with warm gold pill
    - Badge: `PostTypeBadge` with magenta pill
    - Text Post: `PostTypeBadge` with slate pill
  - `ReviewPostCard`: Unified left-aligned thumbnail lockup (poster on left with title, `TypeBadge`, year, and `VerdictBadge` on right), with review body text directly rendered in the content area with zero secondary/double-nested borders.
  - `VerdictSharePostCard`: Unified left-aligned thumbnail lockup with title, metadata, and score lockup on the right, and 4-tier percentage distribution mini-bars directly in the content area.
  - `CollectionPostCard`: Collection title and description directly in content area, left-aligned thumbnail for featured title with mini-strip of remaining items.
  - `TextPostCard`: Direct typography in content area with zero double-nested container borders.
  - `BadgePostCard`: Left-aligned purple achievement icon lockup directly in content area with zero double-nested container borders.
- **Chat Hub & Messaging Bubble System (`src/components/chats/chat-hub.tsx`)**:
  - Message bubble specification:
    - Max-width: `max-w-[80%] sm:max-w-[70%]`, min-width: `min-w-[64px]` (text) or `min-w-[260px]` (shared cards), padding: `px-3.5 py-2.5 sm:px-4`.
    - Sent messages: Aligned right (`items-end`), filled solid matte mint accent (`bg-primary border-primary text-primary-foreground`) with high-contrast dark text `#0D0D0E`.
    - Received messages: Aligned left (`items-start`), neutral surface-2 (`border-border bg-surface-2 text-text`).
    - Timestamps: Small, muted, positioned consistently below each bubble on its aligned side (`text-right` for sent, `text-left` for received).
    - Shared post previews (`variant="compact"`): Reused across all 5 post types, matching bubble max-width and 1px border weight (`border-border/60`), visually belonging to the same bubble system.
    - Centered message column: Messages and composer constrained within `max-w-2xl mx-auto w-full` to eliminate dead space and prevent disconnected floating messages across wide viewports.
- **Layout Shell (`src/components/layout/`)**:
  - `Header`: Desktop navigation, search trigger (`⌘K`), notification icon, theme popover, avatar menu, BrandLogo lockup.
  - `MobileTabBar`: Fixed bottom navigation with safe-area insets.
  - `GlobalSearch`: Quick search modal overlay with keyboard shortcut (`⌘K` / `Ctrl+K`), debounced `/api/search` query, and responsive mobile dialog.
  - `ThemeSwitcher`: Color mode selector (`dark` / `light` / `system`) using mint accent.
  - `Footer`: Legal links and branding.
- **Motion Primitives (`src/components/motion/`)**:
  - `usePrefersReducedMotion()`: React 19 `useSyncExternalStore`-based hook subscribing to `(prefers-reduced-motion: reduce)`. Degrades all motion primitives to instant transitions with 0s duration and removes transforms.
  - `StaggerList` & `StaggerItem`: Spring-based staggered entrance container (~40ms fast stagger, `stiffness: 400, damping: 26`).
  - `PressableCard`: Interactive card wrapper providing spring hover lift (`scale: 1.015, y: -2`) and tactile press squash (`scale: 0.975, y: 0`) plus elevation shadow promotion.
  - `TabTransition`: Animated crossfade + slide container for seamless tab switching.
  - `LikeButton` (`src/components/feed/like-button.tsx`): Bouncy social-app like button with spring scale pop (`scale: [1, 1.45, 0.88, 1.15, 1]`) and 8-particle radial burst.

---

## 4.1 Display & Text Cleaners (`src/lib/utils.ts`)

- `cleanSynopsis(text)`: Display-layer utility that strips trailing database ingestion artifacts (e.g. `[Written by MAL Rewrite]`, `(Source: ...)`, `[Source: ...]`) while keeping raw stored provenance in the database unchanged.

---

## 5. Development Phases (0 to 16)

- [x] **Phase 0: Project Setup**
  - Tooling, strict TypeScript, Tailwind v4 + design tokens, Drizzle config, Supabase SSR skeleton, folder structure, git repository.
- [x] **Phase 1: Design System & App Shell**
  - Dark/Light + 4 Accents, 2-font system, complete component library, responsive App Shell, fake mock pages (`/`, `/title/[slug]`, `/u/[username]`, `/browse`, `/library`).
- [x] **Phase 2: Authentication & User Accounts**
  - Supabase Auth integration via `@supabase/ssr`, server actions with Zod validation, session middleware and protected routes (`/settings`, `/library`), `profiles` table with constraints & RLS, settings suite (Profile, Account, Privacy, Danger Zone account deletion).
- [x] **Phase 3: Media Catalog & Importer Architecture**
  - PostgreSQL canonical catalog schemas (`sources`, `titles`, `title_alt_names`, `genres`, `studios`, `people`, `title_*`, `external_ids`, `provenance`), separate batch importer package (`/importer`) with rate limiter and Jikan v4 adapter, rights-status gating, cursor pagination on `/browse`, and dynamic metadata.
- [x] **Phase 4: Search, Autocomplete & Real Title Detail**
  - Server-only search query layer (`searchTitles`) with `pg_trgm` similarity, exact-start ranking boost, rights-gated filtering, `/api/search` with per-IP rate limiting, debounced `GlobalSearch` overlay (`⌘K`), real `/browse` with keyset cursor pagination and multi-genre filtering, fuller `/title/[slug]` detail page with real genres, studios, authors, alternate titles, placeholder related titles heuristic, and centralized `<SampleDataNote />` component.
- [x] **Phase 5: Ratings & Reviews Engine**
  - 4-tier verdict system (`Skip`, `Decent`, `Recommended`, `Masterpiece`), trigger-maintained `titles_verdict_summary` table, real library tracking (`watching`, `completed`, `plan_to`, `on_hold`, `dropped`), user text reviews with spoiler toggles and reactions, profile statistics and real library/reviews views.
- [x] **Phase 6: Following System, Collections & Public Post Feed**
  - Follow request/approval system for private profiles, collections management & reordering, public timeline posts feed (`review`, `collection_share`, `badge` shell), cursor pagination, and rights-gated feed visibility.
- [x] **Phase 7: In-App Real-Time Notifications & Inbox**
  - In-app notifications table with RLS, Supabase Realtime publication, trigger hooks on follow/accept/like actions, strict self-notification prevention, unread badge counter, and interactive dropdown inbox with mark-as-read controls.
- [ ] **Phase 8: User Profiles & Taste-Matching Engine**
  - Public profile showcases, rating distributions, genre breakdowns, Taste Circle similarity matching algorithms, taste overlap scores, personalized recommendations.
- [x] **Phase 10: 1-on-1 Direct Messages, Mutual Groups & Blocking**
  - Direct message requests for non-followers, instant acceptance for followers, mutual-follow-gated group chats, asymmetric blocking UI, and dual-layer real-time message delivery with 4-second polling fallback.
- [x] **Phase 11: Universal Post Sharing to Chat & Recipient Privacy**
  - Universal Share button on all post cards (`PostCardShell`), `shared_post_id` in `messages`, reused `variant: "compact"` cards across all post types, and strict recipient privacy enforcement hiding private posts from non-followers with a neutral fallback bubble.
- [x] **Phase 12: Dynamic Motion Redesign & Depth Tokens (Kanongram Pass)**
  - Standardized application on `motion` (`motion/react`), removed redundant `framer-motion` dependency.
  - Added dark/light mode shadow depth tokens (`--shadow-sm`, `--shadow-md`, `--shadow-lg`).
  - Built reusable motion primitives (`StaggerList`, `PressableCard`, `TabTransition`, `usePrefersReducedMotion`, `LikeButton`).
  - Dynamic interactive feel: `layoutId` shared-element sliding indicator for Kanongram nav strip tabs, spring-bounced icons, bouncy like-button pop with particle burst, smooth spoiler blur reveal transition, smooth trailer video expansion, and directional spring entrance on chat messages with strict `prefers-reduced-motion` compliance.
- [x] **Phase 13: News Aggregation & Community Dispatches**
  - Two clearly separated sources: Aggregated (RSS via Anime News Network) and Community (user & admin submissions).
  - Standalone batch CLI importer command (`import:news`) with XML parsing and `source_url` deduplication.
  - No full article text stored or displayed: headline (max 200), short summary excerpt (max 500), source attribution, and external link to canonical source.
  - User submission flow with rate limiting (5/hr) and pending moderation queue.
  - Temporary application-level admin authorization gate for approvals and official staff announcements.
- [x] **Phase 14: Admin Dashboard, Moderation Engine & Database Role System**
  - Database-backed role system: `profiles.role` (`'user' | 'admin'`) and `profiles.is_suspended` boolean flag. Replaces all legacy environment variable checks.
  - Suspended user restriction: Suspended users can view content and log in, but are blocked from creating all content (reviews, ratings, posts, messages, conversations, follows, collections, news submissions). "Account suspended" indicator displayed on profile.
  - Moderation reports queue: Polymorphic `reports` table (`target_type: 'user' | 'review' | 'post' | 'collection' | 'message' | 'news_item'`, `target_id`, `reason`, `status`, `resolved_by`, `resolved_at`) with rate-limited submission entry points across post cards, review cards, and user profiles.
  - Importer title lock: `titles.is_admin_locked` flag prevents batch importers from overwriting manual admin edits.
  - Admin dashboard routes: `/admin` overview, `/admin/users` (search & suspend/unsuspend), `/admin/catalog` (metadata editing & publish toggling), `/admin/reports` (moderation resolution queue), `/admin/content` (direct UUID deletion tool), and `/admin/news` (pending user news submissions approval/rejection).
  - Admin override actions: Admin bypass path on deletion of reviews, posts, collections, and messages.
- [x] **Phase 15: Comments on Reviews & Collections**
  - High-performance threaded comments system on user reviews and collections (depth 1 replies, tombstone semantics, owner/admin lock controls, trigger counters).
- [x] **Phase 16: Collections Directory, Social Proof & Central User Suspension Guard**
  - Discoverable `/collections` directory with keyset cursor pagination, search/filtering, featured strip.
  - Social proof indicators: "Liked by people you follow".
  - Central `requireActiveUser` server guard, `/suspended` portal, discovery hiding for suspended accounts.

---

## 6. Database & Authentication Architecture (Phase 2)

### Profiles Table Schema (`public.profiles`)

- `id`: `uuid` primary key references `auth.users(id)` ON DELETE CASCADE.
- `username`: `varchar(20)` not null (3-20 chars, lowercase letters, numbers, underscore).
  - Case-insensitive unique index on `lower(username)`.
  - CHECK constraint: `username ~ '^[a-z0-9_]{3,20}$' AND username = lower(username)`.
  - CHECK constraint: `username NOT IN ('admin', 'root', 'support', 'kanon', 'kanonlight', 'moderator', 'settings', 'login', 'signup', 'api', 'help', 'null', 'undefined')`.
- `display_name`: `varchar(40)`
- `bio`: `varchar(200)`
- `avatar_color`: `text` not null default `'text-primary'` (one of 8 deterministic color tokens).
- `is_private`: `boolean` not null default `false`.
- `created_at` & `updated_at`: `timestamptz` with automatic updated_at trigger.

### Row Level Security (RLS) Rules

- **`public.profiles`**:
  - **SELECT**: Viewable by anyone if `is_private = false`, or if viewer is the profile owner (`auth.uid() = id`).
  - **INSERT / UPDATE / DELETE**: No client-side write policies. All writes go through server actions (enforced via migration `drizzle/0016_lock_client_writes.sql`). New profile creation is handled by the secure `handle_new_user` trigger on `auth.users`, and deletion cascades from auth user deletion.

### Standing Security & Authentication Rules

- **Profile load fails closed. Never fabricate a profile after a database error.**
- **Client roles (`anon`, `authenticated`) never write. All writes go through server actions. New tables get SELECT policies only; any new INSERT/UPDATE/DELETE policy needs explicit approval.**
- _*Never read or print .env* files or any secret values._*
- **Never guess, brute-force or reuse credentials, and never sign in to any account the user has not given you. Never query auth.users.**
- **If a task needs a signed-in session, say it needs the user and skip it; do not work around it.**

---

## 7. Catalog & Importer Architecture (Phase 3 & Extensions)

### Catalog Database Schemas

- **Canonical Titles (`titles`)**: Stores core metadata (`title_ov`, `title_en`, `title_canonical`, `type`, `format`, `status`, `release_year`, `release_season`, `synopsis`, `total_episodes`, `total_chapters`, `total_volumes`, `cover_source_url`, `is_publishable`, `is_admin_locked`, `trailer_youtube_id`, `trailer_first_seen_at`).
- **Rights Gate (`is_publishable`)**: Boolean flag controlling whether a title is accessible to public users and search queries. Unpublishable titles are visible only in dev mode (`isDevUnpublishedMode()`) or admin views.
- **External IDs & Provenance**: Tracks sources (`sources`) and mappings (`title_external_ids`, `title_provenance`) for imported media records.
- **Media Taxonomies**: Relational tables linking `genres`, `studios`, `people`, and `staff_credits`.

---

## 8. Search & Detail Architecture (Phase 4)

- **Trigram Search (`searchTitles`)**: Powered by PostgreSQL `pg_trgm` with exact-match prefix ranking boosts, rights-gating filters, and server-side limit clamping.
- **Global Search Overlay (`⌘K`)**: Responsive keyboard-navigable search modal querying `/api/search` with per-IP rate limiting and debounced queries.
- **Title Detail Page (`/title/[slug]`)**: Dynamic metadata, canonical details, trailer lightbox modal, community verdict meter, official streaming links, user review list, and rights gate protection.

---

## 9. Ratings, Library & Reviews Architecture (Phase 5)

- **4-Tier Verdict System**: Skip (1), Decent (2), Recommended (3), Masterpiece (4) defined in `src/lib/verdict-config.ts`.
- **Verdict Summaries (`titles_verdict_summary`)**: Trigger-maintained summary counts and rescaled weighted averages (0.0 to 10.0 scale).
- **Media Library Tracking (`user_library_items`)**: Status tracking (`watching`, `completed`, `plan_to`, `on_hold`, `dropped`) with progress counts.
- **User Reviews (`reviews`)**: User text reviews with spoiler toggles, reaction counts, and trigger-maintained like counts (`review_likes_count_trigger`).

---

## 10. Following, Collections, Text Posts & Public Timeline Architecture (Phase 6 / Stage 1)

- **Follow Relationships (`follows`)**: Asymmetric follow graph with `pending` and `accepted` states for private account protection.
- **Collections (`collections`, `collection_items`)**: User-curated media lists with cover assignments, reordering, and privacy controls.
- **Timeline Feed (`posts`)**: Aggregated activity feed supporting text posts, reviews, collection shares, verdict shares, and badges.

### Feed Ordering Architecture (Instagram-Style Unseen-First)

- **Single Instagram-Style Feed**: Replaces separate Following/Discover tabs with a unified timeline ordered by unseen content first for logged-in viewers.
- **Two-Phase Ordering for Authenticated Viewers**:
  - **Phase 1 (Unseen Posts)**: Posts authored by the viewer or accepted-followed users with `created_at > cutoff`, ordered by `(created_at DESC, id DESC)`. Single author set query using `user_id IN (SELECT following_id FROM follows WHERE follower_id = viewer AND status = 'accepted' UNION SELECT viewer)`.
  - **Phase 0 (Historical & Discovery Posts)**: All other visible public posts (and private where viewer is accepted follower) excluding Phase 1 posts, ordered strictly by `(created_at DESC, id DESC)`.
  - **Mid-Page Fill**: When Phase 1 runs out mid-page, remaining capacity is filled from Phase 0 in the same query response, marking the inline caught-up divider.
  - **Cutoff Computation**: `cutoff = GREATEST(profiles.feed_seen_at, now() - feed_unseen_window_days)`. If `feed_seen_at` is null, window only.
- **Four-Part Keyset Cursor**: Format `phase|isoDate|uuid|cutoffISO` encoded as base64. Strictly validated on server (phase 0/1, valid ISO dates, UUID, cutoff not future > 60s, cutoff not older than 90 days). Malformed or cross-session cursors return an error. Client dedupes by post id as an additional safety net.
- **Caught-Up Divider**: Clean inline separator ("You're all caught up" / "You're all caught up on people you follow" if 0 unseen posts) rendered right after the last Phase 1 post. Rendered only when viewer follows at least one user or has own unseen posts. Never shown for guests.
- **Automatic Feed Seen Ratchet (`markFeedCaughtUpAction`)**: Triggered via `IntersectionObserver` when the inline caught-up divider scrolls into view (once per page-1 session). Ratchets `profiles.feed_seen_at = GREATEST(feed_seen_at, post.createdAt)` capped at `now()`. Guarded by `requireActiveUser` and AST checked.
- **New Posts Floating Pill**: Appears when window gains focus (`visibilitychange`), throttled to at most once per 60s via `getNewPostsCountAction`. Excludes viewer's own posts and caps at 99 (`99+ new posts`). Clicking smoothly scrolls to top and reloads the fresh feed.
- **Server-Side Filter Pills**: Server-side filtering by `postType` (`all`, `text_post`, `review`, `collection`), each paginating cleanly with its own keyset cursor.
- **Admin Controls**:
  - `feed_prioritize_following` (`{ enabled: boolean }`, default true): Global kill-switch; when false, reverts feed to pure newest-first for everyone.
  - `feed_unseen_window_days` (integer 1-30, default 3): Number of days back to look for unseen followed posts.
- **Guest Protection**: Guests are strictly confined to pure newest-first, limited to `guest_feed_preview_count` (0-20, default 4), cannot paginate with cursors (ignored on server), and receive a lock card when additional posts exist.

---

## 11. In-App Notifications & Real-Time Delivery (Phase 7)

### Database Schemas & Types

- **`public.notifications`**:
  - `recipient_id`: references `auth.users(id)` ON DELETE CASCADE.
  - `actor_id`: references `auth.users(id)` ON DELETE CASCADE null (for system notices).
  - `type`: `'follow_request' | 'follow_accepted' | 'new_follower' | 'review_like' | 'post_like' | 'comment' | 'reply' | 'message' | 'collection_like'`.
  - `follow_id`: references `public.follows(id)` ON DELETE CASCADE null.
  - `review_id`: references `public.reviews(id)` ON DELETE CASCADE null.
  - `title_id`: references `public.titles(id)` ON DELETE CASCADE null (denormalized for fast rendering).
  - `is_read`: boolean default `false`.
  - Indexes on `(recipient_id, created_at desc)` and `(recipient_id, is_read)`.

### Notification Creation & Strict Rules

1. **NO SELF-NOTIFICATIONS**: Actions performed on one's own content (e.g. self-follow, self-like) never create notification rows.
2. **LIKE / UNLIKE IDEMPOTENCY**: Liking creates a notification for the content author. Unliking does **not** delete the notification row.
3. **FOLLOW WORKFLOWS**:
   - Following a private profile creates `follow_request`.
   - Following a public profile creates `new_follower`.
   - Approving a follow request creates `follow_accepted` for the original requester.
   - Denying a follow request creates no notification.
4. **REALTIME DASHBOARD REQUIREMENT**:
   - Supabase Realtime publication is added via migrations (`drizzle/0004_phase7_notifications.sql`, `0019_reply_tags_and_message_notifications.sql`).
   - One-time dashboard confirmation: Database > Publications > enable for the `notifications` table.
5. **ROW LEVEL SECURITY (RLS)**:
   - **SELECT / UPDATE**: Authenticated users can only read and mark-as-read their own notifications (`auth.uid() = recipient_id`).
   - **INSERT**: Server-only (notifications are created strictly within authenticated server actions).
   - **DELETE**: No client delete policy.

---

## 12. Community & Hub Architecture (Kanongram & Trailers)

### 12.1 Kanongram Hub Architecture & Top Section Strip

- **Unified Hub Layout**: Kanongram serves as the centralized social and media discovery hub for Kanon Light.
- **Header Navigation**: In the header's icon nav row, Kanongram is a plain single link to `/kanongram` without an expandable accordion dropdown.
- **Top Section Strip (`KanongramNavStrip`)**:
  - Sticky at the top of the Kanongram main area across both desktop and mobile viewports.
  - Strict Section Order:
    1. **Kanongram** (`community`): Global timeline activity (text updates, reviews, collections, verdict shares).
    2. **Chats** (`chats`): 1-on-1 direct messaging and mutual-follow group chats (Phase 10, authenticated only).
    3. **People** (`people`): Member and critic profile discovery with debounced trigram search (authenticated only).
    4. **News** (`news`): Curated & approved anime/manga news feed with aggregated ANN dispatches and community submissions (Phase 13).
    5. **Trailers** (`trailers`): Dedicated anime and manga PVs section with inline expand-in-place video playback.
  - **Responsive Formatting**:
    - Desktop (`>= sm`): Icon + text label pill (`sm:px-4 sm:py-2`).
    - Mobile (`< sm`): Ergonomic icon-only buttons with `min-h-[44px] min-w-[44px]` touch target, `aria-label`, tooltip discovery, and `focus-visible:ring-ring` focus indicators. Replaces legacy horizontal text pills.
  - **Indicator Dots & Badges**:
    - **Chats**: Displays a live unread indicator dot if `initialConversations.some(c => c.isUnread)` or numeric request badge if `initialRequests.length > 0` using data `KanongramClient` already holds.
    - **Trailers**: Displays a new release indicator dot when `newReleases.length > 0`.
- **Disambiguation on Groups (Club Groups vs Group Chats)**:
  - **Club Groups (Removed)**: The legacy Phase 9 club groups feature with standalone forums/pages (`groups` table) was completely removed in migration `0007_remove_club_groups.sql` in favor of universal Timeline Text Posts. There are no club groups or separate group page routes.
  - **Group Chats (Phase 10, Live)**: Multi-user direct message conversations (`conversations.type = 'group'`) gated strictly to mutual-follow relationships (all invited members must mutually follow the creator, up to 10 participants). They live entirely inside the **Chats** tab (`/kanongram?tab=chats`) via `ChatHub` and `NewChatDialog`.

### 12.2 Canonical Trailers Surface & "New Releases" Tracking (`trailer_first_seen_at`)

- **Single Canonical Trailers Surface**: Trailers browsing lives canonically at `/kanongram?tab=trailers`. The legacy standalone `/trailers` route performs an immediate server-side HTTP redirect to `/kanongram?tab=trailers`, forwarding all query parameters (`type`, `cursor`, etc.).
- **First-Seen Tracking Column (`trailer_first_seen_at`)**:
  - Nullable `timestamptz` column added in migration `drizzle/0009_trailer_first_seen.sql`.
  - **Honest Signal Definition**: Populated once when a title's official `trailer_youtube_id` is first recorded/discovered by the Kanon Light batch importer. Never overwritten on subsequent re-imports if already set.
  - Represents when the trailer was newly recorded on Kanon Light, NOT an unverified real-world YouTube premiere timestamp.

---

## 13. Content Security Policy (CSP) & Security Boundaries

### Content Security Policy (CSP) Architecture

- Defined in `next.config.ts`.
- `style-src 'self' 'unsafe-inline'`: Required for `next-themes` dynamic `:root` accent CSS variables and Tailwind style injection without layout shifts.
- `script-src 'self' 'unsafe-inline' 'unsafe-eval'`: Required for Next.js App Router client hydration and Turbopack runtime.
- `connect-src 'self' https://*.supabase.co wss://*.supabase.co`: Required for Supabase Auth API calls and Realtime websocket subscriptions.
- `img-src 'self' blob: data:` & `font-src 'self'`: Strict local image and font delivery (no external third-party assets).

### Strict Server-Only Rule for Service Role Key

- `SUPABASE_SERVICE_ROLE_KEY` is strictly used in server-only code guarded with `import "server-only"`.
- It is never exposed to the client or imported by client components.

---

## 14. Database Migrations (0000–0039)

- Migrations are defined as static SQL artifacts in `drizzle/` (`0000_phase2_profiles.sql` through `0033_academy.sql`).
- **STRICT MANUAL APPLICATION**: Migrations are **ONLY EVER applied manually by the developer in the Supabase SQL Editor**.
- **NO AUTO-APPLY / NO SCRIPTS**: AI agents and automated scripts MUST NEVER run migrations directly against the database or execute helper scripts (no `drizzle-kit push`, no `drizzle-kit migrate`, no `apply-migration-*.ts`). Migration files are prepared as static SQL artifacts in `drizzle/` and handed off to the user to review and run in the Supabase SQL Editor.
- **APPLIED MIGRATIONS ARE NEVER EDITED**: Once applied to any live database, a migration file is immutable. Any fixes, column alterations, or constraint updates strictly go into a new incremented numbered file (e.g. `0023_suspended_by_set_null.sql`).
- **MIGRATION PREREQUISITE (0032)**: `drizzle/0032_user_badges.sql` must be executed manually in Supabase before deploying any frontend surfaces or queries that read `user_badges`.
- **MIGRATION PREREQUISITE (0033)**: `drizzle/0033_academy.sql` must be executed manually in Supabase before deploying any frontend surfaces or queries that read academy tables.
- **MIGRATION PREREQUISITE (0035)**: `drizzle/0035_platform_v2.sql` must be applied before turning on any Platform v2 switch (section 36). Every v2 query fails soft (empty or `null`) while it is missing. Applied to the live database (confirmed Dec 10, 2026).
- **MIGRATION 0034 (applied, immutable)**: `drizzle/0034_six_verdicts.sql` moved verdicts to 1..6 and is applied to the live database. Do not edit it.
- **MIGRATION 0036 (optional)**: `drizzle/0036_verdict_summary_recount.sql` recounts `titles_verdict_summary` from `ratings` (fixes rows the original 0034 step 5 skipped). It needs 0034, is safe to re-run, and was a no-op on the live database. `scripts/check-0034-0036.sql` is a read-only check of migration state and summary drift.
- **MIGRATION 0037 (applied, immutable)**: `drizzle/0037_title_views.sql` adds `title_views_daily` (per-title daily view counts, RLS on, no client grants), an index on `external_ids(title_id)`, and turns stored `source_popularity_rank = 0` (the source's "not ranked yet") into `NULL`. Applied to the live database (Dec 10, 2026); fixes go in a new file. While the `viewTrending` switch is off, Trending uses popularity and view pings are ignored.
- **MIGRATION 0038 (applied, immutable)**: `drizzle/0038_title_interests.sql` adds `title_interests` (one 🔥 "Interested" vote per member per title, RLS on, no client grants). Applied to the live database (Dec 12, 2026); fixes go in a new file.
- **MIGRATION 0039 (applied, immutable)**: `drizzle/0039_title_relations.sql` adds `title_relations` (the source's links per title: Sequel, Prequel, Adaptation, ... with the other end stored as `related_domain` + `related_external_id`), `title_relation_checks` (when each title's links were last fetched) and an index on `external_ids(domain, external_id)`. RLS on, no client grants; written only by `import:relations`. Applied to the live database (Dec 12, 2026); fixes go in a new file.

---

## 15. NOT-BUILDING-YET List (Strict Prohibition)

**Do NOT build or add any of the following features on your own until explicitly directed in their scheduled phase:**

- ❌ Email / Push notification delivery
- ❌ Notification preferences / mute settings UI
- ❌ Comments on text posts and verdict shares (comments on reviews and collections are enabled in Phase 15; comments on other entities remain prohibited)
- ❌ Image / video user post uploads (all visual avatars/covers are pure CSS/SVG generated)
- ❌ Badge unlocking engine (reserved for later gamification)
- ❌ Taste Circle / taste-matching (reserved for Phase 8)
- ❌ Payment or subscription systems
- ❌ AI / Machine Learning integrations
- ❌ Direct external anime/manga API calls from the client/app
- ❌ **Poster images (`cover_source_url` from catalog) are rendered strictly for local development visual preview purposes only. In production and public releases, all catalog items are protected by the rights gate (`is_publishable = false`) and standard pure CSS/SVG generated art is used unless replaced by explicitly licensed commercial media.**
- ❌ **Export components (Story and Post export cards) must NEVER render `cover_source_url` — they strictly render `GeneratedCover` with CSS/SVG gradients only.**
- ❌ **Vibe Chart / Weighted Genre Radar Chart**: Explicitly decided against (no real weighted genre data to support it in catalog).

---

## 16. "Where to Watch / Where to Read" & Streaming Links Architecture

- **Official Streaming Sources (`title_streaming_links`)**: Sourced via Jikan `/anime/{id}/full` for anime titles. Stores `platform_name`, `url`, `source_id = 'jikan'`. Rendered prominently at the top of the "Where to Watch" module.
- **Affiliate & Search Fallbacks**: Fallback search links provided for licensed legal platforms (Crunchyroll, Netflix, Hulu, HIDIVE) when official direct streams are absent.

---

## 17. Verdict Share & Social Export Architecture

- **Verdict Share Card (`VerdictSharePostCard`)**: Clean canvas rendering the user's logged verdict, community score badge, and distribution breakdown.
- **Social Export Dialog (`ShareVerdictDialog`)**: Client-side PNG export (`html-to-image`) of a 1080x1920 Story and a 1080x1350 Post card. `share-card-model.ts` (pure) decides everything the cards show; `verdict-export-templates.tsx` only draws.
  - The card leads with "@username's verdict" and glows in that tier's colour. It adds a hot take line (2+ tiers from at least 3 other verdicts), one line of the sharer's own spoiler-free review (max 140 characters), and the Kanon Score with the verdict mix.
  - The poster (`SharePoster`) is drawn from type and gradients. `cover_source_url` is never used.
  - The Story card has a QR code (`qr-code.tsx`, `qrcode-generator`) to the title page.
- **Shared links**: copied links carry `?from=<username>` unless the sharer is private. With the `invites` switch on, the title page shows `SharedByBanner` linking to `/join/<username>` (same eligibility as invites, hidden for the sharer). The canonical URL stays clean.
- **Link previews** (`sharePreviews` switch, default OFF): `/title/[slug]/share-image` draws a 1200x630 image (title, Kanon Score, verdict mix) and title metadata points to it. 404 while off or for hidden titles. It lives outside `/api` because `robots.txt` blocks `/api`.

---

## 18. Direct Messages, Mutual Groups & User Blocking Architecture (Phase 10)

- **1-on-1 Direct Messages**: Instant conversation creation between followers; direct message requests for non-followers.
- **Mutual-Follow Group Chats**: Multi-user group conversations gated strictly by mutual-follow relationships (all invited members must mutually follow the creator, up to 10 participants). Group chats live inside the Chats hub (`conversations.type = 'group'`).
- **Clarification on Groups**: Kanon Light does not feature standalone club groups, forums, or group page routes (legacy club groups were removed and dropped in migration `0007_remove_club_groups.sql`). All group functionality refers exclusively to mutual-follow group chats within the messaging system.
- **Asymmetric User Blocking (`blocks`)**: Blocks prevent messaging, comments, follows, and interactions between parties.
- **Real-Time Delivery & Fallback**: Dual-layer architecture combining Supabase Realtime channel subscriptions with a resilient 4-second polling fallback.

---

## 19. Universal Post Sharing to Chat Architecture (Phase 11)

- **Universal Share Button**: Integrated into `PostCardShell` across all 5 post types (`review`, `verdict_share`, `collection`, `text`, `badge`).
- **Shared Post Attachment**: Messages support `shared_post_id` referencing `posts.id`.
- **Recipient Privacy Enforcement**: Shared posts from private accounts are strictly hidden from non-followers with a neutral fallback bubble.

---

## 20. Dynamic Motion Redesign & Depth Tokens (Phase 12)

- **Motion Dependency Standard**: Standardized on `motion/react` v13+; `framer-motion` package removed.
- **Motion Primitives**: `usePrefersReducedMotion`, `StaggerList`, `PressableCard`, `TabTransition`, and `LikeButton` with tactile spring physics.
- **Strict A11y Compliance**: When `prefers-reduced-motion: reduce` is enabled, all animations degrade instantly with 0s duration and zero transforms.

---

## 21. Generated Cover Art Architecture (`src/components/ui/generated-cover.tsx`)

- **Deterministic Hash Function**: 32-bit FNV-1a algorithm hashing `titleId || title` to produce consistent numerical seeds across all pages and sessions.
- **Palette Generation**: 12 curated dark/cinematic multi-layer radial and linear gradients built strictly from token CSS variables (`--primary`, `--brand-red`, `--purple`, `--cyan`, `--amber`, `--rose`, `--success`, `--border`).
- **Geometric Texture Patterns**: 4 lightweight inline SVG motifs (diagonal architectural bands, concentric radiance arcs, dot matrix grid, isometric diamond wireframe) rendered at low opacity (`50-70%`) below typographic layers.
- **Decoupled Informational Badges**: Media type badges (`Anime`, `Manga`, `Manhwa`) use neutral token styling (`bg-surface/90 text-text border-border/80 rounded-md font-mono font-bold tracking-wider`) clearly distinct from verdict colors.
- **Dev-Preview Only Poster Images & Pure CSS/SVG Production Standard**: Poster images (`cover_source_url` from catalog) are rendered strictly for local development visual preview purposes only. In production and public releases, all catalog items are protected by the rights gate (`is_publishable = false`) and standard pure CSS/SVG generated art is used unless replaced by explicitly licensed commercial media.

---

## 22. News Architecture & Ingestion System (Phase 13)

- **Two Distinct Sources**: Aggregated RSS feeds (Anime News Network) and Community submissions (user & admin submissions).
- **RSS Ingestion CLI**: Standalone batch importer command (`pnpm --filter kanon-importer import:news`) with XML parsing, word-boundary excerpt truncation (max 500 chars), and unique partial index deduplication on `(source_url) WHERE source_type = 'rss'`.
- **Community Submission Queue**: User submissions rate-limited to 5/hr, reviewed by administrators via `/admin/news`.

---

## 23. Admin Dashboard, Moderation System & Standing Rule (Phase 14)

### Database-Backed Role System

- Role check is strictly backed by `profiles.role = 'admin'` via `isAdmin(userId | profile)` in `src/features/admin/auth.ts`.
- Legacy environment variables (`ADMIN_USER_ID`, `ADMIN_EMAIL`) and fallback checks are completely eliminated.
- Initial admin bootstrap is performed via a manual one-time SQL snippet executed by the developer in the Supabase SQL editor:
  ```sql
  UPDATE public.profiles
  SET role = 'admin'
  WHERE id = (
    SELECT id FROM auth.users WHERE lower(email) = lower('your-email@example.com')
  );
  ```
- **Client Write Lock Architecture (`drizzle/0016_lock_client_writes.sql`)**:
  - Drops all INSERT/UPDATE/DELETE/ALL policies across all public tables for client roles (`anon`, `authenticated`).
  - Guarantees that client connections cannot tamper with privileged columns (`role`, `is_suspended`), follow relationships, counters, or moderation locks. All database writes are strictly performed via server actions through the direct backend pool.
  - **Server Action Export Rule**: Files with `"use server"` must export async functions only (or compile-time types/interfaces). Non-async exports (e.g. schemas, objects, sync helper functions) must live in companion modules (such as `schemas.ts`, `rules.ts`, or validation modules) to prevent Next.js runtime error `"A 'use server' file can only export async functions, found object"`. Enforced via vitest guard test `src/lib/server-actions-guard.test.ts`.

### User Suspension Architecture (Phase 16 Redesign)

- **Audit & Schema (`drizzle/0022_user_suspensions.sql`, `drizzle/0023_suspended_by_set_null.sql`)**:
  - `user_suspensions` tracks full historical audit log of suspensions: `id`, `user_id`, `reason` (5-500 chars), `suspended_by` (nullable with `ON DELETE SET NULL`), `suspended_at`, `lifted_at`, `lifted_by`.
  - Active suspension is uniquely indexed where `lifted_at IS NULL`.
  - `profiles.is_suspended` is maintained synchronously as a fast lookup flag.
  - RLS enabled; no client policies (service-role only).
- **Central Action Guard (`requireActiveUser` in `src/lib/auth`)**:
  - All mutating server actions enforce `requireActiveUser()`. Returns `{ ok: true, user }` or `{ ok: false, error, code: 'unauthenticated' | 'suspended' }`.
  - Explicit allowlist of operations a suspended user MAY perform:
    - `logout` (`logoutAction`, `logoutAllDevicesAction`)
    - `delete_review` (`deleteReviewAction`)
    - `delete_post` (`deleteTextPostAction`)
    - `delete_comment` (`deleteCommentAction`)
    - `delete_collection` (`deleteCollectionAction`)
    - `delete_account` (`deleteAccountAction`)
    - `read_suspended` (`/suspended`)
    - `appeal_suspension` (`submitAppealAction`, one appeal per suspension, Platform v2 `appeals` switch)
  - Any other mutating operation or content creation is blocked server-side with code `'suspended'`.
- **Node-Runtime Route Protection & `/suspended` Flow**:
  - Proxy/middleware sets `x-pathname` header; `RootLayout` inspects `session.profile.isSuspended` and redirects suspended users to `/suspended` (bypassing only `/suspended`, `/login`, `/logout`, `/auth/callback`, `/account-deleted`, and static assets). Zero edge DB hits.
  - `/suspended` page renders in isolation without app shell chrome (no header, nav, or search), displaying active suspension reason, date, optional support contact (`SUPPORT_CONTACT`), and an active "Log out" button.
  - Active open tabs receive `{ code: 'suspended' }` via notification polling or action responses, immediately redirecting to `/suspended`. Non-suspended visitors to `/suspended` are redirected to `/`.
- **Admin Moderation Flow (`/admin/users`)**:
  - Suspending requires a reason (5-500 chars) via `suspendUserSchema`.
  - Admin users page displays active reason and full historical suspension log (displaying "Deleted admin" when `suspended_by` is null).
  - Admins cannot suspend themselves or other admins. Unsuspending updates `lifted_at`/`lifted_by` and clears `profiles.is_suspended`.
- **Suspended Users Hidden from Discovery (Option B)**:
  - **Public Profile (`/u/[username]`)**: Evaluated via pure function `canViewFullSuspendedProfile`. Non-admin viewers receive a minimal card ("This account is suspended") with zero bio, stats, counts, reviews, posts, collections, or follow/message buttons. Admins retain full profile access with the red "Account suspended" badge.
  - **Discovery Exclusion**: Suspended users are strictly filtered out from user search (`searchUsers` / `/api/search/users`), the Kanongram People tab, suggested profiles (`getSuggestedProfiles`), followers/following lists and counts (`getFollowersList`, `getFollowingList`, `getFollowCounts`), group chat member pickers (`listMutualFollowers`), and post share pickers (`listShareableConversationsAction`). Admin user search (`listUsersAction`) continues to find them.
  - **Server Action Target Guard**: Mutating actions refuse targeting a suspended user as the recipient/object (`followUserAction`, `startDirectConversationAction`, `sendMessageAction`, `addGroupMemberAction`, `respondFollowRequestAction`), returning plain error `"This account is unavailable."`. Existing follow and conversation rows remain intact.
  - **Existing Chat Display**: Direct conversations with suspended users display as "Suspended user" in the chat list and conversation header with a "Suspended" pill badge. The thread remains scrollable and readable, while the composer renders a disabled `"This account is unavailable."` banner.

### Catalog Admin Lock

- `titles.is_admin_locked`: When an administrator edits title metadata via `/admin/catalog`, `is_admin_locked` is set to `true`.
- The batch catalog importer (`importer/src/pipeline/persist.ts`) checks `is_admin_locked` before updating any canonical title record; if locked, importer overwrites are skipped to protect human curation.

### Polymorphic Reports Queue

- `reports` table tracks flagged content across `'user' | 'review' | 'post' | 'collection' | 'message' | 'news_item'`.
- Report entry points are embedded on post cards (`PostCardShell`), review cards (`ReviewCard`), and user profiles (`/u/[username]`).
- Reports are processed in `/admin/reports` with "Resolve" and "Dismiss" controls, alongside quick-action delete hooks.

### Content Deletion & Admin Override

- Admin override bypass implemented across core user content deletion actions (`deleteReviewAction`, `deleteTextPostAction`, `deleteCollectionAction`, `deleteMessageAction`), allowing either the original author or an administrator to delete offending content.

### STANDING RULE FOR FUTURE EXPANSIONS

> **MANDATORY**: Every new user-facing feature must include a corresponding admin control (at minimum: ability to delete/moderate the content it creates) before being considered launch-ready — design this in parallel with the feature, not as a follow-up.

---

## 24. Comments on Reviews & Collections Architecture (Phase 15)

### Scope & Structure

- **Allowed Targets**: Reviews and Collections only. Comments on text posts and verdict shares remain strictly prohibited.
- **Hierarchy & Depth**: Maximum of 1 level of replies (top-level comment + flat replies). Replies to replies are strictly rejected at both server action and database trigger boundaries.
- **Content Format**: Plain text, 1 to 500 characters (trimmed). Optional `contains_spoilers` boolean flag. No rich links, formatting, @mentions, or image attachments. No editing.

### Access Control, Visibility & Blocking

- **Permissions**: Posting requires an authenticated, non-suspended user (`assertCanPerformAction`). Logged-out users can read public threads with a "Log in to comment" prompt.
- **Visibility Inheritance**: Comments inherit the visibility of their parent target (review or collection). Visibility is enforced in server queries only (via Drizzle ORM direct connection); client roles have zero direct read policies. If a review is private, only the author or accepted followers can read and comment. Private collections are owner-only.
- **Bidirectional Blocking**: If either user has blocked the other (`checkBlockStatus`), they cannot comment on each other's content. Comments written by a blocked user are masked with a placeholder ("Comment from a blocked user") if they have visible replies, or hidden if leaf.

### Locks & Kill Switch

- **Target Owner Lock**: `comments_disabled` boolean flag on reviews and collections, toggleable by the row owner via server action.
- **Admin Target Lock**: `comments_admin_locked` boolean flag on reviews and collections, editable only by administrators via server actions.
- **Global Kill Switch**: Stored in `app_settings` under key `comments_enabled`. When disabled or query throws, all comment posting operations fail closed. Existing comments remain readable.

### Deletion & Tombstone Rules

- **Deletion Authorization**: Allowed for (a) the comment author, (b) the target review/collection owner, and (c) platform administrators.
- **Tombstone Semantics**:
  - Top-level comment with active replies: soft-deleted (`deleted_at = now()`, body cleared to empty string `''`, displayed as "Comment deleted").
  - Top-level comment with NO replies: permanently hard-deleted.
  - Replies: always hard-deleted.
  - Orphan Tombstone Cleanup: A database trigger (`trg_handle_orphan_tombstone`) automatically deletes a tombstoned top-level comment when its last remaining reply is deleted.

### Trigger-Maintained Metrics & Anti-Tampering

- Implemented via migration `drizzle/0017_comments.sql`.
- `comment_count` on `reviews` and `collections` is trigger-maintained (`trg_maintain_comment_count`) across INSERT, soft-delete UPDATE, and DELETE.
- Client roles cannot alter `comment_count` or `comments_admin_locked` as client write policies are dropped across all public tables (`0016_lock_client_writes.sql`).

### Rate Limits & Notifications

- **Rate Limits**: 30 comments per hour per user via `checkRateLimit`, plus a 10-minute duplicate text guard on the same target.
- **Notifications**: Top-level comments notify the target owner. Replies notify the replied-to comment author only (never self, never if blocked). Targeted deep links take the user directly to the review or collection (`/title/{slug}?review={reviewId}&comments=open&comment={commentId}` or `/collections/{id}?comments=open&comment={commentId}`) and auto-expand only the targeted item.

### UI Contract & Client Architecture

- **Lazy Loading**: Comments are NEVER rendered eagerly for every review in a list or feed. Review cards (`ReviewCard`, `ReviewPostCard`) and collections (`/collections/[id]`) render an expandable "N comments" trigger button. The thread loads lazily on expand via `loadCommentsAction` to prevent running dozens of comment queries on initial feed/title render. Only the matching review card or collection auto-expands when targeted in the URL.
- **Server Action Boundary**: Client code never calls DB queries directly with client-supplied viewer IDs. Thin server actions `loadCommentsAction`, `loadRepliesAction`, and `loadCommentContextAction` securely resolve `viewerId` from the active server session via `getCurrentUser()`.
- **Composer Specifications**: Top-level textarea with visible `<label>`, live 500-character counter (`computeCommentRemaining`), empty/whitespace submit disablement, "Contains spoilers" checkbox, loading spinner, and inline error feedback. Rendered strictly as plain text using `whitespace-pre-wrap` (zero `dangerouslySetInnerHTML`, no auto-linking, no markdown, no editing, no likes, no image attachments; typing @ in the body has no special meaning).
- **Reply Hierarchy & Reply Tags (Depth Limit = 1)**: Flat hierarchy with a maximum depth of 1 (Instagram style). A Reply button appears on top-level comments AND on replies. Clicking Reply opens the inline composer under that comment with a "Replying to @username ✕" indicator. The server accepts `replyToCommentId` and derives `parentId = (replied comment's parentId ?? its own id)` and `replyToUserId = replied comment's author` (null if replying to oneself); client-supplied parent or user IDs are never trusted. In the thread, each tagged reply renders `@username` (mint accent text linking to `/u/username`) before the body. If the tagged user is blocked or deleted, the server returns `replyToUsername = null` and the tag is hidden.
- **Targeted Deep Links & Context Loading**: When arriving via `?comment={commentId}`, `loadCommentContextAction` validates target visibility, returns the top-level thread containing that comment with its replies, pins the thread at the top, scrolls it into view once, and highlights the target comment with a static ring (no keyframe animations, strict `prefers-reduced-motion` compliance). If the comment is deleted, hidden, or blocked, it silently falls back to the normal list.
- **Tombstones & Blocked Privacy**: Deleted comments display "Comment deleted" and keep replies accessible while completely blanking the author (`maskCommentAuthor` returns empty username/displayName and neutral avatar; the UI never receives who wrote a deleted comment). Blocked users' comments display a clean placeholder ("Comment from a blocked user") with no body or action buttons.
- **Composer & Thread States**: Handles all 6 system states: `active`, `login_required` ("Log in to comment"), `suspended` ("Account suspended. You cannot post comments."), `global_paused` ("Comments are paused right now across the platform."), `admin_locked` ("Comments on this discussion have been locked by a moderator."), and `owner_disabled` ("The author turned comments off for this post."), alongside empty state ("No comments yet") and loading skeleton with error retry.
- **Moderation & Owner Controls**: Target owners can toggle discussion comments on/off via `toggleCommentsDisabledAction`. Comment authors, target owners, and platform administrators can delete comments with a confirmation dialog. Non-authors can report comments via `ReportDialog` with `targetType: 'comment'`. Admin moderation locks surface a subtle "Locked by moderator" badge.
- **Design Tokens & Accessibility**: Pure design tokens only (`bg-surface`, `bg-surface-2`, `text-primary-foreground`, `focus-visible:ring-ring`, etc.; zero raw hex), flat matte styling, mint accent for primary actions, 44px minimum touch targets, visible focus rings, and strict `prefers-reduced-motion` compliance (`motion-safe:animate-spin`, `motion-safe:animate-pulse`).

---

## 25. Collections Directory (/collections)

Public directory for discovering community-curated collections of anime, manga, and manhwa.

- **Visibility & Invariant Rules (`isCollectionListable`)**: A collection is listed if and only if:
  1. Global directory switch is enabled (`app_settings` key `collections_directory_enabled = {"enabled": true}`).
  2. Collection is marked public (`is_public = true`).
  3. Creator profile is public (`profiles.is_private = false`). Collections from private profiles never appear.
  4. Creator is not suspended (`profiles.is_suspended = false`).
  5. Not admin-hidden (`collections.admin_hidden_from_directory = false`).
  6. Not unlisted by owner (`collections.directory_unlisted = false`).
  7. No bidirectional block relationship between creator and the viewer.
  8. Contains at least one visible rights-gated title (under `!isDevUnpublishedMode()`, only titles with `is_publishable = true` count toward counts and covers).
- **Navigation & Layout**: Accessible at `/collections`, linked in the header nav row between Browse and Kanongram.
- **Card Presentation**: 20px rounded matte card (`DirectoryCollectionCardComponent`) featuring a dynamic poster collage (up to 4 covers using rights-gated covers), collection name, description (clamped), title count, comment count, creator avatar linking to `/u/{username}`, and integrated `FollowButton` (reusing follow flow with Follow / Requested / Following states; hidden on own collections; routes to login if unauthenticated).
- **Search, Filter & Sort**: Search by collection name, description, or creator username; filter by media type contained (`anime`, `manga`, `manhwa`, `novel`); keyset cursor pagination with 3 sort orders: Newest (`created_at DESC`), Most titles (`visible_item_count DESC`), and Most discussed (`comment_count DESC`), with 24 items per page and "Load more".
- **Admin Featured Strip**: Top staff-curated strip showing up to 6 collections ordered by `featured_at DESC`. Automatically hidden when empty or when search/filter/sort is active.
- **Owner & Admin Controls**:
  - Owner: "Unlist from directory" toggle on `/collections/[id]` via `toggleCollectionDirectoryUnlistedAction` (guarded by ownership and suspension checks). Unlisted collections remain accessible by link and profile.
  - Admin: Hide from directory and Feature/Unfeature controls on `/collections/[id]` and `/admin/content` (server-enforced max 6 featured limit), plus global feature kill switch on `/admin` dashboard.
- **Security & Performance**: Zero client DB policies (server-only reads/writes via Drizzle connection pool). Batched preview covers (1 query) and follow statuses (1 query), resulting in 3-5 total queries per page load with zero N+1 overhead.

---

## 26. Social Proof: "Liked by people you follow"

Server-rendered social proof display surfacing likes and favorites from accounts the viewer follows across all discovery and feed surfaces.

- **Storage & Actions**:
  - **Title Favorites (`title_favorites`)**: Composite PK `(user_id, title_id)` tracking user favorites. Toggled via `toggleTitleFavoriteAction` with auth and suspension verification.
  - **Collection Likes (`collection_likes`)**: Composite PK `(user_id, collection_id)` tracking collection likes. Toggled via `toggleCollectionLikeAction` with auth, suspension, and collection visibility checks. Maintained via database trigger `collection_like_count_trigger` (`handle_collection_like_count()` on INSERT or DELETE, drafted in migration `drizzle/0027_collection_likes_trigger.sql`) which recomputes `collections.like_count` from `SELECT count(*) FROM collection_likes`, guaranteeing accurate decrements even when accounts are cascade-deleted.
  - **Collection Like Notifications**: Generates a `collection_like` notification to the collection owner with deduplication on `(recipient_id, actor_id, collection_id)`. Suppressed if self-like or if either user has blocked the other.
- **Privacy Controls**:
  - `profiles.share_likes_with_followers`: Boolean column (default `true`) allowing users to opt out of broadcasting their likes and favorites to followers. Toggleable in `/settings` under the Privacy tab.
- **Global Kill Switch**:
  - `social_proof_enabled`: Admin setting stored in `app_settings` (`{"enabled": boolean}`). Toggleable in `/admin` dashboard. When disabled or in error states, queries gracefully short-circuit to empty maps with zero visible UI impact.
- **Batch Query Architecture (`getBatchSocialProof`)**:
  - Single batched SQL query per surface (`title_favorites`, `collection_likes`, `review_likes`, `post_likes`) per page load, avoiding all N+1 overhead.
  - Returns `Record<targetId, SocialProofDisplay>`.
  - Invariants strictly enforced:
    1. Viewer must follow the liker with `status = 'accepted'`.
    2. Liker must not be suspended (`is_suspended = false`).
    3. Liker must have `share_likes_with_followers = true`.
    4. Private profile likers are only eligible if the viewer is an accepted follower.
    5. Viewer is never included in their own social proof (no self-attribution).
    6. Excluded if any bidirectional block exists between viewer and liker.
- **Display Component (`SocialProofBadge`)**:
  - Stack of up to 3 miniature avatars with deterministic colors and high contrast borders.
  - Accessible label adhering strictly to:
    - 1 follower: "Liked by @a" / "Favorited by @a"
    - 2 followers: "Liked by @a and @b"
    - 3 followers: "Liked by @a, @b and @c"
    - 4+ followers: "Liked by @a, @b and N others you follow"
  - Interactive profile links linking directly to `/u/{username}`.
  - Embedded seamlessly across:
    - `/title/[slug]` (Title favorites & review cards)
    - `/collections` directory cards & `/collections/[id]` detail page
    - Kanongram feed post cards (`PostCardShell` across review, collection share, verdict share, text post, and badge)

---

## 27. Guest Experience & Action Gating Architecture

- **Core Principle**: Logged-out visitors ("guests") can freely browse public catalog, reviews, collections, trailers, news, and title details. Anything personal, interactive, member-only, or discovery-focused is hidden or prompts authentication.
- **Navigation & Surfaces**:
  - The header nav row, mobile tab bar, and header actions hide personal destinations: Library, Chats, Settings, Notifications, Create/Post buttons, and People/User discovery.
  - The header's first row renders "Log in" and "Sign up" buttons for guests.
  - Mobile bottom navigation displays Home, Browse, Kanongram, Collections, and Trailers (Library hidden for guests).
  - Kanongram top section strip: "Chats" and "People" items are completely hidden from guests on desktop and mobile. Server fallback redirects direct URL attempts (`/kanongram?tab=chats` or `?tab=people`) to `community`.
  - Kanongram right rail: "Suggested People" card is hidden from guests. "Submit News" triggers the auth modal.
- **Action Gating (`useRequireAuth`)**:
  - All interactive buttons (like/favorite reviews, posts, titles, collections; rating selector; library status; write review; comment/reply; share post; follow user; report) intercept clicks via `useRequireAuth` before firing server actions.
  - Interception opens a modal "Log in to continue" dialog offering Log in and Sign up links with the safe current path as `next=`.
  - **Redirect Safety**: The `next=` parameter is validated and sanitized on both client and server (login action, signup action, auth callback) using `sanitizeNextParam` / `sanitizeNextUrl`. Rejects external hostnames, schemes (`javascript:`, `data:`), protocol-relative prefixes (`//`, `/\`), encoded bypasses (`%2F%2F`, `%5C`), and falls back to `/`.
- **Kanongram Feed Preview Limit**:
  - Guests view at most $N$ posts (default 4; configurable 0–20 via `guest_feed_preview_count` in `app_settings` / `/admin`).
  - Enforced strictly on the server: `getGlobalFeed` limits SQL queries to $N$, completely ignores any guest-supplied cursor, and always returns `nextCursor: null`.
  - `loadMoreFeedAction` blocks guest pagination server-side, returning `{ posts: [], nextCursor: null, hasMore: false, isGuestLocked: true }`.
  - Lock panel ("Log in to see more" with Log in / Sign up buttons) is displayed only to guests when more posts exist than the configured preview limit.
- **User Discovery Protection**:
  - `/api/search/users` enforces `canPerformUserSearch(viewerId)`, returning empty `[]` for all guest queries.

---

## 28. Known Follow-ups & Deferred Items

- **[RESOLVED] Full Light Mode QA**: Completed full audit across all 9 routes and all accent palettes. Fixed primary button foreground contrast (`text-primary-foreground`), notification badge contrast, decoupled type badges, and card borders.
- **[RESOLVED] Card Redesigns**: Redesigned `TitleCard`, `ReviewPostCard`, and `CollectionPostCard` with `GeneratedCover`, refined typography hierarchy, and smooth spoiler blur reveals.
- **[RESOLVED] Placeholder Logo Treatment**: Refined `BrandLogo` with a custom abstract geometric prism mark and sharp letter-spaced typography, ready for drop-in asset replacement.
- **[RESOLVED] Poster Images for Dev-Preview Only**: Remote poster image rendering is enabled strictly for local development preview via Next.js remotePatterns and CSP configuration. Public launch strictly requires licensed assets or pure CSS/SVG generated covers.
- **Real Logo Integration**: Awaiting final SVG/PNG brand vector assets from design (single component swap in `BrandLogo`).
- **Realtime Push Notifications**: Realtime push for notifications (toast + live badge update while user is online) is not yet working — notifications ARE correctly created and visible in the inbox on refresh/reopen, but live delivery without a refresh is unconfirmed/broken. Diagnostic logging exists to resume debugging later. Not a blocker for other phases.
- **Realtime Push for Chats**: Verified via live script testing that Supabase WebSocket channels connect and reach `SUBSCRIBED` status, and both `messages` and `conversation_participants` are verified in `pg_publication_tables`. Direct PostgreSQL row change broadcasts from Supabase Realtime do not arrive at the client. Live message updates in the UI are reliably delivered via the mandatory 4-second polling fallback in `src/features/chats/realtime.ts`.
- **Cover Images Dev-Preview Only Constraint**: All cover images (`cover_source_url`) ingested from Tenrai or Jikan are dev-preview only. Any production release strictly requires licensed assets or pure CSS/SVG generated covers.

---

## 29. Verification Commands

Always run these five commands locally before handing off work:

```bash
pnpm format:check
pnpm lint
pnpm exec tsc --noEmit
pnpm test
pnpm build
```

---

## 30. SEO Architecture & Search Indexing Controls

### Master Switch & Fail-Safe Defaults

- **Master Setting**: `app_settings.seo_indexing_enabled` (`{ enabled: boolean }`, default `false`).
- **Safe-by-default Rules**: External search engine indexing is permitted **only** when:
  1. `seo_indexing_enabled.enabled === true`
  2. `NODE_ENV === "production"`
  3. `NEXT_PUBLIC_SITE_URL` is configured with a valid HTTP/HTTPS origin.
- **Fail-Safe Behavior**: If any of the above conditions fail:
  - `robots.txt` disallows all routes (`Disallow: /`).
  - All pages emit `<meta name="robots" content="noindex, nofollow" />`.
  - HTTP response header `X-Robots-Tag: noindex, nofollow` is sent.
  - Sitemaps (`/sitemap.xml`) return empty `[]`.

### Page Eligibility & Data-Rights Invariants

- **Catalog Titles**: Only titles with `is_publishable = true` can be indexed. Unpublished or draft titles emit generic unavailable metadata and `noindex` without leaking synopsis or metadata into `<head>`.
- **Collections**: Only collections that are `is_public = true`, `directory_unlisted = false`, and `admin_hidden_from_directory = false`, owned by active, non-suspended, non-private, non-opted-out accounts, containing at least 1 publishable title.
- **User Profiles**: Only profiles that are `is_private = false`, `is_suspended = false`, `search_indexing_opt_out = false`, and non-empty (containing at least 1 library item, review, or public collection).
- **Deep-link Variants**: Any URL containing query parameters for deep linking (`?review=`, `?comment=`, `?comments=`) or internal tabs (`/kanongram?tab=chats`, `tab=people`) is strictly `noindex, nofollow`.
- **Canonical URLs**: Canonical URLs always point to the clean base path without query parameters or hashes.

### Standalone Permalinks & Discussion Pages (/review/[id] & /post/[id])

- **Kill Switch**: `app_settings.permalink_pages_enabled` (`{ enabled: boolean }`, default `false`). When disabled, both `/review/[id]` and `/post/[id]` return clean `notFound()` (404) immediately without evaluating queries or leaking content.
- **Leak-Free 404 Contract**: Deleted, hidden, suspended-author, blocked, private-account (to non-followers), or non-publishable-title items return strict `notFound()` with zero metadata leakage (empty title/author/content).
- **Indexability Thresholds & Invariants**:
  - Reviews: `MIN_INDEXABLE_REVIEW_CHARS = 150`, `is_spoiler = false`, associated `titles.is_publishable = true`, author `is_private = false`, `is_suspended = false`, `search_indexing_opt_out = false`. Spoiler reviews are always gated and tagged `noindex, nofollow`.
  - Posts: Single rule used by both page and sitemap — only text posts (`post_type = 'text_post'`) with body length >= `MIN_INDEXABLE_POST_CHARS` (200) by active, public, non-opted-out users are indexable and included in sitemaps. All other post types (`verdict_share`, `collection_share`, `review` shares, `badge`) are strictly `noindex` and excluded from sitemaps (underlying review, title, or collection pages carry SEO). Standalone permalink pages remain viewable.
- **Text-Only Social Metadata**: Permalinks emit text-only OpenGraph and Twitter cards (`includeImages: false`) to prevent unauthorized media embedding.
- **Server-Rendered Comments**: `/review/[id]` server-renders the initial 10 comments in the initial HTML document for search engine crawlers and guest readability, pre-initializing `CommentsSection` with loaded state for seamless client hydration without duplicate network requests.
- **Permalink Sitemap Chunks**: Reviews and posts are split into chunks of at most 5,000 URLs with deterministic tie-breaker sorting (`updated_at DESC, id DESC` for reviews; `created_at DESC, id DESC` for posts), hourly cached, and completely omitted when `permalink_pages_enabled.enabled === false`.

### User Opt-Out Architecture

- **Opt-Out Column**: `profiles.search_indexing_opt_out` (boolean, default `false`).
- **User Setting**: Settings -> Privacy -> "Search Engine Visibility" toggle ("Let search engines show my public profile and content").
- **Opt-Out Effects**: When opted out, the user's profile and public collections emit `noindex, nofollow` and are excluded from sitemaps immediately.
- **Private Profiles**: Private profiles (`is_private = true`) are strictly non-indexable regardless of this toggle.

### Structured Data (JSON-LD)

- Standardized, minimal Schema.org JSON-LD scripts are embedded on public pages:
  - `WebSite` & `Organization` on `/`
  - `BreadcrumbList` on `/title/[slug]` and `/collections/[id]`
  - `ProfilePage` on public `/u/[username]`
  - `ItemList` on eligible `/collections/[id]`
- **Zero Fake Ratings**: No fake, mock, or aggregate ratings schemas are ever emitted.

### Social Export & Brand Image Hygiene

- OpenGraph and Twitter cards use the static brand asset (`/og-image.png`). No user uploaded or external third-party images are used in social metadata.

### Pre-Launch Privacy & SEO Checklist

Before turning on `seo_indexing_enabled` in production:

1. Ensure `NEXT_PUBLIC_SITE_URL` is set to the official production URL.
2. Confirm test or staff accounts needing privacy have `is_private = true` or `search_indexing_opt_out = true`.
3. Verify that only cleared, publishable catalog records have `is_publishable = true`.
4. Inspect `/robots.txt` and `/sitemap.xml` to verify proper directives and URL lists.

---

## 31. Taste Circle Matching Engine Architecture

Taste Circle compares users' 4-tier verdicts on titles both rated, calculating a percentage match and surfacing like-minded members while strictly protecting user privacy.

### Verdict Source of Truth & Invariants

- **Verdicts Table Only**: Matches are derived exclusively from the canonical `ratings` table (`ratings.verdict` smallint 1 to 4: Skip=1, Decent=2, Recommended=3, Masterpiece=4). `reviews.verdict` is completely ignored.
- **Publishable Titles Only**: Only titles with `titles.is_publishable = true` count toward taste matches, ratings gates, and pair cache computations (honoring `isDevUnpublishedMode()` for local development).
- **Agreement Formula**: Agreement per shared title is an integer point scale: `(3 - |a - b|)` points out of 3 (identical=3 pts, 1 tier apart=2 pts, 2 tiers apart=1 pt, opposite=0 pts).
- **Match Percentage**: `round(100 * sum(points) / (3 * n))`, rounding half up (e.g. 62.5% becomes 63%).
- **Minimum Shared Threshold**: Configured via `app_settings.taste_circle_config` (`minSharedOverall: 5`, `minSharedPerType: 3`). When shared titles $n < \text{minSharedOverall}$, no match percentage exists (`null`).
- **Confidence Bands**: Based purely on shared count $n$:
  - $5 \le n \le 9$: `early_read`
  - $10 \le n \le 24$: `solid`
  - $n \ge 25$: `very_solid`
- **Low Variety Tag**: Informational tag flagged when a user has $\ge 10$ publishable ratings and $> 80\%$ of them are a single verdict tier (e.g. 9/10 Masterpiece). This tag does not modify score, cap, or ranking.
- **Internal Ranking Score**: Bayesian dampening formula `(sum(points)/3 + k * b) / (n + k)` with default $k=5, b = \text{baselinePercent}/100$. Deterministic sorting: ranking score desc, shared count desc, candidate user id asc.

### Pair Cache & Performance (`taste_pair_cache`)

- **Pair Normalization**: The `taste_pair_cache` table maintains exactly one row per pair with invariant `CHECK (user_a < user_b)`.
- **Pre-Aggregated Points & Breakdown**: Stores overall `shared_count` and `points`, plus per-type breakdown (`shared_anime`, `points_anime`, `shared_manga`, `points_manga`, `shared_manhwa`, `points_manhwa`, `shared_novel`, `points_novel`).
- **Trigger-Driven Invalidation**: A PostgreSQL trigger on `ratings` (`handle_taste_ratings_change`) updates `profiles.taste_ratings_changed_at = now()` whenever ratings are inserted, updated, or deleted.
- **On-Demand Recomputation**: Match queries check if `taste_computed_at` is older than `taste_ratings_changed_at` (with a 15-minute cache window). When stale, an atomic `INSERT ... ON CONFLICT (user_a, user_b) DO UPDATE` recomputes the viewer's pair rows.
- **RLS & Access Security**: Client roles (`PUBLIC`, `anon`, `authenticated`) have zero direct access to `taste_pair_cache`. It is accessed strictly through trusted server functions.

### Eligibility, Privacy & Rating Gate

- **Dynamic Visibility Filter**: Evaluated dynamically on EVERY query (never cached):
  - Candidate is not the viewer
  - Candidate is not suspended (`profiles.is_suspended = false`)
  - Candidate is not private (`profiles.is_private = false`)
  - Candidate has not opted out (`profiles.taste_circle_opt_out = false`)
  - No two-way block between viewer and candidate (`blocks` table)
- **User Opt-Out**: Users can opt out via Settings -> Privacy (`taste_circle_opt_out = true`). When opted out, the user disappears from all Taste Circle matching and cannot view other users' matches.
- **Viewer Rating Gate**: A viewer must have $\ge \text{gateRatings}$ (default 5) publishable ratings to unlock Taste Circle matches. Below this gate, `getTasteMatches` returns `status: "locked"`, reporting current progress and goal.
- **Strict Privacy Invariant**: Match results return only candidate profile identifiers, match percentages, confidence bands, low-variety status, and per-type breakdowns. Zero individual ratings, library items, or candidate verdict distributions are exposed.

### Admin Controls & Diagnostics

- **Configuration Settings**: `app_settings.taste_circle_config` (`enabled`, `minSharedOverall`, `minSharedPerType`, `baselinePercent`, `gateRatings`, `goalRatings`, `cacheMinutes`, `summaryEnabled`, `shareEnabled`, `twinEnabled`, `twinMinPercent`, `twinMinShared`, `hotTakesEnabled`, `hotTakeMinRaters`, `hotTakeMinGap`).
- **Feature Toggles & Tuning**:
  - `summaryEnabled`: Controls generation and display of the shared-taste genre summary on `/taste/compare/[username]`. Defaults to `true`.
  - `shareEnabled`: Controls visibility of the "Share to Kanongram" button on `/taste/compare/[username]`. Defaults to `true`.
  - `twinEnabled`: Controls Taste Twin detection and badge displays. Defaults to `true`.
  - `twinMinPercent`: Minimum match percentage required to qualify as a Taste Twin. Defaults to `85` (bounds: 50–100).
  - `twinMinShared`: Minimum number of shared rated titles required to qualify as a Taste Twin. Defaults to `25` (bounds: 5–200).
  - `hotTakesEnabled`: Controls the "Your Hot Takes" section on `/taste`. Defaults to `true`.
  - `hotTakeMinRaters`: Minimum non-viewer community raters required on a title for hot take eligibility. Defaults to `20` (bounds: 5–1000).
  - `hotTakeMinGap`: Minimum absolute difference between viewer verdict (1..4) and community mean average (1.0..4.0) to qualify as a hot take. Defaults to `1.5` (bounds: 1.0–3.0).
- **Master Kill Switch**: When `enabled: false`, the matching engine immediately returns `status: "off"` without performing recomputation or querying pairs.
- **Privacy-Safe Diagnostics**: `getTasteDiagnostics()` calculates purely aggregate metrics (`eligibleUsersCount`, `usersAtOrAboveGateCount`, `lowVarietyUsersCount`, `cachedPairsCount`, and a 10-point match percentage histogram `0-9` through `90-100`). Zero usernames or individual ratings are ever retrieved or exposed.
- **Fail-Soft Safety**: All Taste Circle queries and diagnostics fail soft with clean fallbacks and warning logs if migration `0030_taste_circle_pair_cache.sql` has not yet been applied to the database.

### Rating Picker on Locked State

- **Unrated Title Discovery**: When `/taste` status is `"locked"` (viewer has $< \text{gateRatings}$ publishable ratings), the page renders a rating picker below the progress bar.
- **Catalog Invariants**: Displays up to 12 titles the viewer has not yet rated, restricted strictly to publishable titles (honoring `isDevUnpublishedMode()`), ordered by popularity (`titles_verdict_summary.total_ratings DESC, titles.id ASC`).
- **Type Filtering & Pagination**: Filterable via media type pills (`all`, `anime`, `manga`, `manhwa`, `novel`) and paginated via URL parameter `?pickerLimit=` with "Show more titles" link.
- **Reused Verdict Control**: Directly reuses the existing 4-verdict rating selector (`rateTitleAction`). Zero new server actions. When ratings reach the gate, the page immediately unlocks and displays the ranked Taste Circle list.

### Compare Page Architecture (`/taste/compare/[username]`)

- **Server-Rendered & Protected**: `/taste/compare/[username]` is a protected server route covered by `PROTECTED_ROUTES` with `<meta name="robots" content="noindex, nofollow" />`.
- **Leak-Free 404 Contract**: Returns uniform `notFound()` with zero disclosure when the target does not exist, is the viewer, is suspended, is opted out, is blocked in either direction, is private (and viewer is not an accepted follower), or when the viewer themselves is opted out or below the rating gate.
- **Single Live SQL Query**: Computes the pair comparison live via `getCompareData()` using a single indexed query against `ratings` joined on `titles` (`is_publishable = true`), guaranteeing real-time accuracy without stale cache artifacts.
- **Per-Title Verdict Visibility Rule**: If the target's library is private or restricted, per-title verdict rows are completely hidden—only the aggregate match summary is presented.
- **Agreement & Differ Rows**: When per-title verdicts are visible, renders "Where you agree" ($|a - b| \le 1$) and "Where you differ" ($|a - b| \ge 2$) lists of shared publishable titles (sibling title links, viewer verdict badge, target verdict badge), limited to 10 each with URL parameter pagination clamped to safe maximums.
- **Low Shared State**: If shared titles $< \text{minSharedOverall}$, displays a calm "Not enough shared titles yet" card with a link to `/browse` and omits the percentage.

### Profile Match Chip & List Links

- **Profile Match Chip (`/u/[username]`)**: For signed-in viewers viewing another user, `getTasteMatchChip()` renders an interactive pill badge displaying `"N% taste match"` (or `"N% taste match • Taste twin"` if twin criteria are met) linking to `/taste/compare/[username]`. Strictly omitted for ineligible, blocked, suspended, private, or $< \text{minSharedOverall}$ profiles with zero leakage between states.
- **List Links**: Match percentages on `/taste` ranked rows link directly to `/taste/compare/[target_username]` as clean sibling elements without nested links.

### Taste Twin Detection & Badges

- **Pure Read-Time Determination (`isTasteTwin`)**:
  - Computed purely in memory from existing match metrics: `matchPercent >= twinMinPercent` (default 85%) AND `sharedCount >= twinMinShared` (default 25 shared titles).
  - Zero database columns, zero stored badges, zero notification spam.
- **Display Surfaces**:
  - **Compare Page**: Renders a glowing `"Taste twin"` badge alongside the match percentage and confidence label.
  - **Profile Match Chip**: Appends `"• Taste twin"` inside the profile match chip on `/u/[username]`.
  - **Highlighted Taste Twin Hero Card**: On `/taste` (status ok), if the viewer's top-ranked match qualifies as a Taste Twin, it is showcased in a dedicated "Your Taste Twin" hero card at the top of the page featuring avatar, name, match percentage, shared count, comparison link, and a direct Follow button.
- **Admin Tuning & Test Parity**: Admin setting component includes `twinEnabled`, `twinMinPercent` (bounds 50–100), and `twinMinShared` (bounds 5–200) with explicit helper notes that low thresholds are intended for testing with small user cohorts.

### Hot Takes Engine (`src/features/taste/hot-takes.ts`)

- **Concept**: Highlights up to 5 publishable titles rated by the viewer where the viewer's verdict sharply contradicts the broader community consensus.
- **Qualification Criteria**:
  - **Community Raters**: At least `hotTakeMinRaters` (default 20, bounds 5–1000) non-viewer community ratings on the title, strictly excluding suspended profiles (`profiles.is_suspended = false`).
  - **Disagreement Gap**: Absolute gap between viewer verdict $v \in \{1, 2, 3, 4\}$ and community arithmetic mean $\bar{x} \in [1.0, 4.0]$ is $\ge \text{hotTakeMinGap}$ (default 1.5, bounds 1.0–3.0).
- **Single SQL Query from Trigger-Maintained Per-Title Verdict Counts**:
  - Uses `titles_verdict_summary` (`s`) joined on `titles` and the viewer's `ratings` (`vr`):
    ```sql
    SELECT t.id, t.slug, t.title, t.type, t.year, t.cover_image_url,
           vr.verdict AS viewer_verdict,
           round((((1*s.v1_count + 2*s.v2_count + 3*s.v3_count + 4*s.v4_count) - vr.verdict)::numeric / nullif(s.total_count - 1, 0)), 0)::int AS rounded_community_verdict,
           abs(vr.verdict - (((1*s.v1_count + 2*s.v2_count + 3*s.v3_count + 4*s.v4_count) - vr.verdict)::numeric / nullif(s.total_count - 1, 0)))::float AS gap
    FROM ratings vr
    JOIN titles t ON t.id = vr.title_id
    JOIN titles_verdict_summary s ON s.title_id = vr.title_id
    WHERE vr.user_id = $viewer_id
      AND (t.is_publishable = true)
      AND (s.total_count - 1) >= $min_raters
      AND abs(vr.verdict - (((1*s.v1_count + 2*s.v2_count + 3*s.v3_count + 4*s.v4_count) - vr.verdict)::numeric / nullif(s.total_count - 1, 0))) >= $min_gap
    ORDER BY gap DESC, t.id ASC
    LIMIT $limit;
    ```
  - **Scale Invariant**: Community figures come directly from trigger-maintained per-title counts (`titles_verdict_summary`) on the viewer's rated titles, subtracting the viewer's own verdict: `average = (sum - viewer) / (count - 1)`. Eliminates live aggregation over the `ratings` table; execution scales at $O(1)$ PK lookups per viewer title (~2-3ms execution time even at $N=5,000$).
  - Aligned with title-page aggregates: all stored ratings in `ratings` (and maintained in `titles_verdict_summary`) are included, while deleted accounts are cascaded away on profile deletion.
- **Zero Disclosure & Strict Privacy Rule**:
  - The UI displays: title cover, title link, viewer's own verdict badge, and a friendly community indicator: `"Community leans {Skip|Decent|Recommended|Masterpiece}"`.
  - **Strictly Prohibited**: Never exposes another user's identity or verdict, never displays exact float averages (e.g. `2.84`), and never exposes community rater counts (e.g. `23 ratings`).
  - The entire section is cleanly hidden if `hotTakesEnabled = false` or if zero titles qualify.

### Shared-Taste Summary Engine & Kanongram Sharing

- **Summary Generation (`src/features/taste/summary.ts`)**:
  - Pure, deterministic, zero AI or LLM dependencies.
  - Aggregates genres across publishable shared titles.
  - **"Both Love" Genres**: Genres where BOTH users' verdicts are $\ge 3$ (Recommended or Masterpiece), requiring $\ge 2$ shared titles per genre. Top 2 genres by title count are picked (tie-broken alphabetically).
  - **"Differ Most" Genre**: The genre with highest mean disagreement $|a - b|$ among genres with $\ge 2$ shared titles and mean difference $> 0$. Automatically excludes any genre already selected in "Both Love" to avoid contradictory output.
  - **Templates**: At most two sentences (`"You both love X and Y."` or `"You both love X."`, followed optionally by `"You differ most on Z."`). Returns `null` if thresholds are not met or genre data is missing.
  - **Zero Leakage Invariant**: The summary never discloses title names, title IDs, specific ratings, or per-title verdicts.
  - **Display Gating**: Only rendered when `summaryEnabled = true`, `canViewPerTitleVerdicts = true`, and the match meets the minimum shared threshold (`!isBelowMinimum`).
- **Share to Kanongram (`buildTasteShareText`)**:
  - Compare page features a "Share to Kanongram" button in the action bar (sibling to navigation, never wrapped in a link).
  - Opens the existing `CreatePostDialog` directly with `initialMode="text_post"` and prefilled body: `"I'm an {N}% taste match with @{username} ({shared} shared titles)."` followed by the summary's first sentence if available.
  - User can freely edit, expand, or discard the prefilled text before posting.
  - Posts via existing `createTextPostAction` with full character length validation (1–500 chars) and 30 posts / 10 min rate limiting. Zero new server actions.
  - **Strict Sharing Gating**: Button is completely hidden if `shareEnabled = false`, if the pair is below the minimum shared threshold (`isBelowMinimum = true`), if the target profile is private (`isPrivate = true`), or if match percentage is `null`.

### Group Circles Architecture (`/taste/group`)

- **Route & Access Controls**:
  - Server component at `/taste/group`, protected by middleware (`PROTECTED_ROUTES`), tagged `<meta name="robots" content="noindex, nofollow" />`.
  - Accessible via "Compare a group" button on `/taste` (when `status === "ok"` and `groupEnabled !== false`).
- **Input Sanitization & Validation**:
  - Query parameter `?with=username1,username2,...` accepts comma-separated or repeated usernames.
  - Normalization: lowercased, trimmed, de-duplicated, viewer's own username stripped.
  - Size constraints: minimum 2 other members, maximum `groupMaxMembers` (default 4, bounds 2–6).
  - Validation: If `< 2` or `> groupMaxMembers`, renders the picker form with clear inline feedback (`status: "invalid_count"`), never a 404.
- **Fail-Closed Member Eligibility**:
  - Reuses `verifyTasteMemberEligibility` from compare page for every member.
  - Validates: kill switch, viewer rating gate and opt-out, member existence, member not suspended, member not opted out, mutual block check, private profile accepted-follower check.
  - If ANY member fails eligibility, fails closed immediately with uniform `notFound()`, never leaking which member caused failure.
- **Privacy Shape**:
  - Strictly private to the viewer; stores zero state and emits zero notifications.
  - Displays only the viewer's own match % and shared count with each individual member.
  - **STRICT PRIVACY INVARIANT**: Member-vs-member match percentages, scores, and comparisons are NEVER calculated, returned, or displayed.
- **Group Titles Engine & Single SQL Query**:
  - Single SQL query groups ratings by title on publishable titles where `r.user_id = ANY($all_user_ids)` with `HAVING count(DISTINCT r.user_id) = $group_size`:
    ```sql
    SELECT t.id AS title_id, t.slug, t.title, t.type, t.year, t.cover_source_url,
           min(r.verdict)::int AS min_verdict,
           max(r.verdict)::int AS max_verdict,
           (max(r.verdict) - min(r.verdict))::int AS spread,
           json_agg(json_build_object('userId', r.user_id, 'verdict', r.verdict)) AS member_verdicts
    FROM ratings r
    JOIN titles t ON t.id = r.title_id
    WHERE r.user_id = ANY($all_user_ids)
      AND (t.is_publishable = true)
    GROUP BY t.id, t.slug, t.title, t.type, t.year, t.cover_source_url
    HAVING count(DISTINCT r.user_id) = $group_size
    ORDER BY (max(r.verdict) - min(r.verdict)) ASC, t.source_popularity_rank ASC NULLS LAST, t.year DESC NULLS LAST, t.id DESC;
    ```
  - Categorization:
    - "Everyone agrees": `spread <= 1` (within 1 verdict tier of each other).
    - "Split verdicts": `spread >= 2` (at least 2 verdict tiers apart).
  - Low-consensus state: If fewer than 3 total shared titles exist, renders "Not enough titles you all rated yet" with link to `/browse` and omits lists.
  - Member verdict visibility follows the existing library rule: if `canViewPerTitleVerdicts` is false for a member, their verdict is masked as "Rated" (only count/participation is shown), strictly protecting private library verdicts.
- **Admin Parity**:
  - `groupEnabled` (default `true`) and `groupMaxMembers` (default `4`, bounds 2–6) in `taste_circle_config`.
  - When disabled, `/taste/group` renders a disabled card and the "Compare a group" link on `/taste` is hidden.

### Match Notifications Architecture (Opt-In & Rate-Limited)

- **Strict Opt-In Model**:
  - Controlled by user setting `profiles.taste_match_notifications` (boolean, default `false`).
  - Switch in `/settings` (Taste Circle section): `"Notify me about new Taste Circle matches"` with copy: _"You will get at most one notification a week. It never shows names or percentages."_
  - Uses server action `updateTasteMatchNotificationsAction` protected with `requireActiveUser`, updating only the caller's own profile.
  - Dynamically hidden from Settings when `app_settings.taste_circle_config.notificationsEnabled` is `false`.
- **Generation & Emission Rules**:
  - Emitted strictly during pair cache recomputation (`triggerMatchNotificationsAfterRecompute`), never on rating submission or browsing.
  - **New Inserts Only**: Evaluates `(xmax = 0) AS is_insert` on `taste_pair_cache` upsert CTE. Updated existing pair rows (`is_insert = false`) never trigger notifications.
  - **Match & Shared Thresholds**: Candidate pair must satisfy `shared_count >= minShared` (default 5) and `matchPercent >= minMatchPercent` (default 70%).
  - **Recipient Invariants**: Counterpart $B$ must have `taste_match_notifications = true`, `is_suspended = false`, `taste_circle_opt_out = false`, and pass live eligibility with viewer $A$ (no blocks either direction; private profiles require accepted follow relationships in the respective direction).
  - **Self-Notification Prohibition**: Viewer $A$ who triggered the recompute NEVER receives a notification from their own recompute.
- **Rate-Limiting & Cooldown**:
  - Rate limited by `profiles.taste_last_notified_at` and `config.notifyCooldownDays` (default 7, admin bounds 1–30).
  - Recipient $B$ is notified only if `taste_last_notified_at` is null or $\ge \text{notifyCooldownDays}$ in the past.
  - When notified, $B$'s `taste_last_notified_at` is atomically updated to `now()`.
  - **Deduplication**: If a recompute run produces multiple qualifying new pairs for recipient $B$, $B$ receives AT MOST ONE notification.
- **Notification Content & Privacy Invariant**:
  - Type: `"taste_matches"`.
  - Display text: `"You have new Taste Circle matches"` with sparkles icon and link to `/taste`.
  - **Zero Disclosure**: Contains zero actor names, zero usernames, zero match percentages, and zero counts. Actor is `null`.
- **Best-Effort & Resilience**:
  - Executed inside a dedicated `try/catch` block following the cache recompute transaction. Notification failures or constraint violations never fail or roll back the cache recomputation.
- **Admin Parity & Diagnostics**:
  - Configuration keys: `notificationsEnabled` (boolean, default `true`) and `notifyCooldownDays` (integer, default 7, bounds 1–30).
  - Admin diagnostics panel displays `usersOptedInToMatchNotificationsCount` aggregate count (active, non-suspended, non-opted-out profiles with `taste_match_notifications = true`).

### Taste Circle Diagram Architecture (`TasteCircleView` & `layoutCircle`)

- **Pure Layout Engine (`src/features/taste/circle-layout.ts`)**:
  - `layoutCircle(matches, { size, maxNodes, padding, minDistance })` calculates deterministic 2D node coordinates.
  - **Viewer at Center**: Positioned at `(size/2, size/2)` with mint accent (`fill-primary`) and "You" wordmark.
  - **3 Concentric Rings & Monotonic Radii**: Higher match % strictly maps to smaller radii (closer to the center):
    - Ring 1: $90\%+$
    - Ring 2: $80\% - 89\%$
    - Ring 3: $<80\%$
  - **Stable Angle Hashing**: Base angles are derived from a 32-bit FNV-1a hash of candidate user ID (`hashUserIdToAngle`), keeping each user at the same angle across visits.
  - **Deterministic Overlap Resolution**: Tests alternating angular offsets ($\pm k \times 1.5^\circ$) to enforce minimum pairwise distance for up to 12 nodes. Priority-based placement preserves the exact $(x, y)$ positions of higher-ranked nodes when lower-ranked matches are added.
- **View Switching & Gating on `/taste`**:
  - **URL Parameter (`?view=circle`)**: "List | Circle" toggle as two sibling links using URL parameter `?view=circle` (validated on the server, zero client JS state). Invalid view values fall back to the list.
  - **Gating**: Switch and Circle View show only when `circleEnabled = true` AND viewer has $\ge 3$ loaded matches. If either condition fails, the switch is omitted and the list view renders.
  - **Media Type Filter Parity**: Diagram dynamically updates according to the active type pill (`all`, `anime`, `manga`, `manhwa`, `novel`), preserving `?view=circle`.
- **Responsive Node Limits Enforced by Layout Input**:
  - Phone viewports: at most 8 nodes (`layoutCircle(matches, { maxNodes: 8 })`).
  - Desktop viewports: at most 12 nodes (`layoutCircle(matches, { maxNodes: 12 })`).
  - Enforced directly by layout input calculation, never via CSS `display: none` hiding.
- **Inline SVG Presentation & Strict Privacy**:
  - Responsive inline SVG using `viewBox="0 0 500 500"` styled exclusively with dark design tokens (`bg-surface-2`, `text-text`, `border-border`).
  - Taste Twin nodes highlighted with mint accent ring (`stroke-primary`, `fill-primary/20`) and mint percentage text.
  - Sibling SVG `<a>` elements linking to `/taste/compare/[username]` with accessible `aria-label`, `<title>`, and focus-visible rings. Zero nested links.
  - Caption directly below the diagram: _"Closer to the center means a closer match."_
  - **Zero Leakage**: Never renders verdicts, shared titles, ratings counts, or any field outside the allowed match summary fields.
- **Admin Configuration & Test Parity**:
  - `circleEnabled: boolean` in `taste_circle_config` (defaults to `false` for unvalidated experimental state; backwards compatible with old stored configs).
  - Admin toggle in `/admin` with helper copy: _"Circle View: Turn on once you are happy with how matches look."_

### Real SQL Testing Harness (PGlite Isolated Mirror)

- **Hand-Built Mirror Tables**: The main taste SQL tests (`taste-sql.test.ts`, `hot-takes-sql.test.ts`, `notifications-sql.test.ts`) run against an in-memory PGlite instance using hand-built mirror tables (reflecting the exact schema columns, triggers, check constraints, and indexes from Drizzle migrations) rather than running real migrations against a live cloud database. This guarantees isolated, sub-second deterministic execution for testing raw SQL dialect expressions without network dependencies or staging database pollution.

### Scale Benchmark Architecture & Findings (PGlite & Zipf Distribution)

- **Dedicated Benchmark Script (`scripts/bench-taste.ts`)**:
  - Excluded from normal test runs via dedicated `vitest.bench.config.mts` configuration and invoked via `pnpm run bench:taste`. The normal test suite remains ultra-fast (~20s).
  - Synthetic Data Generator: Populates $N \in \{500, 2000, 5000\}$ users, each rating 30–80 titles chosen from 1,000 titles with a Zipf-like popularity distribution (a small set of popular titles receive the majority of ratings, accurately simulating realistic join fanouts). 4 taste clusters with noise ensure non-random correlations.
  - Canonical Index Mirror: Uses the exact index definitions copied directly from Drizzle migrations:
    - `ratings_user_id_idx` & `ratings_title_id_idx` (`0002_phase5_ratings.sql`)
    - `ratings_title_user_verdict_idx` (`0030_taste_circle_pair_cache.sql`)
    - `taste_pair_cache_user_b_idx` (`0030_taste_circle_pair_cache.sql`)
    - `titles_publishable_pop_idx` (`0001_phase3_catalog.sql`)
    - `blocks_blocker_id_idx` & `blocks_blocked_id_idx` (`0010_phase10_chats.sql`)
- **Benchmark Measurements & Growth Factors ($N=500 \to N=5000$, a $10\times$ user base expansion)**:
  - **Compare Live Query**: $3.55\text{ms} \to 3.28\text{ms}$ ($0.92\times$ growth factor, strictly $O(1)$ flat execution time; filters directly on pair user IDs using existing indexes).
  - **Group Query**: $2.51\text{ms} \to 2.62\text{ms}$ ($1.04\times$ growth factor, strictly $O(1)$ flat execution time; filters directly on member user IDs).
  - **Ranked Read Query**: $21.98\text{ms} \to 96.95\text{ms}$ ($4.41\times$ growth factor, sub-linear on candidate pair volume).
  - **Cache Recompute Query**: $33.86\text{ms} \to 226.02\text{ms}$ ($6.68\times$ growth factor, scales well under linear growth for full pair aggregation).
  - **Hot Takes Query**: $2.32\text{ms} \to 3.49\text{ms}$ ($1.50\times$ growth factor; joining trigger-maintained `titles_verdict_summary` achieves flat $O(1)$ PK lookup per viewer title instead of aggregating community ratings).
- **Environment Invariant**: PGlite execution in memory is not identical to Supabase cloud PostgreSQL. The architectural takeaway is the relative growth factor profile ($O(1)$ flat vs sub-linear vs linear) as $N$ scales.

### Match Validation Tool (Statistical Permutation Baseline)

- **Pure Validation Engine (`src/features/taste/validation.ts`)**:
  - Compares real user pair match percentages against a randomized baseline where User B's verdicts are permuted across their rated titles using a seeded PRNG (`createMulberry32`).
  - Outputs: 10-point distribution histograms (`0-9` through `90-100`), share of real vs shuffled pairs qualifying at/above `minMatchPercent`, and `suggestedThreshold` (the lowest integer percentage where $\le 5\%$ of shuffled pairs qualify).
- **Admin Server Action (`runTasteValidationAction`)**:
  - Protected with `requireAdmin()`, rate-limited by an in-memory 60-second cooldown, samples up to 500 qualifying pairs, and returns privacy-safe aggregates only (zero user IDs, usernames, or titles).
- **Data Gating Invariant**:
  - Refuses to run and returns `status: "not_enough_data"` if qualifying shared pairs $< 200$ or users with $10+$ ratings $< 50$.

### Scale Triggers & Architecture Roadmap (Provisional)

Thresholds derived directly from empirical benchmark growth factors:

- **Scale Trigger 1: Hot Takes Pre-Aggregation (Resolved in Prompt 10)**:
  - Migrated from live ratings aggregation to trigger-maintained per-title counts (`titles_verdict_summary`), subtracting viewer's verdict: `average = (sum - viewer) / (count - 1)`. Latency dropped from $338\text{ms}$ to $3.49\text{ms}$ at $N=5,000$ ($1.50\times$ flat scaling). No further pre-aggregation trigger needed.
- **Scale Trigger 2: Cache Recompute Async Queue (Trigger: $> 10,000$ active users or $> 500,000$ total ratings)**:
  - Growth factor is $6.68\times$ ($226\text{ms}$ in PGlite at $N=5,000$). At scale, full recomputations for heavy raters should transition from synchronous request-blocking execution to background job workers or incremental delta updates.
- **Scale Trigger 3: Keyset Cursor Pagination on `/taste` (Trigger: $> 100$ qualifying matches per viewer)**:
  - Growth factor is $4.41\times$. Currently bounded by `LIMIT 50`. At $> 100$ qualifying matches, implement keyset cursor pagination on `(ranking_score DESC, shared_count DESC, candidate_id ASC)`.

---

## 32. Taste Cards Architecture (/card)

Taste Cards allow a signed-in user to design and export a shareable, high-fidelity graphic of their own media taste (verdict mix, genre preferences, top picks, rule-based taste archetype, and optional Taste Circle score).

### Architectural Principles & Boundaries

- **Zero Server Storage & Zero Tracking**: Generated entirely client-side via `html-to-image` as a PNG or formatted plain text. Nothing is uploaded, stored, or logged on the server.
- **Strict Privacy Invariant**: The card NEVER displays any other person's name, username, avatar, or identifier. If Taste Circle match % is enabled on the card, it displays ONLY the viewer's highest match percentage as a number (e.g. "82% best match in Taste Circle"), never revealing the counterpart user.
- **Text Only & Zero External Assets**: The card contains pure typography, SVG icons, and CSS tokens. No external images or cover art are loaded, eliminating CSP conflicts, CORS taint, and broken asset links.
- **Footer & Production URL Hygiene**: The card footer watermark renders the "KANON LIGHT" wordmark, then @username, and the host only if `getSiteUrl()` returns a configured production URL (no protocol, no dev defaults). If `getSiteUrl()` is missing or points to localhost/dev defaults, no host is displayed on the card and the URL line in plain-text export is dropped completely. Never hard-codes any domain.
- **Client-Side Export Fidelity**:
  - Awaits `document.fonts.ready` prior to HTML-to-canvas rasterization.
  - Offscreen capture node rendered at fixed pixel dimensions (e.g. 540x540, 540x675, 360x640) with retina `pixelRatio: 2` (or `3` for Story).
  - Explicit fallback font stack (`Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`) prevents unstyled text flash.
  - Free of interactive hover/focus states to avoid rendering artifacts.
- **Share Button Execution**:
  - The builder provides a "Share" button (`executeCardShare`) alongside "Download PNG" and "Copy Text".
  - If `navigator.share` is available, shares the generated PNG file (with fallback to text + URL if file sharing is unsupported).
  - If `navigator.share` is unavailable, falls back to copying plain text to clipboard with a success toast.
  - User cancellation (`AbortError`) is silently ignored; other runtime errors surface a danger toast.

### The Deliberate Theme Exception

- **Fixed High-Contrast Dark Palettes**:
  - The exported image must render with consistent dark aesthetics regardless of whether the user is browsing in dark, light, or system mode. Relying on dynamic CSS tokens would cause cards exported in light mode to invert colors and wash out.
  - Three distinct palettes are defined as typed constants in `src/features/taste-card/themes.ts`: `midnight` (deep pitch charcoal-black), `graphite` (slate-graphite industrial), and `outline` (wireframe minimalist).
  - Verdict colors inside the card strictly use the fixed hex values defined per theme in `themes.ts` (matching global dark tokens in `tokens.css`: `#C54646`, `#C87A1E`, `#2A8C9E`, `#7B5EC0`) rather than dynamic CSS variables (`var(--verdict-*)`). `VERDICT_CONFIG` is used for labels only.
  - All other application UI continues to strictly adhere to design tokens (`tokens.css`).

### Taste Archetype Rules (Deterministic Priority Table)

The taste archetype is evaluated in top-to-bottom priority order (first match wins) via pure function `getTasteTitle()` in `src/features/taste-card/taste-title.ts`:
Story Seeker slugs: drama, mystery, romance, suspense, slice-of-life; if a slug does not exist in the genres table, that slug simply never matches.

| Priority | Archetype                 | Qualification Rule                                                     | Blurb / Sentence                                                            |
| :------: | :------------------------ | :--------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
|    1     | **Harsh Critic**          | Total ratings $\ge 10$ AND Skip tier $\ge 40\%$                        | "You rarely give top marks; when you love something, it truly earned it."   |
|    2     | **Masterpiece Collector** | Total ratings $\ge 10$ AND Masterpiece tier $\ge 30\%$                 | "You have an eye for peak experiences and aren't afraid to celebrate them." |
|    3     | **Optimist**              | Total ratings $\ge 10$ AND (Rec + Masterpiece) $\ge 70\%$              | "You find something to love in almost everything you experience."           |
|    4     | **Genre Devotee**         | Top genre accounts for $\ge 45\%$ of total ratings                     | "Deeply devoted to {Genre}; you know what you like and stay loyal."         |
|    5     | **Story Seeker**          | $\ge 50\%$ ratings in narrative genres (Drama, Psychological, Mystery) | "Drawn to rich narratives, complex characters, and emotional depth."        |
|    6     | **Genre Hopper**          | Distinct genres $\ge 6$ AND top genre share $\le 25\%$                 | "You roam freely across styles and themes without settling in one place."   |
|    7     | **Fair Judge**            | Middle tiers (Decent + Rec) $\ge 60\%$                                 | "Measured, thoughtful ratings without extreme swings in either direction."  |
|    8     | **Balanced Fan**          | Fallback for any other valid distribution                              | "A healthy mix across all verdict tiers and multiple genres."               |

### Configuration & Rating Gate (`app_settings.taste_card_config`)

- Config schema: `{ enabled: boolean (default true), minRatings: number (default 10, min 3, max 100), publicPageEnabled: boolean (default false) }`.
- Gating: A user must meet the `minRatings` threshold to access the builder on `/card`. Below this threshold, a progress bar and link to `/browse` are displayed.
- Kill switch: When `enabled` is false, `/card` renders a friendly unavailable notice matching `/taste`.
- Public switch: `publicPageEnabled` defaults to `false`. When false, public card pages (`/u/[username]/card`) and OpenGraph card generation are disabled, returning identical 404 responses.

### Public Taste Card Architecture (`/u/[username]/card`)

- **Anonymous-Visible Data Only**: Uses strictly the public profile subset visible to anonymous visitors (display name, avatar color, member since, publishable total ratings, total reviews, verdict mix percentages, top genres). Never exposes follower-only data or internal state.
- **Title Favorites Isolation**: The public card NEVER reads or queries the `title_favorites` table (since favorites may be gated by `share_likes_with_followers`). Public candidate picks are derived strictly from the user's published ratings: Masterpiece titles first, then Recommended, ordered by newest rating date descending, up to 12 candidates, de-duplicated.
- **Stateless URL Parameters**: Query params configure the public card:
  - `theme`: Whitelisted to `midnight` (default), `graphite`, or `outline`.
  - `sections`: Whitelisted set of `picks`, `genres`, `verdicts`, `stats` (defaults to all).
  - `picks`: Comma-separated slugs strictly filtered against the user's public candidate list (max 3 picks). If unprovided, defaults to the first 3 public candidates.
  - Any invalid, malformed, or unrecognized param is safely ignored without throwing or reflection.
- **Anti-Enumeration / No Existence Oracle**:
  - Emits an identical 404 / null response for: non-existent profile, suspended user, private profile (`is_private = true`), opted-out profile (`search_indexing_opt_out = true`), disabled feature (`publicPageEnabled = false`), or insufficient ratings (`totalRatings < minRatings`).
  - Zero existence oracle: attackers cannot differentiate whether a private/suspended user exists versus whether a username is unregistered.
- **SEO & Indexing Restrictions**:
  - Robots header set strictly to `robots: { index: false, follow: false }`.
  - No JSON-LD or structured data scripts injected on public card routes.
  - Excluded from `sitemap.xml`. `robots.txt` remains unchanged.
- **OpenGraph & Social Preview (`/u/[username]/card/opengraph-image`)**:
  - Built dynamically via Next.js `ImageResponse` (standard `next/og`, no external libraries).
  - Sized at standard 1200x630, runs on `runtime = "nodejs"` with ISR caching `revalidate = 3600`.
  - Fixed OG layout rendered in `midnight` theme with inline styles, `display: flex`, and standard system font stack. Hex colors sourced directly from `themes.ts`.
  - For ineligible or hidden profiles, returns a generic fallback Kanon Light branding card rather than exposing profile state.
- **Owner Builder Integration (`/card`)**:
  - Action buttons include "Copy Public Link", visible only when `publicPageEnabled`, account is public, and search indexing opt-out is false.
  - If ineligible, displays an informative one-line reason (disabled feature, private account, or search indexing opt-out).
  - Builds `${origin}/u/${username}/card?theme=${theme}&sections=${activeSections.join(',')}&picks=${eligiblePickSlugs.join(',')}`.
  - If any candidate chosen by the owner is not public-eligible (verdict < 3 or unrated favorite), displays a one-line notice: `"Favourites you haven't rated Recommended or Masterpiece aren't shown on the public card."`

### Pre-Launch Operational Notes

- **Data Rights**: Title cards currently hotlink `cdn.myanimelist.net` images in development; needs a rights decision before launch.
- **Verify OG Image Cache-Control Headers**: Verify the real `Cache-Control` response header on `/u/[username]/card/opengraph-image` on the first production deployment to ensure Edge CDN/Next ISR caching behaves as configured (`revalidate = 3600`).
- **Canonical Site URL**: `NEXT_PUBLIC_SITE_URL` must be set to the canonical production URL (e.g. `https://kanon.app`) in the production environment. When unset, exports cleanly omit domains and public links fall back to the client origin.
- **Importer User-Agent**: Importer User-Agent (`importer/src/adapters/base.ts`) requires a valid contact email/URL before running ingestion jobs against live third-party APIs.
- **Vitest Suite Timeouts**: `vitest.config.mts` defines `hookTimeout: 30_000` and `testTimeout: 30_000` specifically to accommodate in-memory PostgreSQL schema creation, table initialization, and heavy SQL aggregation across slow PGlite test suites (`queries-sql.test.ts`, `compare-sql.test.ts`, `group-sql.test.ts`, `hot-takes-sql.test.ts`, `notifications-sql.test.ts`, `taste-sql.test.ts`, `public.test.ts`).

### Genre Identity Card Architecture

A second card kind available within the `/card` builder alongside the primary Taste Card. Generates pure typography and vector bar graphics of a user's genre preferences without cover art, AI, or server-side storage.

- **Content & Sections**:
  - **Header**: KANON LIGHT wordmark, user avatar initial (themed), display name, and @username.
  - **Headline**: "My genre identity" and one rule-based sentence, e.g. "Mostly {A}, {B} and {C}." derived from the top 3 genres by high-rated share (Recommended and Masterpiece). Grammatically formats for 1 ("Mostly {A}."), 2 ("Mostly {A} and {B}."), and 3+ genres ("Mostly {A}, {B} and {C}.").
  - **Top Genres (Horizontal Bars)**: Up to 5 horizontal bars ranked by total rated titles (`count DESC`). Bar fill length represents the genre's share of the user's rated titles (`(count / totalRatings) * 100%`). Label displays genre name and title count.
  - **Strongest & Toughest Highlights**:
    - **Strongest Genre**: Highest average verdict (1..4 smallint) among genres with $\ge 3$ rated titles.
    - **Toughest On**: Lowest average verdict among genres with $\ge 3$ rated titles.
    - **Display Gate**: Shown only if at least 2 qualifying genres ($\ge 3$ ratings) exist and they differ.
  - **Stats Row**: Titles rated, distinct genres rated, and member since date.
  - **Footer Watermark**: KANON LIGHT wordmark, @username, and production host (if configured).
- **Core Rules & Boundaries**:
  - **Exclusions**: `EXCLUDED_GENRE_SLUGS` (`award-winning`) is strictly excluded from all counts, shares, bars, and highlights. Titles with no genres attached are ignored.
  - **Tie-Breaks**: Higher count first, then name A-Z (`name.localeCompare`).
  - **Availability Gate**: Selectable only when `totalRatings >= minRatings` (from `taste_card_config`) AND the user has at least 3 distinct genres with $\ge 2$ rated titles each. Otherwise, the switch shows disabled with a clear one-line reason.
  - **Feature Boundary**: NO public page route, NO OpenGraph image route, NO new database migration, NO new config key. Exports via PNG download, Copy as text, and Share.

### Navigation Entry Points

- **Own Profile (`/u/[username]`)**: "My Taste Card" button rendered in profile header exclusively when `isOwner === true` (`viewer.id === profile.id`). Hidden for all other visitors.
- **Taste Circle Header (`/taste`)**: "My Taste Card" link rendered in header action row alongside "Compare a group", active whenever `taste_card_config.enabled` is true.

- **Roadmap & Future Extensions**:
  - **Wrapped Deferred**: Year-in-review "Wrapped" card is deferred until a real full year of rating timestamps exists across the user base (scheduled to build before the first December after launch).
  - **Taste Twin Card Dropped**: Dedicated Taste Twin share card is dropped (would require a reciprocal invite/consent flow); direct 1-on-1 Taste Circle compare (`/taste/compare/[username]`) and universal post sharing to Kanongram/chat already satisfy this need.
  - **Badges on Taste Card (V1 Integrated)**: Renders up to 3 featured badges (`key`, `name`, `icon`) across all 3 themes and sizes (Square, Portrait, Story). When space is crowded in Square size (picks, genres, and verdicts/stats all active), badges section is cleanly omitted to preserve typographic readability. Badges switch in builder is enabled only when the user has featured badges, default OFF. Public card URL supports `sections=...badges`.
  - Custom pinned favorites selector (allowing users to pick from any title in their library, not just top-rated).
  - Additional color themes (e.g. Forest, Rose, Neon).

---

## 33. Security Fixes After the External Review

This section codifies permanent application security constraints established following the external code review audit:

1. **The Safe-Href Rule (`safeExternalHref`)**:
   - Every user-supplied or database-persisted external URL that becomes an `href` or `src` attribute (e.g. news item source links, streaming links) must be passed through `safeExternalHref(url)` from `src/lib/urls.ts`.
   - Normalises URL and permits strictly `http:` and `https:` schemes with no embedded credentials (`username`/`password`).
   - Returns `undefined` for dangerous schemes (`javascript:`, `data:`, `vbscript:`, `file:`, protocol-relative `//`), credentials, or malformed inputs.
   - When `undefined`, components must render safe fallback presentation (e.g. plain text or omitting the link tag), never rendering an unvalidated `href`.
   - External links must enforce `target="_blank" rel="noopener noreferrer nofollow ugc"`.

2. **Pending-Only Moderation Rule**:
   - Admin moderation actions (`approveNewsItemAction`, `rejectNewsItemAction`) must enforce `WHERE id = $id AND status = 'pending'` on database updates.
   - Any secondary moderation attempt or attempt on non-pending items is an idempotent no-op returning a clear "already processed" response, preventing duplicate state mutations.

3. **Writable-Title Rule (`assertWritableTitle`)**:
   - Every action that creates or updates a record tied to a catalog title (`rateTitleAction`, `createReviewAction`, `setLibraryStatusAction`, `toggleTitleFavoriteAction` when favoriting, `addTitleToCollectionAction`, `shareVerdictToFeedAction`, and collection cover assignments) must call `assertWritableTitle(titleId)`.
   - Validates existence and checks the canonical publishable condition (`isDevUnpublishedMode() ? true : is_publishable = true`).
   - If missing or unpublishable, returns an identical generic error (`"Title not found."`) to prevent catalog existence oracle leaks and foreign key violations.
   - **Removals Exception**: Removals (`removeRatingAction`, `deleteReviewAction`, `removeFromLibraryAction`, unfavoriting, `removeTitleFromCollectionAction`) remain unblocked on unpublishable titles so users can always clean up their data.

4. **Transaction Rule for Multi-Step Writes**:
   - Operations that alter multiple tables in response to a single user intent (such as `createReviewAction` writing rating, review, and timeline feed post) must be executed within a single `db.transaction()` block.
   - If any step fails, the entire transaction rolls back cleanly with zero partial state.
   - Pre-validation and rate limits execute before the transaction.
   - Non-critical side effects (notifications, cache revalidation) execute after transaction commit with error isolation and must never roll back or fail the action.

5. **Rate Limiter Policy (Atomic & Fail-Closed in Production)**:
   - Rate limiting via `checkRateLimit` executes a single atomic PostgreSQL statement (`INSERT ... ON CONFLICT (key) DO UPDATE` with window-reset `CASE` logic returning updated counts), serializing concurrent requests on the row lock and eliminating concurrency bypass races.
   - **Fail-Closed in Production**: When `NODE_ENV === "production"`, database errors or missing `DATABASE_URL` deny requests (`success: false`).
   - **Permissive in Development/Test**: Outside production, errors gracefully fail open so local development and offline test suites run uninterrupted.

6. **Content Security Policy (CSP) & Deferred 'unsafe-inline'**:
   - `next.config.ts`: `script-src` includes `'unsafe-eval'` strictly when `NODE_ENV === "development"` (required for React dev tooling). In production, `'unsafe-eval'` is omitted.
   - **Deferred**: Complete removal of `'unsafe-inline'` from `script-src` requires per-request dynamic cryptographic nonces configured through Next.js middleware and document headers. This is deferred until the app shell moves to full nonce-based CSP headers.

7. **Profile Completed Counters & Honest Labels**:
   - Profile statistics on `/u/[username]` count strictly completed library entries (`status === "completed"`) for each media type: `anime` ("Anime completed"), `manga` ("Manga completed"), `manhwa` ("Manhwa completed"), and `novel` ("Novels completed").
   - Non-completed library statuses (`watching`, `reading`, `plan_to`, `on_hold`, `dropped`) are strictly excluded from completed counts.
   - Profile stats bar is laid out as a responsive 2x2 grid on mobile phones (`grid-cols-2`, 360px compatible) and 4 across on wider screens (`sm:grid-cols-4`).

8. **Viewport & Zoom Accessibility Rule**:
   - Next.js viewport configuration in `src/app/layout.tsx` must never set `maximumScale` or `userScalable=no`. Mobile pinch-to-zoom must remain unrestricted to meet WCAG AA zoom accessibility requirements.
   - Interactive text inputs and textareas should target `font-size >= 16px` on mobile viewports to prevent iOS Safari auto-zooming on focus.

9. **Theme Contrast & Text Token Rule (`text-accent-fg`)**:
   - In Light Mode, `--primary` is bright mint (`#2EF2A8`), which fails WCAG AA contrast on white surfaces (~1.3:1).
   - Therefore, `text-primary` must NEVER be used for text or icon colors on neutral or white surfaces.
   - All accent text and icons on neutral surfaces strictly use `text-accent-fg` (Dark: Mint `#2EF2A8`, Light: Deep Mint `#06684A`, contrast > 6.8:1 against white).
   - In Dark Mode, `--primary` and `--accent-fg` are identical (`#2EF2A8`), ensuring zero visual difference in Dark Mode while providing accessible deep mint in Light Mode.
   - Enforced repo-wide by `src/styles/text-primary-guard.test.ts` outside a strictly named allowlist.

## 34. Badges V1 Architecture

**Badges V1** introduces deterministic milestone badges earned through organic user activity across ratings, reviews, collections, news, and platform tenure.

- **Definitions in Code (`src/features/badges/definitions.ts`)**:
  - The registry is defined entirely in source code as a typed const record (`BADGE_DEFINITIONS`) and exported keys array (`BADGE_KEYS`).
  - Each badge definition defines:
    - `key`: `BadgeKey` (`first_verdict`, `first_review`, `reviewer`, `collection_starter`, `news_scout`, `news_contributor`, `founding_member`)
    - `name`: Display title
    - `description`: Plain-text explanation of qualification criteria
    - `icon`: Lucide icon component name (`Star`, `Award`, `Trophy`, `Sparkles`, `Flame`, `Medal`, `Crown`)
    - `category`: `"ratings"` | `"reviews"` | `"catalog"` | `"community"` | `"founding"`
    - `ruleVersion`: Integer tracking the rule version (currently `1`)

- **Seven Canonical Rules & Exact Qualification Conditions**:
  1. `first_verdict`: Awarded on the user's first logged rating. `earned_at = MIN(ratings.created_at)`.
  2. `first_review`: Awarded on the user's 1st qualifying review. `earned_at = created_at` of 1st qualifying review.
  3. `reviewer`: Awarded on the user's 10th qualifying review. `earned_at = created_at` of 10th qualifying review.
  4. `collection_starter`: Awarded when the user owns at least one public collection containing 5 or more publishable titles. `earned_at = added_at` of the 5th title in the earliest qualifying collection.
  5. `news_scout`: Awarded on the user's 1st approved news submission (`submitted_by = userId AND status = 'approved'`). `earned_at = published_at` of 1st approved item.
  6. `news_contributor`: Awarded on the user's 5th approved news submission. `earned_at = published_at` of 5th approved item.
  7. `founding_member`: Awarded if the user registered before the admin-configured cutoff timestamp (`profiles.created_at < foundingCutoff`). `earned_at = profiles.created_at`.

- **Qualifying Review Definition**:
  - A review qualifies if its body contains at least 120 characters after whitespace trimming: `char_length(btrim(body)) >= 120`.
  - Reviews shorter than 120 characters or padded with whitespace do not qualify.

- **Collection Qualification & Rights-Gating**:
  - Collections must be public (`is_public = true`). Private collections are strictly excluded.
  - Titles inside the collection are verified using the canonical rights-gate predicate `buildTitlePublishableCheck("t")`. Titles marked `is_publishable = false` (outside dev unpublished mode) do not count toward the 5-title threshold.

- **Permanent Awards & Non-Revocation**:
  - Once awarded in `user_badges`, a badge is permanent and NEVER revoked.
  - Deleting reviews, deleting collections, or moving the founding cutoff date later never removes previously awarded badges.
  - `earned_at` preserves the exact historical timestamp when qualification occurred.
  - `awarded_at` records the timestamp when the database row was inserted.

- **Lazy Evaluation Architecture**:
  - Badges are evaluated on demand via `evaluateBadgesForUser(userId)` (`src/features/badges/evaluate.ts`).
  - Evaluator invocation rule (Owner-Only): The evaluator runs lazily ONLY for the authenticated owner on their own profile (`/u/[username]`) and on `/badges` page load. It is wrapped in try/catch so evaluation failures never break page rendering. It is NEVER called when a visitor, follower, or guest views another user's profile.
  - Deferred for Taste Card (`/card`) until Prompt 20.

- **Badges Queries (`src/features/badges/queries.ts`)**:
  - `getUserBadges(userId)`: Returns earned badges joined with definitions from code, filtered to omit keys in `disabledKeys`. Returns `[]` if the master switch is disabled. Strips internal fields (`awarded_at`, `rule_version`) so they are never exposed to clients.
  - `getFeaturedBadges(userId)`: Returns up to 3 featured badges ordered by `featuredPosition ASC`. Returns `[]` if master switch is disabled.

- **Server Action (`setFeaturedBadgesAction` in `src/features/badges/actions.ts`)**:
  - Exactly one server action added for Badges V1 UI.
  - Protected via `requireActiveUser` and rate-limited to 30 updates per hour per user via `checkRateLimit`.
  - Validates all input keys: ensures each key is currently earned by the calling user, not disabled in config, free of duplicates, and at most 3 keys.
  - Executes in a single database transaction: first sets all current `featured_position` values to `NULL` (avoiding partial unique index collision), then sets positions `1..n` for the requested keys.

- **Profile Showcase & Privacy Gate (`src/app/u/[username]/profile-client.tsx`)**:
  - Renders a compact row below bio/counts with up to 3 featured badges (icon + display name).
  - Uses design tokens exclusively (`bg-surface-2`, `border-border`, `text-text`, `text-accent-fg` for icons).
  - Displays a subtle "New" tag for badges earned within the last 7 days—visible to the profile owner ONLY.
  - Displays a "Manage badges" link pointing to `/badges` for the profile owner ONLY.
  - Strictly follows the profile privacy gate: hidden if `isPrivateRestricted`, `isBlockedRestricted`, or `isSuspendedRestricted`.
  - If empty or badges feature is disabled, renders nothing (no empty placeholder on other users' profiles).

- **Badges Management Page (`/badges`)**:
  - Protected route registered in `PROTECTED_ROUTES` (`src/lib/supabase/middleware.ts`).
  - Renders a calm, friendly disabled state ("Badges aren't available yet") when the feature switch is turned off.
  - Features an interactive shelf displaying slots 1..3 with move up, move down, and remove controls.
  - Lists earned badges with toggle-feature buttons, and locked milestones with neutral lock icons (no progress percentage or gamified counters).
  - Mobile-first typography with 16px inputs/buttons on small screens (`text-base md:text-sm`).

- **Featured Badges & Concurrency**:
  - The `user_badges` table features a partial unique index on `(user_id, featured_position) WHERE featured_position IS NOT NULL` with check constraint `featured_position BETWEEN 1 AND 3`.
  - When newly earned badges are inserted:
    - The first 3 badges (ordered chronologically by `earned_at ASC`) are automatically assigned to vacant featured positions `1`, `2`, `3`.
    - Subsequent badges are inserted with `featured_position = null`.
  - The evaluator executes within a transaction and handles race conditions on `featured_position` with a single automatic retry, never throwing or crashing.

- **Rule Versioning**:
  - Schema stores `rule_version` (default `1`). If qualification rules change in the future, `rule_version` is bumped without revoking historical awards.

- **Admin Configuration (`badges_config`)**:
  - Stored in `app_settings` under key `"badges_config"`.
  - Schema (`BadgesConfig`):
    - `enabled`: Global feature switch (defaults to `false` / OFF).
    - `disabledKeys`: Array of individual `BadgeKey` values to halt awarding without deleting definitions.
    - `foundingCutoff`: ISO 8601 date string or `null` determining the registration boundary for `founding_member`.

- **Migration Prerequisite**:
  - Migration file `drizzle/0032_user_badges.sql` must be applied manually in the Supabase SQL Editor BEFORE any code reading or displaying `user_badges` is deployed.

- **Explicit Anti-Patterns & Prohibitions**:
  - ❌ **NO Aura / Points / Ranks / Levels / XP**: Kanon Light badges are strictly discrete milestone accomplishments. No gamified points or leaderboard ranks.
  - ❌ **NO Direct User Writes**: `user_badges` is protected by RLS with service_role / postgres write isolation. No client or normal user can insert or modify badge rows directly.

- **Taste Card Integration**:
  - The Taste Card (`/card`) loads up to 3 featured badges via `getFeaturedBadges(ownerId)` after running `evaluateBadgesForUser(ownerId)` inside an error-isolated block.
  - The Badges switch (`switch-badges`) in `card-builder.tsx` is enabled only when at least one featured badge is present; otherwise disabled with contextual hint ("Earn and feature badges first" or "Badges aren't available yet" when globally disabled).
  - Badges render with icon + name using `BadgeIcon` on all 3 themes and sizes; dynamically hidden on Square when layout space is saturated.
  - Public Taste Card (`/u/[username]/card`) displays badges strictly when the owner's account passes eligibility, `sections` param includes `badges`, and badges are enabled in admin settings. Never exposes non-featured badges or timestamp metadata.

- **Deferred Items**:
  - Unlock celebration toasts / in-app notifications
  - Automatic public timeline badge feed posts
  - Admin batch backfill runner
  - Badge collection progress percentage view

---

## 35. Academy (pilot) architecture

- **Purpose**:
  - Academy is an admin-curated exam and certification system.
  - Users take timed multiple-choice exams and earn certifications.
  - It is separate from Badges and from Taste Circle data.
  - No XP, EXP, Aura, streaks, ranks, leaderboards, challenges, or titles in V1 (they would reward volume over honesty).

- **Tables (6, all RLS enabled with no policies, server-only access)**:
  1. `academy_exams`: stable exam identity, slug, tier (`bronze` first, `silver`, `gold`), status (`draft` / `published` / `archived`), `created_by`, `created_at`. No current-version pointer column; active published versions are enforced via a partial unique index on `academy_exam_versions`.
  2. `academy_exam_versions`: immutable once published (content changes create a new version). Holds title, description, time limit, pass mark, question count served, reveal policy (`always` / `on_pass` / `never`), cooldown, certification validity (`nullable` = no expiry). Exactly one published version per exam enforced via unique partial index `(exam_id) WHERE status = 'published'`.
  3. `academy_questions`: belongs to an exam version; position, prompt, options (`jsonb`, 2–6 choices).
  4. `academy_question_keys`: separate answer keys table (`question_id` PK references `academy_questions(id) ON DELETE CASCADE`, `correct_option_id`, `explanation`). Never selected into any client-bound queries.
  5. `academy_attempts`: stores the exact served question set and option order, server-side expiry time, started/submitted times, score, result. Checked constraint `academy_attempts_expiry_check` enforces `expires_at > started_at`. At most ONE in-progress attempt per user per exam enforced via unique partial index `(user_id, exam_id) WHERE status = 'in_progress'`. Retake cooldown check and attempt creation execute in the same transaction.
  6. `academy_certifications`: append-only, never updated/deleted by app code; `valid_until` nullable; validity computed at read time (`valid_until` null or in future).

- **Database Triggers (plpgsql, prefixed with `academy_`, with `SET search_path = public`)**:
  1. **Exam Versions Immutability & Deletion** (`academy_exam_versions_before_update`, `academy_exam_versions_before_delete`):
     - **UPDATE**: If `OLD.status = 'published'`, raises an exception unless the only change is `status -> 'retired'`. If `OLD.status = 'retired'`, raises an exception on any modification.
     - **DELETE**: Raises an exception unless `OLD.status = 'draft'`. Deleting published or retired versions is strictly forbidden.
  2. **Question & Key Immutability & Deletion** (`academy_questions_before_write`, `academy_question_keys_before_write`, `academy_questions_before_delete`, `academy_question_keys_before_delete`):
     - **INSERT / UPDATE**: Allowed only when the target exam version is `'draft'`. On UPDATE, moving questions or keys out of a non-draft version is strictly forbidden.
     - **DELETE**: Allowed only if the parent version exists and is `'draft'`. If parent records no longer exist (e.g. cascade during deletion of a draft version), deletion is permitted.
  3. **Certification Append-Only Protection** (`academy_certifications_before_update`):
     - **UPDATE**: Always raises an exception (append-only ledger).
     - **DELETE**: Not blocked by trigger so profile cascade deletion operates normally.

- **Admin JSON Import & Workflow (Phase 18 / Prompt 24)**:
  - **JSON Format (`schemaVersion 1`)**:
    ```json
    {
      "schemaVersion": 1,
      "exam": { "slug": "kanon-verdict-foundations", "tier": "bronze" },
      "version": {
        "title": "Kanon Light Verdict Foundations",
        "description": "...",
        "timeLimitSeconds": 600,
        "passPercent": 70,
        "questionsServed": 3,
        "revealPolicy": "on_pass",
        "cooldownSeconds": 3600,
        "validityDays": null
      },
      "questions": [
        {
          "prompt": "...",
          "options": [{ "id": "opt_a", "text": "..." }],
          "correctOptionId": "opt_a",
          "explanation": "..."
        }
      ]
    }
    ```
    - `validityDays` may be null (never expires). `explanation` is optional. Plain text only.
  - **Validation Rules (`src/features/academy/import-schema.ts`)**:
    - Payload max 200 KB checked before `JSON.parse`.
    - Leading BOM stripped cleanly; invalid JSON returns a single clear error.
    - `schemaVersion` strictly 1.
    - `slug` matches `^[a-z0-9]+(-[a-z0-9]+)*$`. Tier in `bronze` | `silver` | `gold`.
    - `title` 1..120 chars; `description` max 2000 chars.
    - `timeLimitSeconds` 60..14400; `passPercent` 1..100; `cooldownSeconds` 0..2592000; `validityDays` null or 1..3650.
    - `revealPolicy` in `always` | `on_pass` | `never`.
    - `questions` array length 1..100; `questionsServed` >= 1 and <= total questions.
    - `prompt` 1..1000 chars; duplicate prompts within one exam are rejected.
    - `options` array length 2..6; option `id` matches `^[a-z0-9_-]{1,20}$` and unique within question.
    - option `text` 1..300 chars and unique within question.
    - `correctOptionId` must match one of that question's option ids.
    - `explanation` max 1000 chars.
    - Control characters (`[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]`) strictly rejected.
    - Strings containing `http://` or `https://` produce non-blocking warnings (original text only, no links).
    - Errors capped at 50.
  - **Server Actions (`src/features/academy/actions.ts`)**:
    - All admin actions protected by `requireAdmin()`, rate-limited under `user:${id}:academy:validate/save/publish`.
    - `validateExamJsonAction(rawJson)`: Dry run; validates, then reads DB only to report what save would do (`new_exam`, `new_version`, or `replace_draft`). Rejects tier mismatch with existing exam. Never writes anything.
    - `saveExamDraftAction({ rawJson, confirmReplaceDraft })`: Re-validates on server; in ONE `db.transaction`: finds or creates exam (draft status, created_by admin); if draft version exists, requires `confirmReplaceDraft === true` to delete existing draft (cascading its questions/keys) and reuses its version number; otherwise increments highest version number; inserts questions and keys. **Answer keys are written ONLY to `academy_question_keys`** (never stored in `academy_questions.options`).
    - `publishExamVersionAction({ versionId })`: In ONE `db.transaction`: validates version is draft, has >= `questionsServed` questions, all questions have keys, keys point to valid option IDs (re-checked from DB); retires currently published version if any (`status -> 'retired'`), sets new version to published with `published_at = now()` in SQL, and marks exam as published.
  - **Exam-Taking Runtime & Flow (`/academy`, `/academy/[slug]`, `/academy/attempt/[id]`)**:
    - **Navigation & Gating**: Main nav item (`GraduationCap` icon) visible for signed-in users only when `academy_config.enabled` is true via pure `getSidebarNavLinks(isAuthenticated, isAdmin, academyEnabled)`. Protected route `/academy` registered in `PROTECTED_ROUTES` in `src/lib/supabase/middleware.ts` and `src/lib/auth/route-protection.test.ts`. When `academy_config.enabled` is false, `/academy` routes render a calm "Academy isn't available yet" state and execute ZERO Academy database queries.
    - **Catalog (`/academy`)**: Lists published exams with tier pill, description, question count, duration, pass mark, validity, and personalized user status (_Start_, _Resume_, _"Retake available in X"_, _Certified_, or _Expired_).
    - **Exam Details (`/academy/[slug]`)**: Plain-English rules, time limits, question counts, passing scores, cooldown rules, and Start / Resume action buttons.
    - **Taking & Result Flow (`/academy/attempt/[id]`)**: Protected taking and result screen. Strictly verifies attempt ownership (`attempt.userId === userId`); other users get `notFound()`. Taking screen is mobile-first, one question at a time, question stepper tabs, answers kept in client state with `sessionStorage` convenience persistence (saved per attempt ID inside `try/catch`, restored on load, cleared on submit; server remains the sole authority), countdown display computed in SQL with auto-submit at zero, and confirmation submit dialog displaying unanswered counts. Result screen displays score, pass mark, passed/failed status, certificate summary, and question review per policy.
  - **Exam-Taking Server Actions (`src/features/academy/actions.ts`)**:
    - `startAcademyAttemptAction({ examSlug })`: Guarded with `requireActiveUser`, checks `academy_config.enabled`, rate-limited (20/hr, `user:${id}:academy:start`). In ONE transaction: (a) marks in-progress attempts with `expires_at <= now()` in SQL as expired; (b) returns unexpired in-progress attempt if present (resume); (c) enforces version `cooldown_seconds` from latest finished attempt using SQL `now()` (**Policy**: a user may retake an exam after the cooldown expires even if they have already passed); (d) cryptographically samples `questions_served` questions and shuffles option order using `crypto.randomInt`; (e) inserts attempt with `expires_at = now() + (timeLimitSeconds * interval '1 second')` with `onConflictDoNothing` to safely resolve concurrent races with the unique in-progress index.
    - `submitAcademyAttemptAction({ attemptId, answers })`: Guarded with `requireActiveUser`, rate-limited (30/hr, `user:${id}:academy:submit`). In ONE transaction: locks attempt row `FOR UPDATE` matching `id` and `userId`; enforces `in_progress` status; enforces 5-second grace period via SQL `now() > expires_at + interval '5 seconds'` (marking attempt expired and returning "Time is up" if exceeded); validates answer question and option IDs against served questions; loads keys for served questions only; computes `score_correct`, `score_total`, `score_percent = Math.round((scoreCorrect * 100) / scoreTotal)` (display and storage only), and **exact pass rule** `passed = (scoreCorrect * 100 >= version.passPercent * scoreTotal)` using integer arithmetic so borderline rounded scores (e.g. 69.57% rounding to 70%) do not falsely pass; updates attempt status to `'submitted'` with `submitted_at = now()`; if passed, inserts one `academy_certifications` row (`onConflictDoNothing`) with `valid_until = NULL` or `now() + validity_days`; returns review filtered strictly per version `reveal_policy` (`always`, `on_pass`, `never`).
  - **Answer Key Safety Contract**:
    - `academy_question_keys` may ONLY be read by admin actions/queries and submit action grading/reveal.
    - Taking screen queries (`getAcademyAttemptDetail`) never load or leak answer keys or explanations during an in-progress attempt.
    - Enforced repo-wide by `src/features/academy/answer-key-safety.test.ts`.
  - **Database Clock Contract**:
    - Cooldowns, expiry checks, and started/expires timestamps strictly use PostgreSQL `now()` in SQL. Never rely on client or application clocks.
  - **Certificate Pages (Owner-Only, Printable)**:
    - **Routes**: `/academy/certificates` (owner's certificate list) and `/academy/certificates/[id]` (printable certificate page). Both gated under protected `/academy`, showing the calm unavailable state with ZERO Academy queries when `academy_config.enabled` is false.
    - **Owner-Only Rule**: `getOwnCertificates(userId)` and `getOwnCertificate(userId, certificationId)` return `null` (triggering `notFound()`) identically for unknown IDs and certificates belonging to other users. Validity (`Valid` / `Expired`) is computed at read time via `isCertificationValid` against PostgreSQL `now()`.
    - **Print Approach**: `@page { size: A4 landscape; margin: 12mm; }` in `src/app/globals.css`; `print:hidden` applied to layout shell components (`header.tsx`, `mobile-tab-bar.tsx`, `footer.tsx`) and action buttons. Certificate renders centred with black text on white, crisp borders instead of background fills, and `print:break-inside-avoid`.
    - **Disclaimer**: `"Issued by Kanon Light Academy for fan knowledge. Not an academic or professional qualification."`
  - **Deferred Items**:
    - Archive and unpublish admin actions.
    - Public certificate verification / QR codes, profile display, sharing, notifications, and nav badge.

---

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

## 36. Platform v2 (switches, social, season, economy, safety)

Built on branch `claude/fervent-fermi-j36eqi` after the owner asked for the full improvement plan. Mobile verification, Academy changes, Cardverse, Canonverse and Kanon Studio are out of scope; Wrapped stays deferred.

### Switches (`app_settings.platform_features`)

- One row holds every switch; validated by `platformFeaturesSchema` (`src/features/platform/features.ts`), edited in Admin → Platform features, cached under `PLATFORM_FEATURES_CACHE_TAG`.
- Server: `getPlatformFeatures()` / `isPlatformFeatureOn(key)` (`src/features/platform/config.ts`). Client: `usePlatformFeatures()` (`src/components/ui/covers-context.tsx`).
- **Every switch defaults OFF except `realCovers`** (the owner asked for real posters for now). Keys: `realCovers`, `studioPages`, `unifiedSearch`, `collectionProgress`, `diary`, `profileVerdicts`, `onboarding`, `forYou`, `charts`, `titleSocial`, `homeV2`, `profileV2`, `seasonHub`, `checkins`, `arena`, `vibe`, `clubs`, `tierLists`, `invites`, `sharePreviews`, `spoilerShield`, `trustedCritics`, `appeals`, `newAccountLimits`, `wordFilter`, `economy`, `pwa`, `viewTrending`, `interestFire`, `franchise`.
- A switched-off page renders `FeatureOff` and runs no feature queries. Every server action re-checks its switch and returns `code: "disabled"`.

### Migration 0035 (`drizzle/0035_platform_v2.sql`, applied)

Side tables so older code keeps working: `profile_extras`, `title_broadcasts`, `episode_checkins`, `episode_comments`, `arena_polls/options/votes`, `vibes`, `clubs`, `club_members`, `club_posts`, `club_replies`, `tier_lists`, `economy_ledger`, `economy_balances`, `user_inventory`, `suspension_appeals`, `moderation_audit_log`, plus `notifications.club_post_id` and the `club_reply` type. RLS is on with zero client policies. `club_post_id` is read and written with raw SQL only.

### Action pattern

`requireActiveUser` → switch check → zod → `checkUserText` (word filter) → `checkRateLimit` with `postingLimit(userId, base)` (a third for accounts under 24 h when `newAccountLimits` is on) → `assertWritableTitle` where a title is involved → transaction for multi-step writes → `awardBestEffort` (economy) → `revalidatePath`. Results use `PlatformActionResponse`. Admin overrides check `isAdmin` and call `writeAuditLog`. SQL builders live in pure `sql.ts` modules tested on PGlite (`src/features/platform/test-db.ts`, which applies the real 0035 on top of mirror tables). Visibility helpers: `profileVisibleTo`, `notBlockedWith` (`src/features/platform/visibility.ts`).

### Features and routes

| Area                | Routes                                                                                                                    | Notes                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library and profile | `/library` (Diary view), `/collections/[id]` (% completed, Fade completed), `/u/[username]?tab=verdicts`                  | Diary groups by last update month (no separate finish date is stored); progress counts `completed` entries; Verdicts tab follows library visibility, latest 60        |
| Search              | search dialog, `/api/search/collections`                                                                                  | Titles, Collections, People (signed in) tabs; recent searches in `localStorage` only (`kl-recent-searches`); collection search reuses the directory listability rules |
| Catalog             | `/studio/[slug]`                                                                                                          | One page per studio: publishable titles only, type filter, 48 per page; unknown and empty studios both 404; noindex                                                   |
| Discovery           | `/welcome`, `/for-you`, `/charts`                                                                                         | Quiz, recommendations from Taste Circle and genres (no AI), weekly and all-time charts                                                                                |
| Season              | `/season` (Airing this week, All shows), `/title/[slug]/episode/[episode]`                                                | See Season page below; check-ins and spoiler-safe episode threads                                                                                                     |
| Kanongram spaces    | `/kanongram/arena`, `/kanongram/vibe`, `/kanongram/clubs`, `/kanongram/clubs/[slug]`, `/kanongram/clubs/[slug]/post/[id]` | Versus polls (counts hidden until you vote or it ends), 6-hour mood status, clubs with roles, pins and replies                                                        |
| Sharing             | `/tiers`, `/tiers/new`, `/tiers/[id]`, `/tiers/[id]/edit`, `/invite`, `/join/[username]`                                  | Tier lists with a typographic PNG export (no covers); invite links (`/join`, because `/invite/*` is protected)                                                        |
| Economy             | `/wallet`                                                                                                                 | See `docs/ECONOMY.md`                                                                                                                                                 |
| Safety              | `/guidelines`, `/admin/safety`, `/admin/growth`, `/offline`                                                               | Appeals queue, word filter editor, audit log, counts-only growth stats                                                                                                |

Also: spoiler shield (hides spoiler reviews on title pages for members who turn it on), trusted critic labels (admin-granted, audited), personal home rows, profile highlights and library poster view.

### Economy (summary; full design in `docs/ECONOMY.md`)

- EXP (level = `floor(sqrt(exp/25)) + 1`), aura (+1 per liker per day), coins (earned only, spent only on cosmetics: avatar rings and profile banners).
- Ledger rows are deduplicated by `(user_id, currency, reason, ref_key)`; daily caps and the suspended check run inside the award statement. Purchases are one atomic statement.
- No leaderboards, streaks, purchases with money, trading, or boosts to reach or ranking.

### Safety

- Appeals: one per suspension, pending-only decisions (`buildResolveAppealQuery`); lifting closes the suspension and clears `profiles.is_suspended` in the same statement.
- Every `updateAppSettingAction` call and every v2 admin override writes `moderation_audit_log`.
- Error boundaries (`error.tsx` at root, Kanongram, title, profile, admin, plus `global-error.tsx`) show a digest, never the error message. In Next 16 the prop is `retry`, not `reset`.
- PWA: `src/app/manifest.ts` is always served. `public/sw.js` is registered only when `pwa` is on, and unregistered when it is off. It caches the offline page and hashed `/_next/static` assets only, never user data.

### Season page (`/season`)

- Current season opens on **Airing this week** (`AiringWeek`): a "Next big episode" card (most popular show with a known time in the next 24 hours, with a countdown), a 7-day picker starting today (shows that already aired today stay under today, marked Aired; Airing now for 25 minutes), and that day's 8 most popular shows in time order with "Show N more". "Only my list" filters to the viewer's library. Times are the viewer's local time; the week renders only in the browser.
- **All shows** (`SeasonBrowser`, also every other season): search, format pills with counts (TV, Movies, Web series, Specials), genre and sort (Most popular, Best rated when any show has a Kanon Score, A to Z), 36 at a time. Promo clips are left out. Upcoming shows get the fire button when `interestFire` is on.
- The + button (`ListButton`) adds a show as Plan to watch through the existing `setLibraryStatusAction`; guests get the log-in dialog.
- Pure helpers in `src/features/season/week.ts`; the queries return popularity (rank 0 = unranked), genres and the Kanon Score.

### Title page (desktop redesign)

- `src/app/title/[slug]/page.tsx` is a server page. The interactive parts are small client islands: `TitleHeroActions` (library, Rate it, trailer, favourite, collection, share), `TitleSectionNav` (sticky in-page tabs), `TitleStory`, `EpisodeTracker` and `TitleCommunity` (verdict panel and reviews). Data loads in two parallel batches.
- **Kanon Score** is the name of the 0-10 community score (`SCORE_LABEL` in `src/lib/verdict-config.ts`; `tierForScore` gives the "Leans Peak" tier). It shows from `MIN_SCORE_RATINGS` verdicts and is hidden on upcoming titles, which also get no verdict panel and no episodes card.
- Episodes card: released anime only (`checkins` switch). Each number opens that episode's discussion; one button marks the next episode watched; highlights show the most discussed and most watched episodes and the viewer's next one.
- Reviews: Top / Newest, verdict filter and a hide-spoilers switch, client-side over the loaded reviews (`review-filters.ts`); the form opens from "Write a review".
- "More like this" (`buildRecommendationsQuery`, `src/features/catalog/recommend-sql.ts`): same type, most shared genres, then Kanon Score, then popularity; leaves out upcoming titles, promo clips and the title's own franchise.
- Trending chip: the title's rank in this week's trending list for its type (`getTrendingRank`), only with the `viewTrending` switch.
- Native `<select>` is replaced by the themed `Select` (`src/components/ui/select.tsx`, Radix). Switch strips (tabs, pills, header nav) use the `scrollbar-none` utility so no scrollbar shows.

### Home page and live catalog rows

- The home page (`src/app/page.tsx`, `revalidate = 0`) is rebuilt from the live catalog on every request through `listCatalogRow` (`src/features/catalog/queries.ts`): spotlight (popular airing anime), Trending (type tabs), Airing now (shown from 4 titles), Just announced (`sort: "announced"`: upcoming titles, newest source entry first, i.e. highest numeric `external_ids.external_id`), New releases (not upcoming, year up to this year, latest year and season first), news, trailers and a sidebar.
- **Trending from views** (`viewTrending` switch, default OFF): title pages render `TitleViewBeacon`, which posts `{ titleId }` to `POST /api/views` once per browser per title per UTC day (`localStorage` key `kl-viewed:<id>`). The route checks the switch, a same-origin `Origin`, zod, and `checkRateLimit` (120/hour per IP), then upserts `title_views_daily` (`buildRecordTitleViewQuery`, publishable titles only). It always answers 204 and fails soft. No user id or IP is stored. Trending = most views over the last 7 days (`buildTrendingIdsQuery`), filled with popular titles. SQL builders: `src/features/catalog/views-sql.ts`, tested on PGlite with the real 0037. Trending leaves out upcoming titles and scores views + 5 × favourites added + 3 × ratings given or changed over the 7 days (`TRENDING_WEIGHTS`; suspended members' favourites and ratings left out).
- **Interested fire** (`interestFire` switch, default OFF, needs 0038): members tap the fire (`FireButton`) on upcoming titles in Just announced and on upcoming title pages. `toggleTitleInterestAction` follows the action pattern (switch, zod, rate limit 120/hour, `assertWritableTitle`) and toggles in one statement that only accepts visible upcoming titles. The home Most interested row then ranks upcoming titles by fires added this week, then all fires (`src/features/interest/sql.ts`, tested on PGlite with the real 0038); while the switch is off it uses Plan to adds this week. Both rows show upcoming titles only.
- **Franchise lineage** (`franchise` switch, default OFF, needs 0039): `import:relations` (importer CLI; 300 titles per run by default, never-checked first, rechecked after 30 days; in the daily scheduled import) fetches each catalog title's relation list (`/relations`, falling back to `/full`) and replaces its rows in one transaction (`src/features/franchise/relations.ts`, shared with the importer by relative path). Title pages show a Franchise section below the synopsis: every visible title reachable through lineage links (Sequel, Prequel, Parent/Side Story, Full Story/Summary, Alternative Version, Adaptation; not Spin-Off, Alternative Setting, Character or Other, which join separate franchises), walked in both directions from the title's own rows only (`buildFranchiseQuery`, index-driven recursive CTE), grouped by type and numbered in release order, with the direct link label and "You're here". Promo clips and unpublishable titles are left out.
- **Home rows**: a "Watch on <service>" row for every streaming service with 6+ visible titles (`listStreamingRows`, `src/features/catalog/home-sql.ts`), popular anime, manga, manhwa and novel rows, and sidebar panels for Where to watch and Browse by genre.
- Source rank 0 means "unranked": the importer stores `NULL` (`positiveRank`), and catalog rows sort `NULLIF(rank, 0)`.
- **Importer refresh**: `import:small --refresh` re-imports the newest titles (default 200 per type) on its own checkpoint (`_newest_refresh`), so new announcements and status changes (upcoming → airing → finished) arrive without moving a running newest-first backfill.
