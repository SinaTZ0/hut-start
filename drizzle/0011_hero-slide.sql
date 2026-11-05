CREATE TABLE "hero_slide" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"article_id" uuid NOT NULL,
	"photo" text NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "hero_slide" ADD CONSTRAINT "hero_slide_article_id_feed_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."feed_article"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "hero_slide_article_id_idx" ON "hero_slide" USING btree ("article_id");