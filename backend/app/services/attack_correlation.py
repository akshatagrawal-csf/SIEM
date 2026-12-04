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
    "Privilege Escalation": "Critical",
    "Data Exfiltration": "Critical",
    "Malware": "Critical",
}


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

    # Group suspicious events by source IP
    for evt in events:
        ip = evt.get("source_ip")
        if not ip or evt.get("label") == "Normal":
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
                attack_type = evt.get("label") or evt.get("event_type") or "Suspicious Activity"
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

                stage_dict = {
                    "stage_number": i,
                    "attack_type": attack_type,
                    "timestamp": evt.get("timestamp"),
                    "description": f"{attack_type} detected from {ip} targeting {evt.get('destination_ip', 'internal asset')}",
                    "severity": sev,
                }
                if evt.get("id") is not None:
                    stage_dict["event_id"] = evt.get("id")
                stages.append(stage_dict)

            target_system = window_events[0].get("destination_ip") or "192.168.1.50"
            username = window_events[0].get("username") or "system"

            chain_record = {
                "name": f"Multi-Stage Attack Sequence - {ip}",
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
