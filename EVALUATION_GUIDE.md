# SentriX — Final Project Evaluation Manual & Viva Presentation Guide

---

## 1. Project Introduction (30–45 Seconds)
> "SentriX is an intelligent, multi-tenant Security Information and Event Management (SIEM) and security analytics platform. It provides organizations with a centralized Security Operations Center (SOC) console to ingest distributed security telemetry, evaluate real-time detection rules, classify behavioral anomalies using machine learning, correlate multi-stage attack chains, manage incident containment, monitor regulatory compliance, and track risk trends — all enforced by strict tenant data isolation."

**Project Objective:** Deliver a production-ready, full-stack cybersecurity analytics platform capable of isolating organizational security telemetry while automating threat detection, attack correlation, and incident triage.

---

## 2. Problem Statement
Digital enterprises generate gigabytes of security logs daily across firewalls, cloud services, operating systems, and endpoints.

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

## 4. Technology Stack & Technical Justification

| Technology | Role | Why Selected |
|---|---|---|
| **React 19** | Frontend Framework | Component modularity, Virtual DOM re-rendering speed, declarative UI state management. |
| **TypeScript** | Language | Enforces strict compile-time type safety across API contracts, state stores, and components. |
| **Vite** | Build Tool | Instant Hot Module Replacement (HMR) and highly optimized production asset bundling. |
| **Tailwind CSS** | Styling Engine | Utility-first CSS providing a consistent cyberpunk dark-mode design system. |
| **Recharts & React Flow** | Visualization | Recharts renders responsive timeseries charts; React Flow renders interactive attack chain graphs. |
| **Python 3.10+** | Backend Language | Native ecosystem for machine learning (Scikit-Learn, Pandas), data processing, and security tools. |
| **FastAPI** | Backend Framework | Asynchronous event loop, high throughput, Pydantic validation, automatic OpenAPI docs (`/docs`). |
| **SQLAlchemy 2.0 Async** | ORM Engine | Asynchronous database access, model relationships, and automatic `.where(Model.org_id == claim)` query scoping. |
| **Pydantic v2** | Data Validation | High-speed request payload validation and response schema serialization. |
| **SQLite (`aiosqlite`)** | Development DB | Zero-configuration local database (`backend/siem.db`) requiring no external database service daemon. |
| **PostgreSQL (`asyncpg`)** | Production DB | ACID-compliant enterprise database supporting concurrent queries via Alembic async migrations. |
| **PyJWT & bcrypt** | Authentication | PyJWT issues stateless tokens with verified tenant claims; `bcrypt` provides salt-hashed password security. |
| **Vercel & Render** | Deployment | Vercel hosts the static React SPA (`siem-delta.vercel.app`); Render hosts the FastAPI backend server. |

---

## 5. Complete Architecture Diagram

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
│   │   ├── raw/                # Synthetic event logs & attack chain templates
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

## 7. Database Design & Schemas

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

1. **User Registration:** `POST /api/auth/register` creates `User` (with `bcrypt` password hashing), `Organization`, and `OrganizationMembership(role='admin')` atomically.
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
* **Example:** Checking total event volume (e.g. 400 events) and active critical alerts.

### 2. Threat Hunting / Event Explorer (`/dashboard/hunting`)
* **Purpose:** High-throughput search and investigation console for security logs.
* **Input:** Raw ingested `SecurityEvent` log payloads.
* **Output:** Paginated, filterable table supporting search by IP address, username, severity, and event type.
* **Who Uses It:** Threat Hunters, Incident Responders.
* **Example:** Searching for all events involving IP `45.33.32.156` or filtering for `Critical` severity logs.

### 3. Alerts (`/dashboard/alerts`)
* **Purpose:** Displays real-time security alerts generated by rule matches and ML anomaly scoring.
* **Input:** Rule match triggers and ML anomaly scores.
* **Output:** Prioritized alert lists with severity badges (`Critical`, `High`, `Medium`, `Low`).
* **Who Uses It:** Tier-1 and Tier-2 SOC Analysts.
* **Example:** Triaging a *Critical* severity alert triggered by an unauthorized admin login.

