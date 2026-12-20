# Kanon Light — Project Context

Dec 9, 2026 · @hello

## What Kanon Light is

Kanon Light is a social platform for anime, manga, manhwa and novel fans, built around short verdicts, reviews and taste matching. It launches next year once funded; the first month runs non-commercial.

- **Core:** verdicts, reviews, profiles, collections, follows, library with progress, browse and search, news, trailers (embed only), admin.
- **Social:** Kanongram (feed, chats, Vibe, Arena, Clubs).
- **Taste:** Taste Circle (match scores between users), Taste Cards (shareable profile cards), Badges, Academy (exams and certificates).
- **Future, behind switches:** Cardverse (original-character anime cards), KanonNight / Canonverse creator side (exists only in the prototype).
- **Owner:** Jai (GitHub `jai30603`), working from Windows, timezone Asia/Kolkata. The owner is busy and has handed planning, prompts and review to Claude; he pastes tasks and reports, applies migrations, pushes, and does manual tests.

## How we work

Claude Code (cloud session) is now the builder; Claude chat plans, writes tasks and reviews; the owner relays, applies migrations and tests by hand. Antigravity (Gemini IDE) built everything up to Prompt 32b and is retired as builder once the hand-over settles.

| Who                             | Does                                                                                                                              | Never does                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Claude chat (planner, reviewer) | Plans, writes each task, reviews every report and every migration line by line                                                    | Assumes a report is true without raw output                                      |
| Claude Code (builder)           | Edits, tests, commits on its own `claude/*` branch, pushes that branch only                                                       | Pushes `master` or `main`, applies migrations, makes unsettled product decisions |
| Owner (Jai)                     | Pastes tasks and reports, merges PRs, applies reviewed SQL in the Supabase SQL editor, runs the secret scan, manual browser tests | —                                                                                |

**Standing rules** (also in `CLAUDE.md`, which overrides `AGENTS.md` where they disagree):

- Very low running cost. No image or video uploads. No production AI in V1.
- Every new feature ships with an admin control that defaults to OFF.
- Never name another person on a Taste Card.
- No new dependency, server action or migration unless the task says so.
- Migrations are written in `drizzle/`, never applied by a tool, never edited once applied.
- Conventional commits. No scratch files in the repo.
- One builder at a time on the same code.

**Every report must paste raw output, copied not retyped:** `pnpm format:check`, `pnpm lint`, `pnpm exec tsc --noEmit`, last 8 lines of `pnpm test`, `pnpm build` route list, `git status`, commits ahead of `origin/master`; plus new test names per commit and every deviation. The reviewer checks commit and test arithmetic, undeclared changes, and claimed versus real tests. Claude Code retyped output twice on its first day (a `0035` listing, an error link) and corrected both; a "copy, never retype" line is due in `CLAUDE.md`.

## Repo, stack and current state

The repo is `github.com/jai30603/kanon-light`, default branch `master` (there is no `main`). On a clean install every check passes: 111 test files, 1,173 tests, lint, format, tsc and build.

- **Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, shadcn/Radix, Supabase (Postgres, Auth, RLS), Drizzle, pnpm, Vitest, PGlite (one test, `src/lib/verdict-six.test.ts`, loads 0034 and 0036 directly; other SQL tests use hand-built mirror tables), Prettier with `prettier-plugin-tailwindcss`, ESLint.
- **Layout:** `src/app/` routes · `src/features/<domain>/` queries, actions, schemas, tests · `src/components/` shared UI · `src/lib/` auth, rate limit, `verdict-config.ts`, mock data · `src/db/` Drizzle schema · `src/styles/tokens.css` design tokens · `drizzle/` hand-written SQL `0000`–`0039` (plus `0000a_phase2_patch.sql`) · `importer/` batch catalog and news importer · `scripts/` benchmarks and the read-only `check-0034-0036.sql`.
- **Rules files:** `CLAUDE.md` (standing rules, wins on conflict) imports `AGENTS.md` (detailed architecture, tokens, feature specs, security). `AGENTS.md` is stale in places: old 4-tier verdicts, many feature switches default ON, section 14 heading says (0000–0033) without 0034; section 5 phase list skips Phase 9.
- **Admin:** DB-backed, via `profiles.role`.
- **Migrations:** applied manually in the Supabase SQL editor; there is no migration tracking table. Whether 0000–0033 are all applied in the live database is unconfirmed.

