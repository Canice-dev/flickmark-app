CREATE UNIQUE INDEX "reports_reporter_listing_unique" ON "reports" USING btree ("reporter_id", "listing_id");