### 4. Detection Rules (`/dashboard/rules`)
* **Purpose:** Configure automated detection rules that inspect incoming security events.
* **Input:** Rule definitions, condition parameters, assigned severities.
* **Output:** Active rule list, match counts, and active status toggles.
* **Who Uses It:** Security Engineers.
* **Example:** Enabling the *SSH Brute Force Detection* rule (`failed_attempts > 5`).

### 5. Rule Analytics (`/dashboard/analytics`)
* **Purpose:** Shows detection rule trigger rates, top attacking IPs, and event category statistics.
* **Input:** Historical alert and rule match data.
* **Output:** Recharts timelines, top source IP tables, and category distribution bar charts.
* **Who Uses It:** Security Analytics Lead.
* **Example:** Identifying that IP `192.168.1.100` generated 45% of total brute-force alerts.

### 6. Attack Chains (`/dashboard/analytics/attack-chains`)
* **Purpose:** Visualizes correlated multi-stage kill-chain attacks.
* **Input:** Security alerts grouped by entity targets within a time window.
* **Output:** Interactive React Flow attack graphs mapped to MITRE ATT&CK tactics.
* **Who Uses It:** Senior SOC Analysts, Forensic Investigators.
* **Example:** Tracing an adversary from Port Scanning → Brute Force → Privilege Escalation → Exfiltration. *Note: `GET /api/attack-chains` is strictly read-only.*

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

## 11. Practical Organization Workflow (How a Company Uses SentriX)

When an enterprise (e.g. ABC Bank) adopts SentriX:

1. **Self-Service Registration:** The Organization Administrator registers `ABC Bank` on SentriX (`/signup`), creating the tenant workspace.
2. **Initial Dashboard State:** The workspace starts clean (0 events, 0 alerts).
3. **One-Time Administrator Log Forwarding Configuration:**
   * **Windows Hosts:** Configured via **Winlogbeat** or **Windows Event Forwarding (WEF)** pushing Event IDs (4624, 4625) to SentriX log API.
   * **Linux Servers:** Configured via **rsyslog** or **Fluent Bit** forwarding `/var/log/auth.log` and `auditd` events.
   * **Network Firewalls:** Configured via standard **Syslog** (UDP/TCP) forwarding connection and drop logs.
   * **Cloud Assets:** Configured via **AWS CloudTrail** / **Azure Monitor** webhooks pushing JSON audit telemetry.

### Processing Pipeline Flow

```text
 Firewall / Windows / Linux / Cloud Infrastructure
                        │
                        ▼
            Log Collector Agent / Syslog
                        │
                        ▼
            SentriX FastAPI Ingestion API
                        │
                        ▼
            SQLAlchemy Database Storage
                        │
                        ▼
            Detection Rules Engine & ML Scoring
                        │
                        ▼
              Alert Generation
                        │
                        ▼
            Attack Chain Correlation Engine
                        │
                        ▼
             Incident Case Escalation
                        │
                        ▼
            Executive SOC Dashboard & Analytics
```

---

## 12. Our Project Implementation (Academic Context)

* **Honest Academic Disclaimer:** Because this is an academic project, we do not own a live multi-datacenter enterprise network.
* **Controlled Evaluation Telemetry:** We utilize a controlled evaluation dataset (`backend/data/raw/security_events.csv` and `attack_chains.json`) seeded into the dedicated demonstration workspace (`SentriX Demo SOC`).
* **Real Production Pipeline:** Once security logs exist in the database, the **entire SIEM processing pipeline is 100% real**:
  `Storage` → `Detection Rules` → `Alerts` → `Attack Chains` → `Incidents` → `Dashboard Analytics`.

---

## 13. Live Demonstration Scenarios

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

## 14. Faculty Viva Questions & Code-Accurate Answers (30 Questions)

#### Q1: What problem does SentriX solve?
**A:** SentriX consolidates scattered security logs, evaluates detection rules in real time, classifies ML anomalies, and correlates disconnected alerts into visual attack chains.

#### Q2: Why SIEM?
**A:** SIEM provides centralized visibility and automated threat detection across an organization's entire digital infrastructure.

#### Q3: Why React for the frontend?
**A:** React provides component-driven UI rendering, state modularity, and fast Virtual DOM updates for real-time dashboards.

#### Q4: Why FastAPI for the backend?
**A:** FastAPI provides asynchronous request processing, automatic Pydantic validation, OpenAPI documentation (`/docs`), and high Python performance.