| Commit    | What                                                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------- |
| `2a8d55e` | docs: add project context and link it from CLAUDE.md (branch `claude/fervent-fermi-j36eqi`)              |
| `35ee79b` | docs(claude): rewrite CLAUDE.md standing rules (branch `claude/fervent-fermi-j36eqi`, PR not yet merged) |
| `f741f1d` | feat(ui): Phase 0 foundation, Home redesign, legal pages (`master` head)                                 |
| `92f7a88` | test(verdicts): PGlite remap/idempotency tests, keyboard tests, 0034 table-name fix (Prompt 32b)         |
| `799e7e7` | test(verdicts): 6-tier config, UI, aggregate, migration tests                                            |
| `bc2e1a4` | feat(ui): 6-tier VerdictBadge chip, compact VerdictSelector bar                                          |
| `75024e1` | feat(verdicts): queries, validation, taste scoring, taste cards for 6 tiers                              |
| `fbe4063` | feat(verdicts): 6-tier config, tokens, schema, migration 0034                                            |
| `e39331a` | style(theme): violet-tinted dark tokens                                                                  |

The cloud session runs in a disposable container cloned from GitHub. It cannot reach the Supabase database, so database checks and browser tests of live data happen on the owner's machine.

## Verdict system and migration 0034

Verdicts have six tiers in code. Migration `0034_six_verdicts.sql` IS applied to the live database (the owner confirmed on Dec 10, 2026 that the local `.env.local` database is production, and it already holds verdicts 5). It ran before the step 5 gap was found, so `0036_verdict_summary_recount.sql` fixes the summary rows it left behind. 0034 is now immutable. The owner ran `scripts/check-0034-0036.sql` on Dec 10, 2026: every summary row matched the ratings (27 ratings, 16 rated titles, 16 summary rows, no stale or missing rows), so 0036 changes nothing on this database; it stays in the repo so the history matches any database that ran the old 0034. No `backup_0034` schema exists. The source of truth is `src/lib/verdict-config.ts`.

| Level | Key      | Label  | Taste weight | Old 4-tier value that maps here |
| ----- | -------- | ------ | ------------ | ------------------------------- |
| 6     | `goat`   | GOAT   | 5            | none (starts empty)             |
| 5     | `peak`   | Peak   | 4            | 4 masterpiece                   |
| 4     | `solid`  | Solid  | 3            | 3 recommended                   |
| 3     | `decent` | Decent | 2            | 2 decent                        |
| 2     | `pass`   | Pass   | 1            | none (starts empty)             |
| 1     | `skip`   | Skip   | 0            | 1 skip                          |

Taste Circle pair score per shared title is `5 - |a - b|`. UI: `VerdictBadge` chip, compact `VerdictSelector` bar, `verdict-meter`.

**What 0034 does:** inside one transaction, guarded by "does `titles_verdict_summary.v5_count` exist": drops verdict CHECKs on `ratings` and `reviews`, adds `IN (1..6)` CHECKs, adds `v5_count`/`v6_count`, remaps rows in one `CASE`, recomputes `titles_verdict_summary`, clears the Taste Circle pair cache, then replaces `handle_verdict_summary_update()` for six columns. A rollback recipe is in the file header. The mapping and the rollback inversion are correct.

**Pre-apply checks (written before it turned out 0034 was already applied; findings from the Dec 10, 2026 review):**

1. Cache table name: the table is `public.taste_pair_cache` (created in `0030_taste_circle_pair_cache.sql`), the same name 0034 clears. Likely resolved, confirm in 0034 checks.
2. Triggers: the remap `UPDATE`s fire every trigger on `ratings` and `reviews`. If any bumps `updated_at`, writes feed events or sends notifications, all old ratings look freshly edited.
3. Function parity: 0034 replaces the summary trigger function wholesale; any behaviour a later migration added would be lost.
4. Other verdict columns, functions, views or CHECKs outside these three tables are unchecked.
5. Step 5 gap (found Dec 10, 2026): 0034 recomputed summary rows only for titles that still had ratings, and did not create missing rows. A stale old Masterpiece count on an unrated title now reads as Solid. Fixed by 0036.

