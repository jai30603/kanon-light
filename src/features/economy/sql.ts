/**
 * Economy SQL. Each builder is one atomic statement, so an award or a
 * purchase can never half-apply. Pure module (PGlite-tested).
 */
import { sql, type SQL } from "drizzle-orm";
import { EARN_RULES, capCurrency, type EarnReason } from "./rules";

/**
 * Awards one event: inserts ledger rows (skipped if this ref_key already
 * paid, the member is suspended, or the reason's daily cap is reached) and
 * adds the inserted amounts to the balance. Returns inserted rows.
 */
export function buildAwardQuery(
  userId: string,
  reason: EarnReason,
  refKey: string
): SQL {
  const rule = EARN_RULES[reason];
  const capCond =
    rule.dailyCap === null
      ? sql`true`
      : sql`(SELECT count(*) FROM economy_ledger l
             WHERE l.user_id = ${userId}::uuid AND l.reason = ${reason}
               AND l.currency = ${capCurrency(rule)}
               AND l.created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') < ${rule.dailyCap}`;
  return sql`
    WITH ok AS (
      SELECT 1 FROM profiles p
      WHERE p.id = ${userId}::uuid AND p.is_suspended = false AND ${capCond}
    ),
    ins AS (
      INSERT INTO economy_ledger (user_id, currency, amount, reason, ref_key)
      SELECT ${userId}::uuid, c.currency, c.amount, ${reason}, ${refKey}
      FROM (VALUES ('exp', ${rule.exp}::int), ('coins', ${rule.coins}::int), ('aura', ${rule.aura}::int)) AS c(currency, amount)
      WHERE c.amount <> 0 AND EXISTS (SELECT 1 FROM ok)
      ON CONFLICT (user_id, currency, reason, ref_key) DO NOTHING
      RETURNING currency, amount
    ),
    bal AS (
      INSERT INTO economy_balances (user_id, exp, coins, aura)
      SELECT ${userId}::uuid,
             coalesce(sum(amount) FILTER (WHERE currency = 'exp'), 0),
             coalesce(sum(amount) FILTER (WHERE currency = 'coins'), 0),
             coalesce(sum(amount) FILTER (WHERE currency = 'aura'), 0)
      FROM ins
      HAVING count(*) > 0
      ON CONFLICT (user_id) DO UPDATE SET
        exp = economy_balances.exp + EXCLUDED.exp,
        coins = economy_balances.coins + EXCLUDED.coins,
        aura = economy_balances.aura + EXCLUDED.aura,
        updated_at = now()
      RETURNING user_id
    )
    SELECT currency, amount FROM ins
  `;
}

/**
 * Buys a shop item: takes the coins, adds the item, writes a ledger row,
 * all or nothing. Returns one row when bought, none when coins are short or
 * the item is already owned. A concurrent double-buy fails on the ledger's
 * unique key and rolls back entirely.
 */
export function buildPurchaseQuery(
  userId: string,
  itemKey: string,
  price: number
): SQL {
  return sql`
    WITH bal AS (
      UPDATE economy_balances
      SET coins = coins - ${price}, updated_at = now()
      WHERE user_id = ${userId}::uuid
        AND coins >= ${price}
        AND NOT EXISTS (
          SELECT 1 FROM user_inventory i WHERE i.user_id = ${userId}::uuid AND i.item_key = ${itemKey}
        )
      RETURNING user_id, coins
    ),
    inv AS (
      INSERT INTO user_inventory (user_id, item_key)
      SELECT user_id, ${itemKey} FROM bal
      RETURNING item_key
    ),
    led AS (
      INSERT INTO economy_ledger (user_id, currency, amount, reason, ref_key)
      SELECT user_id, 'coins', ${-price}, 'shop_purchase', ${itemKey} FROM bal
      RETURNING id
    )
    SELECT bal.coins AS coins_left, (SELECT count(*) FROM inv)::int AS items, (SELECT count(*) FROM led)::int AS ledger
    FROM bal
  `;
}

/** Balance plus today's earnings per reason, for the wallet page. */
export function buildWalletQuery(userId: string): SQL {
  return sql`
    SELECT
      coalesce((SELECT exp FROM economy_balances WHERE user_id = ${userId}::uuid), 0) AS exp,
      coalesce((SELECT coins FROM economy_balances WHERE user_id = ${userId}::uuid), 0) AS coins,
      coalesce((SELECT aura FROM economy_balances WHERE user_id = ${userId}::uuid), 0) AS aura,
      coalesce((
        SELECT json_object_agg(reason, n) FROM (
          SELECT reason, count(*)::int AS n FROM economy_ledger
          WHERE user_id = ${userId}::uuid
            AND created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
            AND amount > 0
            AND currency = CASE WHEN reason IN ('daily_visit','rate_title','review','episode_checkin','collection_public','arena_poll','arena_vote','club_post','tier_list') THEN 'exp'
                                WHEN reason = 'badge_earned' THEN 'coins' ELSE 'aura' END
          GROUP BY reason
        ) t
      ), '{}'::json) AS today
  `;
}

/** Latest ledger rows for the wallet history. */
export function buildLedgerHistoryQuery(userId: string, limit: number): SQL {
  return sql`
    SELECT currency, amount, reason, created_at
    FROM economy_ledger
    WHERE user_id = ${userId}::uuid
    ORDER BY created_at DESC, id DESC
    LIMIT ${limit}
  `;
}
