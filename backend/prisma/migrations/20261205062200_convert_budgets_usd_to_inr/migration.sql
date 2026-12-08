-- One-time currency conversion from USD to INR
-- Exchange Rate: 1 USD = 92.80 INR
-- Conversion Date: 2026-12-05
-- Tracked in _prisma_migrations so this migration executes strictly once.

UPDATE "Project"
SET "budget" = ROUND("budget" * 92.80, 2)
WHERE "budget" IS NOT NULL;

UPDATE "Lead"
SET "estimatedBudget" = ROUND("estimatedBudget" * 92.80, 2)
WHERE "estimatedBudget" IS NOT NULL;