**Next for the owner:** optionally apply `0036_verdict_summary_recount.sql` (a no-op here; safe to re-run; refuses to run without 0034) → browser check of title page verdict bar, title cards, library and review cards (Prompt 32c).

## Features and routes

The build produces the routes below; every feature that is not core needs an admin switch defaulting OFF, and several existing switches in `AGENTS.md` still default ON.

| Area                    | Routes                                                                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home, browse, search    | `/`, `/browse`, `/api/catalog/browse`, `/api/search`, `/api/search/users`                                                                                                                                                                  |
| Titles and reviews      | `/title/[slug]`, `/review/[id]`, `/trailers`                                                                                                                                                                                               |
| Library and collections | `/library`, `/collections`, `/collections/[id]`                                                                                                                                                                                            |
| Profiles and Taste      | `/u/[username]`, `/u/[username]/card` (+ OG image), `/card`, `/taste`, `/taste/compare/[username]`, `/taste/group`, `/badges`                                                                                                              |
| Social                  | `/feed`, `/kanongram`, `/post/[id]`                                                                                                                                                                                                        |
| Academy                 | `/academy`, `/academy/[slug]`, `/academy/attempt/[id]`, `/academy/certificates`, `/academy/certificates/[id]`                                                                                                                              |
| Auth and account        | `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/settings`, `/account-deleted`, `/suspended`                                                                                                                |
| Admin                   | `/admin`, `/admin/academy`, `/admin/catalog`, `/admin/content`, `/admin/news`, `/admin/reports`, `/admin/users`, `/admin/safety`, `/admin/growth`                                                                                          |
| Platform v2 (switches)  | `/welcome`, `/for-you`, `/charts`, `/season`, `/title/[slug]/episode/[episode]`, `/kanongram/arena`, `/kanongram/vibe`, `/kanongram/clubs` (+ club and post pages), `/tiers` (+ new, view, edit), `/invite`, `/join/[username]`, `/wallet` |
| Legal and SEO           | `/privacy`, `/terms`, `/guidelines`, `/robots.txt`, `/sitemap/[__metadata_id__]`, `/icon.svg`, `/manifest.webmanifest`, `/offline`                                                                                                         |

Not built yet: Cardverse, KanonNight/Canonverse, credits and takedown page, data-sources page, non-commercial notice page, poster rights gate.

**Platform v2** (branch `claude/fervent-fermi-j36eqi`, commits `7b98e9c`…`fbd3979`): 21 switches in `app_settings.platform_features`, all OFF by default except `realCovers`; one migration, `0035_platform_v2.sql`, applied to the live database (confirmed by the check script on Dec 10, 2026). Covers discovery (welcome quiz, For You, charts, title extras), home and profile rows, season hub and episode check-ins, Kanongram Arena, Vibe and Clubs, tier lists, invites, spoiler shield, trusted critics, the economy, appeals, word filter, new-account limits, audit log, growth stats, guidelines, PWA and error boundaries. Details in `AGENTS.md` section 36. Out of scope by owner decision: mobile verification, Academy changes, Cardverse, Canonverse, Kanon Studio; Wrapped deferred.

## Design: tokens, prototype, design canvas

The look is dark-first, violet-dark surfaces with a mint accent `#2EF2A8`, design tokens only (`src/styles/tokens.css`), no hardcoded colours. Three design sources exist; the code should converge on the prototype.

