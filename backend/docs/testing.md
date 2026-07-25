# Testing Documentation – Sprint 2

## Test Suite Overview
The authentication test suite lives under `backend/tests/` and is executed with **pytest**. It focuses on:
- Credential validation (login success / failure)
- Protected endpoint enforcement (401 Unauthenticated, 403 Forbidden)
- Role‑Based Access Control (RBAC) for admin, manager, analyst roles
- WebSocket authentication limitations (requires external `uvicorn` process)

## Fixtures (see `conftest.py`)
- **setup_db** – creates the database schema once per session.
- **reset_db** – drops and recreates the schema before each test to guarantee isolation.
- **client** – an `httpx.AsyncClient` using FastAPI’s in‑process `ASGITransport`.
- **_create_user** – helper that inserts a user directly into the DB with a bcrypt‑hashed password.
- **analyst_user / admin_user** – generate fresh users for each test run.
- **analyst_token / admin_token** – perform a real login request, assert `200 OK`, and expose the JWT.
- **analyst_headers / admin_headers** – convenient `Authorization: Bearer <jwt>` dicts.
- **auth_client / admin_auth_client** – `client` objects pre‑populated with the appropriate headers.

## Core Test Files
- **test_api.py** – existing functional tests for events, threats, etc. (unchanged). 
- **test_protected.py** – new file covering:
  - Unauthenticated access → **401**
  - Authenticated analyst access → **200**
  - Admin‑only registration endpoint → **201** (admin) / **403** (analyst)

## Running Tests
```bash
cd backend
pytest -q tests/            # run all tests
# Optional detailed report
pytest -vv --cov=app tests/  # coverage report
```
- The suite runs entirely in‑process; no external services are required except the database (SQLite by default).
- **WebSocket tests** are not part of the automated suite because the current FastAPI version does not expose an in‑process WebSocket test client. They must be run manually against a running server (see the *WebSocket testing limitation* section).

## WebSocket Testing Limitation
- The implementation uses `uvicorn` to serve the ASGI app. `httpx` does not support WebSocket upgrades, and the FastAPI test client lacks a native WebSocket fixture.
- Recommended manual test (run in a separate terminal):
  ```bash
  python -m uvicorn app.main:app --reload
  websocat "ws://localhost:8000/ws/events?token=<JWT>"
  ```
- Future sprint could replace this with `starlette.testclient.WebSocketTestSession` once supported.

---
