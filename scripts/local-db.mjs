// Local dev Postgres (no Docker needed). Usage: npm run db:local
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";

const dir = "./.localdb";
const pg = new EmbeddedPostgres({ databaseDir: dir, user: "hims", password: "hims", port: 15432, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"] });
if (!fs.existsSync(`${dir}/PG_VERSION`)) await pg.initialise();
await pg.start();
try { await pg.createDatabase("hims"); } catch {}
console.log("Postgres ready: postgresql://hims:hims@localhost:15432/hims");
process.on("SIGINT", async () => { await pg.stop(); process.exit(0); });
setInterval(() => {}, 1 << 30);
