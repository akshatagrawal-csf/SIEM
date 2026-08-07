# SentriX — Final Project Evaluation Manual & Faculty Guide

---

## 1. Project Introduction
> "SentriX is a full-stack, multi-tenant Security Information and Event Management (SIEM) and security analytics platform. It enables organizations to centralize security telemetry, evaluate real-time detection rules, detect behavioral anomalies using machine learning, correlate multi-stage attack chains, manage incidents, monitor regulatory compliance, and track risk trends — all enforced by strict multi-tenant data boundaries."

**Core Objective:** Provide security engineering teams and SOC analysts with an intelligent, enterprise-ready Security Operations Center (SOC) console capable of isolating organizational security telemetry while automating threat detection and attack correlation.

---

## 2. Problem Statement
Modern digital enterprises generate millions of security logs every day across cloud services, firewalls, operating systems, and endpoints.

**The Key Challenges:**
1. **Log Fatigue:** Security teams are overwhelmed by raw, unstructured log lines and cannot identify active intrusions manually.
2. **Disconnected Signals:** A single failed SSH login or port scan appears benign until correlated with privilege escalation and data exfiltration from the same source IP.
3. **Slow Incident Response:** Without automated threat prioritization and containment guidance, mean time to respond (MTTR) increases, extending adversary dwell time.

---

## 3. Core Objectives
- **Centralized Telemetry Ingestion:** Aggregate and normalize security logs into a unified query schema.
- **Automated Detection Rules:** Test incoming events against active detection rule logic.
- **ML Anomaly Classification:** Apply trained Random Forest and Decision Tree classifiers to score behavioral anomaly risk.
- **Kill-Chain Attack Correlation:** Link related alerts across time windows into visual multi-stage attack storylines.
- **Strict Multi-Tenant Isolation:** Ensure Organization A can never query, view, or modify Organization B's data via JWT tenant claims.

---

## 4. Technology Stack

* **Frontend:**
  - **React 19:** Component-driven user interface architecture.
  - **TypeScript:** Strict type safety across components and state stores.
  - **Vite:** High-speed development bundler and production builder.
  - **Tailwind CSS:** Custom cyberpunk dark theme styling and utility components.
  - **Recharts & React Flow:** Interactive metric charts and visual attack chain graphs.
* **Backend:**
  - **Python 3.10+:** Core runtime environment.
  - **FastAPI:** Asynchronous, high-throughput REST API framework with automatic OpenAPI documentation.
  - **SQLAlchemy 2.0 (Async):** Asynchronous ORM engine managing database models and tenant query scoping.
  - **Pydantic v2:** Fast data validation and serialization.
* **Database Engine:**
  - **SQLite (`aiosqlite`):** Zero-configuration database for local development and testing (`backend/siem.db`).
  - **PostgreSQL (`asyncpg`):** Production database engine managed through Alembic async migrations.
* **Authentication & Security:**
  - **PyJWT:** Cryptographically signed JWT access tokens carrying verified `user_id`, `org_id`, and `role`.
  - **bcrypt:** Industry-standard password hashing via native `bcrypt` library.
* **Deployment Architecture:**
  - **Frontend:** Hosted on Vercel (`siem-delta.vercel.app`).
  - **Backend:** Hosted on Render as a persistent web service.

---

## 5. System Architecture

```text
 [ Web Browser / SOC Analyst ]
               │
               ▼
 [ Vercel — React 19 + TypeScript Frontend ] ── (Zustand State & Axios Client)
               │
               ▼  (REST API + Authenticated WebSockets via VITE_API_URL)
 [ Render — FastAPI Backend Server ] ── (JWT Verification & Tenant Context)
               │
       ┌───────┼───────┐
       ▼       ▼       ▼
  Rule Engine  ML Models  Attack Correlator
       │       │       │
       └───────┼───────┘
               ▼
 [ SQLAlchemy 2.0 Async ORM ] ── (.where(Model.org_id == auth_user.org_id))
               │
               ▼
 [ Database: SQLite (Dev) / PostgreSQL (Prod) ]
```

---

## 6. Folder Structure

