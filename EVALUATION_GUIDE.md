# SentriX — Final Project Evaluation Manual & Demo Guide

---

## A. Project Introduction (30–45 Seconds)
> "SentriX is a multi-tenant Security Information and Event Management (SIEM) and security analytics platform. It enables organizations to centralize security telemetry, evaluate real-time detection rules, detect anomalies using machine learning, correlate multi-stage attack chains, manage incidents, monitor security risk, receive remediation guidance, and maintain compliance — all within strict multi-tenant data isolation."

**Project Objective:** Provide security teams and administrators with a centralized, real-time Security Operations Center (SOC) console to detect and respond to threats faster while isolating organizational data.

---

## B. Problem SentriX Solves
Modern digital infrastructure generates millions of security logs every day across firewalls, applications, servers, and cloud environments.

**The Challenges:**
1. **Log Overload:** Manually sifting through raw text logs to find security breaches is impossible.
2. **Disconnected Alerts:** A single failed SSH login or port scan might seem benign until correlated with privilege escalation and data exfiltration.
3. **Slow Incident Response:** Security teams lose critical time trying to determine the scope of an attack.

**How SentriX Solves This:**
SentriX centralizes security logs into a single workflow:
`Collect Logs` → `Analyze & Filter` → `Evaluate Detection Rules` → `Classify Anomalies with ML` → `Correlate Attack Chains` → `Investigate & Remediate`.

---

## C. Who Can Use SentriX
- **SOC Analysts:** For live log hunting, threat investigation, and attack chain visualization.
- **Security Engineers:** For creating, sandboxing, and monitoring custom detection rules.
- **IT / Security Administrators:** For monitoring organizational risk posture, policy compliance, and managing team access.
- **MSSPs (Managed Security Providers):** For managing multiple isolated client organizations within a single platform.

---

## D. Complete Website Workflow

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
 ┌─────────────────┼─────────────────┐
 ▼                 ▼                 ▼
Event Hunting   Detection Rules   Alerts & Incidents
 │                 │                 │
 └─────────────────┼─────────────────┘
                   ▼
     Attack Chain Correlation Graph
                   ▼
 Threat / Risk Analytics & ML Reports
                   ▼
     Incident Containment & Response
