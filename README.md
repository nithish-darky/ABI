# Freelancer Management Platform

## Local setup

1. Install MongoDB locally, or create a MongoDB Atlas database.
2. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` to your database connection string. Keep credentials private and do not commit `.env`.
   - Local default: `mongodb://127.0.0.1:27017/freelancer_management`
   - Atlas format: `mongodb+srv://<user>:<password>@<cluster>/<database>`
3. Configure a strong `JWT_SECRET` and the Cloudinary `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` values in `backend/.env`.
4. Configure `VITE_API_URL=http://localhost:5000` in the root `.env` if the backend uses a non-default URL.
5. Install and start the backend:

   ```sh
   cd backend
   npm install
   npm run dev
   ```

6. In another terminal, install and start the frontend:

   ```sh
   npm install
   npm run dev
   ```

The frontend runs at `http://localhost:4444`. Check `http://localhost:5000/api/health` for backend and database status. Email/password authentication and database-backed endpoints require MongoDB to be connected; they return `503` when the database is unavailable.

New accounts register with a name, email, and password. Passwords are stored as scrypt hashes. Existing Google-only user records are not deleted, but they need a secure migration before they can use password sign-in; email-based password recovery is not configured.

The frontend uses the backend API for account, profile, service, project, saved-service, conversation, notification, settings, and support data. MongoDB is the source of truth; the browser stores only the signed-in session token and appearance preference. Socket.IO authenticates with that token and delivers persisted messages, read receipts, notifications, and presence updates to authorized conversation members.

## Vercel deployment

Set `VITE_API_URL` in the frontend project to the backend origin. In the backend project, configure `MONGO_URI` (the local `MONGODB_URI` name remains supported), `JWT_SECRET`, and `FRONTEND_URL`. Both production frontend origins are explicitly allowed by the backend CORS configuration.

The backend exports its combined Express and Socket.IO HTTP server through one Vercel API catch-all function, preserving the existing `/api/*` routes and serving Socket.IO at `/api/socket-io/socket.io` using WebSocket transport. Vercel Fluid Compute WebSocket support must be enabled. Cross-instance Socket.IO events use MongoDB change streams and a TTL-managed `socket.io-adapter-events` collection; existing application collections and records are not modified. Reconnecting clients refresh conversations and notifications, and active chats refresh message history periodically.

Image uploads use authenticated backend endpoints and Cloudinary. Images are limited to JPEG, PNG, or WebP up to 5 MB; Cloudinary asset IDs and dimensions are stored with profile, service, or project records. Upload endpoints return `503` until valid Cloudinary credentials are configured in `backend/.env`.

## Backend API

Authenticated endpoints require `Authorization: Bearer <JWT>`.

- **Authentication and accounts:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/role`, `GET/PUT /api/profile`, `POST /api/onboarding`, `GET/PATCH /api/settings`.
- **Profiles:** `GET /api/profiles/:googleId`, `GET /api/businesses`, `GET /api/businesses/:googleId`.
- **Dashboards and settings:** `GET /api/dashboard/summary`, `GET/PATCH /api/settings`; summary metrics are calculated from stored profile, service, message, saved-service, and notification data.
- **Projects:** `GET/POST /api/projects`, `PUT/DELETE /api/projects/:projectId`. Business users can create, edit, delete, and list their own with `?scope=mine`; signed-in users can browse open projects. Writes are restricted to the authenticated owner.
- **Services:** public `GET /api/services`, `GET /api/services/:serviceId`; Business-only `GET /api/my/services`, `POST /api/services`, `PUT/DELETE /api/services/:serviceId`; Customer-only `GET /api/saved-services`, `POST/DELETE /api/saved-services/:serviceId`.
- **Messaging:** `GET/POST /api/conversations`, `GET/POST /api/conversations/:conversationId/messages`. Conversation access is restricted to its two members.
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/:notificationId/read`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications`.
- **Image uploads:** `POST /api/uploads/images` (multipart field `image`, optional scope `general`, `project`, or `service`) and `POST /api/uploads/profile-image` (multipart field `image`).
- **Support:** `GET/POST /api/support/tickets`.

Socket.IO accepts the JWT in the connection `auth.token` field. Clients can join authorized conversations with `conversation:join`; persisted messages are emitted as `message:new`, read receipts as `conversation:read`, notifications as `notification:new`, typing changes as `conversation:typing`, and member online status as `presence:update`. Message attachment support currently accepts existing HTTP(S) URLs; it does not upload files. Review submission and ratings are not implemented yet; visible ratings remain empty/new placeholders rather than persisted reviews.
