CREATE TABLE "budget_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"budget_id" uuid NOT NULL,
	"service_id" uuid,
	"name" text NOT NULL,
	"unit" text DEFAULT 'm2' NOT NULL,
	"unit_price_cents" integer DEFAULT 0 NOT NULL,
	"quantity" numeric(12, 2) DEFAULT '0' NOT NULL,
	"total_cents" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "service_count" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "budget_services" ADD CONSTRAINT "budget_services_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_services" ADD CONSTRAINT "budget_services_budget_id_budgets_id_fk" FOREIGN KEY ("budget_id") REFERENCES "public"."budgets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_services" ADD CONSTRAINT "budget_services_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "budget_services_budget_idx" ON "budget_services" USING btree ("budget_id");--> statement-breakpoint
INSERT INTO "budget_services" ("company_id", "budget_id", "service_id", "name", "unit", "unit_price_cents", "quantity", "total_cents", "sort_order")
SELECT "company_id", "id", "service_id", "service_name", "service_unit", "unit_price_cents", "quantity", "service_cents", 0
FROM "budgets" WHERE "service_name" <> '';
