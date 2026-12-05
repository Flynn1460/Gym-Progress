// The lift log's data API on Netlify. It serves the same /api/* routes as the
// local server.js, but keeps the workout history in Netlify Database instead
// of the Excel workbook, because a deployed site has no writable disk.
import type { Config, Context } from "@netlify/server";
import { getDatabase } from "@netlify/database";

const db = getDatabase();

// [date, dayType, exerciseNumber, exercise, weight, reps]
type StoredRow = [string, string | null, number | null, string, number, number[]];

class BadRequest extends Error {}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

type Client = { query: (text: string, values?: unknown[]) => Promise<{ rows: any[] }> };

async function snapshot(client: Client): Promise<StoredRow[]> {
  const { rows } = await client.query(
    `SELECT to_char(date, 'YYYY-MM-DD') AS date, day_type, exercise_number, exercise, weight, reps
     FROM sets ORDER BY date, position, id`,
  );
  return rows.map((r) => [r.date, r.day_type, r.exercise_number, r.exercise, Number(r.weight), r.reps]);
}

async function readRows() {
  const client = await db.pool.connect();
  try {
    return (await snapshot(client)).map(([date, type, , exercise, weight, reps]) => [date, type, exercise, weight || 0, reps]);
  } finally {
    client.release();
  }
}

const pad = (n: number) => String(n).padStart(2, "0");

// Saves the current sets as a backup. Names follow the workbook backup files
// (WKO_Consistent_YYYY-MM-DD_HHMMSS[tag]) so the page labels them the same way.
async function backup(client: Client, tag = "") {
  const t = new Date();
  const base = `WKO_Consistent_${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}_${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}${pad(t.getUTCSeconds())}${tag}`;
  const rows = JSON.stringify(await snapshot(client));
  for (let n = 1; ; n++) {
    const name = n === 1 ? base : `${base}_${n}`;
    const { rows: inserted } = await client.query(
      `INSERT INTO backups (name, created_at, rows) VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (name) DO NOTHING RETURNING name`,
      [name, t.toISOString(), rows],
    );
    if (inserted.length) return name;
  }
}

async function insertRows(client: Client, rows: StoredRow[]) {
  const positions = new Map<string, number>();
  const withPosition = rows.map((r) => {
    const p = (positions.get(r[0]) ?? -1) + 1;
    positions.set(r[0], p);
    return [...r, p];
  });
  if (!withPosition.length) return;
  await client.query(
    `INSERT INTO sets (date, day_type, exercise_number, exercise, weight, reps, position)
     SELECT (r->>0)::date, r->>1, (r->>2)::integer, r->>3, (r->>4)::double precision, r->5, (r->>6)::integer
     FROM jsonb_array_elements($1::jsonb) AS r`,
    [JSON.stringify(withPosition)],
  );
}

// Runs a change in one transaction, serialised across server instances.
async function write<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(8765)");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

function parseRows(rows: unknown) {
  if (!Array.isArray(rows)) throw new BadRequest("Rows must be an array");
  const byDay = new Map<string, [string, string, number, number[]][]>();
  for (const row of rows) {
    const bad = () => new BadRequest(`Bad row: ${JSON.stringify(row)}`);
    if (!Array.isArray(row) || row.length !== 5) throw bad();
    const [date, type, exercise, weight, reps] = row;
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !exercise ||
      !Array.isArray(reps) ||
      reps.length === 0 ||
      !reps.every((v) => typeof v === "number" && v > 0) ||
      typeof weight !== "number"
    ) {
      throw bad();
    }
    const parsed = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw bad();
    if (!byDay.has(date)) byDay.set(date, []);
    byDay.get(date)!.push([type, String(exercise), weight, reps]);
  }
  if (!byDay.size) throw new BadRequest("No rows to add");
  return byDay;
}

async function append(rows: unknown) {
  const byDay = parseRows(rows);
  return write(async (client) => {
    const days = [...byDay.keys()].sort();
    const { rows: existing } = await client.query(
      `SELECT DISTINCT to_char(date, 'YYYY-MM-DD') AS date FROM sets WHERE date = ANY($1::date[]) ORDER BY 1`,
      [days],
    );
    const name = await backup(client);
    await client.query(`DELETE FROM sets WHERE date = ANY($1::date[])`, [days]);
    const fresh: StoredRow[] = [];
    for (const date of days) {
      let exerciseNumber = 0;
      let previous: string | null = null;
      for (const [type, exercise, weight, reps] of byDay.get(date)!) {
        if (exercise !== previous) {
          exerciseNumber++;
          previous = exercise;
        }
        fresh.push([date, type ?? null, exerciseNumber, exercise, weight, reps]);
      }
    }
    await insertRows(client, fresh);
    return { replaced: existing.map((r) => r.date), backup: name, days: byDay.size };
  });
}

async function listBackups() {
  const client = await db.pool.connect();
  try {
    const { rows } = await client.query(`SELECT name, created_at FROM backups ORDER BY created_at DESC, id DESC`);
    return rows.map((r) => ({ name: r.name, time: new Date(r.created_at).toISOString() }));
  } finally {
    client.release();
  }
}

async function restore(name: unknown) {
  if (typeof name !== "string") throw new BadRequest("Unknown backup");
  return write(async (client) => {
    const { rows } = await client.query(`SELECT rows FROM backups WHERE name = $1`, [name]);
    if (!rows.length) throw new BadRequest("Unknown backup");
    const before = await backup(client, "_before-restore");
    await client.query(`DELETE FROM sets`);
    await insertRows(client, rows[0].rows as StoredRow[]);
    return { restored: name, backup: before };
  });
}

export default async (req: Request, context: Context) => {
  const { pathname } = context.url;
  try {
    if (req.method === "GET") {
      if (pathname === "/api/data") return json(await readRows());
      if (pathname === "/api/backups") return json(await listBackups());
      return json({ error: "Not found" }, 404);
    }
    if (req.method === "POST") {
      if (req.headers.get("x-requested-with") !== "lift-log") return json({ error: "Forbidden" }, 403);
      let body: any;
      try {
        body = JSON.parse((await req.text()) || "{}");
      } catch {
        throw new BadRequest("Invalid JSON");
      }
      if (pathname === "/api/append") return json(await append(body.rows));
      if (pathname === "/api/restore") return json(await restore(body.name));
      return json({ error: "Not found" }, 404);
    }
    return json({ error: "Not found" }, 404);
  } catch (error) {
    if (error instanceof BadRequest) return json({ error: error.message }, 400);
    console.error(error);
    return json({ error: "Something went wrong saving or loading the log. Please try again." }, 500);
  }
};

export const config: Config = { path: "/api/*" };
