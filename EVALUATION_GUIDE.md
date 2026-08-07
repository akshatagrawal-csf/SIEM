# SentriX — Final Project Evaluation & Faculty Manual

---

## 1. Project Overview
> "SentriX is a full-stack, multi-tenant Security Information and Event Management (SIEM) and security analytics platform. It enables organizations to centralize security telemetry, evaluate real-time detection rules, detect behavioral anomalies using machine learning, correlate multi-stage attack chains, manage incidents, monitor regulatory compliance, and track risk trends — all within strict multi-tenant data boundaries."

**Core Objective:** Provide security engineering teams and SOC analysts with an intelligent, enterprise-ready Security Operations Center (SOC) console capable of isolating organizational security telemetry while automating threat detection and attack correlation.

---

## 2. Problem Statement
Digital enterprises generate millions of security logs every day across cloud services, firewalls, operating systems, and endpoints.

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

## 6. Database Architecture & Tenant Isolation

### Where Data is Stored
* **Development Mode:** Stored locally in SQLite at `backend/siem.db`. Zero external DB setup required.
* **Production Mode:** Stored in PostgreSQL on Render when `USE_SQLITE=False` and `DATABASE_URL` are configured.

### How Tenant Data is Separated
* Every database table (`security_events`, `alerts`, `detection_rules`, `attack_chains`, `compliance_violations`) includes an explicit, non-nullable `org_id` column.
* When a user logs in, their authenticated `org_id` and `role` are embedded inside their verified JWT token.
* All backend SQLAlchemy queries explicitly enforce `.where(Model.org_id == auth_user.org_id)`. Client requests cannot alter or tamper with `org_id`.

### How Faculty Can Inspect the Database
1. **DB Browser for SQLite (GUI):** Open `backend/siem.db` in DB Browser to view tables (`organizations`, `users`, `security_events`, etc.).
2. **Terminal Python One-Liner:**
   ```bash
   python -c "import sqlite3; con = sqlite3.connect('backend/siem.db'); print('Organizations:', con.execute('SELECT name, slug FROM organizations').fetchall())"
   ```

---

## 7. Complete Website Workflow

```text
 Landing Page (Public Portal)
             │
             ▼
 Organization Signup (/signup)
             │
             ▼
 Automatic Admin Login (/login)
             │
             ▼
 SOC Dashboard (/dashboard)
             │
 ┌───────────┼───────────┬───────────┐
 ▼           ▼           ▼           ▼
Alerts   Detection    Attack     Threat
         Rules        Chains     Hunting
 │           │           │           │
 └───────────┼───────────┴───────────┘
             ▼
  Incidents & Containment
             ▼
     Settings & Workspace Info
             ▼
       Logout Session
```

---

## 8. Purpose of Every Module

### 1. Dashboard (`/dashboard`)
* **Purpose:** Provides an executive overview of the organization's security posture.
* **Input:** Aggregated event counts, alert severity stats, active rule counts, risk scores.
* **Output:** KPI metric cards, severity pie charts, live event feeds, and recent alerts.
* **Who Uses It:** CISOs, SOC Managers, Lead Security Analysts.
* **Example:** Checking total event volume (e.g. 10,000 events) and active critical alerts.

### 2. Event Explorer / Threat Hunting (`/dashboard/hunting`)
* **Purpose:** High-throughput search and investigation console for security logs.
* **Input:** Raw ingested `SecurityEvent` log payloads.
* **Output:** Paginated, filterable table supporting search by IP address, username, severity, and event type.
* **Who Uses It:** Threat Hunters, Incident Responders.
* **Example:** Searching for all events involving IP `45.33.32.156` or filtering for `Critical` severity logs.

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

### 6. Alerts (`/dashboard/alerts`)
* **Purpose:** Centralizes alerts generated by rule matches and ML anomaly scoring.
* **Input:** Rule match triggers and ML anomaly scores.
* **Output:** Prioritized alert lists with severity badges (`Critical`, `High`, `Medium`, `Low`).
* **Who Uses It:** Tier-1 and Tier-2 SOC Analysts.
* **Example:** Triaging a *Critical* severity alert triggered by an unauthorized admin login.

### 7. Incidents & Recommendations (`/dashboard/incidents`)
* **Purpose:** Manage security incident cases and review risk-based containment guidance.
* **Input:** Escalated security alert bundles.
* **Output:** Case drawer with status workflow controls and automated remediation action cards.
* **Who Uses It:** Incident Response Team.
* **Example:** Following recommendation guidance to *Isolate Compromised Host 10.0.1.15*.

### 8. Compliance Violation Monitoring (`/dashboard/analytics`)
* **Purpose:** Tracks policy violations against ISO-27001, SOC2, and PCI-DSS controls.
* **Input:** Policy breach events (after-hours access, unencrypted file transfers).
* **Output:** Compliance violation audit log table.
* **Who Uses It:** Compliance Officers, Security Auditors.
* **Example:** Auditing an *After-Hours Access* policy violation for user `john.doe`.

