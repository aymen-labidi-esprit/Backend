# Microservice Gestion d'évènements

## Installation

```bash
npm install
```

Assure-toi que MongoDB tourne en local sur `mongodb://localhost:27017/eventdb`  
(ou modifie `config/db.json` avec ton URL).

## Lancement

```bash
npm run dev   # avec nodemon
# ou
npm start     # node simple
```

Le serveur tourne sur `http://localhost:3000`.

## Prefixes API

- Routes évènements : `http://localhost:3000/event/...`
- Routes participations : `http://localhost:3000/participation/...`
