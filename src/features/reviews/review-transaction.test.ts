import { describe, it, expect, vi, beforeEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";

const { VALID_TITLE_ID, authState } = vi.hoisted(() => ({
  VALID_TITLE_ID: "33333333-3333-4333-8333-333333333333",
  authState: { currentUserId: "11111111-1111-4111-8111-111111111111" },
}));

let pgliteDb: ReturnType<typeof drizzle<typeof schema>>;

vi.mock("@/db", () => ({
  get db() {
    return pgliteDb;
  },
}));

const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) =>
    mockRevalidatePath(path, type),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

vi.mock("@/lib/auth/active-user", () => ({
  requireActiveUser: vi.fn().mockImplementation(async () => ({
    ok: true,
    user: {
      user: { id: authState.currentUserId, email: "reviewer@test.com" },
      profile: {
        id: authState.currentUserId,
        username: "animereviewer",
        displayName: "Reviewer",
      },
    },
  })),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue({
    success: true,
    remaining: 19,
    reset: new Date(),
  }),
}));

vi.mock("@/features/catalog/queries", () => ({
  assertWritableTitle: vi.fn().mockResolvedValue({
    ok: true,
    title: { id: VALID_TITLE_ID, slug: "valid-slug" },
  }),
}));

import { createReviewAction } from "./actions";

describe("Review Creation Transaction Atomicity & Real Rollback (createReviewAction on PGlite)", () => {
  const VALID_USER_ID = "11111111-1111-4111-8111-111111111111";
  const FAIL_POST_USER_ID = "22222222-2222-4222-8222-222222222222";
  let pglite: PGlite;

  beforeEach(async () => {
    vi.clearAllMocks();
    authState.currentUserId = VALID_USER_ID;
    pglite = new PGlite();

    await pglite.exec(`
      CREATE TABLE profiles (
        id uuid PRIMARY KEY,
        username varchar(20) NOT NULL,
        display_name text
      );

      CREATE TABLE titles (
        id uuid PRIMARY KEY,
        slug text NOT NULL,
        type text NOT NULL,
        is_publishable boolean NOT NULL DEFAULT true
      );

      CREATE TABLE ratings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT ratings_user_title_unique UNIQUE (user_id, title_id)
      );

      CREATE TABLE reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
        verdict smallint NOT NULL,
        body text NOT NULL,
        contains_spoilers boolean NOT NULL DEFAULT false,
        like_count integer NOT NULL DEFAULT 0,
        comment_count integer NOT NULL DEFAULT 0,
        comments_disabled boolean NOT NULL DEFAULT false,
        comments_admin_locked boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT reviews_user_title_unique UNIQUE (user_id, title_id),
        CONSTRAINT reviews_simulated_fail CHECK (body != 'FAIL_REVIEW_STEP_TRIGGER_ROLLBACK')
      );

      CREATE TABLE posts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        post_type text NOT NULL,
        review_id uuid REFERENCES reviews(id) ON DELETE CASCADE,
        collection_id uuid,
        badge_key text,
        shared_title_id uuid REFERENCES titles(id) ON DELETE CASCADE,
        body text,
        like_count integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT posts_simulated_fail CHECK (user_id != '${FAIL_POST_USER_ID}')
      );

      INSERT INTO profiles (id, username, display_name) VALUES
        ('${VALID_USER_ID}', 'animereviewer', 'Reviewer'),
        ('${FAIL_POST_USER_ID}', 'failposter', 'Fail Poster');

      INSERT INTO titles (id, slug, type, is_publishable) VALUES
        ('${VALID_TITLE_ID}', 'valid-slug', 'anime', true);
    `);

    pgliteDb = drizzle(pglite, { schema });
  });

  it("success writes rating, review, and feed post inside single transaction against real engine", async () => {
    const res = await createReviewAction({
      titleId: VALID_TITLE_ID,
      body: "A wonderful masterpiece of visual art and narrative.",
      verdict: 4,
      shareToFeed: true,
    });

    expect(res.success).toBe(true);
    expect(res.data?.verdict).toBe(4);
    expect(res.data?.sharedToFeed).toBe(true);

    const ratingsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM ratings"
    );
    const reviewsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM reviews"
    );
    const postsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM posts"
    );

    expect(Number(ratingsCount.rows[0].count)).toBe(1);
    expect(Number(reviewsCount.rows[0].count)).toBe(1);
    expect(Number(postsCount.rows[0].count)).toBe(1);
  });

  it("failure in review step leaves ZERO rating rows (proves rollback against real engine)", async () => {
    // Body triggers check constraint in reviews table during review step
    const res = await createReviewAction({
      titleId: VALID_TITLE_ID,
      body: "FAIL_REVIEW_STEP_TRIGGER_ROLLBACK",
      verdict: 4,
      shareToFeed: true,
    });

    expect(res.success).toBe(false);
    expect(res.error).toBe("Failed to publish review. Please try again.");

    // Ratings insertion from earlier in transaction MUST be rolled back
    const ratingsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM ratings"
    );
    const reviewsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM reviews"
    );
    const postsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM posts"
    );

    expect(Number(ratingsCount.rows[0].count)).toBe(0);
    expect(Number(reviewsCount.rows[0].count)).toBe(0);
    expect(Number(postsCount.rows[0].count)).toBe(0);
  });

  it("failure in post step leaves ZERO rating rows and ZERO review rows (proves rollback against real engine)", async () => {
    // Switch active user to FAIL_POST_USER_ID which triggers check constraint on posts table
    authState.currentUserId = FAIL_POST_USER_ID;

    const res = await createReviewAction({
      titleId: VALID_TITLE_ID,
      body: "A wonderful masterpiece that will fail on feed post insertion.",
      verdict: 3,
      shareToFeed: true,
    });

    expect(res.success).toBe(false);
    expect(res.error).toBe("Failed to publish review. Please try again.");

    // Both rating and review inserted prior to post failure MUST be rolled back
    const ratingsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM ratings"
    );
    const reviewsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM reviews"
    );
    const postsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM posts"
    );

    expect(Number(ratingsCount.rows[0].count)).toBe(0);
    expect(Number(reviewsCount.rows[0].count)).toBe(0);
    expect(Number(postsCount.rows[0].count)).toBe(0);
  });

  it("side-effect failure (revalidation) after commit does not roll back or fail action", async () => {
    mockRevalidatePath.mockImplementationOnce(() => {
      throw new Error("Cache service unreachable");
    });

    const res = await createReviewAction({
      titleId: VALID_TITLE_ID,
      body: "Valid review with cache glitch.",
      verdict: 4,
      shareToFeed: false,
    });

    expect(res.success).toBe(true);
    expect(res.data?.verdict).toBe(4);

    const ratingsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM ratings"
    );
    const reviewsCount = await pglite.query<{ count: string }>(
      "SELECT count(*) as count FROM reviews"
    );

    expect(Number(ratingsCount.rows[0].count)).toBe(1);
    expect(Number(reviewsCount.rows[0].count)).toBe(1);
  });
});
