import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),

  title: text("title").notNull(),
  trail: text("trail").notNull(),
  guide: text("guide").notNull(),

  eventDate: timestamp("event_date", {
    withTimezone: true,
  }).notNull(),

  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),

  indianPrice: integer("indian_price").notNull(),
  foreignPrice: integer("foreign_price").notNull(),

  description: text("description"),

  isPublished: boolean("is_published").default(true).notNull(),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  }).defaultNow().notNull(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  }).defaultNow().notNull(),
});

export const trackedLinks = pgTable("tracked_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  destination: text("destination").notNull(),
  source: text("source").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("tracked_links_slug_unique").on(table.slug)]);

export const analyticsEvents = pgTable("analytics_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  trackedLinkId: uuid("tracked_link_id").references(() => trackedLinks.id, { onDelete: "set null" }),
  eventType: text("event_type").notNull(),
  source: text("source").notNull().default("Unknown / unclassified"),
  referrerDomain: text("referrer_domain"),
  utmSource: text("utm_source"),
  utmMedium: text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  searchQuery: text("search_query"),
  visitorHash: text("visitor_hash"),
  sessionHash: text("session_hash"),
  inAppBrowser: text("in_app_browser"),
  operatingSystem: text("operating_system"),
  browser: text("browser"),
  browserVersion: text("browser_version"),
  screenWidth: integer("screen_width"),
  screenHeight: integer("screen_height"),
  city: text("city").notNull().default("Unknown"),
  region: text("region").notNull().default("Unknown"),
  country: text("country").notNull().default("Unknown"),
  device: text("device").notNull().default("Unknown"),
  path: text("path").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("analytics_events_created_at_idx").on(table.createdAt),
  index("analytics_events_tracked_link_id_idx").on(table.trackedLinkId),
  index("analytics_events_visitor_created_idx").on(table.visitorHash, table.createdAt),
  index("analytics_events_session_created_idx").on(table.sessionHash, table.createdAt),
  index("analytics_events_source_created_idx").on(table.source, table.createdAt),
  index("analytics_events_type_created_idx").on(table.eventType, table.createdAt),
]);

export const reviews = pgTable("reviews", {
  id: uuid("id").defaultRandom().primaryKey(),
  text: text("text").notNull(),
  isPublished: boolean("is_published").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
