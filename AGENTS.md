# AGENTS.md — Kanon Light Project Guide & Constraints

This document defines the architecture, design principles, tech stack, roadmap, and boundaries for AI agents and developers working on **Kanon Light**.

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

**Aesthetic Core**: Rounded modern dashboard UI with deep charcoal-black background, 20px rounded cards, mint primary accent, left sidebar navigation, top bar, main column, and right rail slot. No glow, no neon shadows, matte and flat with subtle elevation drop shadows. Text on mint is near-black `#0D0D0E` and strictly WCAG AA/AAA compliant.

### Brand Identity & Colors (CSS Variables in `src/styles/tokens.css`)

- **Mint Accent**: `#2EF2A8` (`--primary` / `--brand-orange` backward compatibility)
- **Primary Hover**: `#1FD992` (`--primary-hover`)
- **Brand Primary Foreground**: `#0D0D0E` (`--primary-foreground` — high-contrast near-black text on mint for primary buttons, active pills, and tags, contrast > 13:1)
- **Accent Soft**: `rgba(46, 242, 168, 0.12)` in Dark, `rgba(46, 242, 168, 0.18)` in Light (`--accent-soft` / `--primary-subtle` — subtle mint tint for hover and selections)
- **Accent Foreground & Ring**:
  - Dark Mode: `#2EF2A8` (`--accent-fg`, `--ring` — contrast > 12:1 against dark surfaces)
  - Light Mode: `#06684A` (`--accent-fg`, `--ring` — deep mint for links, icons, borders, and focus rings, contrast > 6.8:1 against white, WCAG AA compliant)
- **Brand Red**: `#C54646` (`--brand-red`)
- **Brand Accent**: Solid matte `#2EF2A8` (zero neon bloom or gradient glows; flat matte aesthetic)
- **Verdict Tier Colors (FIXED & INDEPENDENT OF ACCENT)**:
  - Tier 1 Skip: Danger (`#C54646` / `--verdict-skip`, text: dark `#D27171` / light `#A83535`)
  - Tier 2 Decent: Amber (`#C87A1E` / `--verdict-decent`, text: dark `#CC7D1F` / light `#8A5415`)
  - Tier 3 Recommended: Cyan (`#2A8C9E` / `--verdict-recommended`, text: dark `#2F9EB2` / light `#1F6876`)
  - Tier 4 Masterpiece: Purple (`#7B5EC0` / `--verdict-masterpiece`, text: dark `#967FCD` / light `#6948B7`)
  - **CRITICAL RULE**: The four verdict colors stay strictly fixed and independent. They must NEVER be reused for media types, post pills, avatars, or any other non-verdict meaning. Whenever a verdict color is used as text, use `--verdict-*-text`.
- **Distinct Post Type Badge Colors (Non-Verdict & Collision-Free)**:
  - Dark Mode:
    - Review: Mint (`--post-review: #2ef2a8`)
    - Verdict Share: Royal Blue (`--post-verdict: #3b82f6`)
    - Collection: Warm Gold (`--post-collection: #eab308` — replaces emerald to prevent mint collision; ΔE = 30.9 from amber, > 25 from all colors)
    - Badge: Magenta (`--post-badge: #d946ef`)
    - Text Post: Slate Neutral (`--post-text: #94a3b8`)
  - Light Mode:
    - Review: Deep Mint (`--post-review: #06684a`)
    - Verdict Share: Royal Blue (`--post-verdict: #1d4ed8`)
    - Collection: Warm Bronze Gold (`--post-collection: #854d0e` — 6.85:1 contrast on white, 6.00:1 on surface-2)
    - Badge: Deep Fuchsia (`--post-badge: #a21caf`)
    - Text Post: Slate Gray (`--post-text: #475569` — 7.58:1 on white, 6.64:1 on surface-2)
- **Semantic Status Tokens (Non-Colliding)**:
  - Success: Dark `#84CC16` (Yellow-Green Chartreuse, ΔE = 52.4 from mint), Light `#3F6212` (Deep Olive-Green, 7.08:1 on white, 6.20:1 on surface-2, ΔE = 29.6 from deep mint). Reinforced with icon + label.
  - Danger: Dark `#F87171` / `#C54646`, Light `#B91C1C`.
  - Warning: Dark `#F59E0B`, Light `#92400E`.
- **Media Type Badges**: Anime, manga, manhwa, and novel use neutral token styling (`bg-surface/90 text-text border-border/80 rounded-md font-mono font-bold tracking-wider`) clearly distinct from verdict colors.

### Dark Mode Tokens (Default)

- **Background**: `#0B0B0D` (`--background` / `bg-background` — page background)
- **Surface**: `#121214` (`--surface` / `bg-surface` — sidebar / surface-1)
- **Surface-2**: `#17171A` (`--surface-2` / `bg-surface-2` — card surface)
- **Elevated**: `#1E1E23` (`--elevated` / `bg-elevated` — popovers, dialogs, dropdowns)
- **Border**: `#26262B` (`--border` / `border-border`)
- **Text (Primary)**: `#F2F2F3` (`--text` / `text-text` — > 15.9:1 contrast against surface-2)
- **Text (Secondary)**: `#A1A1A8` (`--text-secondary` / `text-text-secondary` — > 6.9:1 contrast)
- **Muted**: `#8C8C94` (`--muted` / `text-muted` — > 5.3:1 contrast, WCAG AA compliant)

### Light Mode Tokens

- **Background**: `#F8F8F7`
- **Surface**: `#FFFFFF`
- **Surface-2**: `#F0F0EE`
- **Elevated**: `#FFFFFF`
- **Border**: `#E2E2DF`
- **Text (Primary)**: `#0D0D0E` (near-black, > 17:1 contrast against surface-2, > 19:1 against white)
- **Text (Secondary)**: `#55555C` (> 6.4:1 contrast, WCAG AA)
- **Muted**: `#6B6B74` (> 4.6:1 contrast, WCAG AA compliant)
- **Primary on Light**: Button background is `#2EF2A8` with dark `#0D0D0E` text (> 13:1). Foreground text/icons/focus rings on light surfaces use `--accent-fg` / `--ring` (`#06684A`, > 6.8:1). Never use raw mint text on white surfaces.

### Elevation & Depth Tokens (CSS Variables in `src/styles/tokens.css`)

- **Dark Mode Shadows** (clean neutral elevation drop shadows without color glow):
  - `--shadow-sm`: `0 1px 2px 0 rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.03)`
  - `--shadow-md`: `0 4px 16px -2px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)`
  - `--shadow-lg`: `0 10px 24px -4px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.08)`
- **Light Mode Shadows**:
  - `--shadow-sm`: `0 1px 3px 0 rgba(13, 13, 14, 0.05), 0 1px 2px -1px rgba(13, 13, 14, 0.03)`
  - `--shadow-md`: `0 4px 12px -2px rgba(13, 13, 14, 0.08), 0 2px 6px -1px rgba(13, 13, 14, 0.04)`
  - `--shadow-lg`: `0 12px 28px -4px rgba(13, 13, 14, 0.1), 0 4px 10px -2px rgba(13, 13, 14, 0.05)`

### Radii Tokens (Rounded Modern Scale)

- **Cards**: `20px` (`--radius-card`, `rounded-[var(--radius-card)]`)
- **Panels / Menus / Dialogs**: `12px` (`--radius-panel`, `rounded-xl`)
- **Inputs / Textareas**: `12px` (`--radius-input`, `rounded-xl`)
- **Chips**: `8px` (`--radius-chip`, `rounded-lg`)
- **Buttons / Pills**: `9999px` (`--radius-button`, `--radius-pill`, `rounded-full`)
- **Shadcn Base**: `12px` (`--radius`)
- **Avatars**: Circular (`rounded-full`)

### Mandatory Token & Styling Rules

