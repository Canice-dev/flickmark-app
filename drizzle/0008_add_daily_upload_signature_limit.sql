ALTER TABLE "users" ADD COLUMN "upload_signature_date" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "upload_signature_count" integer DEFAULT 0 NOT NULL;