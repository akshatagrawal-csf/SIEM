# API Documentation – Sprint 2

## Authentication Endpoints

### `POST /api/auth/login`
- **Purpose**: Authenticate a user and issue a JWT.
- **Request Body** (JSON):
  ```json
  {
    "username": "string",
    "password": "string"
  }
  ```
- **Responses**:
  - `200 OK` – Successful login. Returns:
    ```json
    {
      "access_token": "<jwt>",
      "token_type": "bearer",
      "username": "<username>",
      "role": "admin|manager|analyst"
    }
    ```
  - `401 Unauthorized` – Invalid credentials or missing fields.
  - `400 Bad Request` – Validation error.

### `POST /api/auth/register`
- **Purpose**: Create a new user (admin‑only).
- **Authentication**: Requires a valid JWT with role `admin` (sent in `Authorization: Bearer <jwt>` header).
- **Request Body** (JSON):
  ```json
  {
    "username": "string",
    "password": "string",
    "role": "admin|manager|analyst"
  }
  ```
- **Responses**:
  - `201 Created` – User successfully created.
  - `403 Forbidden` – Authenticated but insufficient role.
  - `401 Unauthorized` – No token or token invalid/expired.
  - `400 Bad Request` – Validation error (e.g., username already exists).

## Protected REST Endpoints (examples)
| Method | Endpoint | Required Role | Description |
|--------|----------|---------------|-------------|
| `GET` | `/api/events` | analyst, manager, admin | List events (paginated, filterable). |
| `POST` | `/api/events` | analyst, admin | Create a new event (write). |
| `GET` | `/api/events/{id}` | analyst, manager, admin | Retrieve single event details. |
| `GET` | `/api/threats/by-severity` | analyst, manager, admin | Threat severity aggregation. |
| `GET` | `/api/threats/top-ips` | manager, admin | Top attacking IPs (admin has full view). |
| `WS` | `/ws/events` | analyst, manager, admin (via token) | Real‑time event stream. |

## Error Codes
- **401 Unauthorized** – No token, malformed token, or token expired.
- **403 Forbidden** – Token valid but the user’s role does not meet the endpoint’s requirement.
- **400 Bad Request** – Schema validation errors (missing fields, wrong types).

---