1. **ZERO RAW HEX IN COMPONENTS**: Always use token utility classes (`bg-surface-2`, `text-primary`, `border-border`, `text-primary-foreground`, `focus-visible:ring-ring`, `text-accent-fg`, etc.) or CSS variables (`var(--border)`). Never hardcode hex codes inside JSX / TSX or CSS classes.
2. **TWO-FONT SYSTEM**: Inter (UI / body / numbers with `tabular-nums`) and Sora (Headings / Wordmark) via `next/font`.
3. **MOCK DATA HYGIENE**: Mock data lives exclusively in `src/lib/mock`. Components receive data strictly via props; components never import from `src/lib/mock`.
4. **NO EXTERNAL IMAGES/ASSETS**: All covers and placeholders are rendered via pure CSS/SVG gradients.
5. **ROUNDED CARDS & TYPE PILLS**: Cards use 20px rounded radius with 1px border. Card left-border stripes are strictly replaced by rounded pill badges per post type (`PostTypeBadge`), maintaining the 5-way semantic distinction without confusing verdict colors.
6. **ACCESSIBILITY CONTRAST**: Near-black `#0D0D0E` text on mint meets WCAG AAA (> 13:1). All text/surface pairs in both dark and light modes maintain >= 4.5:1 (WCAG AA). Focus rings use `--ring` / `focus-visible:ring-ring`, providing >= 3:1 graphical contrast (WCAG AA) and up to 13:1 (dark) / 6.8:1 (light).
7. **MATTE RULE**: Ordinary cards, stat cards, icon containers, and button surfaces are completely flat and matte with zero glow or unnecessary shadows. Subtle neutral elevation drop shadows (`--shadow-sm`, `--shadow-md`, `--shadow-lg`) are reserved strictly for floating/elevated components (dialogs, popovers, dropdowns, tooltips, toasts).
8. **ACCENT-FG & RING CONTRACT**: All focus rings strictly use `--ring` via `focus-visible:ring-ring` (Dark: Mint `#2EF2A8`, Light: Deep Mint `#06684A`), guaranteeing >= 3:1 graphical contrast without invisible light rings on white surfaces. All accent text and icons on neutral surfaces use `text-accent-fg` instead of `text-primary`.
9. **VERDICT ACCESSIBILITY CONTRACT**: Verdict fill colors stay fixed (`#C54646`, `#C87A1E`, `#2A8C9E`, `#7B5EC0`). Whenever a verdict color is used as text (e.g. `VerdictBadge`, `VERDICT_CONFIG`, etc.), it strictly uses dedicated theme-safe text tokens (`--verdict-*-text` / `text-verdict-*-text`): Dark (Skip `#D27171`, Decent `#CC7D1F`, Recommended `#2F9EB2`, Masterpiece `#967FCD`), Light (Skip `#A83535`, Decent `#8A5415`, Recommended `#1F6876`, Masterpiece `#6948B7`). These achieve >= 4.5:1 WCAG AA contrast on 15% tinted badge backgrounds and surface pairs in both themes. Fills, dots, borders, and export cards preserve the original tier colors.
10. **ADMIN & POLISH SYSTEM RETHEME**: All admin pages (`/admin`, `/admin/users`, `/admin/catalog`, `/admin/reports`, `/admin/content`, `/admin/news`), empty states, and dialogs strictly follow the rounded modern design system: 20px rounded cards (`rounded-[var(--radius-card)]`), 12px panels and inputs (`rounded-xl`), 9999px pills and action buttons (`rounded-full`), semantic status pills (`success`, `danger`, `warning` with WCAG AA compliant text), and zero colored left-border stripes.

### How to Change the Accent Color

To swap the brand accent (e.g. from Mint to another color), edit only the accent token group in `src/styles/tokens.css`:

- `--primary`: The base accent fill color (e.g. `#2EF2A8`)
- `--primary-hover`: The hover state color (e.g. `#1FD992`)
- `--primary-foreground`: Text color on accent fill (`#0D0D0E` for bright accents, `#FFFFFF` for dark accents, maintaining >= 4.5:1 WCAG AA)
- `--primary-subtle` & `--accent-soft`: Accent at ~12-18% alpha (e.g. `rgba(46, 242, 168, 0.12)`)
- `--accent-fg`: Text and icon color for accent elements on neutral surfaces.
  - In dark mode, match `--primary` (e.g. `#2EF2A8`).
  - In light mode, if `--primary` is light (e.g. yellow or mint), set `--accent-fg` to a high-contrast companion shade (e.g. `#06684A` Deep Mint) so text on white passes WCAG AA (> 4.5:1).
- `--ring`: Focus ring indicator color.
  - In dark mode, match `--primary` (e.g. `#2EF2A8`).
  - In light mode, match `--accent-fg` (e.g. `#06684A`) to guarantee sharp focus visibility on light backgrounds.
- Do NOT edit verdict colors (`--verdict-skip`, `--verdict-decent`, `--verdict-recommended`, `--verdict-masterpiece`), which stay strictly independent.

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
  - **The 32px Rule**: For rendered sizes <= 32px (e.g. tablet icon rail, browser favicons, admin headers), `<BrandMark />` automatically switches to the simplified 3-ray geometry (`favicon-mark.svg`) for legibility. Full 6-ray mark is strictly for > 32px.
  - `<BrandLogo />`: Primary lockup combining `<BrandMark />` with "KANON" wordmark in `font-display` and "LIGHT" in `text-accent-fg`. Used in desktop sidebar, mobile header, auth screens, 404/loading pages, and verdict export cards (`markVariant="dark"` inside `.export-theme`).
  - **Kanongram Squircle Isolation**: The legacy squircle (`/kanongram-logo.png`) is strictly restricted to the Kanongram social section. It is NEVER used as the main app emblem.

---

## 4. Component Inventory (`src/components/`)

- **Primitives (`src/components/ui/`)**: `BrandMark`, `BrandLogo`, `Button`, `IconButton`, `Input`, `Textarea`, `Tabs`, `Badge`, `TypeBadge` (solid dark base `#0B0C10` with high contrast against all cover palettes), `VerdictBadge` (distinct rounded pill with colored indicator dot and label), `RatingBadge`, `GenreChip`, `Card`, `Dialog`, `Popover`, `DropdownMenu`, `Tooltip`, `Skeleton`, `UserAvatar` (initials with deterministic token color), `Toast`, `EmptyState`, `Pagination`, `LoadMore`, `SegmentedControl`, `SampleDataNote` (centralized mock preview indicator).
- **Domain Components (`src/components/ui/`)**:
  - `TitleCard`: CSS gradient poster placeholder, metadata, hover lift.
  - `TitleRow` & `TitleGrid`: Responsive carousel row with navigation buttons and multi-column grid.
  - `VerdictSelector`: 4-tier verdict picker (_Skip_, _Decent_, _Recommended_, _Masterpiece_) defined centrally in `src/lib/verdict-config.ts`.
  - `VerdictMeter` (v2 Option A): Semicircle arc gauge with continuous brand gradient (`#FF6A1A` -> `#FF3D2E`) fill, dark background track, centered weighted score + "/10", "Dominant: [Verdict]" indicator, and 4-tier fixed semantic breakdown legend (`Skip`, `Decent`, `Recommended`, `Masterpiece`) below. Low-vote fallback state (< 3 ratings) preserved.
  - `StatusSelect`: Library status menu (_Watching/Reading_, _Completed_, _Plan to_, _On Hold_, _Dropped_).
  - `ReviewCard`: Review card with spoiler blur toggle, like counter, and a11y screen-reader protection.
- **Feed Components (`src/components/feed/`)**:
  - `PostCardShell`: Standardized outer wrapper enforcing the unified 3-part layout (Header row with author + time + `PostTypeBadge`, Content area, and Footer row with `LikeButton`, `SharePostDialog`, and CTA). Uses rounded 20px card frame and distinct pill badge chips (no left-border stripes):
    - Review: `PostTypeBadge` with mint pill
    - Verdict Share: `PostTypeBadge` with blue pill
    - Collection Share: `PostTypeBadge` with warm gold pill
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
    - Sent messages: Aligned right (`items-end`), filled solid matte brand orange (`bg-primary border-primary text-primary-foreground`) with high-contrast dark text `#0D0D0E`.
    - Received messages: Aligned left (`items-start`), neutral surface-2 (`border-border bg-surface-2 text-text`).
    - Timestamps: Small, muted, positioned consistently below each bubble on its aligned side (`text-right` for sent, `text-left` for received).
    - Shared post previews (`variant="compact"`): Reused across all 5 post types, matching bubble max-width and 1px border weight (`border-border/60`), visually belonging to the same bubble system.
    - Centered message column: Messages and composer constrained within `max-w-2xl mx-auto w-full` to eliminate dead space and prevent disconnected floating messages across wide viewports.
