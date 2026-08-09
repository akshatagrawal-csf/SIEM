# 🎓 SentriX — Faculty Evaluation & Presentation Report

**Project Title:** SentriX — Intelligent Multi-Tenant SIEM & Security Analytics Platform  
**Live Frontend:** [https://siem-delta.vercel.app](https://siem-delta.vercel.app)  
**Live Backend API:** Render (`https://siem-tjys.onrender.com`)  
**Technology Stack:** Python (FastAPI), React 19, TypeScript, PostgreSQL / SQLite, Scikit-Learn, Pytest, Tailwind CSS  

---

## 📌 Executive Abstract

**SentriX** is an enterprise-grade Security Information and Event Management (SIEM) platform designed for centralized Security Operations Center (SOC) monitoring. It addresses the core cybersecurity challenge of **log fatigue and disconnected threat signals** by combining:

1. **Automated Static Rule Detection** (known attack signatures)
2. **Machine Learning Anomaly Classification** (Random Forest model for unknown behavioral threats)
3. **Composite 0–100 Risk Scoring** (weighting ML confidence, rule severity, failed logins, country risk, and data volume)
4. **MITRE ATT&CK Attack Chain Correlation** (linking isolated alerts sharing an IP into multi-stage attack storylines)
5. **Strict Multi-Tenant JWT Context Isolation** (guaranteeing 100% data privacy between tenant organizations)

---

## 🎙️ Step-by-Step Live Presentation Script (5–7 Minutes)

### Phase 1: Organization Registration & Multi-Tenant Proof (1 Minute)
1. Open **[https://siem-delta.vercel.app](https://siem-delta.vercel.app)** on screen.
2. Click **Sign Up** and register a fresh organization:
   - **Username:** `faculty_evaluator`
   - **Password:** `SecurePass123!`
   - **Organization Name:** `UPES Security Lab`
   - **Organization Slug:** `upes-lab`
3. Point out that the dashboard starts with **0 Total Events** and **0 Alerts**.
4. **Verbal Script:**  
   > *"Notice that our newly created organization starts completely clean. This demonstrates our strict multi-tenant database architecture. Every database query automatically appends `.where(Model.org_id == claim)` derived from verified JWT tokens, ensuring complete data privacy between tenant organizations."*

---

### Phase 2: Real-Time Telemetry & Live Attack Simulation (2 Minutes)
1. Open terminal on your laptop and run the live traffic simulator against your backend:
   ```bash
   python traffic_sim.py --api https://siem-tjys.onrender.com --username faculty_evaluator --password SecurePass123! --speed 2
   ```
2. Return to the browser window (do **NOT** refresh).
3. Watch the dashboard update live via WebSockets:
   - **Total Events** counter ticking up.
   - **Active Alerts** firing.
   - **Event Telemetry Timeline** plotting event volume over time.
   - **Notification Bell** icon displaying unread badge count (`9+`).
4. Click the **Notification Bell icon** at the top right to open the live Security Notifications Dropdown listing high & critical alerts.
5. **Verbal Script:**  
   > *"We are now streaming live enterprise attack scenarios—including SSH brute force, port scans, and data exfiltration bursts—directly to our Render API. Notice that without refreshing the page, WebSockets instantly push real-time updates to our React frontend UI."*

---

### Phase 3: Security Analytics, Detection Rules & MITRE ATT&CK (2 Minutes)
1. Navigate to **Detection Rules**:
   - Show the 5 pre-configured active rules (*SSH Brute Force Detection*, *Port Scanning Sweep*, *Data Exfiltration Burst*, *Privilege Escalation Attempt*, *High-Risk Geography Access*).
2. Navigate to **Rule Analytics / Threat Analytics**:
   - Point out **Attack Categories** bar chart (*port_scan*, *ssh_brute_force*, *login_failure*, *privilege_escalation*, *data_exfiltration*).
   - Point out **Top Source IPs** and **Top Targeted Ports** (SSH 22, HTTPS 443, SMB 445).
   - Point out **MITRE ATT&CK Matrix Mapping** showing tactics (*Reconnaissance T1046*, *Initial Access T1078*, *Credential Access T1110*, *Privilege Escalation T1548*, *Exfiltration T1048*).
3. Navigate to **Attack Chains**:
   - Show how isolated security alerts from source IP `185.220.101.35` are correlated into a multi-stage attack storyline across time windows.
4. **Verbal Script:**  
   > *"Instead of forcing analysts to inspect 1,000 raw log lines, SentriX automatically correlates related events into MITRE ATT&CK kill chains, allowing security teams to understand the entire attack lifecycle at a glance."*

---

### Phase 4: Automated Incident Response & Verification (1 Minute)
1. Navigate to **Alerts** or **Incidents**.
2. Open an alert detail drawer to highlight automated remediation guidance:
   - Containment action: *Isolate source IP and revoke credentials*.
3. Mention backend reliability: **77/77 passing automated unit and integration tests**.
4. **Verbal Script:**  
   > *"SentriX provides automated risk-based response recommendations to reduce Mean Time to Respond (MTTR). The platform is fully backed by an automated 77-test Pytest suite."*

---

## 🛠️ Architecture & Processing Pipeline

When a security log payload arrives at `POST /api/events`, it passes through 5 processing layers:

```text
[ Incoming Log Payload ]
           │
           ▼
  1. Rule Engine Evaluation ──► Matches JSON detection rules (e.g. failed_attempts > 5)
           │
           ▼
  2. Scikit-Learn ML Model ───► Random Forest classifier predicts 'normal' vs 'malicious'
           │
           ▼
  3. Risk Scoring Engine ─────► Computes composite 0–100 risk score
           │
           ▼
  4. Alert & Chain Engine ────► Generates high/critical alerts & correlates attack stages
           │
           ▼
  5. WebSocket Broadcast ─────► Pushes telemetry directly to React frontend
```

---

## 📊 Composite Risk Score Formula

$$\text{Risk Score} = \text{ML Component (40\%)} + \text{Rule Severity (25\%)} + \text{Failed Auth (15\%)} + \text{Country Risk (10\%)} + \text{Data Volume (10\%)}$$

* **ML Component (0–40 pts):** `prediction_malicious * confidence * 40`
* **Rule Severity (0–25 pts):** `Critical (25)`, `High (18.75)`, `Medium (11.25)`, `Low (3.75)`
* **Failed Auth (0–15 pts):** `min(15.0, failed_attempts * 3.0)`
* **Origin Country (0–10 pts):** `10 pts` if country is high-risk (`RU`, `CN`, `IR`, `KP`)
* **Exfiltration Volume (0–10 pts):** `10 pts` if transfer exceeds `500MB`

---

## ❓ Top 10 Faculty Viva Q&A

### Q1: How is multi-tenant isolation enforced?
> **Answer:** *"Multi-tenancy is enforced at the database query layer using JWT tokens. When a user logs in, SentriX issues a signed Bearer JWT containing `user_id`, `org_id`, and `role`. Every backend route extracts `org_id` from the verified token and appends `.where(Model.org_id == claim)` to all database queries."*

### Q2: Why use both static rules and Machine Learning?
> **Answer:** *"Static rules excel at detecting known signature patterns (like 5 failed SSH logins). Machine learning (Random Forest) excels at detecting unknown or novel behavioral anomalies based on high-dimensional feature vectors (port, protocol, byte volume, failed attempts)."*

### Q3: How does real-time streaming work without page reloads?
> **Answer:** *"We use FastAPI WebSockets (`/ws/events`). When a new log event is ingested via `POST /api/events`, the server broadcasts the validated JSON payload directly to active WebSocket subscribers authenticated for that organization."*

### Q4: What database does SentriX use?
> **Answer:** *"SentriX uses PostgreSQL on Render for production and SQLite for local development, managed via SQLAlchemy 2.0 Async ORM and Alembic migrations."*

### Q5: How are Attack Chains generated?
> **Answer:** *"The correlation engine groups non-normal events sharing a source IP within a rolling time window. It orders them chronologically into stages (Reconnaissance → Initial Access → Privilege Escalation → Exfiltration) mapped to MITRE ATT&CK tactics."*

### Q6: How do you handle password security?
> **Answer:** *"Passwords are hashed using `bcrypt` with random salt generation before database persistence. Plaintext passwords are never stored."*

### Q7: What is the purpose of `traffic_sim.py`?
> **Answer:** *"It is a live traffic generator that simulates realistic network telemetry (normal activity interspersed with SSH brute force, port scans, and exfiltration bursts) to demonstrate live ingestion and real-time dashboard updates during evaluation."*

### Q8: What frontend framework and design system did you use?
> **Answer:** *"React 19 with TypeScript, Vite, Tailwind CSS, Recharts for timeseries data, and Lucide React icons."*

### Q9: How do you handle high request volume or API security?
> **Answer:** *"We use CORS origin filtering, nosniff/XSS HTTP security headers, Pydantic v2 payload validation, and JWT token expiry."*

### Q10: How did you test backend reliability?
> **Answer:** *"We wrote an automated 77-test Pytest suite covering authentication, API endpoints, rule execution, ML predictions, and cross-tenant security isolation."*
