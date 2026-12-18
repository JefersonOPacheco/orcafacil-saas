CREATE TABLE "project_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"stage_id" uuid,
	"caption" text DEFAULT '' NOT NULL,
	"mime" text DEFAULT 'image/webp' NOT NULL,
	"data" "bytea" NOT NULL,
	"thumb" "bytea" NOT NULL,
	"width" integer,
	"height" integer,
	"bytes" integer NOT NULL,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "materials_mode" text DEFAULT 'INCLUDED' NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "materials_show_prices" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "finished_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "track_token" text;--> statement-breakpoint
ALTER TABLE "project_photos" ADD CONSTRAINT "project_photos_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_photos" ADD CONSTRAINT "project_photos_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_photos" ADD CONSTRAINT "project_photos_stage_id_project_stages_id_fk" FOREIGN KEY ("stage_id") REFERENCES "public"."project_stages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_photos" ADD CONSTRAINT "project_photos_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_photos_project_idx" ON "project_photos" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "projects_track_token_uq" ON "projects" USING btree ("track_token");--> statement-breakpoint
UPDATE "projects" SET "finished_at" = "updated_at" WHERE "status" = 'DONE' AND "finished_at" IS NULL;--> statement-breakpoint
UPDATE "projects" SET "track_token" = replace(gen_random_uuid()::text, '-', '') WHERE "track_token" IS NULL;--> statement-breakpoint
UPDATE "clients" SET "phone" = regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^(\d{2})(\d{5})(\d{4})$', '(\1) \2-\3') WHERE regexp_replace("phone", '\D', '', 'g') ~ '^\d{11}$' AND "phone" !~ '[A-Za-z]';--> statement-breakpoint
UPDATE "clients" SET "phone" = regexp_replace(regexp_replace("phone", '\D', '', 'g'), '^(\d{2})(\d{4})(\d{4})$', '(\1) \2-\3') WHERE regexp_replace("phone", '\D', '', 'g') ~ '^\d{10}$' AND "phone" !~ '[A-Za-z]';--> statement-breakpoint
UPDATE "clients" SET "document" = regexp_replace(regexp_replace("document", '\D', '', 'g'), '^(\d{3})(\d{3})(\d{3})(\d{2})$', '\1.\2.\3-\4') WHERE regexp_replace("document", '\D', '', 'g') ~ '^\d{11}$';--> statement-breakpoint
UPDATE "clients" SET "document" = regexp_replace(regexp_replace("document", '\D', '', 'g'), '^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$', '\1.\2.\3/\4-\5') WHERE regexp_replace("document", '\D', '', 'g') ~ '^\d{14}$';
