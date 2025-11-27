# Backend Specification – Express App (Users, Messaging, Trottinettes, Avis)

## 1. Goal & Scope

Backend for a French trottinette location application with:

* **User management & authentication**
* **Trottinette & location management**
* **Real-time messaging between users**
* **Real-time messaging between users**
* **Avis (reviews/ratings) between users**
* **Full French Localization (Backend messages & Database)**

The backend is built in **Node.js + Express**, uses **MongoDB** with **Mongoose**, **Yup** for validation, **JWT** for auth, **Socket.io** for real-time chat, and **Swagger** for API documentation.

The existing folder structure MUST be kept:

```text
├── SPEC.md
├── app.js
├── config
│   ├── db.json
│   └── swagger.json
├── controller
│   └── userController.js
├── frontend
│   ...
├── middleware
│   ├── auth.js
│   └── validateuserone.js
├── models
│   ├── message.js
│   ├── location.js
│   ├── trottinette.js
│   ├── user voiture.js
│   └── user.js
├── routes
│   ├── location.js
│   ├── trottinette.js
│   ├── test.js
│   └── userRoutes.js
├── tests
│   └── securite.test.js
└── utils
    └── securite.js
```

Additional controllers/models/routes may be added in the same style (e.g. `avisController.js`, `avis.js`, `avisRoutes.js`) but the structure stays the same.

---

## 2. Technology & Dependencies

* **Runtime / Framework**

  * Node.js
  * Express.js (REST API server)
* **Database**

  * MongoDB
  * Mongoose (ODM)
* **Auth & Security**

  * JWT for stateless authentication
  * In-memory blacklist for invalidated tokens (logout)
  * bcrypt (or similar) for password hashing
  * Helmet, CORS, basic rate limiting (login & critical routes)
* **Validation**

  * Yup schemas
  * Custom validation middleware (e.g. `validateuserone.js` for users, separate validator for avis, etc.)
* **Real Time**

  * Socket.io (WebSocket abstraction) integrated in `app.js`
* **Docs & Testing**

  * Swagger (OpenAPI) for documenting routes (`config/swagger.json`)
  * Jest (or similar) for tests in `tests/`
  * `utils/securite.js` used for reusable security helpers

---

## 3. High-Level Architecture

### 3.1. app.js

* Initialize Express app
* Connect to MongoDB using connection string from `config/db.json` or environment variables
* Global middlewares:

  * `express.json()` for JSON body parsing
  * CORS
  * Helmet
  * Request logging (simple logging or dedicated logger)
* Swagger setup:

  * Serve Swagger UI on `/docs` using `swagger.json`
* Routes registration:

  * `/user` → `routes/userRoutes.js`
  * `/trottinette` → `routes/trottinette.js`
  * `/location` → `routes/location.js`
  * `/messages` → `routes/messageRoutes.js` (to be added)
  * `/avis` → `routes/avisRoutes.js` (to be added)
  * `/test` → `routes/test.js`
* Socket.io setup:

  * Attach Socket.io server to HTTP server instance
  * Register connection handler for real-time chat events
* Error handling:

  * Global error handler (catch unhandled errors, respond with unified JSON structure)

### 3.2. Controllers

Each controller file handles business logic for a domain:

* `userController.js` – authentication, user CRUD, profile, admin dashboard, password reset
* `trottinetteController.js` (inside `routes/trottinette.js` or separate) – operations on trottinettes
* `locationController.js` – locations (start/end location, list locations, etc.)
* `messageController.js` – REST endpoints for messages/history
* `avisController.js` – create/list/review moderation logic

Controllers use Mongoose models and validation middleware; they **do not** talk directly to Express except via `req` / `res`.

### 3.3. Middleware

* `middleware/auth.js`:

  * Verifies JWT from `Authorization: Bearer <token>`
  * Checks if token is in a blacklist (invalidated on logout)
  * Attaches decoded user info into `req.utilisateur`
  * Exposes helper `exigerRole(role)` to protect routes (e.g. admin-only)
* `middleware/validateuserone.js`:

  * Uses Yup schema to validate user registration/update payload
  * On success, passes to next handler
  * On failure, responds with 400 and validation errors
* Additional validation middlewares:

  * For avis creation/update
  * For locations (dates, trottinette IDs, etc.) if needed

### 3.4. Models

All models live under `models/` and use Mongoose.

* `user.js` – core user model
* `user voiture.js` – possibly another type of user (driver/owner); if used, specify its role/usage
* `trottinette.js` – trottinette entity
* `location.js` – location entity (booking / ongoing location)
* `message.js` – message entity (used by messaging & Socket.io)
* `avis.js` – review entity (new; for avis)

---

## 4. Data Models (Conceptual)

### 4.1. User

Collection: `users`

Fields (conceptual, not code):

