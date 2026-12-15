ALTER TABLE "users" ADD COLUMN "listing_create_date" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "listing_create_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
