CREATE TABLE "studio_page_copy" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chat_id" uuid,
	"page_id" text NOT NULL,
	"content" jsonb NOT NULL,
	"updated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "studio_chat" ADD COLUMN "page_dates" jsonb;--> statement-breakpoint
ALTER TABLE "studio_chat" ADD COLUMN "submitted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "studio_page_copy" ADD CONSTRAINT "studio_page_copy_chat_id_studio_chat_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."studio_chat"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "studio_page_copy_chat_id_idx" ON "studio_page_copy" USING btree ("chat_id");