* `id` (ObjectId)
* `email` (string, unique, required)
* `username` (string, unique, required)
* `passwordHash` (string, required)
* `firstName` (string)
* `lastName` (string)
* `role` (string enum: `"user"`, `"admin"`)
* `isEmailVerified` (boolean, default false)
* `verificationToken` (string)
* `verificationTokenExpires` (Date)
* `resetPasswordToken` (string)
* `resetPasswordExpires` (Date)
* `status` (string enum: `"ACTIVE"`, `"PENDING"`, `"LOCKED"`, `"DELETED"`, `"SUSPENDED"`)
* `language` (string, e.g. `"fr"` or `"en"`)
* `createdAt` (Date)
* `updatedAt` (Date)

Business rules:

* Email is unique and must be valid format.
* Password is hashed using a secure algorithm (not stored in plain text).
* Users start as `"PENDING"` and become `"ACTIVE"` after email verification (if implemented).
* `role` controls access to admin routes.

### 4.2. Trottinette

Collection: `trottinettes`

Fields:

* `id` (ObjectId)
* `name` / `model` (string)
* `description` (string)
* `status` (string enum: `"AVAILABLE"`, `"RENTED"`, `"MAINTENANCE"`)
* `pricePerHour` (number)
* `location` (string or geo fields, depending on requirements)
* `createdAt` (Date)
* `updatedAt` (Date)

Business rules:

* Only trottinettes with `"AVAILABLE"` status can be rented.
* Price must be positive.

### 4.3. Location

Collection: `locations`

Fields:

* `id` (ObjectId)
* `user` (reference to `users`)
* `trottinette` (reference to `trottinettes`)
* `startTime` (Date)
* `endTime` (Date, optional until location is finished)
* `status` (string enum: `"PENDING"`, `"ONGOING"`, `"FINISHED"`, `"CANCELLED"`)
* `totalPrice` (number, computed when location ends)
* `createdAt` (Date)
* `updatedAt` (Date)

Business rules:

* A location cannot start if trottinette is not `"AVAILABLE"`.
* On location start: trottinette status becomes `"RENTED"`.
* On location end: trottinette status becomes `"AVAILABLE"` again.
* `totalPrice` is calculated from duration × `pricePerHour`.

### 4.4. Message

Collection: `messages`

Fields:

* `id` (ObjectId)
* `sender` (reference to `users`, required)
* `receiver` (reference to `users`, required)
* `content` (string, required)
* `readAt` (Date, optional; null if unread)
* `createdAt` (Date)
* `updatedAt` (Date)

Business rules:

* Message content cannot be empty.
* Only the two users involved (sender, receiver) can see the conversation.

### 4.5. Avis (Review)

Collection: `avis`

Fields:

* `id` (ObjectId)
* `auteur` (reference to `users`, required) – who wrote the review
* `cible` (reference to `users`, required) – who is being reviewed
* `note` (integer 1–5, required)
* `commentaire` (string, optional, max length ~1000 chars)
* `langue` (string, default `"fr"`)
* `statut` (string enum: `"PUBLISHED"`, `"REPORTED"`, `"HIDDEN"`, `"DELETED"`)
* `createdAt` (Date)
* `updatedAt` (Date)

Business rules:

* `auteur` cannot be the same as `cible` (no self-review).
* A user can only have one avis per cible (unique on `(auteur, cible)`).
* Admin can hide or delete avis.
* Reported avis (`"REPORTED"`) stay visible or can be filtered in UI; status used for moderation.

---

## 5. Authentication & Authorization

### 5.1. JWT Strategy

* On successful login:

  * Generate a JWT containing:

    * `id` (user ID)
    * `email`
    * `username`
    * `role`
    * `language`
  * Set an expiration (e.g. 15 minutes or similar)
* Token is sent in response and stored client-side (frontend).
* All protected routes require the header:
  `Authorization: Bearer <token>`

### 5.2. Token Blacklist / Logout

* Maintain an in-memory list (or store) of invalidated token strings.
* On `/user/logout`, add current token to blacklist.
* Auth middleware rejects tokens present in blacklist.

### 5.3. Roles

* `role = "user"`:

  * Can manage their own profile
  * Can send messages
  * Can create avis about other users
  * Can rent trottinettes
* `role = "admin"`:

  * All user rights
  * Plus access to admin dashboards & moderation:

    * User list and management
    * Avis moderation
    * Possibly trottinette management (create/update/delete trottinettes)

Authorization rules are expressed as:

* “This route requires any authenticated user”
* “This route requires admin role”

---

## 6. Validation Rules

Use Yup-based middlewares.

### 6.1. User Registration / Update

Fields to validate:

* `email`: required, valid email, max length 255
* `password`: required on registration, minimum length (e.g. 8), must contain a mix of characters
* `username`: required, min/max length, allowed characters (letters, numbers, some punctuation), unique
* `firstName` / `lastName`: optional, trimmed, reasonable max length
* `language`: optional, one of `["fr", "en"]`

