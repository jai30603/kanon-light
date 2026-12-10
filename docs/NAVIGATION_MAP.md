# Navigation map (DRAFT for owner approval)

Status: revised draft, Dec 10, 2026, after the owner's answers (section 9). Nothing here is built.

Goal: one clear path through the app, **discover → interested → watch/read → verdict → discuss → collect**, with about seven top-level items, like Moctale. Every existing page keeps its URL; this map only regroups where pages are reached from. New features keep their admin switch, default OFF.

---

## 1. What we have today

Source: `src/features/navigation/rules.ts`, `src/components/layout/header.tsx`, `mobile-menu.tsx`, `mobile-tab-bar.tsx`, `src/components/kanongram/kanongram-spaces.tsx`.

**Desktop header icons (signed in):** Overview, Browse, Season\*, Charts\*, Collections, Kanongram, Library, Taste Circle, Academy\*, Admin\*. Up to 10 icons. (\* only when its switch is on, or for admins.)

**Avatar menu:** Profile, Library, Wallet\*, Tier lists\*, Invite\*, Settings, Log out.

**Mobile bottom bar:** signed in: Explore, Browse, Kanongram, Library, Profile. Guests: Explore, Browse, Collections, Kanongram, Log in.

**Kanongram top strip:** Kanongram, Chats, People, News, Trailers. Arena, Vibe and Clubs are reached from a "spaces" block inside Kanongram.

**Pages that are hard to find:**

| Page                                  | Only reached from                |
| ------------------------------------- | -------------------------------- |
| `/for-you`                            | home personal rows, `/welcome`   |
| `/badges`                             | own profile                      |
| `/card`                               | `/taste`, own profile            |
| `/tiers`                              | avatar menu (switch), tier pages |
| `/kanongram/arena`, `/vibe`, `/clubs` | Kanongram spaces block           |
| `/taste/group`                        | `/taste`                         |
| `/academy/certificates`               | academy pages                    |
| `/invite`                             | avatar menu (switch)             |
| `/wallet`                             | avatar menu (switch)             |

Problems: up to 10 header icons; Library appears twice (header and avatar menu); Taste Circle, the unique feature, is just another icon; Season and Charts appear and disappear with switches; Collections and tier lists live in different places.

---

## 2. Proposed top bar (desktop)

Left: logo. Middle: 5 page icons. Right: 3 utility icons and the avatar.

| #   | Item              | Icon (lucide)  | Goes to                     | Replaces                |
| --- | ----------------- | -------------- | --------------------------- | ----------------------- |
| 1   | **Explore**       | `Compass`      | `/`                         | Overview                |
| 2   | **Season**        | `CalendarDays` | `/season`                   | Season                  |
| 3   | **Kanongram**     | `Rss`          | `/kanongram`                | Kanongram               |
| 4   | **Collections**   | `FolderHeart`  | `/collections`              | Collections, Tier lists |
| 5   | **Taste Circle**  | `Sparkles`     | `/taste`                    | Taste Circle            |
| –   | **Browse menu**   | `LayoutGrid`   | opens the menu in section 3 | Browse, Charts, For You |
| –   | **Notifications** | `Bell`         | existing bell               | –                       |
| –   | **Search**        | `Search`       | existing `⌘K` dialog        | –                       |
| –   | **Avatar**        | –              | menu in section 6           | Library, Admin, Academy |

- **Season** shows only when `seasonHub` is on. When off, the bar has 4 page icons.
- **Taste Circle** stays a top item (owner decision): it is what Moctale does not have. Signed in only.
- **Library** moves into the avatar menu (owner decision).
- **Admin** moves into the avatar menu (admins only).
- **Academy** is hidden at launch (owner decision).

## 3. Browse menu (dropdown of tiles, like Moctale's grid)

| Row               | Tiles                                           | Goes to                | Notes                                                |
| ----------------- | ----------------------------------------------- | ---------------------- | ---------------------------------------------------- |
| Top (wide)        | **For You**                                     | `/for-you`             | only when `forYou` is on; signed in only             |
| Rankings          | **Charts** · **All titles**                     | `/charts` · `/browse`  | Charts only when `charts` is on                      |
| By type           | **Anime** · **Manga** · **Manhwa** · **Novels** | `/browse?type=…`       | existing filter                                      |
| By genre          | **Genres** (not built in the menu)              | `/browse` genre filter | the Browse page already filters by genre             |
| Later (not built) | Kanon Select · Franchises · Country             | –                      | from the improvement plan; each needs its own switch |

