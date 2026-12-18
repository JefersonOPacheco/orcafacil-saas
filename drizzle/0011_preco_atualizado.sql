ALTER TABLE "materials" ADD COLUMN "price_updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "materials" SET "price_updated_at" = "updated_at";