### 6.2. Login

* `email`: required, valid email
* `password`: required, non-empty

### 6.3. Avis

* `cible`: required, valid Mongo ObjectId string
* `note`: required, integer between 1 and 5
* `commentaire`: optional, max length 1000

### 6.4. Location

* `trottinette`: required, valid ObjectId
* `startTime`: required, must be a valid date/time (maybe auto-set by backend)
* `endTime`: optional on start, required on finishing location
* Validation that `endTime` > `startTime` when ending location

### 6.5. Messaging

* `receiver` (for REST send endpoint): required, valid user ID
* `content`: required, non-empty string, max length (e.g. 2000 chars)

---

## 7. HTTP API Specification

### 7.1. User & Auth – `/user`

**Base path**: `/user`

Endpoints (no code, just behaviour):

1. `POST /user/register`

   * Purpose: Create new user account.
   * Body: email, password, username, firstName, lastName, language.
   * Validation: see user registration rules.
   * Response:

     * 201: user created. Message: "Compte créé avec succès. Veuillez vérifier votre email..."
     * 400: validation errors (French).
     * 409: email or username already in use (French).

2. `GET /user/verify-email/:token`

   * Purpose: Verify user email.
   * Response:
     * 200: Email verified.
     * 400: Invalid/Expired token.

3. `POST /user/resend-verification`

   * Purpose: Resend verification email.
   * Body: email.
   * Response: 200.

4. `POST /user/login`

   * Purpose: Authenticate user and issue JWT.
   * Body: email, password.
   * Response:
     * 200: { token, user } (user sanitized).
     * 401: invalid credentials.
     * 403: Email not verified.

5. `POST /user/logout`

   * Auth: required.
   * Purpose: Invalidate current token (add to blacklist).
   * Response:

     * 200: logout success.

4. `GET /user/profil`

   * Auth: required.
   * Purpose: Return current user's profile.
   * Response:

     * 200: user details (no password).

6. `POST /user/motdepasse/demander-reset`

   * Purpose: Start password reset process.
   * Body: email.
   * Behaviour: generate reset token, send email (mock).
   * Response: 200 (Generic message in French).

7. `POST /user/motdepasse/confirmer-reset`

   * Purpose: Confirm password reset.
   * Body: token, newPassword.
   * Behaviour: validate token, set new password.
   * Response:
     * 200: Password changed.
     * 400: Invalid token or weak password.

7. `GET /user/admin/dashboard`

   * Auth: required, admin role.
   * Purpose: Return aggregated stats:

     * total users, active users, locked users
     * number of trottinettes, locations, etc.
   * Response: JSON with stats.

8. `POST /user/admin/:id/motdepasse`

   * Auth: admin.
   * Purpose: Admin changes password of a user.
   * Body: new password.
   * Response: 200 or appropriate error.

9. CRUD helpers (depending on what you keep):

   * `GET /user/show` – list users (admin or for debugging).
   * `GET /user/showbyid/:id` – get single user.
   * `GET /user/showbyusername/:username` – search by username.
   * `PUT /user/update/:id` – update user (self or admin).
   * `DELETE /user/:id` – soft-delete (admin only). Sets status to `"DELETED"`.

---

### 7.2. Trottinettes – `/trottinette`

**Base path**: `/trottinette`

Minimal endpoints:

1. `GET /trottinette`

   * List trottinettes with filters (status, location, price range).
2. `GET /trottinette/:id`

   * Get details of a trottinette.
3. `POST /trottinette`

   * Admin: create trottinette.
4. `PUT /trottinette/:id`

   * Admin: update trottinette.
5. `DELETE /trottinette/:id`

   * Admin: delete or mark as removed.

---

### 7.3. Locations – `/location`

**Base path**: `/location`

Minimal endpoints:

1. `POST /location/start`

   * Auth: user.
   * Body: trottinette ID.
   * Behaviour: create location, mark trottinette as `"RENTED"`.
2. `POST /location/end/:id`

   * Auth: user who started location or admin.
   * Behaviour: close location, compute total price, mark trottinette `"AVAILABLE"`.
3. `GET /location/my`

   * Auth: user.
   * Return locations of current user.
4. `GET /location`

   * Admin: list all locations.

---

### 7.4. Messaging – `/messages`

**Base path**: `/messages`

1. `GET /messages/conversation/:userId`

   * Auth: required.
   * Purpose: return ordered list of messages between authenticated user and `userId`.
   * Response: array of message objects (sender, receiver, content, createdAt, readAt).

2. `POST /messages/conversation/:userId/read`

   * Auth: required.
   * Purpose: mark all messages from `userId` to current user as read.
   * Response: success message.

