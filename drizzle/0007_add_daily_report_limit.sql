ALTER TABLE "users" ADD COLUMN "report_create_date" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "report_create_count" integer DEFAULT 0 NOT NULL;