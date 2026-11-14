-- The departments' and offices' pages are documents in page_content now (deploy steps 20261114-*-to-content-store). A
-- server that hasn't built them yet would lose those pages' people, photos and files here, so this stops first.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "department" d
    WHERE NOT EXISTS (SELECT 1 FROM "page_content" p WHERE p."page_id" = 'department-' || d."slug")
  ) OR EXISTS (
    SELECT 1 FROM "office" o
    WHERE NOT EXISTS (SELECT 1 FROM "page_content" p WHERE p."page_id" = 'office-' || o."slug")
  ) THEN
    RAISE EXCEPTION 'Some departments or offices are not in page_content yet: deploy the version before this one and let its steps run first.';
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "library_section" ADD COLUMN "page_id" text;--> statement-breakpoint
UPDATE "library_section" s SET "page_id" = 'office-' || o."slug" FROM "office" o WHERE s."office_id" = o."id";--> statement-breakpoint
ALTER TABLE "library_section" DROP CONSTRAINT "library_section_office_id_office_id_fk";--> statement-breakpoint
DROP INDEX "library_section_office_id_position_idx";--> statement-breakpoint
ALTER TABLE "library_section" DROP COLUMN "office_id";--> statement-breakpoint
CREATE INDEX "library_section_page_id_position_idx" ON "library_section" USING btree ("page_id","position");--> statement-breakpoint
DROP TABLE "department" CASCADE;--> statement-breakpoint
DROP TABLE "department_document" CASCADE;--> statement-breakpoint
DROP TABLE "department_field" CASCADE;--> statement-breakpoint
DROP TABLE "department_lab" CASCADE;--> statement-breakpoint
DROP TABLE "department_lab_file" CASCADE;--> statement-breakpoint
DROP TABLE "department_member" CASCADE;--> statement-breakpoint
DROP TABLE "department_track" CASCADE;--> statement-breakpoint
DROP TABLE "office" CASCADE;--> statement-breakpoint
DROP TABLE "office_link" CASCADE;--> statement-breakpoint
DROP TABLE "office_list" CASCADE;--> statement-breakpoint
DROP TABLE "office_list_item" CASCADE;--> statement-breakpoint
DROP TABLE "office_member" CASCADE;
