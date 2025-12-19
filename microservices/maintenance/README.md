# Microservice Maintenance & Matériel (Node / Express / MongoDB)

Ce projet contient un microservice backend avec deux entités :

- **Materiel**
- **Maintenance**

Architecture inspirée du CRUD donné par votre professeur.

## 1. Prérequis

- Node.js installé (version 16+ recommandée)
- MongoDB installé et lancé en local sur `mongodb://127.0.0.1:27017`
- Postman ou un autre client HTTP pour tester l'API

## 2. Installation

Dans un terminal :

```bash
cd maintenance-materiel-ms
npm install
```

## 3. Configuration de la base de données

Le fichier `config/db.json` contient l'URL de connexion :

```json
{
  "url": "mongodb://127.0.0.1:27017/trottinette"
}
```

Modifiez-la si besoin.

## 4. Lancer le projet

### Mode normal

```bash
npm start
```

### Mode développement (avec nodemon si installé)

```bash
npm run dev
```

Le serveur écoute par défaut sur `http://localhost:3000`.

## 5. Endpoints disponibles

### Materiel

- `POST /materiel/addmateriel`  
  Body JSON exemple :

  ```json
  {
    "nom": "Batterie 36V",
    "type": "electronique",
    "etat": "fonctionnel",
    "quantite": 5,
    "prix": 250
  }
  ```

- `GET /materiel/show`  
  Récupère tous les matériels.

- `GET /materiel/showbyid/:id`  
  Récupère un matériel par son id.

- `PUT /materiel/update/:id`  
  Met à jour un matériel.

- `DELETE /materiel/delete/:id`  
  Supprime un matériel.

### Maintenance

- `POST /maintenance/addmaintenance`  
  Body JSON exemple :

  ```json
  {
    "materielId": "ID_DU_MATERIEL",
    "trottinetteId": "64f0c3e8b2f1a4c123456789",
    "description": "Remplacement batterie",
    "niveauPriorite": "critique",
    "technicien": "tech01"
  }
  ```

- `GET /maintenance/show`  
  Récupère toutes les maintenances.

- `GET /maintenance/showbyid/:id`  
  Récupère une maintenance par id.

- `PUT /maintenance/update/:id`  
  Met à jour une maintenance.

- `DELETE /maintenance/delete/:id`  
  Supprime une maintenance.

## 6. Notes

- La validation des données est faite avec **yup** (fichiers dans `middl/`).
- Le modèle `Maintenance` référence le modèle `Materiel` via `materielId`.

