# SentriX — Final Project Evaluation Manual & Faculty Presentation Guide

---

## 1. Project Introduction (30–45 Seconds)
> "SentriX is an intelligent, multi-tenant Security Information and Event Management (SIEM) and security analytics platform. It provides organizations with a centralized Security Operations Center (SOC) console to ingest distributed security telemetry, evaluate real-time detection rules, classify behavioral anomalies using machine learning, correlate multi-stage attack chains, manage incident containment, monitor regulatory compliance, and track risk trends — all enforced by strict tenant data isolation."

**Project Objective:** Deliver a production-ready, full-stack cybersecurity analytics platform capable of isolating organizational security telemetry while automating threat detection, attack correlation, and incident triage.

---

## 2. Problem Statement
Modern digital enterprises generate gigabytes of security logs daily across firewalls, cloud services, servers, and endpoint devices.

**The Primary Challenges:**
1. **Log Overload & Fatigue:** Security teams are overwhelmed by raw, unstructured log lines and cannot identify active intrusions manually.
2. **Disconnected Indicators:** A single failed SSH login or port scan appears harmless on its own until correlated with privilege escalation and data exfiltration from the same source.
3. **Delayed Incident Response:** Without automated threat prioritization and containment guidance, mean time to respond (MTTR) increases, extending adversary dwell time.

---

## 3. Core Project Objectives
- **Centralized Telemetry Ingestion:** Aggregate and normalize security logs into a unified query schema.
- **Automated Detection Rules:** Test incoming events against active detection rule logic.
- **ML Anomaly Classification:** Apply trained Random Forest and Decision Tree classifiers to score behavioral anomaly risk.
- **Kill-Chain Attack Correlation:** Link related alerts across time windows into visual multi-stage attack storylines.
- **Strict Multi-Tenant Isolation:** Ensure Organization A can never query, view, or modify Organization B's data via JWT tenant claims.

---

## 4. Why Organizations Need SentriX
- **Complete Operational Visibility:** Single pane of glass for security analysts, CISOs, and IT administrators.
- **Faster Incident Containment:** Correlates scattered alerts into actionable attack graphs with step-by-step remediation advice.
- **Multi-Tenant SaaS Efficiency:** Enables MSSPs (Managed Security Service Providers) or enterprise sub-departments to operate isolated SOC workspaces on shared infrastructure.
- **Regulatory Compliance Tracking:** Tracks compliance policy violations against ISO-27001, SOC2, and PCI-DSS frameworks.

---

## 5. Complete Website Workflow

```text
       Landing Page (Public Portal)
                   │
                   ▼
     Organization Registration (/signup)
                   │
                   ▼
 Admin Account & Tenant Creation (Atomic)
                   │
                   ▼
  Automatic JWT Authentication (/login)
                   │
                   ▼
     Tenant-Isolated SOC Dashboard
                   │
  ┌────────────────┼────────────────┐
  ▼                ▼                ▼
Threat Monitoring Detection Rules Attack Chains
  │                │                │
  └────────────────┼────────────────┘
                   ▼
   Incident Response & Containment
                   ▼
      Compliance & ML Analytics
                   ▼
          Workspace Logout
```

---

## 6 & 7. Module-by-Module Faculty Manual

### 1. Public Landing Page (`/`)
* **Purpose:** Serves as the public portal introducing SentriX capabilities and guiding new users to login or self-service organization signup.
* **How It Works:** Built with React 19, high-contrast typography, capabilities matrix, live interactive SOC console preview, and responsive layout.
* **Backend Endpoint:** Static frontend route (`/`).
* **Organization Benefit:** Enables immediate self-service tenant onboarding for new organizations.

### 2. Organization Registration & Signup (`/signup`)
* **Purpose:** Allows any arbitrary company or lab to register a new tenant workspace and administrator account.
* **How It Works:** Collects Admin Username, Password, Organization Name, and Organization Slug (auto-suggested, manually editable). Automatically logs in upon successful registration.
* **Backend Endpoint:** `POST /api/auth/register` (atomically creates `User`, `Organization`, `OrganizationMembership(role='admin')`).
* **Organization Benefit:** Instant, self-service provisioning of an isolated security environment.

### 3. User Authentication & Login (`/login`)
* **Purpose:** Authenticates workspace users and issues cryptographically signed access tokens.
* **How It Works:** Validates credentials using `bcrypt` password hashing, returning a Bearer JWT containing `user_id`, `org_id`, and `role`.
* **Backend Endpoint:** `POST /api/auth/login`.
* **Organization Benefit:** Guarantees secure access control and prevents credential exposure.