```text
SIEM/
├── backend/
│   ├── app/
│   │   ├── auth.py             # JWT generation, bcrypt hashing & auth dependencies
│   │   ├── config.py           # Pydantic environment configuration
│   │   ├── database.py         # SQLAlchemy async engine & session management
│   │   ├── main.py             # FastAPI entrypoint & middleware configuration
│   │   ├── models.py           # SQLAlchemy ORM schemas with org_id FKs
│   │   ├── schemas.py          # Pydantic validation request/response DTOs
│   │   ├── routes/             # API route handlers (auth, events, rules, chains, etc.)
│   │   └── services/           # ML classification & correlation engines
│   ├── data/
│   │   └── seed_database.py    # Multi-tenant evaluation database seeder
│   └── tests/                  # Pytest test suite (77 passing tests)
├── frontend/
│   ├── src/
│   │   ├── api/                # Axios HTTP client & API service calls
│   │   ├── components/         # Reusable UI components & custom charts
│   │   ├── layouts/            # RootLayout, Sidebar & TopNav navigation
│   │   ├── pages/              # View pages (Dashboard, Hunting, Rules, Chains, Settings)
│   │   ├── routes/             # React Router routing configuration
│   │   └── store/              # Zustand authentication & session store
│   ├── package.json            # Node.js dependencies
│   └── vite.config.ts          # Vite bundler configuration
├── EVALUATION_GUIDE.md         # Faculty evaluation & presentation manual
├── README.md                   # Repository documentation
└── docker-compose.yml          # Containerized deployment manifest
```

---

## 7. Database Design & Tables

* `users`: User authentication accounts (`id`, `username`, `password_hash`, `role`, `is_active`).
* `organizations`: Tenant organizations (`id`, `name`, `slug`, `status`, `created_at`).
* `organization_memberships`: Links users to organizations (`id`, `user_id`, `org_id`, `role`).
* `security_events`: Normalised event telemetry (`id`, `org_id`, `timestamp`, `source_ip`, `destination_ip`, `event_type`, `severity`, `risk_score`, `ml_prediction`).
* `detection_rules`: Rule conditions (`id`, `org_id`, `name`, `description`, `condition`, `severity`, `is_active`).
* `alerts`: Triggered rule/ML alerts (`id`, `org_id`, `rule_id`, `title`, `severity`, `status`).
* `attack_chains`: Correlated attack storylines (`id`, `org_id`, `name`, `source_ip`, `target_system`, `severity`, `risk_score`, `status`).
* `attack_chain_stages`: Attack chain steps (`id`, `org_id`, `chain_id`, `stage_number`, `attack_type`, `description`).
* `compliance_violations`: Audit violations (`id`, `org_id`, `violation_type`, `policy`, `severity`, `status`).
* `ml_model_metrics`: Machine learning model stats (`id`, `model_name`, `accuracy`, `precision_score`, `recall`, `f1_score`).

---

## 8. Authentication Flow

1. **User Registration:** `POST /api/auth/register` creates the `User` with bcrypt password hashing, the `Organization`, and `OrganizationMembership(role='admin')` atomically.
2. **User Login:** `POST /api/auth/login` verifies credentials with `bcrypt.checkpw()`. Upon success, issues an HS256 JWT token signed with `user_id`, `org_id`, and `role`.
3. **Session Persistence:** Token stored in client `localStorage` and Zustand state, sent via `Authorization: Bearer <token>` header for subsequent requests.
4. **Route Protection:** FastAPI `get_current_user` dependency verifies signature and token expiry, rejecting invalid requests with HTTP 401.

---

## 9. Multi-Tenant Security & Isolation

```text
  Tenant A Workspace                   Tenant B Workspace
(UPES Cyber Security Lab)             (Acme Security Corp)
         │                                    │
         ▼                                    ▼
 User A (admin / analyst)             User B (admin / analyst)
         │                                    │
         ▼                                    ▼
 JWT Claim (org_id = A)               JWT Claim (org_id = B)
         │                                    │
         └──────────────────┬─────────────────┘
                            │
                            ▼
           FastAPI Backend Middleware Dependencies
            (auth_user = get_current_user(token))
                            │
          ┌─────────────────┴─────────────────┐
          ▼                                   ▼
 SQLAlchemy Query Scoping             SQLAlchemy Query Scoping
 (.where(Model.org_id == A.id))       (.where(Model.org_id == B.id))
```

* **Query Isolation:** All backend ORM queries append `.where(Model.org_id == auth_user.org_id)`.
* **Tamper Prevention:** Client requests cannot pass or override `org_id` in request bodies or parameters; backend relies strictly on verified JWT claims.
* **Role Authority:** `OrganizationMembership.role` governs RBAC permissions (`admin`, `analyst`, `manager`).

---

## 10. Purpose of Every Module

