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
- **Animation**: Motion (`framer-motion` / `motion`)
- **Theme**: `next-themes` (Dark theme enforced as default)
- **Database & Auth**: Supabase (PostgreSQL + Auth) via `@supabase/ssr`
- **ORM & Migrations**: Drizzle ORM + `drizzle-kit`
- **Code Quality**: ESLint + Prettier (with Tailwind plugin)
- **Package Manager**: `pnpm`

---

## 3. Design Tokens & Styling Rules

**Aesthetic Core**: Dark, dense, cinematic, structured. Small radii, crisp borders over shadows, no heavy glassmorphism or glow, content first.

### Color Palette (CSS Variables in `src/styles/tokens.css`)

- **Background**: `#08090D` (`--background` / `bg-background`)
- **Surface**: `#101217` (`--surface` / `bg-surface`)
- **Surface-2**: `#15171D` (`--surface-2` / `bg-surface-2`)
- **Elevated**: `#1A1D24` (`--elevated` / `bg-elevated`)
- **Border**: `#292D36` (`--border` / `border-border`)
- **Primary (Purple)**: `#8B5CF6` (`--primary` / `bg-primary`, `text-primary`)
- **Cyan**: `#06B6D4` (`--cyan` / `text-cyan`, `bg-cyan`)
- **Amber**: `#F59E0B` (`--amber` / `text-amber`, `bg-amber`)
- **Success**: `#22C55E` (`--success` / `text-success`, `bg-success`)
- **Danger**: `#EF4444` (`--danger` / `text-danger`, `bg-danger`)
- **Text (Primary)**: `#F5F5F5` (`--text` / `text-text`)
- **Text (Secondary)**: `#A1A1AA` (`--text-secondary` / `text-text-secondary`)
- **Muted**: `#71717A` (`--muted` / `text-muted`)

### Radii Tokens

- **Buttons / Inputs**: `6px` (`--radius-button`, `--radius-input`)
- **Cards**: `8px` (`--radius-card`)
- **Panels**: `10px` (`--radius-panel`)

### Mandatory Token Rule

- **ZERO RAW HEX IN COMPONENTS**: Always use token utility classes (`bg-surface`, `text-primary`, `border-border`, `rounded-[var(--radius-card)]`, etc.) or CSS variables (`var(--border)`). Never hardcode hex codes (like `#08090D`) inside JSX / TSX or CSS classes.

---

## 4. Folder Structure

```
kanon-light/
├── AGENTS.md                 # Project constraints & agent guidelines
├── .env.example              # Environment variable template
├── drizzle.config.ts         # Drizzle kit configuration
├── src/
│   ├── app/                  # Next.js App Router (pages, layouts, routes)
│   ├── components/
│   │   ├── ui/               # Reusable primitives (buttons, inputs, dialogs)
│   │   └── layout/           # Structural layout components (Header, Footer, Nav)
│   ├── features/             # Domain modules
│   │   ├── auth/             # Supabase auth, session handling, user flows
│   │   ├── catalog/          # Anime/Manga/Manhwa catalog, filters, search
│   │   ├── ratings/          # Rating scoring systems & aggregate stats
│   │   ├── library/          # Tracking (Watching, Reading, Completed, etc.)
│   │   ├── reviews/          # User reviews, reactions, spoiler controls
│   │   └── profile/          # User public profiles, statistics, showcases
│   ├── lib/                  # Utilities, Supabase clients (SSR), helper functions
│   │   ├── supabase/         # SSR clients, middleware helpers
│   │   └── utils.ts          # clsx + twMerge utility
│   ├── db/                   # Database connection and Drizzle ORM schemas
│   │   ├── schema/           # Drizzle table schemas
│   │   └── index.ts          # Postgres client & Drizzle db instance
│   └── styles/
│       └── tokens.css        # CSS variables & design tokens definition
```

---

## 5. Development Phases (0 to 7)

1. **Phase 0: Project Setup** (Current)
   - Tooling, strict TypeScript, Tailwind v4 + design tokens, Drizzle config, Supabase SSR skeleton, folder structure, git repository.
2. **Phase 1: Authentication & User Accounts**
   - Supabase Auth integration, session management, user profile records in Postgres.
3. **Phase 2: Media Catalog & Importer Architecture**
   - Anime, manga, and manhwa data schemas, media detail views, search/filter foundation.
4. **Phase 3: Ratings & Reviews Engine**
   - 10-point / custom rating system, user text reviews, spoiler flags, community reactions.
5. **Phase 4: Library Tracking**
   - Status tracking (Watching, Reading, Completed, Dropped, Plan to Watch/Read), progress counters, re-watch/re-read tracking.
6. **Phase 5: User Profiles & Statistics**
   - Public profile showcases, rating distributions, genre breakdowns, favorite media highlights.
7. **Phase 6: Taste-Matching & Discovery Engine**
   - Taste Circle similarity matching algorithms, taste overlap scores, personalized recommendations.
8. **Phase 7: Performance, Polish & Production Readiness**
   - Edge caching, image optimization, SEO metadata, dark-mode tuning, deployment.

---

## 6. NOT-BUILDING-YET List (Strict Prohibition)

**Do NOT build or add any of the following features on your own until explicitly directed in their scheduled phase:**

- ❌ Following / social feed
- ❌ Custom user collections
- ❌ Taste Circle / matching (reserved for Phase 6)
- ❌ Discussions / forum threads / polls
- ❌ Reputation or badge gamification systems
- ❌ In-app notifications engine
- ❌ Payment or subscription systems
- ❌ AI / Machine Learning integrations
- ❌ Manga/manhwa scraping scripts
- ❌ **Direct external anime/manga API calls from the client/app** (all external metadata enters strictly through a separate offline/batch importer in later phases)

---

## 7. Verification Commands

- `pnpm dev`: Starts Next.js development server
- `pnpm build`: Validates TypeScript strict mode and creates production build
- `pnpm lint`: Runs ESLint
- `pnpm format:check`: Verifies code formatting with Prettier
- `pnpm db:generate`: Generates Drizzle migrations
- `pnpm db:push`: Pushes schema directly to database

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
