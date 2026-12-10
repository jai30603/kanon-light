# Kanon Light economy (EXP, aura, coins)

Status: built, behind the `economy` platform switch (**off by default**, Admin → Platform features).
Owner decision: the product owner asked for a proposed design and its implementation. This file is that proposal. Change the numbers in `src/features/economy/rules.ts`; nothing else hard-codes them.

## Goals

1. Reward taking part and sharing things people value, without rewarding spam.
2. Never let money or points change what people see: ratings, rankings, feed order and search stay untouched.
3. Keep it cheap: no jobs, no extra services. Every award is one SQL statement after the real action.

## Three units, three questions

| Unit  | Question it answers                      | How you get it                                        | Spent on                   |
| ----- | ---------------------------------------- | ----------------------------------------------------- | -------------------------- |
| EXP   | How much have you taken part?            | Rating, reviewing, collections, Arena, clubs, tiers…  | Nothing. It gives a level. |
| Aura  | How much do others value what you share? | +1 when someone likes your review, post or collection | Nothing.                   |
| Coins | Something to spend                       | The same activities, plus 50 per badge                | Cosmetics only             |

- **Level** = `floor(sqrt(EXP / 25)) + 1` (level 2 at 25 EXP, 5 at 400, 10 at 2,025). Early levels come fast and later ones slow down, so nobody hits a ceiling.
- **Aura** counts each giver once per day per author, whatever they like. One friend liking 40 of your posts gives 1 aura, not 40. Self-likes never count. Capped at 50 a day.
- **Coins** cannot be bought, transferred or gifted. They only buy avatar rings and profile banners. No real money, no pay-to-win.

## Earn table (also shown on /wallet)

| Activity                                     | Reward             | Daily cap | Pays once per     |
| -------------------------------------------- | ------------------ | --------- | ----------------- |
| Daily visit (home or wallet)                 | +2 EXP, +5 coins   | 1         | UTC day           |
| Rate a title                                 | +2 EXP, +1 coin    | 30        | title             |
| Review with 120+ characters (badge rule)     | +20 EXP, +10 coins | 3         | review            |
| Episode check-in                             | +1 EXP             | 20        | episode           |
| Public collection with 5+ publishable titles | +15 EXP, +5 coins  | 2         | collection        |
| Start an Arena poll                          | +5 EXP             | 2         | poll              |
| Vote in the Arena                            | +1 EXP             | 10        | poll              |
| Post in a club                               | +2 EXP             | 10        | post              |
| Publish a public tier list (5+ titles)       | +10 EXP, +3 coins  | 2         | tier list         |
| Earn a badge                                 | +50 coins          | none      | badge             |
| Someone likes what you shared                | +1 aura            | 50        | giver per UTC day |

## Anti-abuse rules

- **Ledger dedupe:** `economy_ledger` has `UNIQUE (user_id, currency, reason, ref_key)`, so re-rating, editing a review, or unliking and liking again never pays twice.
- **Daily caps** are counted inside the same SQL statement as the insert.
- **Suspended members earn nothing.** The award checks `profiles.is_suspended` in SQL.
- **Removals never pay back and never claw back.** Deleting a review keeps its EXP. There is nothing to farm because the same ref never pays again.
- **Best effort:** `awardBestEffort` never throws. A missing table, a reached cap or a duplicate is silent and never fails the user's real action.
- **Purchases are atomic:** one statement takes the coins, adds the item and writes a negative ledger row. When coins are short or the item is already owned, it changes nothing.

## Where it shows

- `/wallet` (protected): level and progress bar, coins, aura, the earn table with today's progress, the shop, and the last 30 ledger rows.
- Profile header: a "Level N · X aura" chip, plus the equipped avatar ring and banner. Hidden for private-restricted, blocked or suspended views.
- Nothing appears anywhere when the switch is off. All economy queries are skipped.

## Explicitly not built

Leaderboards, streaks, ranks, coin purchases, trading, gifting, tipping, and any boost to reach or ranking. Each of these rewards volume over honesty or adds real-money risk. Revisit only with an explicit product decision.

## Admin

- The `economy` switch in the Admin dashboard (Platform features) turns everything on or off.
- Tables are server-only (RLS on, no client policies): `economy_ledger`, `economy_balances`, `user_inventory`, and `profile_extras.equipped_*`. Migration: `drizzle/0035_platform_v2.sql`.
