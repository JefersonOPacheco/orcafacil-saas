-- Departamentos padrão para as empresas que já existem
INSERT INTO "departments" ("company_id", "name", "sort_order")
SELECT c.id, d.name, d.ord
FROM "companies" c
CROSS JOIN (VALUES ('Administrativo', 0), ('Comercial', 1), ('Financeiro', 2), ('RH', 3), ('Obras', 4)) AS d(name, ord)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Matrícula para quem já está cadastrado (0001, 0002... por empresa, na ordem de cadastro)
UPDATE "memberships" m
SET "employee_code" = lpad(x.n::text, 4, '0')
FROM (
  SELECT id, row_number() OVER (PARTITION BY company_id ORDER BY created_at, id) AS n
  FROM "memberships"
) x
WHERE x.id = m.id AND m."employee_code" IS NULL;
--> statement-breakpoint
-- "Medição e marcação" vira duas etapas: a medição (feita antes de fechar) e a marcação (no início da obra)
INSERT INTO "service_stages" ("company_id", "service_id", "name", "description", "sort_order", "done_on_accept")
SELECT s.company_id, s.service_id, 'Medição', 'Visita técnica e conferência das medidas', s.sort_order - 1, true
FROM "service_stages" s
WHERE s.name = 'Medição e marcação';
--> statement-breakpoint
UPDATE "service_stages" SET "name" = 'Marcação', "description" = 'Marcação no piso e no teto' WHERE "name" = 'Medição e marcação';
--> statement-breakpoint
UPDATE "service_stages" SET "done_on_accept" = true WHERE lower("name") LIKE 'medição%' OR lower("name") LIKE 'medicao%';
--> statement-breakpoint
-- Obras já criadas: medição conta como concluída
UPDATE "project_stages" SET "done" = true, "done_at" = coalesce("done_at", now())
WHERE (lower("name") LIKE 'medição%' OR lower("name") LIKE 'medicao%') AND "done" = false;