- **Layout Shell (`src/components/layout/`)**:
  - `Header`: Desktop navigation, search trigger (`⌘K`), notification icon, theme popover, avatar menu, BrandLogo lockup.
  - `MobileTabBar`: Fixed bottom navigation with safe-area insets.
  - `GlobalSearch`: Quick search modal overlay with keyboard shortcut (`⌘K` / `Ctrl+K`), debounced `/api/search` query, and responsive mobile dialog.
  - `ThemeSwitcher`: Color mode selector (`dark` / `light` / `system`) using brand orange accent.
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

## 5. Development Phases (0 to 7)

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
  - Dynamic interactive feel: `layoutId` shared-element sliding indicator for Kanongram sidebar tabs, spring-bounced icons, bouncy like-button pop with particle burst, smooth spoiler blur reveal transition, smooth trailer video expansion, and directional spring entrance on chat messages with strict `prefers-reduced-motion` compliance.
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

### Hard Rule: Manual Migration Application Only

- **MIGRATIONS ARE ONLY EVER APPLIED MANUALLY BY THE DEVELOPER IN THE SUPABASE SQL EDITOR.**
- The AI assistant / developer must **NEVER** programmatically apply, auto-run, or script DDL migrations (e.g. `drizzle-kit push`, `drizzle-kit migrate`, or scratch node/tsx scripts executing `ALTER TABLE` / `CREATE TABLE`).
- Whenever a database schema change is required:
  1. Generate the SQL migration file in `drizzle/XXXX_name.sql` using idempotent syntax (`IF NOT EXISTS`, `IF EXISTS`).
  2. Update the TypeScript Drizzle schema in `src/db/schema/`.
  3. Stop and request the developer to execute the migration in the Supabase SQL Editor.
  4. Never attempt to run batch importers, tests, or application queries that depend on the unapplied columns until the user confirms the migration has been applied.

### Standing Security & Authentication Rules

- **Client roles (`anon`, `authenticated`) never write. All writes go through server actions. New tables get SELECT policies only; any new INSERT/UPDATE/DELETE policy needs explicit approval.**
- _*Never read or print .env* files or any secret values._*
- **Never guess, brute-force or reuse credentials, and never sign in to any account the user has not given you. Never query auth.users.**
- **If a task needs a signed-in session, say it needs the user and skip it; do not work around it.**

---

## 7. Catalog & Importer Architecture (Phase 3 & Extensions)

### Catalog Database Schemas

- **`sources`**: Data sources & rights status (`'dev-only' | 'permitted' | 'licensed'`). Seeded with `tenrai` (primary pinned upstream `https://api.tenrai.org/v4`) and `jikan` (fallback) both as `'dev-only'`.
- **`titles`**: Canonical records for anime, manga, manhwa, and novel. Features `slug`, `type` (`'anime' | 'manga' | 'manhwa' | 'novel'`), `normalized_title` (with GIN trigram index), `year`, `format` (nullable original subtype string, e.g. `"TV"`, `"Movie"`, `"Light Novel"`, `"Novel"`, `"Webtoon"`), `status`, `cover_source_url` (stored for dev preview only), `trailer_youtube_id` (official YouTube video ID for trailers, anime only), `is_publishable` boolean.
- **`external_ids`**: External identifier mappings featuring `domain` (`'screen' | 'print'`), `provider`, and `external_id`. Governed by Migration `0015_add_novel_title_type_and_external_id_domain.sql` with unique index `(provider, external_id, domain)` to eliminate MAL ID collisions between screen (`anime`) and print (`manga`, `manhwa`, `novel`) media sharing identical IDs.
- **`title_alt_names`**, **`genres`**, **`title_genres`**, **`studios`**, **`title_studios`**, **`people`**, **`title_people`**, **`title_streaming_links`**, **`provenance`** (SHA-256 field tracking).
- **Importer tables**: `pipeline_runs`, `checkpoints`, `raw_records`, `ingestion_errors`, `review_queue`.
- **Importer Commands**: `import:sample`, `import:small`, `import:streaming` (official streaming links), `import:trailers` (official YouTube trailer IDs extracted from Tenrai/Jikan `/anime/{id}/full` payload with `youtube-nocookie.com` embed playback on title pages).

### The Rights-Gate Rule: Unlicensed Sources are Dev-Only

- **Strict Unlicensed Rule**: All unlicensed/unauthorized third-party scraper sources (including Tenrai and Jikan) are strictly classified as `'dev-only'`. They can NEVER be marked `'permitted'` or `'licensed'`.
- Public users can ONLY view/select titles where `is_publishable = true`.
- Titles ingested from `dev-only` sources (Tenrai and Jikan) automatically receive `is_publishable = false` and cannot be published or leaked into public feeds.
- Developers can preview unpublished titles in development mode only when `DEV_SHOW_UNPUBLISHED="true"` and `process.env.NODE_ENV !== "production"`. When active, an explicit "Development Data" warning banner and source attribution are shown.

### Importer Boundaries & Rules

1. **Independent Workspace**: `/importer` runs in its own package with TypeScript and `tsx`. It connects directly via `DATABASE_URL`.
2. **NO Next.js App Imports**: The importer MUST NOT import any Next.js app or UI components.
3. **NO Direct External API Calls in Next.js**: The Next.js web application NEVER makes direct network calls to Tenrai, Jikan, or external anime/manga APIs. All catalog metadata enters strictly through offline batch imports.
4. **Resilient Rate Limiting**: Tenrai adapter defaults to max 1 req/s, 1 concurrent request, and honors `Retry-After`. Configurable via `IMPORT_RATE_LIMIT_MS`, `IMPORT_MAX_CONCURRENT`, and `IMPORT_MAX_RETRIES`. Jikan fallback rate-limits to ~1 req/1.5s.
5. **Deduplication Strategy**: Titles are deduplicated within domain by `(provider, external_id, domain)`. Cross-source re-imports between `jikan` and `tenrai` update existing canonical titles and maintain both external ID mappings without duplicating rows.
6. **Two-Pass Novel Ingestion**: Novel import covers both MAL subtypes (`"lightnovel"` and `"novel"`) across two distinct checkpointed passes, mapping both to `type: "novel"` with appropriate `format`.
7. **Atomic Transactions & Provenance**: One transaction per title with rollback & error logging in `ingestion_errors`. SHA-256 field hashing in `provenance`.
8. **Adult Content Filtering**: Adult/explicit content (`Hentai`, `Rx`, `Erotica`) is strictly rejected during normalization and never persisted.
9. **Strict Provenance & No Hardcoded Fixture Fallbacks**: The importer must never contain hardcoded title/metadata fixtures as a fallback for failed fetches. Failed fetches are logged to `ingestion_errors` and skipped, never substituted.

---

## 8. Search & Detail Architecture (Phase 4)

### Search Ranking & Query Layer (`src/features/catalog/search.ts`)

- **Query Normalization**: Normalizes inputs (lowercase, accent stripping via NFD, punctuation removal, whitespace collapsing).
- **Trigram & Prefix Scoring**:
  1. Exact prefix on title / normalized title (`LIKE 'query%'`) -> score `1.0`
  2. Contains on title / normalized title (`LIKE '%query%'`) -> score `0.85`
  3. Alt-name prefix (`title_alt_names.normalized_name LIKE 'query%'`) -> score `0.80`
  4. Alt-name contains -> score `0.65`
  5. Trigram similarity (`similarity(normalized_title, query)`) -> score `>= 0.15`
  - Results ordered by `match_score DESC`, `source_popularity_rank ASC NULLS LAST`, `year DESC NULLS LAST`.
- **Rights Gating**: Enforces `is_publishable = true` unless `DEV_SHOW_UNPUBLISHED="true"` in development mode.
- **Search API Route**: `/api/search` with per-IP rate limiting (`60 req/min/IP`) using `rate_limits` table.

### Global People & Profile Search (`src/features/profile/search.ts`)

