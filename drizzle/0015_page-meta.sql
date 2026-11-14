CREATE TABLE "page_meta" (
	"page_id" text PRIMARY KEY NOT NULL,
	"name" jsonb,
	"search_title" jsonb,
	"description" jsonb,
	"image_media_id" uuid,
	"image_alt" jsonb,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "page_meta" ADD CONSTRAINT "page_meta_image_media_id_media_id_fk" FOREIGN KEY ("image_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;