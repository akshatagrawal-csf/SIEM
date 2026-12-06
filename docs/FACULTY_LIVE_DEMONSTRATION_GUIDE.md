# SentriX SIEM — Faculty Live Demonstration Guide

**Target Environment (Production Cloud + Local Security Lab):**
- **Vulnerable Lab Target:** OWASP Juice Shop (`http://localhost:3000`, Docker container `juiceshop-live`)
- **Log Collector:** Vector `0.63.0` (`start-demo-vector.ps1` + `vector-juice-shop.yaml`)
- **Deployed Backend API:** `https://sentrix-backend-4t40.onrender.com`
- **Deployed Frontend Dashboard:** `https://sentrix-c8v.pages.dev`
- **Demo Account:** `adam` (`org_id: 3`, role: `admin`)
- **Verified Deployed Commit:** `24405fa` (UTC `Z` serialization + `Asia/Kolkata` IST local display)

---

## 1. Preparation Before Faculty Arrives (2 Minutes)

1. **Start OWASP Juice Shop in Docker** (if not already running):
   ```powershell
   docker start juiceshop-live
   ```
   Verify it is up by opening `http://localhost:3000` in your browser.

2. **Open a PowerShell terminal and launch the Vector collector:**
   ```powershell
   cd c:\Users\aksha\Downloads\SIEM-main
   .\start-demo-vector.ps1
   ```
   - The script automatically verifies:
     - `[OK] OWASP Juice Shop reachable at http://localhost:3000`
     - `[OK] Monitored log file: ...\juice-shop-logs\access.log.<date>`
     - `[OK] SentriX backend status: healthy`
   - When prompted for **SentriX username**, type: `adam`
   - When prompted for **SentriX password**, type your password (masked input; never stored on disk).
   - Confirm you see:
     `[OK] Authenticated as adam | role=admin | org_id=3`
     `[OK] Forwarding parsed events to https://sentrix-backend-4t40.onrender.com/api/events`

3. **Keep 2 Browser Tabs Open:**
   - **Tab 1:** `http://localhost:3000` (OWASP Juice Shop)
   - **Tab 2:** `https://sentrix-c8v.pages.dev` → Sign in as `adam` → Open **Dashboard** (`/dashboard`)

---

## 2. Two-Minute Project Introduction (Speaking Script)

> *"Good morning everyone. Our project is **SentriX**, an intelligent, multi-tenant Security Information and Event Management (SIEM) platform.*
>
> *Modern organizations face huge volumes of logs across applications and servers, and analysts need a way to collect telemetry in real time, correlate suspicious behavior, score risk objectively, and manage alerts through a structured response lifecycle.*
>
> *SentriX is built with a **React + TypeScript** frontend deployed on **Cloudflare Pages**, a **FastAPI** backend deployed on **Render**, and a **Neon PostgreSQL** database with strict organization-level multi-tenancy and four RBAC roles (`Admin`, `Manager`, `Analyst`, `Viewer`).*
>
> *For today’s live demonstration, we are not using pre-recorded or fake data. We are running **OWASP Juice Shop** locally as our target web application. **Vector** continuously tails its HTTP access logs, parses and normalizes them in real time, authenticates with a JWT against our deployed Render backend, and streams events into SentriX—where our detection rules, risk scoring engine, and alert lifecycle update the live Cloudflare dashboard."*

---

## 3. Step-by-Step Live Demonstrations

