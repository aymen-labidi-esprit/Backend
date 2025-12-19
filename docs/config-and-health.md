# Configuration & Health Checks

Simple conventions to keep the services discoverable and healthy.

## Environment variables

- `DISCOVERY_URL`: base URL of the discovery service (default `http://localhost:4000`).
- `DISCOVERY_PORT`: port for the discovery service itself (default `4000`).
- `SERVICE_TTL_SECONDS`: time a service registration stays valid without heartbeat (default `60`).
- `SERVICE_PRUNE_INTERVAL_SECONDS`: how often discovery prunes stale services (default `10`).
- Per service: `PORT` (default `3000`), `SERVICE_NAME`, `SERVICE_VERSION`, `SERVICE_HOST` (default `http://localhost`), `SERVICE_HEARTBEAT_MS` (default `30000`), optional `SWAGGER_URL`.
- Gateway: `PORT` (default `5000`), `DISCOVERY_URL`, `SERVICE1_NAME`, `SERVICE2_NAME`.

## Health checks

- Every microservice exposes `GET /health` returning `{ status: "ok", service, version }`.
- Discovery exposes `GET /health` returning its status and number of known services.
- The gateway exposes `GET /health` for a basic readiness check.

## Registration & TTL

- Each service registers itself with discovery at startup and sends a heartbeat every `SERVICE_HEARTBEAT_MS` milliseconds.
- Discovery tracks `lastSeen`; if a service does not heartbeat within `SERVICE_TTL_SECONDS`, it is removed automatically on the next prune.

## Typical startup

```bash
# start discovery
DISCOVERY_PORT=4000 node service-discovery/server.js

# start a service (example: reservation)
PORT=3000 SERVICE_NAME=reservation-service SERVICE_VERSION=1.0.0 SERVICE_HOST=http://localhost DISCOVERY_URL=http://localhost:4000 node microservices/reservation/app.js

# start gateway
PORT=5000 DISCOVERY_URL=http://localhost:4000 node getway/gateway.js
```