| Source                                   | What it holds                                                                                                                                                                                                                                                                     | Where                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Design canvas (Claude Design artifact)   | Boards for core pages plus Academy (catalog, exam detail, interactive exam with pass at 4/5, certificates) and Cardverse (hub with daily draw, card view with flip and versions, store, trade, battle, checkout, market, match)                                                   | [Design canvas](https://claude.ai/artifact/4G6nd5z7af9MUirQ4jSs7j) |
| Owner's prototype v4 ("UI - kanonlight") | Vanilla JS app: `js/app.js`, `js/pages/*.js`, `js/components.js`, `js/data.js`, `js/icons.js`, `styles/kanon.css`, `styles/fonts.css`; hash routes such as `#/home`, `#/library`, `#/title/<slug>`, `#/cardverse/...`; includes KanonNight, Studio, Contribute, Media, Playground | Zip held by owner; to be unzipped into `reference/` in the repo    |
| Logo set                                 | `logo-mark`, `logo-mark-light`, `logo-mark-mono`, `favicon-mark`, `app-icon` SVGs                                                                                                                                                                                                 | In the repo at `public/brand/`                                     |

**Prototype changes already made by Claude (v1–v4 zips):** Academy answer-position fix (correct answer was always option 1); icon-only header nav with labels as tooltips; Home "Continue" row; Library list/grid toggle (`.vtoggle`) with progress bars; title page quick facts; mobile bottom nav; a world switcher menu (`#world-btn` / `#world-menu`) replacing the old toggle; general polish.

**Posters:** the default is a generated typographic poster (colour from a title hash, genre pattern, auto-fit title). Real covers are off by default (see the data policy).

Prompt 31 (token pass against the prototype) is on hold until the verdict work lands.

## Catalog data and rights policy

The catalog lives in Kanon Light's own Postgres; only facts come from outside, and anything creative (synopses, images, video) is either our own, embedded, or behind a switch. This is the agreed direction, not legal advice; a lawyer should review before the commercial launch.

| Data                                                          | Policy                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Facts (title, year, type, episodes, studio, creators, genres) | Only from sources whose terms were checked. Wikidata is the candidate (licence and coverage still to verify). AniList is ruled out for bulk catalog: its terms prohibit hoarding data and competing tracker services. Data originally from MAL (via the "tenrai" source) is not to be used for creative text. |
| Synopses                                                      | Offline AI batch, not production AI: input is title, year, type, creator and genres only (no web, no third-party synopsis text). Output checked automatically and reviewed in admin, stored with an `AI-drafted` flag and shown with a visible "AI-assisted" label.                                           |
| Trailers                                                      | Embed only, from official channels. Never downloaded or rehosted.                                                                                                                                                                                                                                             |
| Posters                                                       | Default: generated typographic poster. Real covers are a deliberate, switchable risk: title pages only, per-title `rights_status` plus an admin switch defaulting OFF, enforced in `GeneratedCover`. Never on Taste Cards, shares, ads, store or Cardverse.                                                   |
| Attribution                                                   | A credits and takedown page, a data-sources page, and a separate non-commercial notice page for the first month.                                                                                                                                                                                              |

**Licensing:** outreach to studios and publishers runs in parallel (press-kit use, poster licences); licences may cost money. Linking out to official, streaming and production sites stays regardless.

## Cardverse concept

Cardverse is a collectible card section of Kanon Light's own original anime characters, in the spirit of Clash Royale; it is design-only today and every part ships behind admin switches defaulting OFF.

- **Characters:** original only, never licensed or real anime characters.
- **Realms:** Blaze, Noir, Isekai, Slice, Volt, Hollow.
- **Rarities:** Common, Rare, Epic, Legendary. **Stats:** Hype, Heart, Mind, Edge.
- **Versions:** Bronze, Silver, Gold, upgraded with 3 copies or shards.
- **Free earning:** daily draw, Academy, badges, Taste Circle.
- **Unique cards:** numbered limited editions; no random paid packs.
- **Coins:** free and not cashable (the name is undecided; the prototype says "KP").
- **Trades:** card for card or for coins, with a 24-hour hold and a fair-trade check.
- **Future, pending legal and payments review:** cash marketplace, real-money sales, battles.

## Undecided decisions

These are the owner's to make; a builder that hits one must stop and ask, never choose.

| Topic                                 | Open question                                                                                                                                                                |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Economy: gold coins, EXP, aura points | **Proposed and built behind the `economy` switch (off)**, at the owner's request: see `docs/ECONOMY.md`. Owner to review the numbers before turning it on. No paid currency. |
| Coin name                             | "KP" in the prototype versus "coins" on the design boards                                                                                                                    |
| Mobile verification                   | Provider and cost                                                                                                                                                            |
| Real-money Cardverse                  | Whether it ever happens; needs legal and payments review first                                                                                                               |
| Real covers                           | Owner said "use real covers for now": the `realCovers` switch defaults ON. Licensing is deferred, not settled.                                                               |

Settled: the six verdict names (GOAT, Peak, Solid, Decent, Pass, Skip), renamed by the owner on Dec 10, 2026. Labels live only in code; the database stores 1..6.

## Roadmap and task queue

0034 and 0035 are applied and the verdict summary is clean. The next step is the browser check.

1. **0034 checks (read-only):** done Dec 10, 2026.
2. **0036 summary recount:** written and tested; the check script found nothing to fix on the live database, so applying it is optional.
3. **Prompt 32c:** browser check of the title page verdict bar, title cards, library and review cards after the migration; owner pastes screenshots.
4. **Prompt 33, poster rights gate:** typographic poster default, cover gate enforced in `GeneratedCover`, per-title `rights_status`, admin switch default OFF, resolve `AGENTS.md` sections 14/15/16.
5. **Housekeeping:** `AGENTS.md` numbering and stale 4-tier text, switches that default ON, `console.*` sweep (13 files in `src/`, 8 excluding tests; 22–23 including `importer/` and `scripts/`), add "copy output, never retype" to `CLAUDE.md`.
6. **Prompt 31, tokens** against the prototype.
7. **Shell and core pages** matched to the prototype in `reference/`.
8. **Catalog data policy in code:** sources, AI-drafted synopsis flag and label, credits/takedown, data-sources and non-commercial pages.
9. **Feature pages behind admin switches** (Academy polish, Cardverse later).
10. **One full test pass** against the [Master Test Bucket](https://claude.ai/artifact/YR41qVAKecM8MWdbW16yKM).

**Documents still to write:** the build plan, the economy decision sheet, a studio and publisher outreach email, one-pager and tracker, and the credits page text.

## Open actions for the owner

These are waiting on Jai, roughly in order:

- [ ] Merge the PR for `claude/fervent-fermi-j36eqi` (adds `CLAUDE.md` only), then `git pull` locally.
- [ ] Confirm whether the secret scan ran before `f741f1d` and earlier commits were pushed; if not, have Claude Code scan the full history.
- [ ] Unzip the v4 prototype into `reference/` in the repo.
- [ ] On the local machine: `git fetch`, `git status`, `git log --oneline origin/master..HEAD` to find any unpushed Antigravity work.
- [x] Run `scripts/check-0034-0036.sql` in Supabase (Dec 10, 2026: all OK; 0034 and 0035 applied).
- [ ] Optional: apply `drizzle/0036_verdict_summary_recount.sql` (no-op on the live database).
- [x] Apply `drizzle/0037_title_views.sql` (applied Dec 10, 2026).
- [x] Apply `drizzle/0038_title_interests.sql` (applied Dec 12, 2026), then turn on **Interested fire button** in Admin → Platform features.
- [x] Apply `drizzle/0039_title_relations.sql` (applied Dec 12, 2026). The daily scheduled import then fetches franchise links for 300 titles a day (or run `pnpm --filter kanon-importer import:relations --limit all` once). Turn on **Franchise lineage** in Admin → Platform features once titles show their seasons.
- [x] Turn on **Trending from site views** in Admin → Platform features (on since Dec 10, 2026).
- [ ] Confirm the database connection works again.
- [x] Apply `drizzle/0035_platform_v2.sql` (already applied, confirmed Dec 10, 2026).
- [ ] Turn on Platform v2 switches one at a time in Admin.
- [ ] Try the new switches (all off): `collectionProgress`, `diary`, `unifiedSearch`, `profileVerdicts`.
- [ ] Try Studio pages: turn on `studioPages` in Admin → Platform features, then follow a Studio link on a title page.
- [ ] Review `docs/ECONOMY.md` before turning on the `economy` switch; coin name and mobile verification are still open.

## Links

- [Repository](https://github.com/jai30603/kanon-light)
- [Design canvas](https://claude.ai/artifact/4G6nd5z7af9MUirQ4jSs7j)
- [Master Test Bucket](https://claude.ai/artifact/YR41qVAKecM8MWdbW16yKM)
- [Claude Code setup docs](https://code.claude.com/docs/en/setup)