- **Query Layer**: `searchUsers(query, options)` matches against `username` (exact prefix -> contains) and `display_name` (prefix -> contains) with `pg_trgm` similarity scoring.
- **Privacy Gating & Payload Rules**: Private profiles are findable in search results with public metadata only (`id`, `username`, `displayName`, `avatarColor`, `isPrivate`, `followerCount`). No private ratings, reviews, or library entries are ever touched or returned in search payloads. Clicking through to `/u/[username]` enforces the established private profile gate.
- **Search API Route**: `/api/search/users` with per-IP rate limiting (`60 req/min/IP`) using the `rate_limits` table.
- **Kanongram Hub Integration**: Surfaced directly in the **Kanongram > People** tab (`/kanongram`), keeping the `⌘K` global search overlay focused strictly on canonical catalog titles.

### Cinematic Hero Backdrop & Trailer Player (`src/app/title/[slug]/title-client.tsx`)

- **Cinematic Backdrop Layout**: Full-width hero container positioned above the fold at the top of title detail pages.
  - **With Trailer (`trailer_youtube_id` present)**: Plays a muted looping YouTube backdrop (`autoplay=1&mute=1&loop=1&playlist=<id>`) with multi-stop gradient scrims ensuring WCAG AA text legibility in both light and dark modes. Features a prominent "Watch Trailer" button opening a full unmuted 16:9 lightbox modal.
  - **Without Trailer**: Seamlessly falls back to the dynamic `GeneratedCover` gradient backdrop.
  - **A11y / Motion Compliance**: Strictly respects `prefers-reduced-motion` media queries; disables video autoplay when motion reduction is requested and shows static backdrop.
  - **Content Security Policy (CSP)**: `next.config.ts` enforces `frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com;` to enable embedded YouTube video playback.

### Dedicated Trailers Browsing Section (`src/app/trailers/page.tsx` & `/trailers`)

- **Query Layer (`listTitlesWithTrailers`)**: Queries titles where `trailer_youtube_id IS NOT NULL` AND `is_publishable = true` (or `DEV_SHOW_UNPUBLISHED="true"` in development), ordered by `updated_at DESC, id DESC` with keyset cursor pagination and optional media type filter (`anime`, `manga`, `manhwa`).
- **Interactive UI & In-Place Playback**:
  - Grid cards show pure CSS `GeneratedCover` artwork with play button overlay.
  - Clicking any card expands/activates an in-place embedded 16:9 YouTube player (`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&enablejsapi=1`) without forcing page navigation.
  - Direct link through to `/title/[slug]` for full canonical title details.
  - Keyset cursor pagination ("Load More Trailers") and media type filters with responsive empty states.
- **Navigation Integration**: Surfaced in the top Desktop Header navigation (`/trailers`) and as a direct jump action from the Browse page header.

### Shared Sample Data Note (`src/components/ui/sample-data-note.tsx`)

- Centralized component for labeling preview mock data (reviews, ratings breakdown, library tracking) consistently across detail views and dialogs.

### Related Titles Heuristic (Placeholder)

- Current heuristic: Matches same primary genre + same media type, excluding self, ordered by `year DESC NULLS LAST, created_at DESC`.
- Placeholder implementation to be replaced with full recommendation engine in Phase 7.

---

## 9. Ratings, Library & Reviews Architecture (Phase 5)

### Database Schemas & Relationships

- **`public.ratings`**:
  - `(user_id, title_id)` UNIQUE constraint.
  - `verdict`: `smallint` check `verdict in (1, 2, 3, 4)` (matching `Skip`, `Decent`, `Recommended`, `Masterpiece` in `verdict-config.ts`).
  - Upsert on re-rate updates verdict and timestamp.
- **`public.library_entries`**:
  - `(user_id, title_id)` UNIQUE constraint.
  - `status`: `text` check `status in ('watching', 'completed', 'plan_to', 'on_hold', 'dropped')`. App layer maps `watching`/`reading` based on media type.
  - `progress`: `integer` check `progress >= 0`.
- **`public.reviews`**:
  - `(user_id, title_id)` UNIQUE constraint (one review per user per title, upsertable).
  - `verdict`: `smallint` check `verdict in (1, 2, 3, 4)` (denormalized snapshot of rating at review creation time so the review retains its verdict badge even if the user later changes/clears their rating).
  - `body`: `text` (1-2000 characters).
  - `contains_spoilers`: `boolean` default `false`.
  - `like_count`: `integer` default `0` not null (trigger-maintained).
- **`public.review_likes`**:
  - `(user_id, review_id)` PRIMARY KEY.
  - Maintained via `handle_review_like_count()` PostgreSQL trigger on insert/delete.
  - Block self-likes enforced server-side.
- **`public.titles_verdict_summary`**:
  - `(title_id)` PRIMARY KEY.
  - `v1_count`, `v2_count`, `v3_count`, `v4_count`, `total_count` columns.
  - Maintained via `handle_verdict_summary_update()` PostgreSQL trigger on `ratings` insert/update/delete.
  - **Why Trigger-Maintained**: Eliminates runtime `COUNT`/aggregate queries when rendering title detail and verdict gauges, keeping the UI instantly responsive and indexed.
  - Low-vote fallback threshold: If `total_count < 3`, the VerdictMeter presents an "Awaiting consensus" state instead of a misleading single-vote gauge.

### Business Rules & "Must Rate Before Review"

1. **Review Requires Rating**: Review submission requires an active rating for the title. If none exists, the review submission action creates the rating in the same transaction using the selected verdict in the form.
2. **Review Deletion Boundary**: Deleting a review does not delete the underlying rating or modify the user's library entry.

### Row Level Security (RLS) Rules

- **`ratings` & `library_entries`**:
  - **SELECT**: Viewable by everyone if author profile `is_private = false`, or if viewer is the owner (`auth.uid() = user_id`).
  - **INSERT / UPDATE / DELETE**: Authenticated users only for own rows (`auth.uid() = user_id`).
- **`reviews`**:
  - **SELECT**: Viewable by everyone if review author profile `is_private = false`, or if viewer is the owner (`auth.uid() = user_id`).
  - **INSERT / UPDATE / DELETE**: Authenticated users only for own rows.
- **`review_likes`**:
  - **SELECT**: Viewable by all.
  - **INSERT / DELETE**: Authenticated users only for own rows (`auth.uid() = user_id`).
- **`titles_verdict_summary`**:
  - **SELECT**: Viewable by everyone (public aggregated statistics).
  - **INSERT / UPDATE / DELETE**: No client-side write policies (maintained strictly by database triggers).

---

## 10. Following, Collections, Text Posts & Public Timeline Architecture (Phase 6 / Stage 1)

### Database Schemas & State Machine

- **`public.follows`**:
  - `(follower_id, following_id)` UNIQUE constraint, `follower_id != following_id` CHECK constraint.
  - `status`: `'pending' | 'accepted'`.
  - **Follow Request State Machine**:
    - Target `is_private = false`: Immediate `'accepted'` status.
    - Target `is_private = true`: Initial `'pending'` status.
    - Owner can accept (status -> `'accepted'`) or deny (deletes row).
    - Follower can cancel pending request or unfollow (deletes row).
- **`public.collections` & `public.collection_items`**:
  - Custom user lists with `name` (max 60), `description` (max 300), `is_public` boolean, `cover_title_id`.
  - Ordered entries with `position` index and `(collection_id, title_id)` UNIQUE constraint.
