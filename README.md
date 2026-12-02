# Globetrotter — Regional Circuit Guide & Paperless QR Ticketing Platform
## Architecture, Modules & Deployment Setup

> Built for Andhra Pradesh (26 districts) and Telangana (33 districts). Bundles nearby destinations into multi-stop QR passes checked offline or online with HMAC-SHA256 turnstile signatures.

---

## 1. System Architecture Overview

```mermaid
graph TD
    Client["React + Vite Frontend PWA"] --> OfflineEngine["Offline 59-District Route Planner (offlineRouteEngine.js)"]
    Client --> Scanner["Staff Gate Scanner (HMAC-SHA256 Cryptographic Pass Verification)"]
    Client --> API["Spring Boot REST Backend Engine"]
    API --> CloudDB["Neon Postgres Cloud Database (59 Districts)"]
    API --> MasterAtlas["MASTER_59_DISTRICT_ATLAS.json"]
    API --> Security["JWT + Role-Based Access Control (Tourist / Staff / Admin)"]
```

---

## 2. Core Modules & Directory Map

| Directory | Operational Purpose | Key Artifacts |
| :--- | :--- | :--- |
| **`frontend/`** | React 19 + Vite single-page web app with sub-second paint, offline route corridor planner, staff scanner, and paperless QR passes. | `src/pages/`, `src/components/`, `src/utils/offlineRouteEngine.js` |
| **`backend/`** | Spring Boot 3 Java REST API powering authentication, circuit bookings, HMAC QR code signing, and gate turnstile verification. | `src/main/java/`, `pom.xml`, `data/globetrotter_dev.mv.db` |
| **`data_compiler/`** | Single source of truth data pipeline consolidating all 59 districts of AP & Telangana. | `MASTER_59_DISTRICT_ATLAS.json`, `consolidate_master_atlas.py` |
| **`frontend/public/images/`** | Verified 1-to-1 destination and district photography assets served by the PWA. | `candidates/` verified image library |
| **Root Workspace** | Architectural blueprints, security docs, free-tier hosting config, and atlas reference. | `render.yaml`, Architecture & Vault `.md` docs |

---

## 3. Technology Stack & Key Specifications

- **Frontend**: React 19, Vite, Tailwind CSS, Lucide React, Framer Motion, HTML5 Optical Camera QR Scanner (`jsQR`).
- **Backend**: Java 21, Spring Boot 4.1.1, Spring Security, JWT (HMAC-SHA256), Spring Data JPA, Neon Postgres (`pg` / `postgresql`) / H2 in-memory fallback.
- **Security & Edge Turnstile**: HMAC-SHA256 Pass Signatures (Web Crypto API & Java `QrCodeService`), Client-Side Anti-Passback Admission Cache, Zero-Dependency Browser Camera Decoding.
- **Master Destination Atlas**: Ground-truth dataset covering 646 destinations across 59 districts of Andhra Pradesh (26 districts, 312 places) and Telangana (33 districts, 334 places).
- **Direct UPI Checkout (`YouPI-PG` pattern)**: [`PaymentProcessingModal.jsx`](./frontend/src/components/PaymentProcessingModal.jsx) renders a zero-fee `upi://pay` QR and UTR entry when `VITE_UPI_VPA` is configured, or saves Pay-at-Gate / Free Entry passes directly.
- **Testing & Load Simulation**: Backend unit tests (`backend/mvnw test`), invariant suite ([`tests/verify_app_invariants.mjs`](./tests/verify_app_invariants.mjs)), and staged Grafana `k6` load test ([`tests/load/k6_smoke.js`](./tests/load/k6_smoke.js)).

---

## 4. Quick Start & Execution

### Running the Backend
```bash
cd backend
./mvnw spring-boot:run
```

### Running the Frontend
```bash
cd frontend
npm run dev
```

---

## 5. Zero-Cost Neon & Render Cloud Stack

Services provisioned in [`neon.ts`](./neon.ts) and verified on branch `production` (`br-proud-brook-biibmy7m`):
1. **Neon Postgres (`neondb`)**: Initial DDL and 648 places + 8 circuits + `corridor_live_checkins` seeded via unpooled `DATABASE_URL_UNPOOLED`; runtime traffic in Spring Boot ([`NeonEnvironmentPostProcessor.java`](./backend/src/main/java/com/globetrotter/gateway/config/NeonEnvironmentPostProcessor.java), [`entrypoint.sh`](./backend/entrypoint.sh)) and Neon Functions ([`functions/api.ts`](./functions/api.ts)) uses pooled `DATABASE_URL` (`pg.Pool` + `attachDatabasePool` from `@neon/functions`).
2. **Neon Auth**: Enabled on branch with trusted origins (`http://localhost:5173`, `http://localhost:4173`, `https://globetrotter-gateway.pages.dev`). Browser clients use `@neon/auth` (`BetterAuthReactAdapter`), and `functions/api.ts` verifies Bearer JWTs via `jose` against `NEON_AUTH_JWKS_URL`.
3. **Neon Functions**: [`hello.ts`](./hello.ts) (`hello`) and Hono API [`functions/api.ts`](./functions/api.ts) (`api`) deployed to Node 24 serverless functions.
4. **Neon Realtime**: Enabled in `neon.ts` under `preview.realtime`. `functions/api.ts` seals live queries with `@neon/realtime/server` (`createRealtime` + `rawSql`, keeping `NEON_REALTIME_SECRET` strictly server-side) and writes return `pg_current_xact_id()::text` so [`CorridorLivePulseStrip.jsx`](./frontend/src/components/CorridorLivePulseStrip.jsx) confirms updates with `awaitTxId`.
5. **Neon AI Gateway**: Wired to `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` on `/api/ai/models` and `/api/ai/chat` (69 catalog models listed; inference requires prepaid Neon AI Gateway billing credits on the account).
6. **Edge Proxy & Containers**: [`render.yaml`](./render.yaml) and [`backend/Dockerfile`](./backend/Dockerfile) run the Spring Boot API on Render free tier (`PORT=8085`), and [`frontend/public/_worker.js`](./frontend/public/_worker.js) forwards `/api/*` while permitting `https://*.neon.tech` and `wss://*.neon.tech` in CSP.

### Local Build & Verification
```bash
npm run build        # Typechecks neon.ts + functions/*.ts and builds frontend/dist
```

### Credits & References
- [Neon Serverless Platform](https://neon.com/docs) (`@neon/config`, `@neon/env`, `@neon/functions`, `@neon/auth`, `@neon/realtime`, `@neon/realtime-react`)
- [YouPI-PG](https://github.com/youpi-pg/YouPI-PG) by Gaurav / Zenuxs (Zero-fee direct UPI QR & bank-alert payment pattern)
- [UNSLOP](https://heydamir.design/unslop) by Damir Sokolovsky (`@heydamir`, CC-BY-4.0)
- [Grafana k6](https://k6.io/open-source/) (Open-source HTTP load testing)
- [Ponytail](https://github.com/DietrichGebert/ponytail) ([ponytail.dev](https://ponytail.dev)) by Dietrich Gebert (MIT)
- [Hono Web Framework](https://hono.dev), [jose JWS/JWKS](https://github.com/panva/jose), and [node-postgres (`pg`)](https://node-postgres.com)
- [Spring Boot](https://spring.io/projects/spring-boot), [Vite](https://vite.dev), and [React](https://react.dev)
- **Active AI Providers**: Groq Llama (`GROQ_API_KEY`) synced on Render alongside Gemini & OpenRouter fallbacks; NVIDIA NIM (`AiModelRouterService`) expects an `nvapi-` API key and remains inactive without one.
