import {
  boolean,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// 1. Data Sources Registry
export const sources = pgTable("sources", {
  id: text("id").primaryKey(), // e.g. 'jikan', 'anilist'
  name: text("name").notNull(),
  rightsStatus: text("rights_status").notNull(), // 'dev-only' | 'permitted' | 'licensed'
  attributionText: text("attribution_text"),
  termsUrl: text("terms_url"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// 2. Canonical Media Titles
export const titles = pgTable(
  "titles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    type: text("type").notNull(), // 'anime' | 'manga' | 'manhwa' | 'novel'
    title: text("title").notNull(),
    titleEnglish: text("title_english"),
    titleNative: text("title_native"),
    normalizedTitle: text("normalized_title").notNull(),
    year: integer("year"),
    season: text("season"),
    format: text("format"),
    status: text("status").notNull(), // 'finished' | 'ongoing' | 'upcoming' | 'hiatus' | 'cancelled' | 'unknown'
    episodes: integer("episodes"),
    chapters: integer("chapters"),
    volumes: integer("volumes"),
    durationMinutes: integer("duration_minutes"),
    countryOfOrigin: text("country_of_origin"),
    ageRating: text("age_rating"),
    synopsis: text("synopsis"),
    synopsisSource: text("synopsis_source"),
    coverSourceUrl: text("cover_source_url"), // Stored for provenance, NEVER rendered directly
    trailerYoutubeId: text("trailer_youtube_id"),
    trailerFirstSeenAt: timestamp("trailer_first_seen_at", {
      withTimezone: true,
    }),
    sourcePopularityRank: integer("source_popularity_rank"),
    primarySource: text("primary_source").references(() => sources.id),
    isPublishable: boolean("is_publishable").notNull().default(false),
    isAdminLocked: boolean("is_admin_locked").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("titles_slug_idx").on(table.slug),
    uniqueIndex("titles_type_idx").on(table.type, table.id),
    uniqueIndex("titles_year_idx").on(table.year, table.id),
    uniqueIndex("titles_popularity_idx").on(
      table.sourcePopularityRank,
      table.id
    ),
  ]
);

// 3. Alternative & Localized Titles
export const titleAltNames = pgTable(
  "title_alt_names",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    language: text("language"),
  },
  (table) => [
    uniqueIndex("title_alt_names_unique_idx").on(
      table.titleId,
      table.normalizedName
    ),
  ]
);

// 4. Genres & Tags
export const genres = pgTable("genres", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const titleGenres = pgTable(
  "title_genres",
  {
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genres.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({
      columns: [table.titleId, table.genreId],
      name: "title_genres_pk",
    }),
  ]
);

// 5. Animation Studios & Production Houses
export const studios = pgTable("studios", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const titleStudios = pgTable(
  "title_studios",
  {
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    studioId: uuid("studio_id")
      .notNull()
      .references(() => studios.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({
      columns: [table.titleId, table.studioId],
      name: "title_studios_pk",
    }),
  ]
);

// 6. People (Authors, Directors, Artists)
export const people = pgTable("people", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const titlePeople = pgTable(
  "title_people",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // 'author' | 'artist' | 'director' | 'character_design' | etc.
  },
  (table) => [
    uniqueIndex("title_people_unique_idx").on(
      table.titleId,
      table.personId,
      table.role
    ),
  ]
);

// 7. External ID Mappings
export const externalIds = pgTable(
  "external_ids",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    provider: text("provider")
      .notNull()
      .references(() => sources.id),
    externalId: text("external_id").notNull(),
    domain: text("domain").notNull().default("screen"), // 'screen' | 'print'
  },
  (table) => [
    uniqueIndex("external_ids_provider_ext_domain_unique").on(
      table.provider,
      table.externalId,
      table.domain
    ),
  ]
);

// 8. Field-level Provenance Audit
export const provenance = pgTable("provenance", {
  id: uuid("id").defaultRandom().primaryKey(),
  titleId: uuid("title_id")
    .notNull()
    .references(() => titles.id, { onDelete: "cascade" }),
  provider: text("provider")
    .notNull()
    .references(() => sources.id),
  externalId: text("external_id").notNull(),
  fieldName: text("field_name").notNull(),
  sourceValueHash: text("source_value_hash").notNull(),
  retrievedAt: timestamp("retrieved_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  pipelineRunId: uuid("pipeline_run_id"),
});

// 9. Title Streaming Links
export const titleStreamingLinks = pgTable(
  "title_streaming_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    platformName: text("platform_name").notNull(),
    url: text("url").notNull(),
    sourceId: text("source_id")
      .notNull()
      .default("jikan")
      .references(() => sources.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("title_streaming_links_unique_idx").on(
      table.titleId,
      table.platformName,
      table.url
    ),
  ]
);

export type Source = typeof sources.$inferSelect;
export type DbTitle = typeof titles.$inferSelect;
export type NewDbTitle = typeof titles.$inferInsert;
export type TitleAltName = typeof titleAltNames.$inferSelect;
export type Genre = typeof genres.$inferSelect;
export type Studio = typeof studios.$inferSelect;
export type Person = typeof people.$inferSelect;
export type ExternalId = typeof externalIds.$inferSelect;
export type ProvenanceRecord = typeof provenance.$inferSelect;
export type TitleStreamingLink = typeof titleStreamingLinks.$inferSelect;
export type NewTitleStreamingLink = typeof titleStreamingLinks.$inferInsert;
