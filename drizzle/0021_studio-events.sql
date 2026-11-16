CREATE TABLE "studio_attachment" (
	"chat_id" uuid NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"mime_type" text NOT NULL,
	"bytes" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "studio_attachment_chat_id_id_pk" PRIMARY KEY("chat_id","id")
);
--> statement-breakpoint
CREATE TABLE "studio_event" (
	"chat_id" uuid NOT NULL,
	"n" integer NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"source" text NOT NULL,
	"type" text NOT NULL,
	"data" jsonb,
	CONSTRAINT "studio_event_chat_id_n_pk" PRIMARY KEY("chat_id","n")
);
--> statement-breakpoint
ALTER TABLE "studio_chat" ADD COLUMN "last_n" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "studio_chat" ADD COLUMN "blocked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "studio_attachment" ADD CONSTRAINT "studio_attachment_chat_id_studio_chat_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."studio_chat"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "studio_event" ADD CONSTRAINT "studio_event_chat_id_studio_chat_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."studio_chat"("id") ON DELETE cascade ON UPDATE no action;