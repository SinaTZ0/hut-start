ALTER TABLE "department_document" ALTER COLUMN "url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "department_document" ALTER COLUMN "format" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "department_document" ADD COLUMN "note" jsonb;--> statement-breakpoint
ALTER TABLE "department_document" ADD COLUMN "files" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "department_track" ADD COLUMN "files" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
-- A row of its own keeps its one file, under the name its button already had.
UPDATE "department_document" SET "files" = jsonb_build_array(jsonb_build_object(
  'title', '{"fa":"دریافت","en":"Download"}'::jsonb, 'url', "url", 'format', "format"
));
--> statement-breakpoint
-- A master's track keeps its two files, under the names their buttons had, with the format its link names. A bachelor's
-- track starts with none: every file it held is one of the bachelor's rows too, and it was never shown.
UPDATE "department_track" SET "files" = (
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'title', part.title,
    'url', part.url,
    'format', coalesce(lower(substring(part.url from '(?i)\.(pdf|docx|doc)(?:[/?#]|$)')), 'pdf')
  ) ORDER BY part.place), '[]'::jsonb)
  FROM (VALUES
    (1, '{"fa":"برنامه درسی","en":"Curriculum"}'::jsonb, "plan_url"),
    (2, '{"fa":"چارت","en":"Course chart"}'::jsonb, "chart_url")
  ) AS part(place, title, url)
  WHERE part.url IS NOT NULL
) WHERE "degree" = 'msc';