### 1. Dashboard (`/dashboard`)
* **Purpose:** Provides an executive overview of organizational security posture.
* **Input:** Aggregated event counts, alert severity stats, active rule counts, risk scores.
* **Output:** KPI metric cards, severity pie charts, live event feeds, and recent alerts.
* **Who Uses It:** CISOs, SOC Managers, Lead Security Analysts.
* **Example:** Checking total event volume and active critical alerts.

### 2. Alerts (`/dashboard/alerts`)
* **Purpose:** Displays real-time security alerts generated by rule matches and ML anomaly scoring.
* **Input:** Rule match triggers and ML anomaly scores.
* **Output:** Prioritized alert lists with severity badges (`Critical`, `High`, `Medium`, `Low`).
* **Who Uses It:** Tier-1 and Tier-2 SOC Analysts.
* **Example:** Triaging a *Critical* severity alert triggered by an unauthorized admin login.

### 3. Detection Rules (`/dashboard/rules`)
* **Purpose:** Configure automated detection rules that inspect incoming security events.
* **Input:** Rule definitions, condition parameters, assigned severities.
* **Output:** Active rule list, match counts, and active status toggles.
* **Who Uses It:** Security Engineers.
* **Example:** Enabling the *SSH Brute Force Detection* rule (`failed_attempts > 5`).

### 4. Rule Analytics (`/dashboard/analytics`)
* **Purpose:** Shows detection rule trigger rates, top attacking IPs, and event category statistics.
* **Input:** Historical alert and rule match data.
* **Output:** Recharts timelines, top source IP tables, and category distribution bar charts.
* **Who Uses It:** Security Analytics Lead.
* **Example:** Identifying that IP `192.168.1.100` generated 45% of total brute-force alerts.

### 5. Attack Chains (`/dashboard/analytics/attack-chains`)
* **Purpose:** Visualizes correlated multi-stage kill-chain attacks.
* **Input:** Security alerts grouped by entity targets within a time window.
* **Output:** Interactive React Flow attack graphs mapped to MITRE ATT&CK tactics.
* **Who Uses It:** Senior SOC Analysts, Forensic Investigators.
* **Example:** Tracing an adversary from Port Scanning → Brute Force → Privilege Escalation → Exfiltration. *Note: `GET /api/attack-chains` is strictly read-only.*

### 6. Threat Hunting (`/dashboard/hunting`)
* **Purpose:** High-throughput search and investigation console for security logs.
* **Input:** Raw ingested `SecurityEvent` log payloads.
* **Output:** Paginated, filterable table supporting search by IP address, username, severity, and event type.
* **Who Uses It:** Threat Hunters, Incident Responders.
* **Example:** Searching for all events involving IP `45.33.32.156` or filtering for `Critical` severity logs.

### 7. Incidents & Recommendations (`/dashboard/incidents`)
* **Purpose:** Manage security incident cases and review risk-based containment guidance.
* **Input:** Escalated security alert bundles.
* **Output:** Case drawer with status workflow controls and automated remediation action cards.
* **Who Uses It:** Incident Response Team.
* **Example:** Following recommendation guidance to *Isolate Compromised Host 10.0.1.15*.

### 8. Settings & System Info (`/dashboard/settings`)
* **Purpose:** Shows authenticated user info, active organization role, tenant security parameters, and database storage location.
* **Input:** Active session JWT and user state store.
* **Output:** User profile card, tenant boundary card, database path card (`backend/siem.db`), and enterprise roadmap.
* **Who Uses It:** Workspace Administrators.
* **Example:** Checking active username, `admin` membership role, and SQLite database path.

---

## 11. Complete Website Workflow

```text
 Landing Page (Public Portal)
             │
             ▼
 Organization Signup (/signup)
             │
             ▼
 Organization Created & Automatic Admin Login (/login)
             │
             ▼
 SOC Dashboard (/dashboard)
             │
 ┌───────────┼───────────┬───────────┐
 ▼           ▼           ▼           ▼
Threat    Detection   Alerts      Attack
Hunting   Rules                   Chains
 │           │           │           │
 └───────────┼───────────┴───────────┘
             ▼
  Incidents & Containment
             ▼
       Logout Session
```

---

## 12. Database Explanation & Inspection Guide

### Storage Architecture
* **Local Development:** SQLite file at `backend/siem.db` (zero external DB config required).
* **Production Deployment:** PostgreSQL on Render when `DATABASE_URL` environment variables are configured.

