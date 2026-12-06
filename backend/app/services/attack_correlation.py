"""
SIEM Analytics System - Attack Correlation Engine

Correlates disparate security events into coherent multi-stage attack chains based on:
  - Common source IP address
  - Temporal proximity (4-hour rolling windows)
  - Minimum multi-stage threshold (>= 2 suspicious events in window)
  - Attack stage progression sequence
"""
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta, timezone


CORRELATION_WINDOW = timedelta(hours=4)

STAGE_SEVERITY = {
    "Port Scan": "Low",
    "Brute Force": "High",
    "Suspicious Login": "High",
    "Web Exploit Probe": "High",
    "Privilege Escalation": "Critical",
    "Data Exfiltration": "Critical",
    "Malware": "Critical",
}

SUSPICIOUS_EVENT_TYPES = {
    "login_failure",
    "web_exploit_probe",
    "privilege_change",
    "port_scan",
    "malware_detected",
    "data_exfiltration",
}


def is_suspicious_event(evt: dict) -> bool:
    """Return True for genuine security/suspicious events; exclude normal HTTP browsing."""
    label = str(evt.get("label") or "").strip()
    if label == "Normal":
        return False

    event_type = str(evt.get("event_type") or "").lower()
    severity = str(evt.get("severity") or "Low")
    has_rule = bool(evt.get("rule_triggered"))
    is_malicious = str(evt.get("ml_prediction") or "").lower() == "malicious"

    # Normal low-severity HTTP browsing/404 without any triggered rule never forms an attack chain
    if event_type == "http_request" and severity == "Low" and not has_rule:
        return False

    return (
        severity in ("Medium", "High", "Critical")
        or has_rule
        or is_malicious
        or event_type in SUSPICIOUS_EVENT_TYPES
        or bool(label)
    )


def _classify_stage_and_mitre(evt: dict) -> tuple[str, str]:
    """Map an event to a concise stage name (<=30 chars) and MITRE ATT&CK context."""
    label = str(evt.get("label") or "")
    rule = str(evt.get("rule_triggered") or "")
    event_type = str(evt.get("event_type") or "").lower()
    combined = f"{label} {rule} {event_type}".lower()

    if "brute force" in combined or "auth fail" in combined or event_type == "login_failure":
        stage = "Brute Force" if "brute force" in combined else "Auth Failure"
        return stage[:30], "T1110 (Credential Access)"
    if "web exploit" in combined or "sqli" in combined or event_type == "web_exploit_probe":
        return "Web Exploit Probe", "T1190 (Initial Access)"
    if "port scan" in combined or event_type in ("port_scan", "network_connection"):
        return "Port Scan / Recon", "T1046 (Reconnaissance)"
    if "privilege" in combined or event_type == "privilege_change":
        return "Privilege Escalation", "T1548 (Privilege Escalation)"
    if "exfiltration" in combined or event_type == "data_exfiltration":
        return "Data Exfiltration", "T1048 (Exfiltration)"
    if "malware" in combined or event_type == "malware_detected":
        return "Malware C2", "T1071 (Command and Control)"
    if "suspicious login" in combined:
        return "Suspicious Login", "T1078 (Initial Access)"

    raw_stage = label or event_type or "Suspicious Activity"
    return raw_stage[:30], "Unmapped"


def _parse_timestamp(val: Any) -> Optional[datetime]:
    """Parse datetime or ISO/space-delimited timestamp string into timezone-naive UTC datetime."""
    if isinstance(val, datetime):
        if val.tzinfo is not None:
            return val.astimezone(timezone.utc).replace(tzinfo=None)
        return val
    if isinstance(val, str) and val.strip():
        s = val.strip().replace("Z", "+00:00")
        try:
            dt = datetime.fromisoformat(s)
            if dt.tzinfo is not None:
                return dt.astimezone(timezone.utc).replace(tzinfo=None)
            return dt
        except ValueError:
            pass
        for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M:%S.%f"):
            try:
                return datetime.strptime(s, fmt)
            except ValueError:
                continue
    return None


def correlate_events(events: List[dict]) -> List[dict]:
    """
    Correlate a list of security event dictionaries into multi-stage attack chains.
    Splits events per source IP into separate chains whenever the gap between
    consecutive suspicious events exceeds 4 hours, and requires at least 2 events
    per window to form a multi-stage chain.

    Returns:
        List[dict]: List of attack chain records with embedded stages
    """
    chains_by_ip: Dict[str, List[dict]] = {}

    # Group suspicious events by source IP (exclude benign normal browsing)
    for evt in events:
        ip = evt.get("source_ip")
        if not ip or not is_suspicious_event(evt):
            continue
        chains_by_ip.setdefault(ip, []).append(evt)

    attack_chains = []

    for ip, ip_events in chains_by_ip.items():
        if len(ip_events) < 2:
            # Single isolated events do not constitute a multi-stage attack chain
            continue

        # Sort events chronologically using parsed datetime (fallback to epoch)
        ip_events.sort(key=lambda x: _parse_timestamp(x.get("timestamp")) or datetime.min)

        # Split sorted events into rolling 4-hour temporal windows
        windows: List[List[dict]] = []
        current_window: List[dict] = []
        prev_ts: Optional[datetime] = None

        for evt in ip_events:
            curr_ts = _parse_timestamp(evt.get("timestamp"))
            if not current_window:
                current_window.append(evt)
                prev_ts = curr_ts
                continue

            if curr_ts is not None and prev_ts is not None and (curr_ts - prev_ts) > CORRELATION_WINDOW:
                windows.append(current_window)
                current_window = [evt]
            else:
                current_window.append(evt)
            if curr_ts is not None:
                prev_ts = curr_ts

        if current_window:
            windows.append(current_window)

        for window_events in windows:
            if len(window_events) < 2:
                continue

            stages = []
            highest_severity = "Low"
            max_risk = 0.0

            for i, evt in enumerate(window_events, 1):
                attack_type, mitre_ref = _classify_stage_and_mitre(evt)
                sev = evt.get("severity") or STAGE_SEVERITY.get(attack_type, "Medium")
                risk = float(evt.get("risk_score") or 50.0)

                if risk > max_risk:
                    max_risk = risk

                if sev == "Critical":
                    highest_severity = "Critical"
                elif sev == "High" and highest_severity != "Critical":
                    highest_severity = "High"
                elif sev == "Medium" and highest_severity == "Low":
                    highest_severity = "Medium"

                raw_detail = evt.get("rule_triggered") or evt.get("label") or attack_type
                target_label = evt.get("destination_ip") or evt.get("device_type") or "internal asset"
                stage_dict = {
                    "stage_number": i,
                    "attack_type": attack_type,
                    "timestamp": evt.get("timestamp"),
                    "description": f"[{mitre_ref}] {raw_detail} from {ip} targeting {target_label}",
                    "severity": sev,
                }
                if evt.get("id") is not None:
                    stage_dict["event_id"] = evt.get("id")
                stages.append(stage_dict)

            target_system = str(
                window_events[0].get("destination_ip")
                or window_events[0].get("device_type")
                or "internal-asset"
            )[:45]
            username = str(window_events[0].get("username") or "system")[:100]

            chain_record = {
                "name": f"Multi-Stage Attack ({len(stages)} stages) - {ip}",
                "source_ip": ip,
                "target_system": target_system,
                "username": username,
                "start_time": window_events[0].get("timestamp"),
                "end_time": window_events[-1].get("timestamp"),
                "severity": highest_severity,
                "risk_score": max_risk,
                "status": "active",
                "stages": stages,
            }

            attack_chains.append(chain_record)

    return attack_chains