### 4. Executive Dashboard (`/dashboard`)
* **Purpose:** Provides a real-time overview of organizational security posture and key risk indicators.
* **How It Works:** Fetches aggregated event counts, active alert statistics, rule counts, risk scores, live event feed, and severity distribution pie charts. Displays a clear notification banner if the workspace is newly provisioned.
* **Backend Endpoints:** `GET /api/events/stats`, `GET /api/alerts/stats`, `GET /api/rules/stats`, `GET /api/risk-scores/current`.
* **Organization Benefit:** Delivers executive situational awareness and immediate threat visibility.

### 5. Security Event Explorer / Threat Hunting (`/dashboard/hunting`)
* **Purpose:** High-speed log hunting console for exploring raw and processed security events.
* **How It Works:** Renders a paginated, filterable event table supporting search by IP address, username, event type, and severity level.
* **Backend Endpoint:** `GET /api/events` (supports query params: `page`, `page_size`, `severity`, `event_type`, `search`).
* **Organization Benefit:** Accelerates threat hunting and indicator of compromise (IOC) investigations.

### 6. Detection Rules Engine (`/dashboard/rules`)
* **Purpose:** Configures and monitors automated rules that flag suspicious event patterns.
* **How It Works:** Displays active/inactive rule lists, severity levels, match counts, and rule simulation controls.
* **Backend Endpoints:** `GET /api/rules`, `POST /api/rules`, `PUT /api/rules/{id}`, `DELETE /api/rules/{id}`.
* **Organization Benefit:** Codifies organization-specific detection logic for automated 24/7 monitoring.

### 7. Rule Match Analytics (`/dashboard/analytics`)
* **Purpose:** Analyzes detection rule trigger rates, top attacking source IPs, and event category breakdowns.
* **How It Works:** Renders Recharts threat trend timelines, top source IP tables, and category distribution bar charts.
* **Backend Endpoints:** `GET /api/threats/summary`, `GET /api/threats/top-ips`.
* **Organization Benefit:** Identifies high-risk attack vectors and persistent external threat actors.

### 8. Attack Chains (`/dashboard/analytics/attack-chains`)
* **Purpose:** Correlates related alerts into visual multi-stage kill-chain storylines.
* **How It Works:** The correlation engine analyzes timestamp proximity and entity matching (source IP / username), displaying interactive React Flow attack graphs mapped to MITRE ATT&CK tactics.
* **Backend Endpoint:** `GET /api/attack-chains` (strictly read-only).
* **Organization Benefit:** Converts fragmented alerts into a visual storyline showing the full scope of adversary progression.

### 9. Alerts Management (`/dashboard/alerts`)
* **Purpose:** Centralizes real-time security alerts generated by rule matches or ML detections.
* **How It Works:** Displays alert lists with severity badges (`Critical`, `High`, `Medium`, `Low`) and status management.
* **Backend Endpoints:** `GET /api/alerts`, `GET /api/alerts/{id}`, `PATCH /api/alerts/{id}`.
* **Organization Benefit:** Prioritizes high-risk events to prevent alert fatigue.

### 10. Incidents & Containment (`/dashboard/incidents`)
* **Purpose:** Manages escalated incident cases and delivers actionable containment steps.
* **How It Works:** Drawer interface presenting incident details alongside automated remediation recommendations (e.g. *Isolate Host 10.0.1.15*, *Revoke Credentials*).
* **Backend Endpoints:** `GET /api/recommendations`, `GET /api/recommendations/incident/{id}`.
* **Organization Benefit:** Reduces mean time to respond (MTTR) with step-by-step analyst guidance.

### 11. Compliance Violation Tracking (`/dashboard/analytics`)
* **Purpose:** Monitors policy breaches against ISO-27001, SOC2, and PCI-DSS security controls.
* **How It Works:** Tracks violations such as after-hours logins, unauthorized service account access, and unencrypted file transfers.
* **Backend Endpoint:** `GET /api/compliance/violations`.
* **Organization Benefit:** Simplifies regulatory compliance auditing and reporting.

### 12. ML Security Analytics (`/dashboard/analytics`)
* **Purpose:** Evaluates machine learning model performance for behavioral anomaly detection.
* **How It Works:** Displays model accuracy, precision, recall, and F1-score comparisons for trained Random Forest and Decision Tree classifiers.
* **Backend Endpoint:** `GET /api/ml/metrics`.
* **Organization Benefit:** Detects novel zero-day threats missed by static rules.

### 13. Settings & Workspace Info (`/dashboard/settings`)
* **Purpose:** Displays user account credentials, active membership role, tenant security parameters, and enterprise integration roadmaps.
* **How It Works:** Reads active user session from `useAuthStore`, displaying explicit "Coming Soon" badges for future MFA/SSO configurations without non-functional form buttons.
* **Backend Endpoint:** Client-side state + JWT claim inspection.
* **Organization Benefit:** Provides clear workspace transparency and user session controls.