- **`public.posts` & Timeline Model**:
  - `post_type`: `'review' | 'collection_share' | 'badge' | 'verdict_share' | 'text_post'`.
  - `body`: `text` null (1-500 characters for `text_post`).
  - `like_count`: `integer` not null default 0 (trigger-maintained via `post_likes`).
  - CHECK constraint enforcing exactly one valid payload matching `post_type`.
  - **Text Posts (`post_type = 'text_post'`)**:
    - Tweet-like status updates (1-500 chars).
    - Directly authored content living on `posts` (no external entity reference needed).
    - Inline compose box at top of Kanongram Community tab when authenticated.
    - Rate-limited per user, deletable by post owner (`deleteTextPostAction`).
  - **Opt-in Review Sharing**:
    - Review creation includes a user-controlled "Share to Community feed" checkbox (checked by default).
    - A `posts` entry (`post_type='review'`) is created ONLY if the toggle is checked.
    - Unshared reviews can be shared after the fact via `shareReviewToFeedAction(reviewId)` with strict deduplication (max 1 post per review).
  - **Universal Post Likes Architecture (Two-System Model)**:
    - **Reviews**: Always use `review_likes` table and `toggleReviewLikeAction`, displayed consistently on both the title detail page and feed review cards.
    - **Non-Review Posts (`text_post`, `collection_share`, `verdict_share`)**: Use `post_likes` table and `togglePostLikeAction`. Maintained via database trigger `handle_post_like_count()`. Self-likes strictly blocked. Calling `togglePostLikeAction` on a review post is rejected.
  - **Collection Shares**: Owner explicitly shares a public collection with a rolling 24h cooldown to prevent spam.
  - **Public Timeline Rule for Feed Visibility**:
    - Public users' posts are visible to everyone (including logged-out visitors).
    - Private users' posts are visible ONLY to accepted followers and the author.
    - Logged-out visitors see only public users' posts with prompt to log in for following/interacting.
    - Keyset cursor pagination on `(created_at, id)`.
  - **Unified Create Menu Architecture**:
    - Replaces bare always-visible compose box with a deliberate create action (desktop "Create Post" button + mobile floating `+` FAB).
    - Lightweight popup/sheet with direct post type options:
      - **Text Post** (Active, Stage 1): Opens lightweight inline/panel composer.
      - **Badge Showcase** (Reserved / Disabled with "Coming soon"): For showcasing earned badges on timeline.
      - **Photo / Video** (Reserved / Disabled with "Coming soon"): For future media posts (respecting no-uploads rule).
    - **Entity Context Boundary**: Reviews and Collection shares are NOT created from this menu — they originate exclusively from their native contexts (title detail review composer and collection "Share to Feed" button).
  - **Deferred Features Notice**:
    - **News**: Unbuilt and deferred until after Chats (API-sourced + user-submitted + admin-submitted, kept visually separate).
    - **Chats & Groups**: Reserved for Stage 2.
- **Kanongram Hub Information Architecture (`/kanongram`)**:
  - Central social hub with sub-navigation:
    - **Community** (Live): Global timeline feed with unified create action, post cards, filters, cursor pagination.
    - **People** (Live): Dedicated people discovery search using `searchUsers` and `/api/search/users`.
    - **Groups** (Reserved): Placeholder tab with "Soon" badge (will return as part of Chats in Stage 2).
    - **Chats** (Reserved): Placeholder tab with "Soon" badge for future direct/group messaging.
  - Backward Compatibility: `/feed` permanently redirects to `/kanongram` via `next.config.ts` and `src/app/feed/page.tsx`.

---

## 11. In-App Notifications & Real-Time Delivery (Phase 7)

### Database Schemas & Types

- **`public.notifications`**:
  - `recipient_id`: references `auth.users(id)` ON DELETE CASCADE.
  - `actor_id`: references `auth.users(id)` ON DELETE CASCADE null (for system notices).
  - `type`: `'follow_request' | 'follow_accepted' | 'new_follower' | 'review_like'`.
  - `follow_id`: references `public.follows(id)` ON DELETE CASCADE null.
  - `review_id`: references `public.reviews(id)` ON DELETE CASCADE null.
  - `title_id`: references `public.titles(id)` ON DELETE CASCADE null (denormalized for fast rendering).
  - `is_read`: boolean default `false`.
  - CHECK constraint enforcing type-appropriate foreign keys.
  - Indexes on `(recipient_id, created_at desc)` and `(recipient_id, is_read)`.

### Notification Creation & Strict Rules

1. **NO SELF-NOTIFICATIONS**: Actions performed on one's own content (e.g. self-follow, self-like) never create notification rows.
2. **LIKE / UNLIKE IDEMPOTENCY**: Liking creates a `review_like` notification for the review author. Unliking does **not** delete the notification row (matching modern social network conventions).
3. **FOLLOW WORKFLOWS**:
   - Following a private profile creates `follow_request`.
   - Following a public profile creates `new_follower`.
   - Approving a follow request creates `follow_accepted` for the original requester.
   - Denying a follow request creates no notification.
4. **REALTIME DASHBOARD REQUIREMENT**:
   - Supabase Realtime publication is added via migration (`drizzle/0004_phase7_notifications.sql`).
   - One-time dashboard confirmation: Database > Replication > enable for the `notifications` table.
5. **ROW LEVEL SECURITY (RLS)**:
   - **SELECT / UPDATE**: Authenticated users can only read and mark-as-read their own notifications (`auth.uid() = recipient_id`).
   - **INSERT**: Server-only (notifications are created strictly within authenticated server actions).
   - **DELETE**: No client delete policy.

---

## 12. Community & Club Groups Status

- **Removal**: Standalone club groups and group posts were completely removed in Stage 1 via migration `drizzle/0007_remove_club_groups.sql` (dropping `groups`, `group_members`, and group-specific triggers/columns).
- **Roadmap**: Group capabilities are scheduled to return as part of the unified **Chats & Group Messaging** architecture in Stage 2.

---

## 12.1 Kanongram Hub Architecture & Sticky Sidebar Navigation

- **Unified Hub Layout**: Kanongram serves as the centralized social and media discovery hub for Kanon Light.
- **Desktop Sticky Sidebar**: On viewports `>= 1024px`, Kanongram renders a persistent left sidebar containing:
  1. **Community (Default/Home)**: Global timeline activity (text updates, reviews, collections, verdict shares).
  2. **People**: Member and critic profile discovery with debounced trigram search.
  3. **Trailers**: Dedicated anime and manga PVs section with inline expand-in-place video playback.
  4. **Groups**: Reserved ("Soon" badge) until Stage 2 group messaging.
  5. **Chats**: Reserved ("Soon" badge) until Stage 2 direct messaging.
- **Mobile Responsive Pattern**: On viewports `< 1024px`, an ergonomic horizontal scrollable tab row displays all 5 sections with clean touch targets without line-wrapping or layout clutter.

---

## 12.2 Trailers Browsing & "New Releases" Tracking (`trailer_first_seen_at`)

- **Trailers Relocation**: Trailers browsing is integrated directly inside Kanongram's sidebar navigation (removed from top-level desktop header and Browse quick links).
- **First-Seen Tracking Column (`trailer_first_seen_at`)**:
  - Nullable `timestamptz` column added in migration `drizzle/0009_trailer_first_seen.sql`.
  - **Honest Signal Definition**: Populated once when a title's official `trailer_youtube_id` is first recorded/discovered by the Kanon Light batch importer. Never overwritten on subsequent re-imports if already set.
  - Represents when the trailer was newly recorded on Kanon Light, NOT an unverified real-world YouTube premiere timestamp.
- **"New Releases" Section**:
  - Surfaced at the top of the Trailers section within Kanongram for titles where `COALESCE(trailer_first_seen_at, created_at) >= now() - interval '30 days'`.
  - Ordered most recent first with distinct visual "New" badges.
  - Cleanly collapses/hides if no titles qualify under the 30-day window (preventing empty headers).
- **Inline Playback**: Click-to-play in-place embedded 16:9 iframe (`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&enablejsapi=1`) respecting CSP and `prefers-reduced-motion`.
- **Deferred News Notice**: News feeds (API-sourced + user-submitted + admin-submitted, with strict visual separation) are deferred until after the Chats milestone.

---

## 13. Content Security Policy (CSP) & Migrations

### Content Security Policy (CSP) Architecture

- Defined in `next.config.ts`.
- `style-src 'self' 'unsafe-inline'`: Required for `next-themes` dynamic `:root` accent CSS variables and Tailwind style injection without layout shifts.
- `script-src 'self' 'unsafe-inline' 'unsafe-eval'`: Required for Next.js App Router client hydration and Turbopack runtime.
- `connect-src 'self' https://*.supabase.co wss://*.supabase.co`: Required for Supabase Auth API calls and Realtime websocket subscriptions.
- `img-src 'self' blob: data:` & `font-src 'self'`: Strict local image and font delivery (no external third-party assets).

### Database Migrations

