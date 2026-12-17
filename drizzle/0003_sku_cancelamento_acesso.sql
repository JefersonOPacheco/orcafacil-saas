ALTER TABLE "materials" ADD COLUMN "sku" text;--> statement-breakpoint
-- Materiais que já existem ganham código MAT-0001, MAT-0002... (por empresa, na ordem categoria/nome)
UPDATE "materials" m SET "sku" = 'MAT-' || lpad(x.n::text, 4, '0')
FROM (SELECT id, row_number() OVER (PARTITION BY company_id ORDER BY category, name, created_at) AS n FROM "materials") x
WHERE x.id = m.id;--> statement-breakpoint
ALTER TABLE "materials" ALTER COLUMN "sku" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "start_date" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "cancelled_by_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "last_login_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_cancelled_by_id_users_id_fk" FOREIGN KEY ("cancelled_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "materials_company_sku_uq" ON "materials" USING btree ("company_id",lower("sku"));--> statement-breakpoint
-- Último acesso: recupera do histórico de auditoria (as sessões somem quando a pessoa sai)
UPDATE "users" u SET "last_login_at" = x.last
FROM (SELECT user_id, max(created_at) AS last FROM "audit_logs" WHERE action = 'auth.login' AND user_id IS NOT NULL GROUP BY user_id) x
WHERE x.user_id = u.id;