---

## 8. Multi-Tenant Architecture & Isolation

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

* **Data Isolation Mechanism:** Every data model (`SecurityEvent`, `Alert`, `DetectionRule`, `AttackChain`, `ComplianceViolation`) includes an explicit `org_id` column.
* **Authorization Authority:** When a user authenticates, their verified `org_id` and `role` are embedded inside the cryptographically signed JWT payload.
* **Route Scoping:** Backend API endpoints extract `org_id` strictly from `auth_user.org_id`. User requests cannot override or tamper with `org_id`.
* **Membership Roles:** Role authority is governed by `OrganizationMembership.role` (`admin`, `analyst`, `manager`). The first registered user of an organization automatically receives the `admin` role.

---

## 9. Database Architecture & Inspection Guide

### Where Data is Stored
1. **Local Development Mode:**
   - **Engine:** SQLite via `aiosqlite` (async).
   - **Database File Location:** Absolute path `backend/siem.db` (created automatically on startup via SQLAlchemy `init_db()`).
   - **Configuration:** Set by default via `USE_SQLITE=True` in `backend/app/config.py`.
2. **Production Containerized / Cloud Mode:**
   - **Engine:** PostgreSQL 15 via `asyncpg`.
   - **Configuration:** Managed via Docker Compose (`docker-compose.yml`) or cloud PostgreSQL instance when `USE_SQLITE=False` and `DATABASE_URL` environment variables are provided.

### Core Database Tables
- `users`: User authentication accounts (id, username, password_hash, role, is_active).
- `organizations`: Tenant organizations (id, name, slug, status, created_at).
- `organization_memberships`: Links users to organizations (id, user_id, org_id, role).
- `security_events`: Normalised event telemetry (id, org_id, timestamp, source_ip, destination_ip, event_type, severity, risk_score, ml_prediction).
- `detection_rules`: Rule conditions (id, org_id, name, description, condition, severity, is_active).
- `alerts`: Triggered rule/ML alerts (id, org_id, rule_id, title, severity, status).
- `attack_chains`: Correlated attack storylines (id, org_id, name, source_ip, target_system, severity, risk_score, status).
- `attack_chain_stages`: Attack chain steps (id, org_id, chain_id, stage_number, attack_type, description).
- `compliance_violations`: Audit violations (id, org_id, violation_type, policy, severity, status).
- `ml_model_metrics`: Machine learning model stats (id, model_name, accuracy, precision_score, recall, f1_score).

### How to Inspect the Database during Faculty Evaluation
If faculty asks to view the actual database contents:
1. **GUI Method (DB Browser for SQLite):**
   - Open **DB Browser for SQLite**.
   - Open File → Select `backend/siem.db`.
   - Browse Tables → View `organizations`, `users`, `security_events`, etc.
2. **Python One-Liner (Terminal):**
   ```bash
   cd backend
   python -c "import sqlite3; con = sqlite3.connect('siem.db'); print('Organizations:', con.execute('SELECT name, slug FROM organizations').fetchall())"
   ```
3. **SQLite CLI (Terminal):**
   ```bash
   sqlite3 backend/siem.db "SELECT id, username, role FROM users;"
   ```

---

## 10. Common Faculty / Viva Questions & Code-Accurate Answers

#### Q1: Why do users register an Organization during signup?
**A:** SentriX is built as a multi-tenant platform. Creating an organization establishes an isolated security workspace boundary for the company or lab before user accounts are attached to it.

#### Q2: Why is the dashboard empty when a new organization registers?
**A:** SentriX strictly enforces multi-tenant data isolation. A brand new organization has zero events until it ingests security telemetry or sample evaluation data is loaded. Data from existing organizations is completely hidden.

#### Q3: How does JWT authentication work?
**A:** When a user logs in, the backend verifies their password hash using `bcrypt`. Upon success, it issues an HS256-signed JWT token containing `user_id`, `org_id`, `role`, and expiration timestamp (`exp`). The client sends this token in the `Authorization: Bearer <token>` header for subsequent requests.

#### Q4: Why were hardcoded default credentials (like admin/admin123) removed?
**A:** Hardcoded default credentials present a critical security vulnerability in multi-tenant systems. Removing them ensures all tenant accounts are created with custom passwords and unique organization IDs.

#### Q5: How do Attack Chains work?
**A:** The correlation engine groups security alerts sharing entity attributes (such as `source_ip` or `username`) within time windows. It orders them sequentially to form a visual attack progression graph mapped to MITRE ATT&CK tactics.

