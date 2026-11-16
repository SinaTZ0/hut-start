ALTER TABLE "studio_chat" ADD COLUMN "sending_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "studio_chat" ADD COLUMN "code" jsonb;--> statement-breakpoint
ALTER TABLE "studio_chat" ADD COLUMN "waiting_pages" jsonb;