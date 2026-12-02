import { Hono } from "hono";
import { cors } from "hono/cors";
import { attachDatabasePool } from "@neon/functions";
import { createRealtime, rawSql } from "@neon/realtime/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { Pool } from "pg";

interface CorridorLiveCheckin {
  id: string;
  place_name: string;
  district: string;
  state: string;
  status: string;
  visitor_note: string;
  actor_name: string;
  verified_auth: boolean;
  created_at: Date | string;
}

const DEFAULT_ALLOWED_ORIGINS = new Set<string>([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://localhost:8085",
  "https://globetrotter-gateway.pages.dev",
]);

function getAllowedOrigins(): Set<string> {
  const extra = (process.env.NEON_ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

function normalizePostgresUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.endsWith(".neon.tech") && parsed.searchParams.get("sslmode") === "require") {
      parsed.searchParams.set("sslmode", "verify-full");
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

let sharedPool: Pool | null = null;
function initPool(): Pool | null {
  const conn = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!conn) return null;
  const pool = new Pool({
    connectionString: normalizePostgresUrl(conn),
    max: 5,
  });
  attachDatabasePool(pool);
  return pool;
}
sharedPool = initPool();

function getPool(): Pool {
  if (!sharedPool) {
    sharedPool = initPool();
  }
  if (!sharedPool) {
    throw new Error("DATABASE_URL environment variable is not configured");
  }
  return sharedPool;
}

let cachedJwksUrl = "";
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(): ReturnType<typeof createRemoteJWKSet> {
  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  if (!jwksUrl) {
    throw new Error("NEON_AUTH_JWKS_URL environment variable is not configured");
  }
  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
    cachedJwksUrl = jwksUrl;
  }
  return cachedJwks;
}

function getAllowedIssuers(): string[] | undefined {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  if (!baseUrl) return undefined;
  const u = new URL(baseUrl);
  const cleanHref = u.href.replace(/\/$/, "");
  return Array.from(new Set([u.origin, cleanHref]));
}

async function verifyBearerToken(authHeader: string | undefined) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return null;
  }
  const jwks = getJwks();
  const issuers = getAllowedIssuers();
  const { payload } = await jwtVerify(
    token,
    jwks,
    issuers ? { issuer: issuers } : undefined,
  );
  return payload;
}

let cachedRealtimeSecret = "";
let cachedRealtime: ReturnType<typeof createRealtime> | null = null;

function getRealtimeServer() {
  const secret = process.env.NEON_REALTIME_SECRET;
  if (!secret) {
    throw new Error("NEON_REALTIME_SECRET environment variable is not configured");
  }
  if (!cachedRealtime || cachedRealtimeSecret !== secret) {
    cachedRealtime = createRealtime({
      secret,
      db: process.env.NEON_REALTIME_DB || "neondb",
    });
    cachedRealtimeSecret = secret;
  }
  return cachedRealtime;
}

const app = new Hono();

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return "http://localhost:5173";
      const allowed = getAllowedOrigins();
      if (allowed.has(origin) || origin.endsWith(".globetrotter-gateway.pages.dev")) {
        return origin;
      }
      return undefined;
    },
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  }),
);

