# Backend Dec — Plateforme Microservices (ScootLibre)

Stack microservices Node.js pour une application de location de trottinettes électriques, avec :

- **Service Discovery** (Socket.io + enregistrement REST, health + notifications)
- **API Gateway** (reverse-proxy dynamique : `/service/{service-name}/*`)
- **Entrypoint Dashboard** (Express + UI React de monitoring)
- **MongoDB** (une instance, plusieurs bases)
- **Microservices métier** : `user`, `trotinette`, `reservation`, `maintenance`, `events`, `warehouse`

## Architecture (vue d’ensemble)

```
Navigateur / Client
  ├─ Dashboard (Entrypoint)  :5050
  └─ Gateway                 :3000 ──► Microservices :3001–3006 ──► MongoDB :27017
                      │
                      └──────────────► Service Discovery :4000
```

## Services & ports

| Composant | Port | Rôle |
|---|---:|---|
| Entrypoint Dashboard | `5050` | Dashboard React + API de monitoring |
| Service Discovery | `4000` | Registre + heartbeats + API notifications |
| API Gateway | `3000` | Point d’entrée unique + proxy |
| User Service | `3001` | Auth, utilisateurs, messagerie, admin |
| Trotinette Service | `3002` | Trottinettes + modèles |
| Reservation Service | `3003` | Réservations + planning + stats |
| Maintenance Service | `3004` | Maintenance + matériel |
| Events Service | `3005` | Événements + participations |
| Warehouse Service | `3006` | Boutiques + entrepôts + rapports |
| MongoDB | `27017` | Stockage (plusieurs DB) |

## Démarrage rapide (Docker Compose — recommandé)

Pré-requis : Docker + Docker Compose

```bash
docker compose up --build
```

Puis ouvrir :

- Dashboard : `http://localhost:5050`
- Health Gateway : `http://localhost:3000/health`
- Liste des services (Gateway) : `http://localhost:3000/services`

## Appeler les APIs (via la gateway)

Tous les microservices sont accessibles via :

```
http://localhost:3000/service/{service-name}/{endpoint}
```

Exemples :

```bash
curl http://localhost:3000/service/user-service/health
curl http://localhost:3000/service/warehouse-service/api/boutiques
```

Swagger (quand disponible) via la gateway :

- `http://localhost:3000/service/user-service/docs/`
- `http://localhost:3000/service/trotinette-service/docs/`
- `http://localhost:3000/service/reservation-service/docs/`
- `http://localhost:3000/service/maintenance-service/docs/`
- `http://localhost:3000/service/events-service/docs/`
- `http://localhost:3000/service/warehouse-service/docs/`

## Configuration

Docker Compose câble déjà l’ensemble via les variables d’environnement dans `docker-compose.yml`.

Variables communes utilisées par les services :

- `PORT` : port du service
- `MONGO_URI` : chaîne de connexion Mongo
- `DISCOVERY_URL` : URL du discovery (Docker : `http://service-discovery:4000`)
- `GATEWAY_URL` : URL de la gateway (Docker : `http://gateway:3000`)
- `SERVICE_HOST` : host utilisé lors de l’enregistrement (Docker : `http://{service-name}`)
- `SERVICE_VERSION`, `SERVICE_HEARTBEAT_MS`

## Tests

- User service : `cd microservices/user && npm test`
- Connectivité gateway (Docker) : `./test-gateway-connections.sh`

## Dépannage

- **URLs navigateur** : utilisez `localhost` (pas `gateway`) — voir `GATEWAY-URL-REFERENCE.md`.
- **Préfixe `/api/` manquant** : beaucoup de routes sont montées sous `/api/*` — voir `API-ENDPOINTS-REFERENCE.md`.
- **React build introuvable** (dashboard) : lancez `./setup-react-dashboard.sh` ou `cd entrypoint/client && npm run build`.
- **Erreurs MongoDB** : voir `MONGODB-SETUP.md`.

## Documentation

- `QUICK-START.md` (workflow dashboard)
- `GATEWAY-ARCHITECTURE.md` (diagrammes réseau + routage)
- `API-ENDPOINTS-REFERENCE.md` (endpoints + exemples curl)
- `docs/config-and-health.md` (conventions + health checks)

## Note sécurité (avant publication sur GitHub)

Ce workspace contient actuellement des fichiers `.env` avec des identifiants/secrets. **Ne poussez jamais de vraies clés dans un repo public** :

- Ajoutez les `.env` dans `.gitignore`
- Remplacez les secrets committés par des placeholders (utilisez un `.env.example`)
- Faites une rotation des clés qui auraient été exposées
