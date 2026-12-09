# CLAUDE.md — Kanon Light

Short standing rules for Claude. The detailed architecture, design tokens, feature specs and security rules live in **AGENTS.md**, imported below. Read it before working.

Where this file and AGENTS.md disagree, **this file wins**. AGENTS.md still describes the old 4-tier verdict system in places. The 6 tiers listed below are current.

@AGENTS.md

Project context (state, decisions, roadmap, open checks): see docs/PROJECT_CONTEXT.md. Read it at the start of every session. If it contradicts the code, report the contradiction; don't silently follow either.

---

## Project

Kanon Light is a social platform for anime, manga, manhwa and novel fans.

- **Stack:** Next.js 16 App Router, React 19, TypeScript (strict), Tailwind v4, shadcn/Radix, Supabase (Postgres, Auth, RLS), Drizzle, pnpm, Vitest, PGlite.
- **Look:** dark-first media-platform look: glass panels, aurora backdrop, gradient accents and soft glow. Three switchable palettes (Aurora Mint default `#2EF2A8`, Nebula Violet, Ember) in Settings → Appearance. Use design tokens only (`src/styles/tokens.css`). No hardcoded colours in components.

## Repo map

- `src/app/`: routes (App Router)
- `src/features/<domain>/`: queries, server actions, schemas and tests per domain
- `src/components/`: shared UI (`ui/`, `layout/`, `feed/`, `motion/`, ...)
- `src/lib/`: auth, rate limit, URLs, `verdict-config.ts`, mock data (`src/lib/mock` only)
- `src/db/`: Drizzle schema
- `src/styles/tokens.css`: design tokens
- `drizzle/`: hand-written SQL migrations (`0000`–`0034`)
- `importer/`: separate batch catalog and news importer package
- `scripts/`: benchmarks

## Standing rules

### Cost and scope

- Keep running cost very low.
- No image or video uploads.
- No production AI in V1.
- Every new feature ships with an admin control that **defaults to OFF**.
- No new dependency, server action or migration unless the task says so.

### Product rules

- Never name another person on a Taste Card.
- Verdicts are, best to worst: **Goated, Masterpiece, Solid, One Time, Not for Me, Skip** (source of truth: `src/lib/verdict-config.ts`).
- Real cover posters must go through a rights gate. The default is a generated typographic poster.

### Undecided: ask, don't choose

Don't make product decisions that aren't settled. These are open:

- the coin, EXP and aura economy
- mobile verification

If a task touches one of them, or any other open question, stop and ask.

### Migrations

- Write migrations as SQL files in `drizzle/`. **Never apply them.** No `drizzle-kit push` or `migrate`, no `pnpm db:push` or `db:migrate`, no scripts against any database.
- The user reviews each migration and applies it by hand in the Supabase SQL editor.
- Never edit a migration that has been applied. Fixes go in a new numbered file.

### Git

- Use Conventional Commits (`feat(scope): ...`, `fix(...)`, `test(...)`, `docs(...)`, `chore(...)`).
- **Never push `main`, or `master` (the repo's default branch on GitHub).** Push only the working branch the task names (for example `claude/fervent-fermi-j36eqi`), and only when the task says to push.
- Don't commit until the task allows it.
- Leave no scratch files in the repo. Use a temp or scratchpad directory outside it.

### Reporting (every task)

Report honestly. At the end of every task, paste the **real, raw output** of:

1. `pnpm format:check`
2. `pnpm lint`
3. `pnpm exec tsc --noEmit`
4. the last 8 lines of `pnpm test`
5. the route list from `pnpm build`
6. `git status`
7. the commits ahead of origin (`git log --oneline @{upstream}..HEAD`, or against `origin/master` if no upstream is set)

Also list:

- the new test names, per commit
- every deviation from the task, however small

If a command fails or can't run, say so and paste what it printed. Never summarise or invent output.

Copy command output exactly. Never retype, shorten or rewrite it.