Collections is not in this menu; it has its own top item.

Studio pages (`/studio/[slug]`, switch `studioPages`, default off) are not in any menu. They are reached from the Studio line on title pages.

## 4. Kanongram (one community hub)

Replace the top strip with a left sidebar on desktop (a horizontal strip on mobile), like Moctale's Spaces:

| Sidebar item | Goes to                   | Shown when |
| ------------ | ------------------------- | ---------- |
| **Feed**     | `/kanongram`              | always     |
| **News**     | `/kanongram?tab=news`     | always     |
| **Trailers** | `/kanongram?tab=trailers` | always     |
| **Clubs**    | `/kanongram/clubs`        | `clubs` on |
| **Chats**    | `/kanongram?tab=chats`    | signed in  |
| **People**   | `/kanongram?tab=people`   | signed in  |

**Hidden at launch (owner decision):** Arena (`/kanongram/arena`) and Vibe (`/kanongram/vibe`). Their switches stay OFF until they are reworked; no menu entry anywhere while off.

Guests keep today's rule: no Chats or People.

## 5. Collections (its own section)

Turn `/collections` into a hub with a left sidebar (tabs on mobile). The same sidebar shows on every page it links to:

| Sidebar item       | Goes to                               | Notes                                                                                                  |
| ------------------ | ------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Discover**       | `/collections`                        | today's public directory, featured strip, search and sort                                              |
| **Library**        | `/library`                            | signed in; status lists today, later Diary and Interested views (owner decision: Library is also here) |
| **My collections** | `/u/[username]` collections tab today | signed in; later its own view inside `/collections`                                                    |
| **Tier lists**     | `/tiers`                              | `tierLists` on                                                                                         |

Guests see Discover only.

## 6. Avatar menu

1. **Profile** (`/u/[username]`)
2. **Library** (`/library`): status lists today; later Diary and Interested views from the improvement plan
3. **Taste Card** (`/card`)
4. **Badges** (`/badges`), when badges are enabled
5. **Invite friends** (`/invite`), when `invites` is on
6. **Settings**
7. **Admin** (admins only)
8. **Log out** (kept apart, at the bottom)

**Hidden at launch (owner decision):** Wallet & shop (`economy` stays OFF; the economy design is also still undecided) and Academy (`academy_config.enabled` stays off).

## 7. Mobile bottom bar

| Signed in                                 | Guest                      |
| ----------------------------------------- | -------------------------- |
| Explore `/`                               | Explore `/`                |
| Browse (opens the Browse menu as a sheet) | Browse (sheet)             |
| Kanongram `/kanongram`                    | Kanongram `/kanongram`     |
| Collections `/collections`                | Collections `/collections` |
| Profile `/u/[username]`                   | Log in `/login`            |

Season, Taste Circle and Library move into the mobile drawer (the existing menu button), above the account links. (Library leaves the bottom bar to match desktop, where it is in the avatar menu.)

## 8. Rules that stay the same

- No URL changes; old links keep working.
- A switched-off feature has no menu entry anywhere.
- Hidden pages (Arena, Vibe, Wallet, Academy) keep their code and switches; hiding is done by leaving the switch OFF, not by deleting anything.
- Guests never see Chats, People, Library, Taste Circle, Notifications or the avatar menu.
- Labels show as tooltips on desktop icons, as today; the active item shows its label.
- Taste Cards still never name another person.

## 9. Owner decisions (Dec 10, 2026)

1. Name: **Season** (not "Schedule").
2. **Taste Circle** stays a top item.
3. **Library** goes in the avatar dropdown and is also a section inside Collections; **Collections** gets its own top item and section.
4. Mobile: Library leaves the bottom bar; Collections takes its place (approved).
5. Switches: the owner will turn Arena, Vibe, Economy and Academy off in Admin.
6. **Arena, Vibe and Wallet** stay hidden at launch; they need more work.
7. **Academy** stays hidden at launch.
8. **Production house pages** are approved: `/studio/[slug]`, behind `studioPages` (default off).
9. **Similar Vibes / Vibe Chart** is still on hold: AGENTS.md rules out a genre vibe chart because genres carry no weights.