#### Q5: Why JWT for authentication?
**A:** JWT tokens are stateless, cryptographically signed, and carry verified `user_id`, `org_id`, and `role` claims, allowing backend dependencies to enforce tenant boundaries without database session lookups.

#### Q6: Why SQLite in development?
**A:** SQLite (`aiosqlite`) provides zero-config local development without running external Docker/PostgreSQL daemons (`backend/siem.db`).

#### Q7: Why PostgreSQL in production?
**A:** PostgreSQL (`asyncpg`) provides enterprise concurrency, durability, and multi-user transactional scaling managed through Alembic async migrations.

#### Q8: Why Multi-Tenancy?
**A:** Multi-tenancy allows multiple organizations or sub-departments to operate isolated SOC workspaces on shared cloud infrastructure safely.

#### Q9: How does tenant isolation work?
**A:** All database queries append `.where(Model.org_id == auth_user.org_id)` using the verified `org_id` extracted from the JWT token.

#### Q10: Why use an explicit `org_id` column?
**A:** `org_id` establishes an immutable relational foreign key boundary for every event, alert, rule, and incident record.

#### Q11: How are alerts generated?
**A:** Incoming log payloads are tested against active `DetectionRule` conditions (e.g. `failed_attempts > 5`) and ML anomaly risk scores. Matching logs spawn `Alert` records.

#### Q12: How are attack chains created?
**A:** The correlation engine groups security alerts sharing entity attributes (`source_ip` or `username`) within time windows, ordering them sequentially into an ATT&CK storyline graph.

#### Q13: How does a company connect their real infrastructure to SentriX?
**A:** Administrators configure log shippers (Winlogbeat, rsyslog, Syslog, CloudTrail webhooks) to forward JSON log payloads to the SentriX REST API endpoint (`POST /api/events`).

#### Q14: How do Windows logs reach SentriX?
**A:** Via Winlogbeat or Windows Event Forwarding (WEF) collecting Event IDs 4624 (logon success) and 4625 (logon failure) and posting them over HTTPS to SentriX.

#### Q15: How do Linux logs reach SentriX?
**A:** Via rsyslog or Fluent Bit monitoring `/var/log/auth.log` and forwarding authentication events to the API.

#### Q16: How do firewall logs reach SentriX?
**A:** Via standard Syslog protocol (UDP/TCP port 514) forwarded to a local collector that posts structured JSON logs to SentriX.

#### Q17: Why does a new organization show 0 events?
**A:** SentriX enforces strict multi-tenant isolation. Data from existing organizations is completely hidden from newly registered tenants until telemetry is ingested.

#### Q18: Why is there a demo organization (`SentriX Demo SOC`)?
**A:** To provide evaluators with an immediate, pre-populated demonstration environment showing full SOC analytics without needing live enterprise log shippers running.

#### Q19: How was demo data generated?
**A:** Via `backend/data/seed_database.py` reading synthetic security log templates (`security_events.csv` and `attack_chains.json`) and seeding `org_id=1`.

#### Q20: Can this connect to real enterprise infrastructure?
**A:** Yes. The backend API (`POST /api/events`) accepts standard JSON security event payloads from any real log agent or collector.

#### Q21: How would this work in production at scale?
**A:** In production, SentriX scales by deploying PostgreSQL with read replicas, adding Redis pub/sub for high-throughput log queues, running worker pools for parallel ML classification, and distributing FastAPI nodes behind a load balancer.

#### Q22: Can a user manually bypass tenant isolation by modifying URL query parameters?
**A:** No. Route handlers extract `org_id` strictly from the cryptographically verified JWT payload (`auth_user`), ignoring any client-supplied parameters.

#### Q23: How are user passwords secured?
**A:** Passwords are salt-hashed using `bcrypt` before storage. Plaintext passwords are never saved.

#### Q24: What happens when a new organization registers?
**A:** `POST /api/auth/register` creates the `User`, `Organization`, and an `OrganizationMembership` record with `role="admin"` in a single database transaction, issues a JWT, and signs the user in.

#### Q25: Why does the first registered user get the `admin` role?
**A:** Self-service registration assigns administrative authority (`role="admin"`) to the creator so they can manage rules, members, and security settings for their tenant.

