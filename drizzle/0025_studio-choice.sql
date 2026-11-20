ALTER TABLE "studio_chat" ADD COLUMN "kind" text;--> statement-breakpoint
ALTER TABLE "studio_chat" ADD COLUMN "new_page_path" text;--> statement-breakpoint
ALTER TABLE "studio_chat" ADD COLUMN "new_page_name" jsonb;--> statement-breakpoint
-- Requests made before the choice: one opened on a page changes it, one already written in is something else.
UPDATE "studio_chat" SET "kind" = 'change' WHERE "page_id" IS NOT NULL;--> statement-breakpoint
UPDATE "studio_chat" SET "kind" = 'free' WHERE "kind" IS NULL AND ("title" <> '' OR "last_n" > 0);
