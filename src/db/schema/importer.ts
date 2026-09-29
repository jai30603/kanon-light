import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sources, titles } from "./catalog";

// 1. Pipeline Execution Runs
export const pipelineRuns = pgTable("pipeline_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  source: text("source")
    .notNull()
    .references(() => sources.id),
  command: text("command").notNull(),
  status: text("status").notNull(), // 'running' | 'completed' | 'failed'
  startedAt: timestamp("started_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  stats: jsonb("stats").default({}).notNull(),
  errorLog: text("error_log"),
});

// 2. Resumable Ingestion Checkpoints
export const checkpoints = pgTable(
  "checkpoints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: text("source")
      .notNull()
      .references(() => sources.id),
    operation: text("operation").notNull(), // e.g. 'jikan:anime', 'jikan:manga', 'jikan:manhwa'
    lastPage: integer("last_page").notNull().default(1),
    lastExternalId: text("last_external_id"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("checkpoints_source_op_unique").on(
      table.source,
      table.operation
    ),
  ]
);

// 3. Raw Untransformed Upstream Payloads
export const rawRecords = pgTable(
  "raw_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: text("source")
      .notNull()
      .references(() => sources.id),
    externalId: text("external_id").notNull(),
    mediaType: text("media_type").notNull(),
    payload: jsonb("payload").notNull(),
    hash: text("hash").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("raw_records_source_ext_type_unique").on(
      table.source,
      table.externalId,
      table.mediaType
    ),
  ]
);

// 4. Ingestion Error Audit Log
export const ingestionErrors = pgTable("ingestion_errors", {
  id: uuid("id").defaultRandom().primaryKey(),
  pipelineRunId: uuid("pipeline_run_id").references(() => pipelineRuns.id, {
    onDelete: "set null",
  }),
  source: text("source")
    .notNull()
    .references(() => sources.id),
  externalId: text("external_id"),
  mediaType: text("media_type"),
  errorStage: text("error_stage").notNull(), // 'extract' | 'normalize' | 'validate' | 'resolve' | 'persist'
  errorMessage: text("error_message").notNull(),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// 5. Ambiguous Resolution Review Queue
export const reviewQueue = pgTable(
  "review_queue",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: text("source")
      .notNull()
      .references(() => sources.id),
    externalId: text("external_id").notNull(),
    candidateTitleId: uuid("candidate_title_id").references(() => titles.id, {
      onDelete: "cascade",
    }),
    reason: text("reason").notNull(),
    payload: jsonb("payload").notNull(),
    resolved: boolean("resolved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("review_queue_source_ext_unique").on(
      table.source,
      table.externalId
    ),
  ]
);

export type PipelineRun = typeof pipelineRuns.$inferSelect;
export type Checkpoint = typeof checkpoints.$inferSelect;
export type RawRecord = typeof rawRecords.$inferSelect;
export type IngestionError = typeof ingestionErrors.$inferSelect;
export type ReviewQueueItem = typeof reviewQueue.$inferSelect;