### 9. ML Security Analytics (`/dashboard/analytics`)
* **Purpose:** Evaluates machine learning models for behavioral anomaly scoring.
* **Input:** Pre-trained Random Forest and Decision Tree classifiers.
* **Output:** Model performance comparison metrics (Accuracy, Precision, Recall, F1-Score).
* **Who Uses It:** ML Security Engineers.
* **Example:** Viewing Random Forest accuracy (94.3%) and F1-score (94.4%).

### 10. Settings & System Info (`/dashboard/settings`)
* **Purpose:** Shows authenticated user info, active organization role, tenant security parameters, and database storage location.
* **Input:** Active session JWT and user state store.
* **Output:** User profile card, tenant boundary card, database path card (`backend/siem.db`), and enterprise roadmap.
* **Who Uses It:** Workspace Administrators.
* **Example:** Checking active username, `admin` membership role, and SQLite database path.

---

## 9. Real Organization Test Cases

### TEST CASE 1: Enterprise SOC (ABC Bank)
* **Organization:** ABC Bank (`slug: abc-bank`)
* **Admin:** Registers organization live on SentriX.
* **SOC Analyst:** Logs into the isolated `abc-bank` workspace.
* **Log Ingestion:** 300 firewall and authentication logs arrive.
* **Rule Evaluation:** Detection Rules flag multiple SSH brute-force attempts.
* **Attack Chains:** Attack correlation engine links sequential brute-force attempts with privilege escalation to form a ransomware kill-chain graph.
* **Incident Containment:** SOC team opens the Incident case and applies host isolation recommendations.
* **Outcome:** Dashboard metrics and severity charts update automatically for `abc-bank`.

### TEST CASE 2: Campus Network (UPES Security Lab)
* **Organization:** UPES Security Lab (`slug: upes-security-lab`)
* **Admin:** Creates organization through `/signup`.
* **Network Admin:** Logs into the clean, empty workspace.
* **Student Telemetry:** Student machines generate web portal and SSH authentication logs.
* **Alert Generation:** Rule engine detects 50+ failed logins within 5 minutes from IP `45.33.32.156`.
* **Attack Chain:** Correlation engine creates an ATT&CK storyline for Credential Stuffing.
* **Security Response:** Security team investigates via Threat Hunting (`/dashboard/hunting`) and blocks the attacker IP.
* **Outcome:** Dashboard reflects clean tenant isolation; zero data leaks to/from `abc-bank`.

---

## 10. Live Demonstration Script

### Demo Option A: Live Organization Creation (Self-Service)
1. **Open Landing Page:** `http://localhost:5173`. Click **Get Started**.
2. **Register Arbitrary Org:** Enter any Name (e.g., *UPES Security Lab*), Username (`lab_admin`), Password (`SecurePassword123!`), and Slug (`upes-security-lab`).
3. **Submit Registration:** Explain that `POST /api/auth/register` atomically creates User, Organization, and `OrganizationMembership(role='admin')`.
4. **Explain Empty Tenant:** Show the fresh `/dashboard`. Explain: *"A new organization starts empty to guarantee strict tenant isolation. Security data appears once telemetry is ingested."*

### Demo Option B: Feature Demonstration (Seeded Workspace)
1. **Optional Local Seeder:** Terminal command:
   ```bash
   cd backend
   python -m data.seed_database --org-slug upes-security-lab --events 300
   ```
2. **Refresh Dashboard:** Demonstrate executive KPI cards, severity distribution charts, and live event feeds.
3. **Demonstrate Modules:**
   - **Event Explorer (`/dashboard/hunting`):** Search by IP or filter by `Critical` severity.
   - **Detection Rules (`/dashboard/rules`):** Explain active rule conditions.
   - **Attack Chains (`/dashboard/analytics/attack-chains`):** Show interactive kill-chain graph.
   - **Incidents (`/dashboard/incidents`):** Show incident drawer & containment recommendations.
   - **Settings (`/dashboard/settings`):** Show user profile, tenant boundaries, and `backend/siem.db` path.

---

## 11. Common Faculty / Viva Questions & Code-Accurate Answers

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

## 12. Deployment Architecture
* **Frontend:** Hosted on Vercel (`siem-delta.vercel.app`). Built as a static React SPA.
* **Backend:** Hosted on Render as a persistent web service running FastAPI via Uvicorn.
* **API Routing:** Frontend connects to the Render backend via `VITE_API_URL` environment variable configured during Vercel build.

---

## 13. Final 30-Second Presentation Conclusion
> "In conclusion, SentriX delivers a complete, multi-tenant SIEM solution combining real-time log ingestion, rule-based threat detection, ML anomaly scoring, attack correlation graphs, and automated remediation guidance. By enforcing strict JWT-level tenant isolation, SentriX enables organizations to monitor and protect their digital assets with total data privacy."