### How Every Table is Isolated
Every table (`security_events`, `alerts`, `detection_rules`, `attack_chains`, `compliance_violations`) has a non-nullable `org_id` column. When a query executes, SQLAlchemy appends `.where(Model.org_id == auth_user.org_id)`.

### How Faculty Can Inspect the Database
1. **GUI Method (DB Browser for SQLite):** Open `backend/siem.db` in DB Browser to view tables (`organizations`, `users`, `security_events`, etc.).
2. **Terminal Python Command:**
   ```bash
   python -c "import sqlite3; con = sqlite3.connect('backend/siem.db'); print('Organizations:', con.execute('SELECT name, slug FROM organizations').fetchall())"
   ```

---

## 13. Live Demonstration Script

### Scenario A: Live Arbitrary Organization Registration (Self-Service)
1. **Open Landing Page:** Navigate to `http://localhost:5173`. Click **Get Started**.
2. **Register Arbitrary Org:** Enter any organization name requested live by faculty:
   - Username: `faculty_admin`
   - Password: `SecurePassword123!`
   - Organization Name: `XYZ Corporation` (or any custom name)
   - Slug: `xyz-corporation` (auto-suggested or editable)
3. **Submit Registration:** Explain that `POST /api/auth/register` atomically creates User, Organization, and `OrganizationMembership(role='admin')`.
4. **Explain Empty Tenant:** View the fresh `/dashboard`. Explain: *"A newly created organization starts with 0 events, 0 alerts, and 0 incidents to guarantee strict tenant isolation. Security telemetry appears automatically once logs are ingested into this workspace."*

### Scenario B: Seeded Demonstration Organization Walkthrough
1. **Login as Demo Org:** Navigate to `/login`. Sign in using the pre-populated evaluation tenant credentials:
   - Username: `demo_admin`
   - Password: `demo123`
   - Organization: `SentriX Demo SOC` (`slug: demo-soc`)
2. **Demonstrate Complete SIEM Workflow:**
   - **SOC Dashboard (`/dashboard`):** Show total event volume (400+ events), active critical alerts, alert severity distribution pie chart, and live event feed.
   - **Threat Hunting (`/dashboard/hunting`):** Search logs by IP address or filter by `Critical` severity.
   - **Alerts (`/dashboard/alerts`):** Search, filter, and triage real-time alerts.
   - **Detection Rules (`/dashboard/rules`):** Show active rule conditions (SSH Brute Force, Privilege Escalation).
   - **Attack Chains (`/dashboard/analytics/attack-chains`):** Show interactive kill-chain graph tracing correlated multi-stage attack storylines.
   - **Incidents & Recommendations (`/dashboard/incidents`):** Open incident cases and explain host isolation and credential revocation recommendations.
3. **Explain Processing Lifecycle:**
   - **How Events Become Alerts:** Ingested logs matching `DetectionRule` conditions or high ML anomaly scores generate `Alert` records.
   - **How Alerts Become Incidents:** High-severity or multi-stage alert bundles escalate into managed `Incident` cases.
   - **How Attack Chains Are Created:** The correlation engine groups alerts sharing entity attributes (`source_ip`, `username`) within time windows.
   - **How Organizations Remain Isolated:** All ORM queries append `.where(Model.org_id == auth_user.org_id)` based on verified JWT claims.

---

## 14. Two Practical Use Cases (Documented Guide Only)

### USE CASE 1: Enterprise SOC (ABC Bank)
* **Organization:** ABC Bank (`slug: abc-bank`)
* **Workflow:** Admin registers organization → SOC analysts login → Firewall/server logs arrive → Detection Rules inspect logs → Alerts generated → Attack Chains correlate ransomware activity → Incidents created → SOC team applies host isolation recommendations → Dashboard updates automatically.

### USE CASE 2: Campus Network (UPES Security Lab)
* **Organization:** UPES Security Lab (`slug: upes-security-lab`)
* **Workflow:** University creates organization → Network admin logs in → Students generate authentication logs → 50+ failed login attempts detected → Alert created → Attack Chain correlates brute-force attempt → Security team blocks attacker IP → Threat Hunting shows investigation history.

---

## 15. Faculty Viva Questions & Code-Accurate Answers (20 Questions)

#### Q1: What problem does SentriX solve?
**A:** SentriX consolidates scattered security logs, evaluates detection rules in real time, classifies ML anomalies, and correlates disconnected alerts into visual attack chains.

