# Authentication Documentation

## Overview
The SIEM application uses **JSON Web Tokens (JWT)** for stateless authentication. All protected API endpoints and the WebSocket connection require a valid JWT presented in the `Authorization: Bearer <token>` header (or as a query parameter for the WebSocket).

## Login Process
1. **POST** `/api/auth/login` with JSON payload `{ "username": "<user>", "password": "<pwd>" }`.
2. The backend validates the credentials, creates a JWT containing:
   - `sub` – username
   - `role` – one of `admin`, `manager`, `analyst`
   - `exp` – expiration timestamp (controlled by `JWT_EXPIRY_MINUTES`)
3. The response returns:
   ```json
   {
     "access_token": "<jwt>",
     "token_type": "bearer",
     "username": "<user>",
     "role": "<role>"
   }
   ```
4. The client stores the token (e.g., `localStorage`) and includes it in subsequent requests.

## JWT Lifecycle
- **Creation** – During login, signed with `JWT_SECRET` using HS256.
- **Verification** – Each request to a protected route runs the `require_user` dependency which decodes the token, checks expiration, and injects a `User` Pydantic model into the route.
- **Expiration** – Once `exp` passes, the token is rejected with **401 Unauthorized**.
- **Refresh** – Not implemented in Sprint 2; a new login is required after expiry.

## Session Restoration
When the frontend loads, `AuthContext` reads the stored token, attempts a silent request to `/api/auth/me` (or re‑uses the token payload) to restore the user session without prompting the user.

## Logout Flow
- The client clears the stored token.
- The WebSocket (if open) is closed.
- The user is redirected to `/login`.
- Backend does not retain any server‑side session state, so logout is purely client‑side.

## Role‑Based Access Control (RBAC)
- **Admin** – Full access, can register new users, manage roles, and access every endpoint.
- **Manager** – Can view events and analytics but cannot create users.
- **Analyst** – Read‑only access to event listings.
- RBAC is enforced via the `require_role` dependency on each route. Unauthorized role attempts result in **403 Forbidden**.

## Protected Routes
All routes under `/api/*` that are not explicitly marked as public require a valid JWT. Public endpoints are `/api/auth/login` and `/api/auth/register` (the latter is admin‑only).

## WebSocket Authentication
The WebSocket connection (`ws://<host>/ws/events`) expects the JWT either:
- As a query parameter `?token=<jwt>` or
- In the `Authorization: Bearer <jwt>` header.
The server validates the token before upgrading the connection.

## Authentication Middleware
FastAPI dependency injection is used instead of traditional middleware:
- `require_user` extracts and validates the token.
- `require_role("admin")` builds on `require_user` to enforce a role.

## Security Headers
- `Strict-Transport-Security`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Content-Security-Policy` (default‑allow‑self)
These are added globally via `app.add_middleware` in `app/main.py`.

## HTTP 401 vs 403
- **401 Unauthorized** – No token or token is invalid/expired.
- **403 Forbidden** – Token is valid but the user lacks the required role for the endpoint.

---
