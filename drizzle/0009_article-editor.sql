CREATE TABLE "article_draft" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_id" text NOT NULL,
	"content" jsonb NOT NULL,
	"live_content" jsonb,
	"publish_at" timestamp,
	"feed_article_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "article_draft_page_id_unique" UNIQUE("page_id")
);
--> statement-breakpoint
CREATE TABLE "article_draft_asset" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"draft_id" uuid NOT NULL,
	"key" text NOT NULL,
	"media_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "feed_article" ALTER COLUMN "url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_article" ADD COLUMN "page_id" text;--> statement-breakpoint
ALTER TABLE "feed_article" ADD COLUMN "body_en" jsonb;--> statement-breakpoint
ALTER TABLE "article_draft" ADD CONSTRAINT "article_draft_feed_article_id_feed_article_id_fk" FOREIGN KEY ("feed_article_id") REFERENCES "public"."feed_article"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_draft_asset" ADD CONSTRAINT "article_draft_asset_draft_id_article_draft_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."article_draft"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_draft_asset" ADD CONSTRAINT "article_draft_asset_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "article_draft_asset_draft_id_key_idx" ON "article_draft_asset" USING btree ("draft_id","key");--> statement-breakpoint
ALTER TABLE "feed_article" ADD CONSTRAINT "feed_article_page_id_unique" UNIQUE("page_id");