### Demo 1: Normal Application Activity (Baseline & Low False Positives)
1. **What you do:** In **Tab 1** (`http://localhost:3000`), browse the homepage, click 2–3 products, and search for `"apple"`.
2. **What happens in Juice Shop:** Serves normal `200`/`304` HTTP responses and appends standard Apache combined log lines to `juice-shop-logs/access.log.*`.
3. **What Vector collects:** Parses `timestamp`, `source_ip`, `bytes_transferred`, and emits `event_type: "http_request"`, `severity: "Low"`, `failed_attempts: 0`.
4. **What SentriX analyzes & displays:** Switch to **Tab 2** (`https://sentrix-c8v.pages.dev/dashboard/hunting` — **Event Explorer**). New `http_request` events appear with `Low` severity and low risk scores (~`2.0`–`5.8`). **No malicious alerts are generated.**
5. **What to say to faculty:**
   > *"First, I’m generating normal user browsing on OWASP Juice Shop. Vector collects the live HTTP logs and sends them to SentriX. As you can see in Event Explorer, normal traffic is recorded for visibility with `Low` severity and a low risk score, without creating false-positive alerts."*

---

### Demo 2: Failed Logins & Threshold-Based Brute-Force Detection
1. **What you do:** In **Tab 1** (`http://localhost:3000/#/login`), submit **1 invalid login** (`test@local` / `wrong1`), pause ~10 seconds, then submit **4 more invalid logins** (5 total within 5 minutes).
2. **What happens in Juice Shop:** Returns `HTTP 401 Unauthorized` on `/rest/user/login` for each attempt.
3. **What Vector collects:** Emits `event_type: "login_failure"`, `login_status: "failed"`, `failed_attempts: 1`, `severity: "Low"`, `label: "Auth Fail(401):/rest/user/login"`.
4. **What SentriX analyzes & displays:**
   - **After 1st–4th failed logins:** Logged as `Low` (`risk_score` climbs `8.8 → 11.8 → 14.8 → 17.8`) with **no** brute-force alert (avoiding single-typo false positives).
   - **After 5th failed login within 5 minutes:** SentriX’s rolling-window correlation (`event_routes.py`) reaches `RULE-001` (`Brute Force Detection`, threshold `>= 5`), escalates severity to `High`, calculates `risk_score: 54.8` (with `Heuristic Fallback` `malicious` confidence `0.85`), and creates an active **Alert** (`Auth Fail(401):/rest/user/logi detected`).
5. **What to say to faculty:**
   > *"Notice that one failed login does not falsely trigger a brute-force alert. SentriX uses a 5-minute rolling correlation window per source IP and organization. Once the fifth `401` failure arrives, `RULE-001` (`Brute Force Detection`, MITRE `T1110`) fires, raises the risk score, and generates an alert on the Alerts page."*

---

### Demo 3: SQL Injection Probe Detection
1. **What you do:** In **Tab 1** (`http://localhost:3000`), type `1' OR 1=1--` into the Juice Shop search bar and press Enter.
2. **What happens in Juice Shop:** Logs `GET /rest/products/search?q=1'%20OR%201=1--`.
3. **What Vector collects:** Matches SQLi pattern (`' or`, `1=1`) and emits `event_type: "web_exploit_probe"`, `severity: "High"`, `label: "Web Exploit: /rest/products/se"`.
4. **What SentriX analyzes & displays:** `RULE-008` (`Web Exploit / Injection Probe`, MITRE `T1190 / Initial Access`) triggers with `High` severity and creates an alert in **Alerts** (`/dashboard/alerts`). *(Note: SentriX accurately classifies this as an unconfirmed web exploit probe rather than a confirmed database compromise or privilege escalation.)*
5. **What to say to faculty:**
   > *"Here I’m sending a controlled SQL injection probe. Vector identifies the SQLi pattern in the HTTP path, and SentriX’s `RULE-008` (`Web Exploit / Injection Probe`, MITRE `T1190`) classifies it as a `High`-severity probe and generates an alert—without overclaiming a confirmed privilege escalation."*

---

### Demo 4: Alert Lifecycle, Risk Scoring & RBAC (Dashboard Walkthrough)
1. **What you do:** In **Tab 2**, open **Alerts** (`/dashboard/alerts`) → click any newly generated alert to open **Alert Details** (`/dashboard/alerts/:id`).
   - Point out **Severity**, **MITRE Tactic/Technique**, **Dedup Count**, and **Engine Audit Log**.
   - Click **ACKNOWLEDGE**, add an annotation comment, and click **RESOLVE**.
   - Open **Settings** (`/dashboard/settings`) to show **Organization User & Role Management** (Admin-only) and **Audit Reports & Export** (PDF/CSV).
