-- Postgres treats NULLs as distinct in a unique index, so the composite unique
-- on (tenantId, professionalId, weekday) does not stop a shop from ending up
-- with two Monday rows when professionalId is NULL — which is exactly the
-- shop-wide case. A partial index covers it.
CREATE UNIQUE INDEX "business_hours_shop_wide_weekday_key"
  ON "business_hours" ("tenantId", "weekday")
  WHERE "professionalId" IS NULL;
