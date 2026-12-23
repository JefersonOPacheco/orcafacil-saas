ALTER TABLE "platform_leads" ADD COLUMN "referred_by_company_id" uuid;--> statement-breakpoint
ALTER TABLE "platform_leads" ADD COLUMN "referral_rewarded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform_leads" ADD CONSTRAINT "platform_leads_referred_by_company_id_companies_id_fk" FOREIGN KEY ("referred_by_company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "platform_leads_ref_idx" ON "platform_leads" USING btree ("referred_by_company_id");