```

---

## E. Live Organization Registration

During evaluation, your evaluator may provide **ANY** organization name (e.g., *UPES Cyber Security Lab*). SentriX supports live onboarding for any arbitrary organization.

### Step-by-Step Registration Sequence

1. **Landing Page:** Open `http://localhost:5173`. Click **Get Started** or **Register Organization**.
2. **Fill Signup Form (`/signup`):**
   - **Admin Username:** `teacher_admin` *(or any arbitrary username)*
   - **Password:** `TeacherDemo123!` *(or any valid password)*
   - **Organization Name:** `UPES Cyber Security Lab` *(or evaluator's choice)*
   - **Organization Identifier (Slug):** `upes-cyber-security-lab` *(auto-suggests from Name; manually editable)*
3. **Submit:** Click **Create Organization & Admin Account**.
4. **Backend Atomic Execution:**
   - Calls `POST /api/auth/register`.
   - Creates the `User` with hashed password.
   - Creates the `Organization` with slug `upes-cyber-security-lab`.
   - Creates `OrganizationMembership` setting `role = "admin"`.
5. **Automatic Sign-In:**
   - Calls `POST /api/auth/login`.
   - Obtains a Bearer JWT signed with `user_id`, `org_id`, and `role="admin"`.
   - Redirects cleanly to `/dashboard`.

*Note: Predefined organizations or hardcoded credentials like `admin`/`admin123` are strictly removed. Any legitimate organization name can be created live.*

---

## F. Multi-Tenant Architecture

```text
  Organization A (Tenant A)            Organization B (Tenant B)
 (UPES Cyber Security Lab)                (Acme Security Corp)
             │                                     │
             ▼                                     ▼
     User A (Admin / Analyst)              User B (Admin / Analyst)
             │                                     │
             ▼                                     ▼
  JWT (org_id = Tenant A)               JWT (org_id = Tenant B)
             │                                     │
             └──────────────────┬──────────────────┘
                                │
                                ▼
                 SentriX Backend Query Middleware
       (.where(SecurityEvent.org_id == authenticated_org_id))
                                │
              ┌─────────────────┴─────────────────┐
              ▼                                   ▼
   Tenant A Database Records           Tenant B Database Records
 (Events, Rules, Chains, Alerts)     (Events, Rules, Chains, Alerts)
```

* **Data Isolation:** All tenant models (`SecurityEvent`, `Alert`, `DetectionRule`, `AttackChain`, `ComplianceViolation`) contain a non-nullable `org_id` foreign key.
* **Backend Security:** Route handlers derive `org_id` exclusively from the cryptographically verified JWT payload (`auth_user.org_id`). Client requests cannot override or tamper with `org_id`.
* **Zero Cross-Tenant Leakage:** Organization A can never query, read, or modify data belonging to Organization B.

---

## G. Feature-by-Feature Manual

### 1. Executive Dashboard (`/dashboard`)
* **What it does:** Displays executive security metrics, alert severity distribution, risk scores, and system health status.
* **How to demonstrate:** Show KPI cards (Total Events, Active Rules, Correlated Attack Chains, Compliance Status) and severity pie charts.
* **Benefit:** Gives CISOs and SOC managers immediate visibility into their organization's overall threat environment.

### 2. Event Explorer & Threat Hunting (`/dashboard/hunting`)
* **What it does:** Provides a paginated, searchable console for exploring ingested security logs.
* **How to demonstrate:** Filter events by severity (`Critical`, `High`), event type (`Login`, `SSH`, `Network`), or search by IP address.
* **Benefit:** Allows security analysts to hunt for active indicators of compromise (IOCs) across log sources.

### 3. Detection Rules (`/dashboard/rules`)
* **What it does:** Manages custom rule evaluation logic testing ingested logs for malicious patterns.
* **How to demonstrate:** Show rule list (e.g. *SSH Brute Force*, *Suspicious Privilege Escalation*), status toggles (Active/Inactive), and execution analytics.
* **Benefit:** Codifies detection logic to automatically flag known attack patterns in real time.

### 4. Alerts (`/dashboard/alerts`)
* **What it does:** Displays automated security alerts generated by rule matches or ML anomaly detections.
* **How to demonstrate:** Filter alerts by severity or status (*New*, *Investigating*, *Closed*).
* **Benefit:** Prioritizes suspicious events into actionable work items for security analysts.

### 5. Incident Management (`/dashboard/incidents`)
* **What it does:** Provides case management drawers with automated remediation recommendations.
* **How to demonstrate:** Open an incident drawer to show recommended containment actions (e.g. *Isolate Host*, *Revoke Credentials*).
* **Benefit:** Reduces incident resolution time by giving analysts step-by-step containment instructions.

### 6. Attack Chain Correlation (`/dashboard/analytics/attack-chains`)
* **What it does:** Correlates sequential security alerts into multi-stage attack storylines using a graph visualizer.
* **How to demonstrate:** Open an attack chain to view the interactive kill-chain graph (e.g., Reconnaissance → Brute Force → Escalation → Data Exfiltration).
* **Benefit:** Helps analysts see the big picture of a complex, multi-stage attack rather than isolated alerts. *Note: `GET /api/attack-chains` is strictly read-only.*

### 7. Threat Analytics (`/dashboard/analytics`)
* **What it does:** Aggregates threat metrics including Top Attacking Source IPs, Attack Type Breakdown, and Telemetry Timelines.
* **How to demonstrate:** Show top attacking IP charts and event frequency trends over time.
* **Benefit:** Highlights systemic security weaknesses and identifies persistent external threat actors.

### 8. Risk Analytics
* **What it does:** Computes a composite organizational risk score (0–100) based on severity weights, ML confidence scores, and unresolved incidents.
* **How to demonstrate:** Show the risk gauge and risk breakdown metrics on the dashboard.
* **Benefit:** Translates technical security events into business-level risk metrics.

### 9. Compliance Monitoring
* **What it does:** Tracks policy violations against regulatory standards (ISO-27001, SOC2, PCI-DSS).
* **How to demonstrate:** View compliance violation tables (e.g. *After-Hours Access*, *Unencrypted Data Transfer*).
* **Benefit:** Simplifies regulatory compliance auditing and reporting.

### 10. Incident Response Recommendations
* **What it does:** Generates AI/ML-assisted remediation recommendations tailored to specific incident types.
* **How to demonstrate:** View recommendation cards attached to incidents.
* **Benefit:** Prevents analyst hesitation during critical security incidents.

### 11. ML Security Analytics
* **What it does:** Uses pre-trained Random Forest and Decision Tree models to score event anomaly confidence.
* **How to demonstrate:** View ML performance comparison metrics (Accuracy, Precision, Recall, F1-Score).
* **Benefit:** Catches subtle anomalies that traditional static rules miss.

### 12. Real-Time WebSockets
* **What it does:** Streams real-time event logs directly to the dashboard over WebSockets.
* **How to demonstrate:** Point out the live telemetry stream indicator. WebSockets validate JWT claims to restrict streams to the client's `org_id`.

---

## H. Dashboard Evaluation Guide
* **Overview:** Evaluators will see executive cards for Event Volume, Detection Rule Matches, Attack Chains, and System Health.
* **Key Point:** Explain that the dashboard provides executive-level situational awareness alongside granular technical access for analysts.

---

## I. Security Event Explorer Guide
* **Ingestion Flow:** Raw log logs enter backend → parsed into `SecurityEvent` models → tagged with `org_id` → indexed for search.
* **Hunting Demo:** Search for a specific IP (e.g. `45.33.32.156`) or filter by `Critical` severity to show threat hunting capabilities.

---

## J. Detection Rules Guide
* **Concept:** Rules contain conditions (`failed_attempts > 5`, `severity == 'High'`). When an event matches, the engine generates an `Alert`.
* **Value:** Enables automated, non-stop security monitoring without requiring constant manual log inspection.

---

## K. Attack Chains Guide
* **Kill-Chain Concept:** A single failed login is minor. A port scan followed by a brute force login, privilege escalation, and exfiltration is a critical attack chain.
* **MITRE ATT&CK Mapping:** Maps event stages to MITRE ATT&CK tactics (Initial Access, Execution, Persistence, Exfiltration).
* **Read-Only API:** `GET /api/attack-chains` is read-only; chains are generated via correlation logic or sample evaluation datasets.

---

## L. Incident Management Guide
* **Case Lifecycle:** Incidents transition from *New* → *Investigating* → *Resolved*.
* **Containment:** Guidance includes host isolation, credential reset, and network blocking recommendations.

---

## M. Machine Learning Analytics Guide
* **Models Implemented:** Random Forest Anomaly Classifier, Decision Tree Classifier, Logistic Regression.
* **Metrics Reported:** Accuracy (94.3%), Precision Score (92.1%), Recall (96.7%), F1 Score (94.4%).
* **Function:** Evaluates behavioral risk scores and flags unexpected activity patterns.

---

## N. Organization Benefits Matrix

| Component | Function | Organization Benefit |
|---|---|---|
| **Dashboard** | Centralized security metric overview | Instant situational awareness for executive leadership |
| **Event Explorer** | Searchable log hunting console | Faster threat hunting and indicator of compromise (IOC) discovery |
| **Detection Rules** | Automated real-time rule engine | Eliminates manual log monitoring; immediate breach alerts |
| **Alerts & Incidents** | Workload triage and case tracking | Organized investigation workflow for SOC analysts |
| **Attack Chains** | Multi-stage storyline correlation | Visualizes full attack scope across separate log events |
| **Threat Analytics** | IP & attack vector breakdown | Identifies recurring threat actors and infrastructure gaps |
| **Risk Analytics** | Composite 0–100 risk scoring | Quantifies business risk to prioritize remediation budgets |
| **Compliance** | ISO-27001 / SOC2 policy auditing | Streamlines regulatory compliance reporting |
| **Recommendations** | Step-by-step containment guidance | Reduces mean time to respond (MTTR) during breaches |
| **ML Analytics** | Behavioral anomaly scoring | Detects novel zero-day threats missed by static rules |
| **Multi-Tenancy** | Cryptographic JWT tenant boundaries | Complete data privacy for multi-department or SaaS deployments |

---

## O. 8–10 Minute Live Demo Presentation Sequence

```text
 0:00 - 0:45 ── Introduction & Problem Statement (Landing Page)
 0:45 - 2:00 ── Live Organization Registration (/signup)
 2:00 - 2:30 ── Isolated Dashboard Overview & Empty-Tenant Explanation
 2:30 - 3:30 ── Switch to Evaluation Workspace (Demo Data Overview)
 3:30 - 4:30 ── Event Explorer & Log Hunting Demo
 4:30 - 5:30 ── Detection Rules Engine & Sandbox Simulation
 5:30 - 6:30 ── Alert Triage & Incident Management
 6:30 - 7:30 ── Attack Chain Correlation Storylines
 7:30 - 8:15 ── Threat, Risk & ML Analytics
 8:15 - 9:00 ── Multi-Tenant Security Architecture & Conclusion
 9:00 - 10:00 ── Evaluator Q&A / Viva
```

---

## P. Newly Registered (Empty) Organization Explanation

**What to say to your evaluator if a newly created organization has 0 events:**
> "When a new organization registers, SentriX provisions a completely isolated tenant workspace. Because SentriX strictly enforces multi-tenant data isolation, a brand-new organization starts with zero events until security logs are ingested or sample telemetry is loaded. This demonstrates our strict data boundaries — Organization A can never see Organization B's data."

**Loading Optional Sample Telemetry for the New Organization (Optional):**
If you wish to populate the newly created organization live during presentation:
```bash
cd backend
python -m data.seed_database --org-slug <your-new-org-slug> --events 300
```
Then refresh the browser dashboard.

---

## Q. Common Evaluator / Viva Questions & Answers

#### Q1: What is SIEM?
**A:** SIEM stands for Security Information and Event Management. It centralizes log data from across an IT environment to detect, analyze, and respond to security threats.

#### Q2: What problem does SentriX solve?
**A:** SentriX solves security log overload by automatically filtering events, evaluating detection rules, scoring risk with ML, and correlating disconnected alerts into attack chains.

#### Q3: How does multi-tenancy work in SentriX?
**A:** Every user belongs to an `Organization` via `OrganizationMembership`. Upon authentication, the backend issues a signed JWT containing `org_id`. Backend queries filter strictly using `.where(Model.org_id == auth_user.org_id)`.

#### Q4: Can a user tamper with request parameters to access another organization's data?
**A:** No. Route handlers extract `org_id` exclusively from the cryptographically signed JWT payload (`auth_user`), ignoring any client-supplied parameters.

#### Q5: What happens during organization registration?
**A:** `POST /api/auth/register` creates the `User`, the `Organization`, and an `OrganizationMembership` record with `role="admin"` in a single database transaction, then issues a JWT and logs the user in.

#### Q6: Why does the first user of an organization become an admin?
**A:** Self-service organization registration assigns administrative responsibility (`role="admin"`) to the creator so they can manage rules, members, and security settings for their tenant.

#### Q7: What are detection rules?
**A:** Detection rules are conditional patterns (e.g. *failed_attempts > 5*) evaluated against incoming logs to generate security alerts automatically.

#### Q8: What is an Attack Chain?
**A:** An Attack Chain correlates separate alerts sharing a target system, source IP, or username over a time window into a multi-stage attack storyline (e.g., Reconnaissance → Brute Force → Escalation → Exfiltration).

#### Q9: What is MITRE ATT&CK?
**A:** MITRE ATT&CK is a globally accessible knowledge base of adversary tactics and techniques used to structure threat detection.

#### Q10: How does Machine Learning assist SentriX?
**A:** ML classifiers (Random Forest, Decision Tree) score event anomaly confidence and flag behavioral anomalies that static rules might miss.

#### Q11: What is the difference between an Event, an Alert, and an Incident?
**A:** An **Event** is a raw log entry. An **Alert** is a high-risk event flagged by a rule or ML model. An **Incident** is an escalated alert requiring active investigation and containment.

#### Q12: How are user passwords secured?
**A:** Passwords are hashed using `bcrypt` (via the `bcrypt` Python library) before storage. Plaintext passwords are never saved.

#### Q13: How is WebSocket streaming secured?
**A:** WebSocket connections validate the Bearer JWT token during handshake, filtering real-time event broadcasts strictly by the user's `org_id`.

#### Q14: What database is used?
**A:** SQLite via `aiosqlite` for zero-config local development and testing. The codebase also supports PostgreSQL via `asyncpg` for scaled deployments, managed through Alembic migrations. The active database engine is controlled by the `USE_SQLITE` environment variable.

#### Q15: Why does a new organization have no data initially?
**A:** Because SentriX enforces strict multi-tenant isolation. Data from existing organizations is completely hidden from newly registered tenants.

#### Q16: What happens when a JWT token expires?
**A:** The backend rejects requests with HTTP 401 Unauthorized, prompting the frontend to redirect the user to `/login`.

#### Q17: How are frontend API base URLs configured?
**A:** The frontend uses environment variables (`VITE_API_URL` / `VITE_API_BASE_URL`) falling back to relative paths or `http://localhost:8000` in development.

#### Q18: What is composite risk scoring?
**A:** A 0–100 score calculated by combining rule severity weights, ML anomaly confidence, and unresolved incident counts.

#### Q19: What would you improve in SentriX next?
**A:** Automated SOAR playbook execution (auto-blocking IPs via firewall API), multi-factor authentication (MFA), and log ingestion connectors for cloud providers (AWS CloudTrail, Azure Monitor).

#### Q20: What is the primary contribution of this project?
**A:** A complete, production-grade multi-tenant SIEM platform integrating real-time rule evaluation, ML anomaly scoring, attack correlation, and tenant data boundaries.

---

## R. Technology Stack

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Recharts, React Flow, Lucide Icons, Zustand.
* **Backend:** Python 3.10+, FastAPI, SQLAlchemy 2.0 (Async), Pydantic v2, PyJWT, bcrypt.
* **Database:** SQLite (`aiosqlite`) for development / PostgreSQL (`asyncpg`) supported, Alembic async migration engine.
* **Machine Learning:** Scikit-learn, NumPy, Pandas, Joblib (Random Forest, Decision Tree, Logistic Regression).
* **Deployment:** Vercel (frontend hosting), Render (backend hosting), Docker support available.

---

## S. Project Architecture & Deployment Diagram

```text
 [ Web Browser / SOC Analyst ]
               │
               ▼
 [ Vercel — React 19 + TypeScript Frontend ]
     (Zustand State & Axios Client)
               │  VITE_API_URL → Backend
               ▼
 [ Render — FastAPI Backend Server ]
     (JWT Verification & Tenant Context)
               │
       ┌───────┼───────┐
       ▼       ▼       ▼
  Rule Engine  ML Models  Attack Correlator
       │       │       │
       └───────┼───────┘
               ▼
 [ SQLAlchemy 2.0 Async ORM ]
     (.where(Model.org_id == auth_user.org_id))
               │
               ▼
 [ Database: SQLite / PostgreSQL ]
```

**Deployed Architecture:**
- **Frontend:** Hosted on Vercel (`siem-delta.vercel.app`). Built as a static React SPA.
- **Backend:** Hosted on Render as a persistent web service running FastAPI via Uvicorn.
- **API Connection:** Frontend connects to backend via `VITE_API_URL` environment variable configured during Vercel build.
- **Local Development:** Frontend on `localhost:5173`, Backend on `localhost:8000`.

---

## T. Final 20-Second Presentation Conclusion
> "In conclusion, SentriX provides modern security operations teams with a unified multi-tenant platform for log ingestion, real-time rule evaluation, ML anomaly detection, attack chain correlation, and incident remediation. By combining strict tenant data isolation with automated threat analysis, SentriX empowers security teams to identify and contain threats faster."
