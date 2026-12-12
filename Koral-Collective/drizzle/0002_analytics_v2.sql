ALTER TABLE "analytics_events" ALTER COLUMN "source" SET DEFAULT 'Unknown / unclassified';
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "referrer_domain" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "utm_source" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "utm_medium" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "utm_campaign" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "search_query" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "visitor_hash" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "session_hash" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "in_app_browser" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "operating_system" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "browser" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "browser_version" text;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "screen_width" integer;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "screen_height" integer;
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "city" text DEFAULT 'Unknown' NOT NULL;
--> statement-breakpoint
CREATE INDEX "analytics_events_visitor_created_idx" ON "analytics_events" USING btree ("visitor_hash", "created_at");
--> statement-breakpoint
CREATE INDEX "analytics_events_session_created_idx" ON "analytics_events" USING btree ("session_hash", "created_at");
--> statement-breakpoint
CREATE INDEX "analytics_events_source_created_idx" ON "analytics_events" USING btree ("source", "created_at");
--> statement-breakpoint
CREATE INDEX "analytics_events_type_created_idx" ON "analytics_events" USING btree ("event_type", "created_at");