3. `GET /messages/conversations`

   * Auth: required.
   * Purpose: list conversation summaries:

     * per other user: last message, unread count, last time.
   * Response: array of conversations with aggregated info.

*(Sending messages happens primarily via Socket.io events; see real-time spec below. An optional REST `POST /messages/send` could be defined if needed.)*

---

### 7.5. Avis (Reviews) – `/avis`

**Base path**: `/avis`

1. `POST /avis`

   * Auth: required.
   * Purpose: create or update an avis for a target user.
   * Body: cible (userId), note (1–5), commentaire.
   * Behaviour:

     * If avis for `(auteur, cible)` exists → update it.
     * Else → create new.
   * Response: avis object, confirmation message.

2. `GET /avis/user/:userId`

   * Public or auth (depending on your choice).
   * Purpose: list avis for `userId`.
   * Response: list of avis with auteur info (username/email), sorted by date.

3. `GET /avis/user/:userId/stats`

   * Purpose: rating statistics for a user:

     * average rating
     * total reviews
     * number of 1,2,3,4,5 stars
   * Response: an object with these values.

4. `POST /avis/:id/report`

   * Auth: required.
   * Purpose: report a review as inappropriate.
   * Behaviour: set status to `"REPORTED"`.
   * Response: confirmation.

5. `POST /avis/:id/moderate`

   * Auth: admin.
   * Purpose: moderate an avis.
   * Body: `{ action: "HIDDEN" }` or `{ action: "DELETED" }`.
   * Behaviour: update status accordingly.
   * Response: updated avis.

---

## 8. Real-Time Messaging (Socket.io) Specification

Socket.io is initialized in `app.js` and used by `frontend/src/socket.js` and `frontend/src/components/Chat.jsx`.

Define the following event contract (names can be adapted to match current frontend):

### 8.1. Connection & Authentication

* On client connect:

  * Client emits `auth` event with JWT token.
  * Server verifies token, stores user ID in socket object.
  * If invalid → disconnect or emit error event.

### 8.2. Join Rooms / Conversations (optional)

* Event: `join`

  * Payload: `{ userId: "<otherUserId>" }`
  * Behaviour:

    * Server joins the socket to a room representing the conversation between current user and `userId` (e.g. sorted pair of IDs).
    * This allows targeted message emits.

### 8.3. Sending Messages

* Event: `send_message`

  * Payload: `{ receiverId: "<userId>", content: "..." }`
  * Behaviour:

    * Validate sender (from token), receiver ID, and content.
    * Save message in `messages` collection.
    * Emit `receive_message` event to:

      * The receiver's socket(s).
      * Optionally also back to the sender for confirmation.

### 8.4. Receiving Messages

* Event emitted by server: `receive_message`

  * Payload: full message object (id, senderId, receiverId, content, createdAt, etc.)

### 8.5. Typing Indicator (optional)

* Event: `typing`

  * Payload: `{ to: "<userId>", isTyping: true/false }`
  * Server relays this to the other user if online.

---

## 9. Error Handling & Response Format

Define a standard JSON error format:

```json
{
  "statusCode": 400,
  "message": "Human readable error",
  "details": ["Optional", "list", "of", "validation", "messages"]
}
```

Rules:

* Validation errors → 400
* Authentication/Authorization errors → 401/403
* Not found → 404
* Server errors → 500 (hide internal details)

All controllers should use this consistent format.

---

## 10. Security & Quality Requirements

* **Password hashing**:

  * Use bcrypt (or equivalent) with a reasonable cost factor.
* **JWT secret**:

  * Loaded from environment variable (`JWT_SECRET`), not hard-coded.
* **Input validation**:

  * All external input goes through Yup schemas and sanitization.
* **Rate limiting**:

  * Apply stricter rate limit on:

    * `/user/login`
    * any password reset endpoints
    * avis creation endpoint (to avoid spam).
* **CORS**:

  * Allow frontend origin(s) only (development & production).
* **Helmet**:

  * Basic security headers enabled.
* **Tests**:

  * `tests/securite.test.js` contains at least:

    * password hash tests
    * JWT helper tests
    * basic auth middleware tests
* **Logging**:

  * Log important events (login, logout, password reset, avis moderation) using a consistent format.

---

## 11. Swagger / Documentation

* `config/swagger.json` must describe:

  * All routes mentioned above
  * For each route:

    * Method, path, summary, description
    * Request body schema (JSON)
    * Response schema (examples)
    * Possible error responses (400, 401, 403, 404, 500)
* Group endpoints using tags:

  * `Users`
  * `Auth`
  * `Trottinettes`
  * `Locations`
  * `Messages`
  * `Avis`

---

If you like, you can now:

* Paste this into `SPEC.md`,
* Adjust any naming to match exactly your current French naming style,
* Then give it to another AI and say: “Implement this backend in this repo structure using Express + Mongoose + Yup + Socket.io.”
