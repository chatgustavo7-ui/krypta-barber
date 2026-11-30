/**
 * Local development Postgres.
 *
 * Runs a real Postgres instance from binaries inside node_modules — no Docker,
 * no system-wide install, no admin rights. Production runs ordinary Postgres on
 * the VPS; this exists so the same schema, including RLS policies, can be
 * exercised locally.
 *
 *   npm run db:dev:start   # starts on port 55432 and stays in the foreground
 */
import EmbeddedPostgres from "embedded-postgres";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, "..", ".pgdata");
const PORT = 55432;
const USER = "krypta";
const PASSWORD = "krypta_dev";
const DATABASE = "krypta_barber";

mkdirSync(dataDir, { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: USER,
  password: PASSWORD,
  port: PORT,
  persistent: true,
  // Windows initdb otherwise picks WIN1252 from the system locale, which would
  // mangle accented names and emoji coming from WhatsApp later.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

async function main() {
  try {
    await pg.initialise();
    console.log("Cluster inicializado em", dataDir);
  } catch {
    console.log("Cluster já existia, seguindo.");
  }

  await pg.start();

  try {
    await pg.createDatabase(DATABASE);
    console.log(`Banco "${DATABASE}" criado.`);
  } catch {
    console.log(`Banco "${DATABASE}" já existia.`);
  }

  // The app role is created NOLOGIN by the RLS migration; give it a local
  // password so the dev app can connect as a non-superuser and actually hit the
  // policies. Production sets this password out of band — never in the repo.
  const client = pg.getPgClient();
  await client.connect();
  await client.query(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'krypta_app') THEN
        ALTER ROLE krypta_app WITH LOGIN PASSWORD 'krypta_dev';
      ELSE
        CREATE ROLE krypta_app WITH LOGIN PASSWORD 'krypta_dev';
      END IF;
    END
    $$;
  `);
  await client.end();

  console.log("\nPostgres de desenvolvimento no ar.");
  console.log(`DATABASE_MIGRATE_URL="postgresql://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}"`);
  console.log(`DATABASE_URL="postgresql://krypta_app:krypta_dev@localhost:${PORT}/${DATABASE}"\n`);
  console.log("Ctrl+C encerra.");

  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
