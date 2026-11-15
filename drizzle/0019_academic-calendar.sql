CREATE TABLE "semester" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" jsonb NOT NULL,
	"code" integer NOT NULL,
	"entry_years" jsonb NOT NULL,
	"source_href" text,
	"current" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "semester_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "semester_date" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"semester_id" uuid NOT NULL,
	"key" text NOT NULL,
	"label" jsonb NOT NULL,
	"kind" text NOT NULL,
	"entry_years" jsonb NOT NULL,
	"rule_id" uuid,
	"start" date NOT NULL,
	"end" date,
	"milestone" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "semester_rule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"semester_id" uuid NOT NULL,
	"text" jsonb NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "semester_date" ADD CONSTRAINT "semester_date_semester_id_semester_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semester"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semester_date" ADD CONSTRAINT "semester_date_rule_id_semester_rule_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."semester_rule"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semester_rule" ADD CONSTRAINT "semester_rule_semester_id_semester_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semester"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "semester_current_idx" ON "semester" USING btree ("current") WHERE "semester"."current";--> statement-breakpoint
CREATE UNIQUE INDEX "semester_date_semester_id_key_idx" ON "semester_date" USING btree ("semester_id","key");--> statement-breakpoint
CREATE INDEX "semester_date_semester_id_start_idx" ON "semester_date" USING btree ("semester_id","start");--> statement-breakpoint
CREATE INDEX "semester_rule_semester_id_position_idx" ON "semester_rule" USING btree ("semester_id","position");