#### Q26: What is MITRE ATT&CK?
**A:** MITRE ATT&CK is a globally accessible framework of adversary tactics and techniques used to structure threat detection.

#### Q27: How does Machine Learning assist SentriX?
**A:** ML classifiers (Random Forest, Decision Tree) score event anomaly confidence and flag behavioral anomalies missed by static rules.

#### Q28: Difference between an Event, an Alert, and an Incident?
**A:** An **Event** is a raw log entry. An **Alert** is a high-risk event flagged by a rule or ML model. An **Incident** is an escalated case grouping critical alerts for active containment.

#### Q29: Difference between Detection Rules and Rule Analytics?
**A:** **Detection Rules** (`/dashboard/rules`) manages rule definitions. **Rule Analytics** (`/dashboard/analytics`) displays execution statistics and top trigger sources.

#### Q30: Difference between Threat Analytics and Risk Analytics?
**A:** **Threat Analytics** examines external threat vectors (top IPs, event types). **Risk Analytics** computes an overall 0–100 risk score measuring composite security posture.

---

## 15. 8–10 Minute Demo Speaking Script for Presentation

| Time | Action & Location | What to Tell Faculty | Code / Feature Point |
|---|---|---|---|
| **0:00 - 0:45** | **Landing Page (`http://localhost:5173`)** | *"Respected faculty, SentriX is a multi-tenant SIEM platform designed to consolidate security telemetry, evaluate detection rules, classify ML anomalies, and correlate attack chains."* | Point to Architecture & Capabilities sections. |
| **0:45 - 2:00** | **Click "Get Started" → Live Signup (`/signup`)** | *"We will now register a brand new organization live. Let's name it 'UPES Security Lab'."* Fill form and click Register. | Explain `POST /api/auth/register` creates Org, User & `OrganizationMembership(role='admin')` atomically. |
| **2:00 - 3:00** | **Fresh Dashboard (`/dashboard`)** | *"Notice that our new organization starts with 0 events, 0 alerts, and 0 incidents. This proves strict multi-tenant isolation — Tenant A cannot see Tenant B's data."* | Point to Isolated Workspace Banner. |
| **3:00 - 4:00** | **Logout → Login as Demo Org (`demo_admin` / `demo123`)** | *"Now we will log into our dedicated demonstration workspace 'SentriX Demo SOC' to present full SIEM operations."* | Explain JWT token carrying `org_id=1`. |
| **4:00 - 5:00** | **SOC Dashboard (`/dashboard`)** | *"The dashboard now displays real-time event counts (400+ events), active critical alerts, severity pie charts, and live event feeds."* | Point to Recharts severity distribution chart. |
| **5:00 - 6:00** | **Threat Hunting (`/dashboard/hunting`)** | *"In the Event Explorer, analysts can search raw log telemetry by IP address or filter by Critical severity."* | Filter table by `Critical` severity. |
| **6:00 - 7:00** | **Detection Rules (`/dashboard/rules`) & Attack Chains (`/dashboard/analytics/attack-chains`)** | *"Incoming logs are tested against active rules. When related alerts occur sequentially, our correlation engine links them into an interactive MITRE ATT&CK kill-chain graph."* | Show React Flow Attack Chain visual graph. |
| **7:00 - 8:00** | **Incidents (`/dashboard/incidents`) & Settings (`/dashboard/settings`)** | *"Incidents present risk-based remediation guidance such as isolating host IPs. Settings displays tenant parameters and SQLite database location (`backend/siem.db`)."* | Open Incident case drawer & Settings page. |
| **8:00 - 8:30** | **Conclusion** | *"In conclusion, SentriX combines real-time rule evaluation, ML anomaly scoring, attack correlation, and strict tenant isolation into a production-ready SIEM platform."* | Deliver final closing statement. |

---

## 16. Deployment & Conclusion
* **Deployment:** Frontend on Vercel (`siem-delta.vercel.app`), Backend on Render. API base URL configured via `VITE_API_URL`.
* **Conclusion (30 Seconds):**
  > "In conclusion, SentriX delivers a complete, multi-tenant SIEM solution combining real-time log ingestion, rule-based threat detection, ML anomaly scoring, attack correlation graphs, and automated remediation guidance. By enforcing strict JWT-level tenant isolation, SentriX enables organizations to monitor and protect their digital assets with total data privacy."
