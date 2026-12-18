CREATE TABLE "geo_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"lat" double precision NOT NULL,
	"lon" double precision NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"precision" text DEFAULT 'endereco' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "budget_items" ADD COLUMN "cost_cents" integer;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "materials_markup_percent" numeric(6, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "freight_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "freight_km" numeric(10, 1);--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "freight_origin" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "start_date" text;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "end_date" text;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "work_days" jsonb DEFAULT '[1,2,3,4,5]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "work_start" text DEFAULT '08:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "work_end" text DEFAULT '17:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "site_type" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "site_notes" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "work_days" jsonb DEFAULT '[1,2,3,4,5]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "work_start" text DEFAULT '08:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "work_end" text DEFAULT '17:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "site_type" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "site_notes" text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE "kit_items" SET "consumption_per_unit" = '1.2', "waste_percent" = '5'
  WHERE "material_id" IN (SELECT "id" FROM "materials" WHERE "name" ILIKE 'Arame galvanizado n% 10%' AND "base_unit" = 'kg')
  AND "consumption_per_unit" = '0.08';--> statement-breakpoint
UPDATE "materials" SET "base_unit" = 'un', "package_size" = '1', "package_label" = 'Unidade', "price_cents" = 190, "updated_at" = now()
  WHERE "name" ILIKE 'Arame galvanizado n% 10%' AND "base_unit" = 'kg' AND "package_label" = 'kg';
