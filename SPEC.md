# AI Specification

## Purpose
Guide future contributors and AI assistants so changes stay aligned with this school project setup. Keep edits focused on Express routes, Mongoose models, and minimal dependencies, without reworking architecture.

## Stack Summary
- **Server:** Express 5 via `app.js`, single entrypoint which registers routers and listens on port 3000.
- **DB:** Mongoose 8 connecting via `config/db.json`. Interactions happen through model classes and controllers in `models/` and `controller/`.
- **Validation:** `yup` schemas are used in middleware to sanitize user payloads.

## Project Layout
- `app.js`: bootstraps Express, connects to MongoDB, wires routers.
- `config/`: contains configuration JSON (e.g., `db.json`) and any helpers.
- `routes/`: Express routers for `/test`, `/user`, etc.
- `middleware/`: validation/auth middleware invoked by routers.
- `models/`: Mongoose models and business logic.
- `controller/`: modular functions that the routers call.
- `config/swagger.json`: définition Swagger en français qui expose tous les endpoints et détaille les champs des modèles.
- `utils/`: fonctions de sécurité (hachage SHA-256, génération de jetons JWT et codes de réinitialisation).
- `/docs` (route Express) : interface Swagger UI francophone chargée de `config/swagger.json`.
- `tests/`: scénarios Node Test vérifiant le hachage et les codes de réinitialisation.
- `/user/admin/tableau-de-bord`: fournit les statistiques et la table paginée complète (`page`, `taille` <= 50) afin d'alimenter la grille côté admin.

## Architecture des collections
- **User** (`models/user.js`): `username` (String), `email` unique (String), `cin` (Number), `password` (String haché), `role` (String avec `utilisateur` par défaut ou `admin` pour le tableau de bord), `resetCode` (String pour l'oubli de mot de passe), `createdAt` / `updatedAt` (timestamps Mongoose). Toute donnée envoyée vers un client doit exclure `password` et `resetCode`.
- **JWT**: jeton contenant `id` + `role`, signé avec `JWT_SECRET` (variable d'environnement ou valeur de secours définie dans `utils/securite.js`). Les jetons invalidés lors d'une déconnexion sont mémorisés dans `middleware/auth.js`.
- **Codes de réinitialisation**: générés à 6 chiffres via `utils/securite.js` et stockés dans `resetCode` jusqu'à utilisation.

## Coding Guidelines for AI
1. Follow the existing CommonJS pattern (`require/module.exports`), no ESM.
2. Keep architecture flat: do not introduce sub-frameworks or layers beyond controllers/middleware/models.
3. Prefer simple, synchronous-looking control flow (Promise chains or `async/await` where expressive) and log clear errors.
4. When touching files, document reasons briefly in code comments only when behavior is non-obvious.
5. Do not add new dependencies or dev tooling unless explicitly requested.

## Testing & Runtime
- Run `npm start` to launch the server; `npm run dev` if nodemon is needed.
- `npm test` exécute les scénarios Node Test sur `utils/securite.js` (hachage + codes). Compléter par des vérifications manuelles des routes `/user`.

## AI-Specific Requests
- Always ask before diverging from this structure or refactoring broad sections.
- Preserve any in-progress user changes; do not revert or overwrite existing work.
- When documenting work, mention the schema/field layout for each model or collection touched.
