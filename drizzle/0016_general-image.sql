CREATE TABLE "general_image" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"media_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "feed_article" ADD COLUMN "general_image_id" uuid;--> statement-breakpoint
ALTER TABLE "general_image" ADD CONSTRAINT "general_image_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "general_image_created_at_idx" ON "general_image" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "feed_article" ADD CONSTRAINT "feed_article_general_image_id_general_image_id_fk" FOREIGN KEY ("general_image_id") REFERENCES "public"."general_image"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Every stored copy gets the new key, so a draft saved before it still equals its live copy (`draftState`).
UPDATE "article_draft" SET "content" = "content" || '{"generalImage": null}'::jsonb WHERE NOT "content" ? 'generalImage';--> statement-breakpoint
UPDATE "article_draft" SET "live_content" = "live_content" || '{"generalImage": null}'::jsonb WHERE "live_content" IS NOT NULL AND NOT "live_content" ? 'generalImage';
