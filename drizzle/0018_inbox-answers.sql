ALTER TABLE "consultation_request" ADD COLUMN "answer" jsonb;--> statement-breakpoint
ALTER TABLE "consultation_request" ADD COLUMN "handled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "feedback_message" ADD COLUMN "answer" jsonb;--> statement-breakpoint
ALTER TABLE "feedback_message" ADD COLUMN "handled_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "consultation_request_handled_at_created_at_idx" ON "consultation_request" USING btree ("handled_at","created_at");--> statement-breakpoint
CREATE INDEX "feedback_message_handled_at_created_at_idx" ON "feedback_message" USING btree ("handled_at","created_at");