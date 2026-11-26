import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { createApp } from "../netlify/lib/app";
import { createFormBeamDb, type FormBeamDb, type QueryablePool } from "../netlify/lib/db";
import { createMemoryBlobStorage } from "../netlify/lib/storage";

let appPromise: Promise<ReturnType<typeof createApp>> | null = null;

async function initDb(): Promise<FormBeamDb> {
  const dbUrl = process.env.DATABASE_URL?.trim() || process.env.NETLIFY_DATABASE_URL?.trim();
  if (dbUrl) {
    const pool = new Pool({ connectionString: dbUrl });
    return createFormBeamDb(pool as unknown as QueryablePool);
  }

  const pglite = new PGlite();
  const migrationSql = readFileSync(
    resolve(process.cwd(), "netlify/database/migrations/20261111153000_init.sql"),
    "utf8",
  );
  await pglite.exec(migrationSql);

  const adapter: QueryablePool = {
    async query(text: string, values?: unknown[]) {
      const res = await pglite.query(text, values);
      return { rows: res.rows as Record<string, unknown>[] };
    },
  };
  return createFormBeamDb(adapter);
}

function getApp() {
  if (!appPromise) {
    appPromise = initDb().then((db) =>
      createApp({
        db,
        blobs: createMemoryBlobStorage(),
        getEnv: (k) => process.env[k],
      }),
    );
  }
  return appPromise;
}

async function dispatch(req: Request): Promise<Response> {
  const app = await getApp();
  const url = new URL(req.url);
  const rewrittenPath = url.searchParams.get("__path");
  if (
    rewrittenPath &&
    (url.pathname === "/api/index" || url.pathname === "/api/vercel" || url.pathname === "/api")
  ) {
    url.pathname = rewrittenPath.startsWith("/") ? rewrittenPath : `/${rewrittenPath}`;
    url.searchParams.delete("__path");
    const forwarded = new Request(url.toString(), {
      method: req.method,
      headers: req.headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : req.body,
      // @ts-expect-error Node 24 duplex streaming option when body is a stream
      duplex: "half",
    });
    return app.fetch(forwarded);
  }
  return app.fetch(req);
}

export async function GET(req: Request): Promise<Response> {
  return dispatch(req);
}

export async function POST(req: Request): Promise<Response> {
  return dispatch(req);
}

export async function PATCH(req: Request): Promise<Response> {
  return dispatch(req);
}

export async function PUT(req: Request): Promise<Response> {
  return dispatch(req);
}

export async function DELETE(req: Request): Promise<Response> {
  return dispatch(req);
}

export async function OPTIONS(req: Request): Promise<Response> {
  return dispatch(req);
}
