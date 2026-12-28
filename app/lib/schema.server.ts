import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Mark } from "./design.ts";
import { EVENT_TYPES } from "./event.ts";
import { KINDS, METHODS, UNITS } from "./measure.ts";
import { FORMATS, type Format, VIEWS } from "./photo.ts";
import { AGE_KINDS, CONTAINERS, EXPOSURES, MATERIALS, POT_SHAPES, STATUSES, type Stage, type Substrate } from "./tree.ts";

// Tables required by Better Auth. Property names must match its field names.

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
};

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  ...timestamps,
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    ...timestamps,
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const tree = sqliteTable(
  "tree",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    species: text("species"),
    scientificName: text("scientific_name"),
    cultivar: text("cultivar"),
    /** YYYY-MM-DD */
    acquiredOn: text("acquired_on"),
    origin: text("origin"),
    /** In euro cents */
    priceCents: integer("price_cents"),
    location: text("location"),
    exposure: text("exposure", { enum: EXPOSURES }),
    container: text("container", { enum: CONTAINERS }),
    potShape: text("pot_shape", { enum: POT_SHAPES }),
    /** Outside sizes, in millimetres */
    potLength: integer("pot_length"),
    potWidth: integer("pot_width"),
    potHeight: integer("pot_height"),
    potMaterial: text("pot_material", { enum: MATERIALS }),
    substrate: text("substrate", { mode: "json" }).$type<Substrate[]>().notNull().default([]),
    potNotes: text("pot_notes"),
    ageKind: text("age_kind", { enum: AGE_KINDS }).notNull(),
    birthYear: integer("birth_year"),
    currentStyle: text("current_style"),
    targetStyle: text("target_style"),
    stages: text("stages", { mode: "json" }).$type<Stage[]>().notNull(),
    notes: text("notes"),
    status: text("status", { enum: STATUSES }).notNull().default("current"),
    ...timestamps,
  },
  (table) => [index("tree_user_id_idx").on(table.userId)],
);

export const event = sqliteTable(
  "event",
  {
    id: text("id").primaryKey(),
    treeId: text("tree_id")
      .notNull()
      .references(() => tree.id, { onDelete: "restrict" }),
    /** Clock time where the tree is, without time zone: YYYY-MM-DDTHH:MM */
    occurredAt: text("occurred_at").notNull(),
    type: text("type", { enum: EVENT_TYPES }).notNull(),
    /** Name of the event when its type is "custom" */
    customType: text("custom_type"),
    description: text("description"),
    objective: text("objective"),
    ...timestamps,
  },
  (table) => [index("event_tree_id_occurred_at_idx").on(table.treeId, table.occurredAt)],
);

export const photo = sqliteTable(
  "photo",
  {
    id: text("id").primaryKey(),
    treeId: text("tree_id")
      .notNull()
      .references(() => tree.id, { onDelete: "restrict" }),
    /** A photo outlives the event it illustrates. */
    eventId: text("event_id").references(() => event.id, { onDelete: "set null" }),
    /** YYYY-MM-DD */
    takenOn: text("taken_on").notNull(),
    /** The file did not hold its date: the day it was sent was used instead. */
    dateAssumed: integer("date_assumed", { mode: "boolean" }).notNull(),
    view: text("view", { enum: VIEWS }),
    /** Format and size of the original, kept in the data folder: see photos.server.ts. */
    format: text("format", { enum: Object.keys(FORMATS) as [Format] }).notNull(),
    bytes: integer("bytes").notNull(),
    ...timestamps,
  },
  (table) => [
    index("photo_tree_id_taken_on_idx").on(table.treeId, table.takenOn),
    index("photo_event_id_idx").on(table.eventId),
  ],
);

export const measure = sqliteTable(
  "measure",
  {
    id: text("id").primaryKey(),
    treeId: text("tree_id")
      .notNull()
      .references(() => tree.id, { onDelete: "restrict" }),
    /** YYYY-MM-DD */
    measuredOn: text("measured_on").notNull(),
    kind: text("kind", { enum: KINDS }).notNull(),
    /** Name of the measure when its kind is "custom" */
    label: text("label"),
    unit: text("unit", { enum: UNITS }).notNull(),
    /** In hundredths of the unit, like the uncertainty */
    value: integer("value").notNull(),
    uncertainty: integer("uncertainty"),
    method: text("method", { enum: METHODS }),
    /** Where it was measured, for example "à 5 cm du sol" */
    point: text("point"),
    ...timestamps,
  },
  (table) => [index("measure_tree_id_measured_on_idx").on(table.treeId, table.measuredOn)],
);

/** A possible future of a tree, drawn on one of its photos. The photo itself never changes. */
export const design = sqliteTable(
  "design",
  {
    id: text("id").primaryKey(),
    treeId: text("tree_id")
      .notNull()
      .references(() => tree.id, { onDelete: "restrict" }),
    /** A drawing means nothing without its photo. */
    photoId: text("photo_id")
      .notNull()
      .references(() => photo.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    notes: text("notes"),
    marks: text("marks", { mode: "json" }).$type<Mark[]>().notNull(),
    ...timestamps,
  },
  (table) => [index("design_tree_id_idx").on(table.treeId), index("design_photo_id_idx").on(table.photoId)],
);