- Migrations are defined in `drizzle/` (e.g. `drizzle/0000_phase2_profiles.sql`, `drizzle/0001_phase3_catalog.sql`, `drizzle/0002_phase5_ratings.sql`, `drizzle/0003_phase6_social.sql`, `drizzle/0004_phase7_notifications.sql`, `drizzle/0005_phase8_share.sql`, `drizzle/0006_phase9_groups.sql`).
- **STRICT MANUAL APPLICATION**: Migrations are **ONLY EVER applied manually by the developer in the Supabase SQL Editor**.
- **NO AUTO-APPLY / NO SCRIPTS**: AI agents and automated scripts MUST NEVER run migrations directly against the database or execute helper scripts (no `apply-migration-*.ts`, no auto-runners). Migration files are prepared as static SQL artifacts in `drizzle/` and handed off to the user to review and run in the Supabase SQL Editor.
- **Applied migrations are never edited; changes go in new numbered files.**

### Strict Server-Only Rule for Service Role Key

- `SUPABASE_SERVICE_ROLE_KEY` is strictly used in server-only code guarded with `import "server-only"`.
- It is never exposed to the client or imported by client components.

---

## 14. NOT-BUILDING-YET List (Strict Prohibition)

**Do NOT build or add any of the following features on your own until explicitly directed in their scheduled phase:**

- ❌ Email / Push notification delivery
- ❌ Notification preferences / mute settings UI
- ❌ Direct messaging / 1-on-1 chats (reserved for Chats tab)
- ❌ Comments / replies on posts (comments on reviews and collections are enabled in Phase 15/Section 18; comments on text posts and verdict shares remain strictly prohibited)
- ❌ Image / video user post uploads (all visual avatars/covers are pure CSS/SVG generated)
- ❌ Badge unlocking engine (reserved for later gamification)
- ❌ Taste Circle / taste-matching (reserved for Phase 8)
- ❌ Payment or subscription systems
- ❌ Image / video user post uploads
- ❌ Badge unlocking engine (reserved for later gamification)
- ❌ Global user search (reserved for dedicated pass)
- ❌ Taste Circle / taste-matching (reserved for Phase 8)
- ❌ Payment or subscription systems
- ❌ AI / Machine Learning integrations
- ❌ **Direct external anime/manga API calls from the client/app**
- ❌ **cover_source_url / any Jikan-sourced image must NEVER be rendered in the app until a licensed image source (e.g. a confirmed AniList agreement) replaces it. This applies to all cards, including feed post cards, title cards, and export cards.**
- ❌ **Export components (Story and Post export cards) must NEVER render cover_source_url — they strictly render GeneratedCover with CSS/SVG gradients only.**
- ❌ **Vibe Chart / Weighted Genre Radar Chart**: Explicitly decided against (no real weighted genre data to support it in catalog).

---

## 13.1 "Where to Watch / Where to Read" & Streaming Links Architecture

- **Official Streaming Sources (`title_streaming_links`)**: Sourced via Jikan `/anime/{id}/full` for anime titles. Stores `platform_name`, `url`, `source_id = 'jikan'`. Rendered prominently at the top of the "Where to Watch" module.
- **Anime Search Link Fallback**: Constructs search query `https://www.crunchyroll.com/search?q=${encodeURIComponent(title.title)}`.
- **Manga / Manhwa Search Link Fallback**: Constructs search query `https://mangadex.org/search?q=${encodeURIComponent(title.title)}`.
- **MyAnimeList Canonical Link**: Built strictly from `external_ids` table where `provider = 'jikan'` (`https://myanimelist.net/anime/${id}` for anime, `https://myanimelist.net/manga/${id}` for manga/manhwa). Only rendered if a real `external_id` exists for that title — never fabricated.
- **Visual Design**: Plain text external links with icon; never uses third-party brand logos or fake subscription/partner badges.

---

## 13.2 Verdict Share & Social Export Architecture

- **Verdict Share Feed Post (`post_type = 'verdict_share'`)**: Allows users to share a title's community verdict to the global timeline. Requires prior user rating for that title. Subject to a rolling 24-hour anti-spam limit per user per title.
- **Database Model**: `posts` table includes `shared_title_id` referencing `titles(id)` on delete cascade. Enforced by `posts_payload_check` constraint ensuring mutually exclusive post payloads.
- **Client-Side Image Export (`html-to-image`)**: Generates 1080x1920 (9:16 Story) and 1080x1350 (3:4 Post) high-resolution PNGs directly in the browser with zero server round-trip.
- **Strict Export Artwork Rule**: Export templates only ever render pure token-based `GeneratedCover` artwork (never remote posters).
- **Native Device Share**: Uses `navigator.share()` with the generated PNG file where Web Share API file sharing is supported (e.g., mobile Safari / Chrome). Falls back gracefully to URL/text share or clipboard link copy on unsupported desktop platforms. Never uses fake platform-specific branded share buttons.

---

## 13.3 Chats, Group Chats & User Blocking Architecture (Phase 10)

### Database Schemas & Access Controls (`drizzle/0010_phase10_chats.sql`)

- **`public.blocks`**:
  - `(blocker_id, blocked_id)` UNIQUE constraint, `blocker_id != blocked_id` CHECK constraint.
  - Cascade deletion on user removal.
  - **RLS**: SELECT / INSERT / DELETE restricted to owner (`auth.uid() = blocker_id`).
- **`public.conversations`**:
  - `id`: `uuid` primary key default `gen_random_uuid()`.
  - `type`: `'direct' | 'group'`.
  - `name`: `varchar(60)` null for direct chats, required for group chats.
  - `created_by`: references `auth.users(id)`.
  - `updated_at`: `timestamptz` automatically updated on every new message via PostgreSQL trigger `handle_conversation_updated_at()`.
  - **RLS**: SELECT allowed if `auth.uid()` is an active participant in `conversation_participants`. INSERT handled exclusively via server actions.
- **`public.conversation_participants`**:
  - `(conversation_id, user_id)` UNIQUE constraint.
  - `role`: `'owner' | 'member'` (`owner` = group creator, direct chats have both as `member`).
  - `status`: `'pending' | 'accepted'` (for DM message requests).
  - `last_read_at`: `timestamptz` null, used to determine unread message status.
  - `left_at`: `timestamptz` null (soft-leave preserves conversation history for other members).
  - **RLS**: SELECT allowed for co-participants. UPDATE restricted to own row (`auth.uid() = user_id`). No direct DELETE policy.
- **`public.messages`**:
  - `id`: `uuid` primary key default `gen_random_uuid()`.
  - `conversation_id`: references `conversations(id)` on delete cascade.
  - `sender_id`: references `auth.users(id)` on delete cascade.
  - `shared_post_id`: `uuid` null references `public.posts(id)` on delete cascade.
  - `body`: `text` null (optional caption when sharing a post, 1-2000 characters).
  - CHECK constraint `messages_content_check`: at least one of (trimmed body length > 0, shared_post_id IS NOT NULL) must be true, and body length <= 2000.
  - Index on `(conversation_id, created_at)` and index on `(shared_post_id)`.
  - **RLS**: SELECT allowed only if `auth.uid()` is an ACCEPTED active participant. INSERT handled exclusively via server action requiring accepted status and active unblocked relationship.

---

## 13.1 Universal Post Sharing to Chat Architecture (Phase 11)

### Database & Schema Extension (`drizzle/0011_phase11_post_shares.sql`)

- `public.messages`:
  - Added nullable `shared_post_id` referencing `public.posts(id) ON DELETE CASCADE`.
  - Made `body` nullable (functions as an optional caption when sharing a post).
  - Enforces `messages_content_check`: `(shared_post_id IS NOT NULL OR (body IS NOT NULL AND char_length(trim(body)) > 0)) AND (body IS NULL OR char_length(body) <= 2000)`.
  - Index `messages_shared_post_id_idx` on `public.messages(shared_post_id)`.
- **Manual Migration Policy**: Applied manually by the developer in Supabase SQL Editor.

### Security Boundary: Recipient Visibility Enforcement

- **Principle**: Post visibility is NOT governed by a new chat permission system or duplicated snapshot data. Instead, it is strictly evaluated at query/render time against the existing canonical post visibility rules in `getPostsByIds(postIds, viewerId)`:
  - **Private Profile Posts**: A shared post authored by a private profile owner is ONLY visible to the recipient if the recipient is an accepted follower of that author (`follower_id = recipientId AND following_id = authorId AND status = 'accepted'`) or is the author themselves.
  - **Non-Follower Fallback**: If the recipient cannot see the underlying post, the message renders a neutral fallback bubble (`"This post isn't available"`) with zero leaked metadata or body snippet.
  - **Blocking Enforcement**: Active blocks between recipient and post author hide the post with the same neutral fallback bubble.
  - **Public Profile Posts**: Visible to any unblocked recipient.