#### Q6: How are alerts generated?
**A:** When security log payloads are ingested, they are evaluated against active `DetectionRule` logic (e.g., `failed_attempts > 5`) and ML anomaly scores. Matching conditions trigger `Alert` records.

#### Q7: How are events stored?
**A:** Events are processed into structured `SecurityEvent` models carrying source IP, destination IP, event type, severity, risk score, and `org_id` before saving to SQLite/PostgreSQL.

#### Q8: How is tenant isolation enforced at the database level?
**A:** Backend SQLAlchemy route queries explicitly include `.where(Model.org_id == auth_user.org_id)` where `auth_user.org_id` is extracted directly from the verified JWT payload.

#### Q9: Where is the database located?
**A:** In local development, the database is an SQLite file at `backend/siem.db`. In production deployments, it connects asynchronously to PostgreSQL via `DATABASE_URL`.

#### Q10: How do you prevent Organization A from seeing Organization B's data?
**A:** Client requests cannot specify `org_id` in request bodies or query strings to override access. The backend relies solely on the verified JWT claim, guaranteeing strict tenant boundaries.

#### Q11: What is the difference between Detection Rules and Rule Analytics?
**A:** **Detection Rules** (`/dashboard/rules`) manages the CRUD definition and active status of rules. **Rule Analytics** (`/dashboard/analytics`) analyzes performance metrics, match frequency, and top trigger sources.

#### Q12: What is the difference between Threat Analytics and Risk Analytics?
**A:** **Threat Analytics** examines external threat vectors (top attacking IPs, event types, timeline volume). **Risk Analytics** computes an overall 0–100 risk score measuring the organization's composite security posture.

#### Q13: What is the difference between an Alert and an Incident?
**A:** An **Alert** is a single flagged security anomaly. An **Incident** is an escalated case grouping critical alerts that require active investigation and containment.

#### Q14: How would SentriX scale for enterprise production?
**A:** In enterprise deployments, SentriX scales by deploying PostgreSQL with read replicas, adding Redis pub/sub for high-throughput log queues, running worker pools for parallel ML classification, and distributing FastAPI nodes behind a load balancer.

---

## 11. 8–10 Minute Live Demonstration Script

| Time | Action | What to Click | What to Say | Expected Output |
|---|---|---|---|---|
| **0:00 - 0:45** | Intro | `http://localhost:5173` | *"SentriX is a multi-tenant SIEM platform designed for log ingestion, detection rule evaluation, ML anomaly scoring, and attack correlation."* | Public Landing Page |
| **0:45 - 2:00** | Live Signup | Click **Get Started** → Fill `UPES Cyber Security Lab` | *"We will now register a brand new organization live using the name provided by the evaluator."* | `/signup` → Auto-login → `/dashboard` |
| **2:00 - 2:45** | Explain Workspace | View Dashboard empty state | *"Notice the new tenant workspace starts isolated and clean. All backend queries filter strictly by JWT org_id claims."* | Fresh Tenant Banner visible |
| **2:45 - 3:30** | Load Evaluation Data | Terminal: `python -m data.seed_database --org-slug <slug> --events 300` | *"We will now populate this specific tenant with 300 evaluation events to demonstrate SOC analytics."* | Terminal outputs `[DONE] Seeded 300 events` |
| **3:30 - 4:30** | Dashboard & Hunting | Refresh `/dashboard` → Click **Event Explorer** | *"The dashboard now displays real-time event counts, severity breakdowns, and filterable log hunting tables."* | KPIs, Pie Chart & Log Table populate |
| **4:30 - 5:30** | Detection Rules | Navigate to `/dashboard/rules` | *"SentriX tests ingested logs against active detection rules like SSH Brute Force and Privilege Escalation."* | Active Detection Rules table |
| **5:30 - 6:30** | Attack Chains | Navigate to `/dashboard/analytics/attack-chains` | *"Rather than isolated alerts, our correlation engine links sequential events into interactive kill-chain storylines."* | React Flow Attack Chain Graph |
| **6:30 - 7:30** | Incidents & Containment | Navigate to `/dashboard/incidents` | *"Incidents present risk-based remediation recommendations such as isolating compromised host IPs."* | Incident drawer & advice cards |
| **7:30 - 8:30** | Settings & Q&A | Navigate to `/dashboard/settings` | *"Settings displays session parameters, active membership role, and multi-tenant security enforcement."* | Active User & Workspace Cards |

---

## 12. Final 30-Second Presentation Conclusion
> "In conclusion, SentriX delivers a complete, multi-tenant SIEM solution combining real-time log ingestion, rule-based threat detection, ML anomaly scoring, attack correlation graphs, and automated remediation guidance. By enforcing strict JWT-level tenant isolation, SentriX enables organizations to monitor and protect their digital assets with total data privacy."
