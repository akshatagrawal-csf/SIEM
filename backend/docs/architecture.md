# Architecture Documentation – Sprint 2

## Backend Flow
```mermaid
flowchart TD
    A[Client Request] --> B{Has JWT?}
    B -- No --> C[401 Unauthorized]
    B -- Yes --> D[Verify JWT (app.auth.decode_token)]
    D --> E{Valid?}
    E -- No --> C
    E -- Yes --> F[Extract `sub` and `role`]
    F --> G{Route requires role?}
    G -- No --> H[Execute route handler]
    G -- Yes --> I{User role satisfies?}
    I -- Yes --> H
    I -- No --> J[403 Forbidden]
```

* `decode_token` checks signature, expiration, and payload integrity.
* Role‑check is performed by the `require_role` dependency which reads the `role` claim from the token.

## Frontend Flow
```mermaid
sequenceDiagram
    participant UI as Frontend UI
    participant AC as AuthContext
    participant API as Axios
    UI->>AC: Load app → restore token from localStorage
    AC->>API: Set Authorization header
    UI->>API: GET /api/events
    API->>Backend: <Authorization: Bearer JWT>
    Backend-->>API: 200 OK / 401 / 403
    API-->>UI: Data or error
```

### WebSocket Authentication Design
```mermaid
graph LR
    WSClient[WebSocket Client] -->|token query or header| WSServer[FastAPI WS Endpoint]
    WSServer -->|decode JWT| AuthCheck{Valid?}
    AuthCheck -->|Yes| WSHandler[Accept connection & stream]
    AuthCheck -->|No| WSHandler[Reject (401)]
```
*Current limitation*: WebSocket authentication tests require an external server (uvicorn). In‑process testing is not supported by the current framework version.

---
