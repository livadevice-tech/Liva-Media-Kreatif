# Liva Studio Backend (`services/backend`)

> **Status:** Blueprint & MySQL Schema Ready (Phase 11 Implementation)

## Planned Stack
- **Runtime:** Node.js 20+ (TypeScript)
- **HTTP & Realtime:** Fastify + WebSocket (`@fastify/websocket`)
- **Database:** MySQL 8.0 (`schema/001_initial_schema.sql` — 19 normalized tables)
- **Security:** AES-256-GCM envelope encryption for `oauth_tokens` and `stream_profiles.stream_key_encrypted`. Zero marketplace password storage.

## Planned API Surface
- `POST /api/v1/auth/login` — Operator / Agency JWT login
- `GET/POST /api/v1/brands/:brandId/scenes` — Cloud sync for scenes & presets
- `POST /api/v1/accounts/shopee/authorize` — Official Shopee OAuth redirect
- `POST /api/v1/accounts/tiktok/authorize` — Official TikTok Login Kit OAuth 2.0 redirect
- `WS /ws/v1/sessions/:sessionId` — Authorized live chat & telemetry stream