### Compact Variant Pattern (No Separate 5th System)

- Reused existing feed post components rather than building a redundant rendering system:
  - Added `variant: "default" | "compact"` prop to:
    - `ReviewPostCard`: Compact horizontal card with poster GeneratedCover, title, type badge, verdict pill, and 2-line snippet with spoiler protection.
    - `TextPostCard`: Compact quote card with author avatar, username, and body text.
    - `CollectionPostCard`: Compact horizontal card with featured title cover, collection title, and title count.
    - `VerdictSharePostCard`: Compact card with GeneratedCover, title, community score, and vote count.
    - `BadgePostCard`: Compact badge lockup with achievement key.
  - All compact variants are click-through to their canonical URLs (`/title/[slug]`, `/collections/[id]`, `/u/[username]`).

### Universal Share UI (`PostCardShell` & `SharePostDialog`)

- `PostCardShell` automatically provides the Share button across all post types in the footer row next to the Like button.
- Clicking Share opens `SharePostDialog`:
  - Searchable list of the user's accepted, unblocked conversations (`listShareableConversationsAction`).
  - DMs display user avatar, display name, and @username. Group chats display group icon, name, and member count.
  - Optional caption input (up to 2,000 characters).
  - "Copy Link" clipboard bonus button copying canonical post/title URL.
  - Zero-conversation empty state guiding the user to start a chat in Kanongram.
  - Optimistic feedback with success toast; dialog closes without navigating away.

### Business Rules & Invariants

1. **Direct Message Creation & Message Request Pattern**:
   - Starting a DM with a user where a follow relationship exists in **either direction** (user A follows B OR user B follows A) initializes both participants as `status = 'accepted'` immediately.
   - Starting a DM with a user with **no follow relationship** initializes the sender as `accepted` and the recipient as `status = 'pending'` (a Message Request).
   - Recipient can **Accept** (flips recipient to `status = 'accepted'`, becoming a full active chat) or **Decline** (sets recipient `left_at = now()` or removes the pending thread).
2. **Group Chat Mutual-Follow Invariant**:
   - Group chat creator can ONLY invite users with whom a **mutual accepted follow** exists (`follower_id = creator AND following_id = member AND status = 'accepted'` AND vice versa).
   - Server-side action validates every member before creating the group or adding members; if any single invitee lacks mutual follow, the action is rejected with a clear descriptive error naming the user.
   - All added group members start with `status = 'accepted'` immediately.
3. **Group Owner Leaving Boundary**:
   - The group owner is blocked from leaving their own group chat (`"Owner cannot leave their own group chat."`) to prevent orphaned unmanaged groups.
4. **Blocking Enforcement & Group Cleanliness**:
   - Blocking a user immediately prevents new DM creation, new messages in existing DMs, and group chat invitations in both directions.
   - Blocking a user automatically soft-removes the blocked user (`left_at = now()`) from any existing group chats owned by the blocker.
   - Profiles surface "Message" action (navigating to `/kanongram?tab=chats`) and "Block / Unblock User" controls.

### Real-Time & Polling Fallback Architecture (`src/features/chats/realtime.ts`)

- **Dual-Layer Realtime Subscriptions**:
  - `subscribeToConversation(conversationId, callback)`: Listens for `INSERT` on `messages` table filtered to the open conversation.
  - `subscribeToUserChats(userId, onNewMessage, onParticipantUpdate)`: Listens for updates across all user conversations for unread badge counts and sidebar previews.
- **Diagnostic Logging**: Structured console logs (`[Chats Realtime] Channel status: ...`, `[Chats Realtime] Received message ...`) for instant developer visibility.
- **Mandatory 4-Second Polling Fallback**:
  - In addition to WebSocket subscriptions, active conversations poll every `4000ms` via `getConversationMessagesAction()`, and user chat lists poll every `6000ms` via `listConversationsAction()`.
  - Ensures 100% dependable chat operation even if Supabase Realtime publication or WebSocket connectivity is disabled or interrupted.

### Supabase Realtime Publication Setup

To enable Supabase Realtime for Chats in your Supabase project:

1. Open the **Supabase Dashboard** -> Select your Project.
2. Go to **Database** -> **Publications**.
3. Select the `supabase_realtime` publication.
4. Enable/Add both `conversation_participants` and `messages` tables.
5. Alternatively, run `ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_participants, public.messages;` in the SQL Editor.

---

## 14. Verification Commands

- `pnpm dev`: Starts Next.js development server
- `pnpm build`: Validates TypeScript strict mode and creates production build
- `pnpm lint`: Runs ESLint
- `pnpm test`: Runs Vitest test suite
- `pnpm format:check`: Verifies code formatting with Prettier

---

## 15. Generated Cover Art Architecture (`src/components/ui/generated-cover.tsx`)

- **Deterministic Hash Function**: 32-bit FNV-1a algorithm hashing `titleId || title` to produce consistent numerical seeds across all pages and sessions.
- **Palette Generation**: 12 curated dark/cinematic multi-layer radial and linear gradients built strictly from token CSS variables (`--brand-orange`, `--brand-red`, `--purple`, `--cyan`, `--amber`, `--rose`, `--success`, `--border`).
- **Geometric Texture Patterns**: 4 lightweight inline SVG motifs (diagonal architectural bands, concentric radiance arcs, dot matrix grid, isometric diamond wireframe) rendered at low opacity (`50-70%`) below typographic layers.
- **Decoupled Informational Badges**: Media type badges (`Anime`, `Manga`, `Manhwa`) use fixed semantic token palettes (`orange`, `amber`, `cyan`) decoupled from the user's active theme accent.
- **Dev-Preview Only Poster Images & Pure CSS/SVG Production Standard**: Poster images (`cover_source_url` from catalog) are rendered strictly for local development visual preview purposes only. In production and public releases, all catalog items are protected by the rights gate (`is_publishable = false`) and standard pure CSS/SVG generated art is used unless replaced by explicitly licensed commercial media.

---

## 16. Known Follow-ups & Deferred Items

- **[RESOLVED] Full Light Mode QA**: Completed full audit across all 9 routes and all accent palettes. Fixed primary button foreground contrast (`text-primary-foreground`), notification badge contrast, decoupled type badges, and card borders.
- **[RESOLVED] Card Redesigns**: Redesigned `TitleCard`, `ReviewPostCard`, and `CollectionPostCard` with `GeneratedCover`, refined typography hierarchy, and smooth spoiler blur reveals.
- **[RESOLVED] Placeholder Logo Treatment**: Refined `BrandLogo` with a custom abstract geometric prism mark and sharp letter-spaced typography, ready for drop-in asset replacement.
- **[RESOLVED] Poster Images for Dev-Preview Only**: Remote poster image rendering is enabled strictly for local development preview via Next.js remotePatterns and CSP configuration. Public launch strictly requires licensed assets or pure CSS/SVG generated covers.
- **Real Logo Integration**: Awaiting final SVG/PNG brand vector assets from design (single component swap in `BrandLogo`).
- **Realtime Push Notifications**: Realtime push for notifications (toast + live badge update while user is online) is not yet working — notifications ARE correctly created and visible in the inbox on refresh/reopen, but live delivery without a refresh is unconfirmed/broken. Diagnostic logging already exists in `notifications-context.tsx` (channel status + INSERT payload logs) to resume debugging later. Not a blocker for other phases.
- **Realtime Push for Chats**: Verified via live script testing that Supabase WebSocket channels connect and reach `SUBSCRIBED` status, and both `messages` and `conversation_participants` are verified in `pg_publication_tables`. However, direct PostgreSQL row change broadcasts from Supabase Realtime do not arrive at the client (matching the notifications behavior). Live message updates in the UI are reliably delivered via the mandatory 4-second polling fallback in `src/features/chats/realtime.ts`.
- **Cover Images Dev-Preview Only Constraint**: All cover images (`cover_source_url`) ingested from Tenrai or Jikan are dev-preview only. Any production release strictly requires licensed assets or pure CSS/SVG generated covers.

