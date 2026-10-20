# Kanon Light Catalog Importer

Offline batch importer workspace for Kanon Light media catalog (anime, manga, manhwa) and news aggregations.

> **CRITICAL RIGHTS-GATE NOTICE**:
> Catalog data from Tenrai and Jikan is ingested with `rights_status = 'dev-only'` and `titles.is_publishable = false`.
> Cover art images (`cover_source_url`) are **dev-preview only** and must never be published commercially.
> Public production launch strictly requires licensed media or pure CSS/SVG generated covers.

---

## Architecture & Sources

1. **Default Source — Tenrai (`IMPORT_SOURCE=tenrai`)**:
   - Pinned base URL: `https://api.tenrai.org/v4`
   - Unofficial REST API for MyAnimeList catalog data.
   - Strictly rate-limited to **max 1 request/second, 1 concurrent request**, honoring HTTP 429 `Retry-After`.
   - Ingests canonical metadata, genres, studios, authors (with roles), and YouTube trailer IDs.

2. **Fallback Source — Jikan (`IMPORT_SOURCE=jikan`)**:
   - Pinned base URL: `https://api.jikan.moe/v4`
   - Active fallback switchable via environment variable `IMPORT_SOURCE=jikan`.

3. **News Ingestion — Anime News Network RSS**:
   - Public RSS feed: `https://www.animenewsnetwork.com/news/rss.xml`
   - Attribution-only excerpts (max 500 chars) with canonical link attribution.

---

## Deduplication Strategy

- Both Tenrai and Jikan map to MyAnimeList IDs.
- Re-importing existing titles resolves by `(MAL ID, media type)`.
- If a title was previously imported from Jikan, re-importing via Tenrai matches the existing canonical record, updates metadata, and attaches a new Tenrai row to `external_ids` so the record holds both provider mappings.
- Titles marked `is_admin_locked = true` are protected and skipped during update passes.

---

## Environment Variables

| Variable                | Default                     | Description                                     |
| ----------------------- | --------------------------- | ----------------------------------------------- |
| `DATABASE_URL`          | _Required_                  | PostgreSQL connection string                    |
| `IMPORT_SOURCE`         | `tenrai`                    | Active provider: `tenrai` or `jikan`            |
| `TENRAI_BASE_URL`       | `https://api.tenrai.org/v4` | Pinned Tenrai REST endpoint                     |
| `IMPORT_RATE_LIMIT_MS`  | `1000`                      | Minimum milliseconds between requests (1 req/s) |
| `IMPORT_MAX_CONCURRENT` | `1`                         | Maximum concurrent HTTP requests                |
| `IMPORT_MAX_RETRIES`    | `3`                         | Retry attempts on 429 / 5xx responses           |
| `IMPORT_TIMEOUT_MS`     | `25000`                     | HTTP fetch timeout in milliseconds              |

---

## Commands

Run commands from the repository root:

```bash
# Sample import (10 anime, 5 manga, 5 manhwa)
pnpm --filter kanon-importer import:sample

# Small batch import (default 300 per type)
pnpm --filter kanon-importer import:small

# Small batch with specific type and limit
pnpm --filter kanon-importer import:small --type anime --limit 10
pnpm --filter kanon-importer import:small --type manga --limit 5

# Dry run preview (does not write to DB)
pnpm --filter kanon-importer import:small --type anime --limit 5 --dry-run

# Official streaming links sync for catalog anime
pnpm --filter kanon-importer import:streaming

# Official YouTube trailer IDs sync for catalog anime
pnpm --filter kanon-importer import:trailers

# News aggregation from ANN RSS
pnpm --filter kanon-importer import:news

# Pipeline execution audit and quality checks
pnpm --filter kanon-importer runs
pnpm --filter kanon-importer quality
```