async function handleHealth() {
  const pool = getPool();
  const dbRes = await pool.query(
    `SELECT NOW() AS db_time,
            current_database() AS database_name,
            version() AS pg_version`,
  );

  let placesCount = 0;
  let circuitsCount = 0;
  let checkinsCount = 0;

  try {
    const counts = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'places') AS has_places,
        (SELECT COUNT(*)::int FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'circuits') AS has_circuits,
        (SELECT COUNT(*)::int FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'corridor_live_checkins') AS has_checkins
    `);
    const flags = counts.rows[0];
    if (flags.has_places > 0) {
      placesCount = (await pool.query(`SELECT COUNT(*)::int AS c FROM public.places`)).rows[0].c;
    }
    if (flags.has_circuits > 0) {
      circuitsCount = (await pool.query(`SELECT COUNT(*)::int AS c FROM public.circuits`)).rows[0].c;
    }
    if (flags.has_checkins > 0) {
      checkinsCount = (await pool.query(`SELECT COUNT(*)::int AS c FROM public.corridor_live_checkins`)).rows[0].c;
    }
  } catch {
    // Counts remain zero if schema bootstrap hasn't created legacy tables yet.
  }

  return {
    ok: true,
    service: "globetrotter-neon-api",
    branch: process.env.NEON_BRANCH || null,
    branchId: process.env.NEON_BRANCH_ID || null,
    postgres: {
      connected: true,
      database: dbRes.rows[0].database_name,
      dbTime: dbRes.rows[0].db_time,
      placesCount,
      circuitsCount,
      liveCheckinsCount: checkinsCount,
    },
    auth: {
      configured: Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_JWKS_URL),
    },
    realtime: {
      configured: Boolean(process.env.NEON_REALTIME_SECRET && process.env.NEON_REALTIME_URL),
      wsUrl: process.env.NEON_REALTIME_URL || null,
    },
    aiGateway: {
      configured: Boolean(process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN),
      baseUrl: process.env.NEON_AI_GATEWAY_BASE_URL || null,
    },
  };
}

app.get("/", async (c) => c.json(await handleHealth()));
app.get("/health", async (c) => c.json(await handleHealth()));
app.get("/api/health", async (c) => c.json(await handleHealth()));

app.get("/api/places", async (c) => {
  const pool = getPool();
  const state = (c.req.query("state") || "").trim();
  const district = (c.req.query("district") || "").trim();
  const search = (c.req.query("q") || "").trim();
  const rawLimit = Number.parseInt(c.req.query("limit") || "24", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 24;

  const params: Array<string | number> = [];
  const clauses: string[] = ["COALESCE(active, true) = true"];

  if (state && state.toLowerCase() !== "all") {
    params.push(state);
    clauses.push(`LOWER(state) = LOWER($${params.length})`);
  }
  if (district) {
    params.push(district);
    clauses.push(`LOWER(district) = LOWER($${params.length})`);
  }
  if (search) {
    params.push(`%${search}%`);
    clauses.push(`(name ILIKE $${params.length} OR district ILIKE $${params.length} OR category ILIKE $${params.length})`);
  }

  params.push(limit);
  const sql = `
    SELECT id, name, slug, category, state, district, city, latitude, longitude,
           opening_time, closing_time, individual_price, total_estimated_cost, average_rating, image_url
    FROM public.places
    WHERE ${clauses.join(" AND ")}
    ORDER BY COALESCE(average_rating, 0) DESC, id ASC
    LIMIT $${params.length}
  `;

  const res = await pool.query(sql, params);
  return c.json({ ok: true, count: res.rowCount, places: res.rows });
});

app.get("/api/circuits", async (c) => {
  const pool = getPool();
  const state = (c.req.query("state") || "").trim();
  const params: string[] = [];
  let where = "WHERE COALESCE(active, true) = true";
  if (state && state.toLowerCase() !== "all") {
    params.push(state);
    where += ` AND LOWER(state) = LOWER($1)`;
  }
  const res = await pool.query(
    `SELECT id, title, slug, state, region, tag, summary, base_price, discounted_circuit_price, validity_days, banner_image, featured
     FROM public.circuits
     ${where}
     ORDER BY COALESCE(featured, false) DESC, id ASC`,
    params,
  );
  return c.json({ ok: true, count: res.rowCount, circuits: res.rows });
});

app.get("/api/auth/session", async (c) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return c.json({ ok: false, authenticated: false, error: "Missing Bearer token" }, 401);
  }
  try {
    const claims = await verifyBearerToken(authHeader);
    if (!claims) {
      return c.json({ ok: false, authenticated: false, error: "Invalid Bearer token" }, 401);
    }
    return c.json({
      ok: true,
      authenticated: true,
      user: {
        sub: claims.sub || null,
        email: typeof claims.email === "string" ? claims.email : null,
        name: typeof claims.name === "string" ? claims.name : null,
        role: typeof claims.role === "string" ? claims.role : "authenticated",
      },
      issuer: claims.iss || null,
      expiresAt: claims.exp || null,
    });
  } catch (err) {
    return c.json(
      {
        ok: false,
        authenticated: false,
        error: err instanceof Error ? err.message : "Token verification failed",
      },
      401,
    );
  }
});

app.get("/api/realtime/live", async (c) => {
  const pool = getPool();
  const realtime = getRealtimeServer();
  const stateFilter = (c.req.query("state") || "All").trim();

  const useStateFilter = Boolean(stateFilter && stateFilter.toLowerCase() !== "all");
  const liveQuery = useStateFilter
    ? rawSql<CorridorLiveCheckin>(
        `SELECT id, place_name, district, state, status, visitor_note, actor_name, verified_auth, created_at
         FROM public.corridor_live_checkins
         WHERE state = $1
         ORDER BY created_at DESC, id DESC`,
        [stateFilter],
      )
    : rawSql<CorridorLiveCheckin>(
        `SELECT id, place_name, district, state, status, visitor_note, actor_name, verified_auth, created_at
         FROM public.corridor_live_checkins
         ORDER BY created_at DESC, id DESC`,
      );

  const sealed = await realtime.seal({ query: liveQuery });
  const initialRes = useStateFilter
    ? await pool.query<CorridorLiveCheckin>(
        `SELECT id, place_name, district, state, status, visitor_note, actor_name, verified_auth, created_at
         FROM public.corridor_live_checkins
         WHERE state = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 25`,
        [stateFilter],
      )
    : await pool.query<CorridorLiveCheckin>(
        `SELECT id, place_name, district, state, status, visitor_note, actor_name, verified_auth, created_at
         FROM public.corridor_live_checkins
         ORDER BY created_at DESC, id DESC
         LIMIT 25`,
      );

  return c.json({
    ok: true,
    wsUrl: process.env.NEON_REALTIME_URL || null,
    sealed,
    initialRows: initialRes.rows,
  });
});

app.post("/api/realtime/checkin", async (c) => {
  const pool = getPool();
  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ ok: false, error: "Invalid JSON body" }, 400);
  }

  const placeName = String(body.placeName || "").trim().slice(0, 120);
  const district = String(body.district || "").trim().slice(0, 120);
  const state = String(body.state || "").trim().slice(0, 80);
  const statusRaw = String(body.status || "OPEN").trim().toUpperCase();
  const status = ["OPEN", "MODERATE", "CROWDED", "ALERT"].includes(statusRaw) ? statusRaw : "OPEN";
  const visitorNote = String(body.visitorNote || "").trim().slice(0, 280);

  if (!placeName || !district || !state || !visitorNote) {
    return c.json(
      { ok: false, error: "placeName, district, state, and visitorNote are required" },
      400,
    );
  }

  let verifiedAuth = false;
  let actorName = String(body.actorName || "Explorer").trim().slice(0, 60) || "Explorer";
  try {
    const claims = await verifyBearerToken(c.req.header("Authorization"));
    if (claims) {
      verifiedAuth = true;
      const claimName = typeof claims.name === "string" && claims.name.trim()
        ? claims.name.trim()
        : typeof claims.email === "string"
          ? claims.email.split("@")[0]
          : actorName;
      actorName = claimName.slice(0, 60);
    }
  } catch {
    return c.json({ ok: false, error: "Invalid Authorization token" }, 401);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const insertRes = await client.query<CorridorLiveCheckin>(
      `INSERT INTO public.corridor_live_checkins
         (place_name, district, state, status, visitor_note, actor_name, verified_auth)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, place_name, district, state, status, visitor_note, actor_name, verified_auth, created_at`,
      [placeName, district, state, status, visitorNote, actorName, verifiedAuth],
    );
    const txRes = await client.query<{ txid: string }>(
      `SELECT pg_current_xact_id()::text AS txid`,
    );
    await client.query("COMMIT");

    return c.json(
      {
        ok: true,
        row: insertRes.rows[0],
        txid: txRes.rows[0].txid,
      },
      201,
    );
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    return c.json(
      { ok: false, error: err instanceof Error ? err.message : "Database insert failed" },
      500,
    );
  } finally {
    client.release();
  }
});

app.get("/api/ai/models", async (c) => {
  const baseUrl = (process.env.NEON_AI_GATEWAY_BASE_URL || "").replace(/\/$/, "");
  const token = process.env.NEON_AI_GATEWAY_TOKEN || "";
  if (!baseUrl || !token) {
    return c.json({ ok: false, error: "Neon AI Gateway is not configured" }, 503);
  }

  const res = await fetch(`${baseUrl}/v1/models`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = (await res.json().catch(() => ({}))) as {
    data?: Array<{
      id: string;
      enabled?: boolean;
      unavailable_reason?: string;
      owned_by?: string;
    }>;
  };
  const models = Array.isArray(payload.data) ? payload.data : [];
  const enabledModels = models.filter((m) => m.enabled === true);
  const reasons = Array.from(
    new Set(models.map((m) => m.unavailable_reason).filter((r): r is string => Boolean(r))),
  );

  return c.json(
    {
      ok: res.ok,
      gatewayStatus: res.status,
      total: models.length,
      enabledCount: enabledModels.length,
      enabledModels: enabledModels.map((m) => ({ id: m.id, owned_by: m.owned_by })),
      unavailableReasons: reasons,
      sampleCatalog: models.slice(0, 8).map((m) => ({
        id: m.id,
        enabled: Boolean(m.enabled),
        unavailable_reason: m.unavailable_reason || null,
      })),
    },
    res.ok ? 200 : 502,
  );
});

app.post("/api/ai/chat", async (c) => {
  const baseUrl = (process.env.NEON_AI_GATEWAY_BASE_URL || "").replace(/\/$/, "");
  const token = process.env.NEON_AI_GATEWAY_TOKEN || "";
  if (!baseUrl || !token) {
    return c.json({ ok: false, error: "Neon AI Gateway is not configured" }, 503);
  }

  let body: { prompt?: string; model?: string; system?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ ok: false, error: "Invalid JSON body" }, 400);
  }

  const prompt = String(body.prompt || "").trim();
  if (!prompt) {
    return c.json({ ok: false, error: "prompt is required" }, 400);
  }

  const model = String(body.model || "openai/gpt-4o-mini").trim();
  const system = String(
    body.system ||
      "You are the Globetrotter Gateway assistant for Andhra Pradesh and Telangana heritage circuits. Answer concisely.",
  ).trim();

  const res = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
      max_tokens: 300,
      temperature: 0.3,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    return c.json(
      {
        ok: false,
        gatewayStatus: res.status,
        model,
        gatewayError: data,
      },
      res.status >= 400 && res.status < 600 ? (res.status as 403) : 502,
    );
  }

  const choices = Array.isArray(data.choices) ? data.choices : [];
  const firstChoice = choices[0] as { message?: { content?: string } } | undefined;
  return c.json({
    ok: true,
    gatewayStatus: res.status,
    model: (data.model as string) || model,
    reply: firstChoice?.message?.content || "",
    usage: data.usage || null,
  });
});

app.onError((err, c) => {
  return c.json(
    {
      ok: false,
      error: err instanceof Error ? err.message : "Internal server error",
    },
    500,
  );
});

export default app;