---

## 17. News Architecture & Ingestion System (Phase 13)

### Core Policy & Rights Boundaries

- **Source Linking Only**: No full article body or copyrighted editorial content is ever fetched, persisted, or displayed. Kanon Light only stores a headline (max 200 chars), short excerpt/summary (max 500 chars), source name, and canonical external link to the original publisher.
- **Offline Batch Ingestion**: The Next.js web application NEVER fetches external RSS feeds directly. RSS ingestion is handled exclusively through the offline batch importer CLI (`pnpm --filter kanon-importer import:news`).

### Database Schema (`public.news_items`)

- **Table**: `news_items`
  - `id`: `uuid` primary key default `gen_random_uuid()`.
  - `source_type`: `text` check in (`'rss'`, `'user'`, `'admin'`).
  - `headline`: `varchar(200)` not null.
  - `excerpt`: `varchar(500)` null (short summary only).
  - `source_name`: `varchar(100)` not null (e.g. `"Anime News Network"` or submitter display name/username).
  - `source_url`: `text` null (required for `'rss'` and `'user'`; optional for original `'admin'` dispatches).
  - `submitted_by`: `uuid` references `auth.users(id)` ON DELETE SET NULL (set for `'user'` and `'admin'`, null for `'rss'`).
  - `status`: `text` check in (`'pending'`, `'approved'`, `'rejected'`) default `'approved'`.
    - `'rss'` items: Auto-approved upon ingestion.
    - `'user'` items: Default to `'pending'` until reviewed by staff.
    - `'admin'` items: Auto-approved upon creation.
  - `published_at`: `timestamptz` not null (article published timestamp for RSS; submission/approval timestamp for user/admin).
  - `created_at` & `updated_at`: `timestamptz` with automatic updated_at trigger.
- **Indexes**:
  - `news_items_status_published_at_idx`: `(status, published_at desc)` for fast keyset cursor pagination of public approved items.
  - `news_items_rss_source_url_idx`: Unique partial index on `(source_url) WHERE source_type = 'rss' AND source_url IS NOT NULL` providing natural deduplication against re-inserting identical articles on successive CLI runs.
- **Row Level Security (RLS)**:
  - `SELECT`: Anyone (including anonymous public users) can select rows where `status = 'approved'`. Authenticated submitters can also select their own rows (`submitted_by = auth.uid()`) to monitor pending/rejected status.
  - `INSERT`: Server-side actions only (no direct client-side insert).
  - `UPDATE / DELETE`: Admin moderation via server actions.

### RSS Ingestion Adapter (`importer/src/adapters/rss.ts`)

- **Feed Source**: `https://www.animenewsnetwork.com/news/rss.xml?ann-edition=us` (confirmed live and active).
- **Extraction Rules**:
  - Uses `fast-xml-parser` to parse XML payload.
  - Strips HTML tags and unescapes XML entities in `<description>`.
  - Clamps excerpt to 500 characters on clean word boundaries with trailing ellipsis.
  - Preserves article published timestamp from `<pubDate>`.
- **Deduplication**:
  - Checks incoming URLs against existing URLs in `news_items` (`WHERE source_type = 'rss'`).
  - Backed by the database-level unique partial index on `source_url`.
- **CLI Commands**:
  - `pnpm --filter kanon-importer import:news` (fetches, parses, and ingests latest ANN RSS feed).
  - `pnpm --filter kanon-importer import:news --dry-run` (previews parsed headlines without database writes).

## 14. Admin Dashboard, Moderation System & Standing Rule (Phase 14)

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

### User Suspension Architecture (Phase 16 Redesign)

- **Audit & Schema (`drizzle/0022_user_suspensions.sql`)**:
  - `user_suspensions` tracks full historical audit log of suspensions: `id`, `user_id`, `reason` (5-500 chars), `suspended_by`, `suspended_at`, `lifted_at`, `lifted_by`.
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
  - Any other mutating operation or content creation is blocked server-side with code `'suspended'`.
- **Node-Runtime Route Protection & `/suspended` Flow**:
  - Edge middleware sets `x-pathname` header; `RootLayout` inspects `session.profile.isSuspended` and redirects suspended users to `/suspended` (bypassing only `/suspended`, `/login`, `/logout`, `/auth/callback`, `/account-deleted`, and static assets). Zero edge DB hits.
  - `/suspended` page renders in isolation without app shell chrome (no sidebar, header, or search), displaying active suspension reason, date, optional support contact (`SUPPORT_CONTACT`), and an active "Log out" button.
  - Active open tabs receive `{ code: 'suspended' }` via notification polling or action responses, immediately redirecting to `/suspended`. Non-suspended visitors to `/suspended` are redirected to `/`.
- **Admin Moderation Flow (`/admin/users`)**:
  - Suspending requires a reason (5-500 chars) via `suspendUserSchema`.
  - Admin users page displays active reason and full historical suspension log.
  - Admins cannot suspend themselves or other admins. Unsuspending updates `lifted_at`/`lifted_by` and clears `profiles.is_suspended`.
- **Suspended Users Hidden from Discovery (Option B)**:
  - **Public Profile (`/u/[username]`)**: Evaluated via pure function `canViewFullSuspendedProfile`. Non-admin viewers receive a minimal card ("This account is suspended") with zero bio, stats, counts, reviews, posts, collections, or follow/message buttons. Admins retain full profile access with the red "Account suspended" badge.
  - **Discovery Exclusion**: Suspended users are strictly filtered out from user search (`searchUsers` / `/api/search/users`), the Kanongram People tab, suggested profiles (`getSuggestedProfiles`), followers/following lists (`getFollowersList`, `getFollowingList`), group chat member pickers (`listMutualFollowers`), and post share pickers (`listShareableConversationsAction`). Admin user search (`listUsersAction`) continues to find them.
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

## 18. Comments on Reviews & Collections Architecture (Phase 15)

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

## 18. Collections Directory (/collections)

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
- **Navigation & Layout**: Accessible at `/collections`, linked in the desktop sidebar between Browse and Kanongram/Library.
- **Card Presentation**: 20px rounded matte card (`DirectoryCollectionCardComponent`) featuring a dynamic poster collage (up to 4 covers using rights-gated covers), collection name, description (clamped), title count, comment count, creator avatar linking to `/u/{username}`, and integrated `FollowButton` (reusing follow flow with Follow / Requested / Following states; hidden on own collections; routes to login if unauthenticated).
- **Search, Filter & Sort**: Search by collection name, description, or creator username; filter by media type contained (`anime`, `manga`, `manhwa`, `novel`); keyset cursor pagination with 3 sort orders: Newest (`created_at DESC`), Most titles (`visible_item_count DESC`), and Most discussed (`comment_count DESC`), with 24 items per page and "Load more".
- **Admin Featured Strip**: Top staff-curated strip showing up to 6 collections ordered by `featured_at DESC`. Automatically hidden when empty or when search/filter/sort is active.
- **Owner & Admin Controls**:
  - Owner: "Unlist from directory" toggle on `/collections/[id]` via `toggleCollectionDirectoryUnlistedAction` (guarded by ownership and suspension checks). Unlisted collections remain accessible by link and profile.
  - Admin: Hide from directory and Feature/Unfeature controls on `/admin/content` (server-enforced max 6 featured limit), plus global feature kill switch on `/admin` dashboard.
- **Security & Performance**: Zero client DB policies (server-only reads/writes via Drizzle connection pool). Batched preview covers (1 query) and follow statuses (1 query), resulting in 3-5 total queries per page load with zero N+1 overhead.

---

## 19. Social Proof: "Liked by people you follow"

Server-rendered social proof display surfacing likes and favorites from accounts the viewer follows across all discovery and feed surfaces.

- **Storage & Actions**:
  - **Title Favorites (`title_favorites`)**: Composite PK `(user_id, title_id)` tracking user favorites. Toggled via `toggleTitleFavoriteAction` with auth and suspension verification.
  - **Collection Likes (`collection_likes`)**: Composite PK `(user_id, collection_id)` tracking collection likes. Toggled via `toggleCollectionLikeAction` with auth, suspension, and collection visibility checks. Atomically maintains `collections.like_count` via SQL increment/decrement expressions.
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

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
