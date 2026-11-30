-- Tenant isolation.
--
-- Operational tables are readable only while `app.current_tenant_id` is set for
-- the current transaction (see `withTenant()` in packages/db/src/index.ts). A
-- query that forgets its tenant filter returns zero rows instead of another
-- barbershop's customer data.
--
-- Two roles: the migration/owner role keeps DDL rights, while the application
-- connects as `krypta_app`, which is NOT a superuser — superusers and BYPASSRLS
-- roles ignore policies entirely, so connecting as the owner would disable all
-- of this without any error.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'krypta_app') THEN
    CREATE ROLE krypta_app NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO krypta_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO krypta_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO krypta_app;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO krypta_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO krypta_app;

-- Tables carrying a direct tenantId column.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'professionals',
    'services',
    'business_hours',
    'time_off',
    'customers',
    'appointments',
    'payments'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I
         USING ("tenantId" = current_setting(''app.current_tenant_id'', true))
         WITH CHECK ("tenantId" = current_setting(''app.current_tenant_id'', true))',
      t
    );
  END LOOP;
END
$$;

-- Join tables inherit the tenant through their parent row.
ALTER TABLE professional_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE professional_services FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON professional_services
  USING (
    EXISTS (
      SELECT 1 FROM professionals p
      WHERE p.id = professional_services."professionalId"
        AND p."tenantId" = current_setting('app.current_tenant_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM professionals p
      WHERE p.id = professional_services."professionalId"
        AND p."tenantId" = current_setting('app.current_tenant_id', true)
    )
  );

ALTER TABLE appointment_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_services FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON appointment_services
  USING (
    EXISTS (
      SELECT 1 FROM appointments a
      WHERE a.id = appointment_services."appointmentId"
        AND a."tenantId" = current_setting('app.current_tenant_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM appointments a
      WHERE a.id = appointment_services."appointmentId"
        AND a."tenantId" = current_setting('app.current_tenant_id', true)
    )
  );
