ALTER TYPE "public"."project_status" ADD VALUE 'PAUSED' BEFORE 'DONE';--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "paused_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "pause_reason" text;