#### Q2: Why FastAPI for the backend?
**A:** FastAPI provides asynchronous request processing, automatic OpenAPI documentation, and high performance in Python.

#### Q3: Why React and Vite for the frontend?
**A:** React provides component-driven UI rendering, while Vite enables fast HMR and optimized production builds.

#### Q4: Why JWT for authentication?
**A:** JWT tokens are stateless, cryptographically signed, and carry verified `user_id`, `org_id`, and `role` claims, allowing backend dependencies to enforce tenant boundaries without database session lookups.

#### Q5: Why SQLite in development and PostgreSQL in production?
**A:** SQLite (`aiosqlite`) provides zero-config local development without running external Docker/PostgreSQL daemons. PostgreSQL (`asyncpg`) provides production concurrency and durability via Alembic migrations.

#### Q6: How does multi-tenancy work?
**A:** Users belong to an `Organization` via `OrganizationMembership`. All database queries explicitly append `.where(Model.org_id == auth_user.org_id)`, preventing cross-tenant data access.

#### Q7: Can a user manually bypass tenant isolation by modifying URL query parameters?
**A:** No. Route handlers extract `org_id` strictly from the cryptographically verified JWT payload (`auth_user`), ignoring any client-supplied parameters.

#### Q8: How are user passwords secured?
**A:** Passwords are hashed using `bcrypt` before storage. Plaintext passwords are never saved.

#### Q9: What happens when a new organization registers?
**A:** `POST /api/auth/register` creates the `User`, `Organization`, and an `OrganizationMembership` record with `role="admin"` in a single database transaction, issues a JWT, and signs the user in.

#### Q10: Why does the first registered user get the `admin` role?
**A:** Self-service registration assigns administrative authority (`role="admin"`) to the creator so they can manage rules, members, and security settings for their tenant.

#### Q11: How are alerts generated?
**A:** Incoming log payloads are tested against active `DetectionRule` conditions (e.g. `failed_attempts > 5`) and ML anomaly risk scores. Matching logs spawn `Alert` records.

#### Q12: How do Attack Chains work?
**A:** The correlation engine groups security alerts sharing entity attributes (source IP or username) within time windows, ordering them sequentially into an ATT&CK storyline graph.

#### Q13: What is MITRE ATT&CK?
**A:** MITRE ATT&CK is a globally accessible framework of adversary tactics and techniques used to structure threat detection.

#### Q14: How does Machine Learning assist SentriX?
**A:** ML classifiers (Random Forest, Decision Tree) score event anomaly confidence and flag behavioral anomalies missed by static rules.

#### Q15: Difference between an Event, an Alert, and an Incident?
**A:** An **Event** is a raw log entry. An **Alert** is a high-risk event flagged by a rule or ML model. An **Incident** is an escalated case grouping critical alerts for active containment.

#### Q16: Difference between Detection Rules and Rule Analytics?
**A:** **Detection Rules** (`/dashboard/rules`) manages rule definitions. **Rule Analytics** (`/dashboard/analytics`) displays execution statistics and top trigger sources.

#### Q17: Difference between Threat Analytics and Risk Analytics?
**A:** **Threat Analytics** examines external threat vectors (top IPs, event types). **Risk Analytics** computes an overall 0–100 risk score measuring composite security posture.

#### Q18: Where is the database stored?
**A:** In development: SQLite file at `backend/siem.db`. In production: Render backend connecting asynchronously to PostgreSQL via `DATABASE_URL`.

#### Q19: Why does a new organization have an empty dashboard initially?
**A:** SentriX enforces strict multi-tenant isolation. Data from existing organizations is completely hidden from newly registered tenants until telemetry is ingested.

#### Q20: How would SentriX scale for enterprise production?
**A:** By deploying PostgreSQL with read replicas, adding Redis pub/sub for high-throughput log queues, running worker pools for parallel ML classification, and distributing FastAPI nodes behind a load balancer.

---

## 16. Deployment & Conclusion
* **Deployment:** Frontend on Vercel (`siem-delta.vercel.app`), Backend on Render. API base URL configured via `VITE_API_URL`.
* **Conclusion (30 Seconds):**
  > "In conclusion, SentriX delivers a complete, multi-tenant SIEM solution combining real-time log ingestion, rule-based threat detection, ML anomaly scoring, attack correlation graphs, and automated remediation guidance. By enforcing strict JWT-level tenant isolation, SentriX enables organizations to monitor and protect their digital assets with total data privacy."
