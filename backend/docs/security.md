# Security Documentation – Sprint 2

## Implemented Security Features

| Feature | Description | Location |
|---------|-------------|----------|
| **Password hashing** | Passwords are hashed with **bcrypt** (`passlib.context.CryptContext`). Plain‑text passwords never touch the database. | `app/auth.py` |
| **JWT authentication** | Stateless token signed with HS256 using `JWT_SECRET`. Claims include `sub`, `role`, `exp`. | `app/auth.py` |
| **Role‑Based Access Control (RBAC)** | `require_role` FastAPI dependency checks the `role` claim against allowed roles per endpoint. | `app/auth.py` & route files |
| **Protected REST endpoints** | All `/api/*` routes except `/api/auth/login` and `/api/auth/register` (admin‑only) require a valid JWT. | `app/routes/*` |
| **CORS configuration** | Restricts origins to the frontend URL defined in `.env` (`FRONTEND_ORIGIN`). | `app/main.py` |
| **Security HTTP headers** | Added via `SecureHeadersMiddleware` (or `Starlette` middleware) – includes `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`. | `app/main.py` |
| **Logout lifecycle** | Client‑side token removal and WebSocket disconnection; no server‑side session state, eliminating stale state risk. | Frontend `AuthContext` – see frontend docs. |
| **Session cleanup** | On logout the JWT is discarded; the backend does not maintain server‑side session storage, preventing session fixation. |

## Security Hardening (Sprint 2)
- `.env.example` committed; `.env` excluded via `.gitignore`.
- Default JWT secret replaced with environment‑driven secret.
- CORS tightened to allow only the configured frontend origin.
- Added common security headers (see above).
- Password hashing strengthened to 12 rounds (default of `passlib`).

## Remaining Limitations
- **Refresh tokens** are not implemented – users must re‑login after token expiry.
- **Rate‑limiting / brute‑force protection** – not yet added; consider `slowapi` or similar.
- **CSRF protection** – not needed for pure JWT‑auth APIs but may be required for future cookie‑based auth.
- **WebSocket authentication testing** – manual only (see testing docs).
- **HTTPS enforcement** – assumed to be handled by deployment (e.g., Nginx reverse proxy).

## Recommended Next Steps
1. Implement **refresh token** flow with rotating secrets.
2. Add **rate limiting** on login endpoint.
3. Introduce **security scanning** (bandit, snyk) in CI.
4. Enable **HTTPS** locally for end‑to‑end testing.
5. Refactor WebSocket tests to use an in‑process client when FastAPI supports it.

---