2. **What to say to faculty:**
   > *"Every alert follows a strict state machine (`new → acknowledged → investigating → escalated → resolved → closed`) with an immutable audit trail. We can also export tenant-scoped PDF/CSV security and system audit reports and manage `Admin`, `Manager`, `Analyst`, and read-only `Viewer` permissions per organization."*

*(Note on 404 Reconnaissance: Juice Shop serves an Angular SPA fallback that returns HTTP `200`/`304` for unknown UI/asset paths like `/assets/nonexistent.png`. For a **genuine HTTP 404**, request `http://localhost:3000/api/Products/999999`, which logs `Recon 404: /api/Products/99999` as `Low` with `risk_score: 5.8` and no alert; SentriX requires `>= 10` 404s within 5 minutes before escalating to `RULE-002` Port Scan Detection.)*

### 6. Q: How does SentriX handle timezones between backend logs and the browser?
   **A:** All events and alerts are stored in PostgreSQL in **UTC** and serialized in API/WebSocket JSON with an explicit `Z` suffix (e.g., `2026-12-06T17:18:45Z`). The React frontend parses every UTC timestamp once via `utils/time.ts` (`parseUtcTimestamp`) and renders local `Asia/Kolkata (IST)` times (`22:48:45`) and accurate relative times (e.g., `less than a minute ago`).

---

## 6. Clean Shutdown After Presentation
1. Press `Ctrl+C` in the PowerShell window running `start-demo-vector.ps1` (the script automatically clears `$env:SENTRIX_TOKEN` on exit).
2. Optionally stop Juice Shop:
   ```powershell
   docker stop juiceshop-live
   ```

---

## 5. Likely Faculty Viva Questions & Accurate Answers

1. **Q: How does SentriX isolate data between different organizations?**
   **A:** Every tenant-owned table (`security_events`, `alerts`, `detection_rules`, `attack_chains`, `compliance_violations`, `incident_recommendations`, `rule_execution_history`) has a non-nullable `org_id` foreign key to `organizations.id`. Every authenticated query filters strictly by `current_user["org_id"]` derived from the verified JWT and `OrganizationMembership`.
2. **Q: Is the cloud deployment running real ML `.pkl` models or a fallback?**
   **A:** In local development with trained `.pkl` artifacts (`random_forest.pkl`, `decision_tree.pkl`, `logistic_regression.pkl`), SentriX runs scikit-learn inference over 8 extracted features. Because `.pkl` binaries are gitignored, the cloud Render deployment safely uses the deterministic `Heuristic Fallback` in `ml_service.py` combined with static/dynamic rules and composite risk scoring.
3. **Q: How do you prevent alert flooding during a brute-force attack?**
   **A:** `alert_engine.py` uses `create_or_dedup_alert` with a 5-minute `dedup_key` window (`{rule_id}_{source_ip}_{title}`). Repeated triggers increment `dedup_count` and update `updated_at` instead of creating duplicate alerts.
4. **Q: Why did you choose Vector for log collection?**
   **A:** Vector is a lightweight, high-performance agent that tails rotating log files with checkpoints (avoiding duplicate replay on restarts), parses Apache combined logs cleanly in VRL, and forwards JSON over HTTPS with Bearer token authentication.
5. **Q: How is the 0–100 Risk Score calculated?**
   **A:** `risk_scoring.py` computes a weighted composite score: ML prediction/confidence (up to 40 pts) + Rule Severity (up to 25 pts) + Failed Auth attempts (up to 15 pts) + Origin Country Risk (2 or 10 pts) + Data Transfer Volume (up to 10 pts), clipped to `[0.0, 100.0]`.
