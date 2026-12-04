"""
SIEM Analytics System - Deterministic Synthetic Dataset Generator & Validator

Generates a reproducible 10,000-sample security event dataset at:
    backend/data/raw/security_events.csv

Includes all 7 attack/traffic categories:
  - Normal
  - Brute Force
  - Port Scan
  - Malware
  - Data Exfiltration
  - Suspicious Login
  - Privilege Escalation

Run standalone:
    cd backend
    python -m data.generate_synthetic
"""
import os
import sys
import random
from datetime import datetime, timedelta, timezone
import numpy as np
import pandas as pd

# Ensure backend root is in sys.path for ml.feature_engineering imports
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from ml.feature_engineering import EVENT_TYPE_MAP, PROTOCOL_MAP, DEVICE_TYPE_MAP

# Fixed random seed for 100% deterministic, reproducible generation
RANDOM_SEED = 42
TOTAL_SAMPLES = 10_000
OUTPUT_CSV = os.path.join(os.path.dirname(__file__), "raw", "security_events.csv")

# Stratified class distribution across all 7 categories (sums to 10,000)
CLASS_COUNTS = {
    "Normal": 5000,
    "Brute Force": 1200,
    "Port Scan": 1000,
    "Malware": 800,
    "Data Exfiltration": 700,
    "Suspicious Login": 800,
    "Privilege Escalation": 500,
}

NORMAL_COUNTRIES = ["US", "GB", "DE", "CA", "AU", "JP", "IN", "FR", "SG", "NL"]
HIGH_RISK_COUNTRIES = ["CN", "RU", "IR", "KP", "RO"]
USERNAMES = [
    "john.doe", "sarah.chen", "mike.wilson", "admin", "root",
    "svc_backup", "alex.kumar", "lisa.park", "devops_bot", "db_admin",
]


def _pick_ip(rng: random.Random, external: bool = True) -> str:
    """Generate a realistic IPv4 address (public external or RFC1918 internal)."""
    if not external:
        return f"10.{rng.randint(0, 10)}.{rng.randint(1, 254)}.{rng.randint(1, 254)}"
    # Avoid reserved/private first octets for external attackers
    first = rng.choice([45, 91, 103, 141, 185, 193, 198, 203, 212])
    return f"{first}.{rng.randint(1, 254)}.{rng.randint(1, 254)}.{rng.randint(1, 254)}"


def _generate_row(label: str, idx: int, rng: random.Random, np_rng: np.random.Generator, base_time: datetime) -> dict:
    """
    Generate a single synthetic security event row tailored to the given attack label.
    Includes realistic variance and boundary overlap so ML models learn generalizable patterns
    rather than trivial hardcoded rules.
    """
    # Spread timestamps deterministically over the past 30 days
    ts = base_time - timedelta(seconds=rng.randint(0, 30 * 86400))
    dest_ip = f"192.168.{rng.randint(1, 10)}.{rng.randint(1, 254)}"
    username = rng.choice(USERNAMES)

    if label == "Normal":
        event_type = rng.choices(
            ["login_success", "file_access", "network_connection", "data_transfer"],
            weights=[0.35, 0.25, 0.30, 0.10],
        )[0]
        login_status = "success" if event_type == "login_success" else "n/a"
        failed_attempts = rng.choices([0, 1, 2], weights=[0.85, 0.12, 0.03])[0]
        destination_port = rng.choice([80, 443, 53, 22, 5432, 3306])
        protocol = rng.choices(["HTTPS", "HTTP", "DNS", "TCP", "SSH"], weights=[0.45, 0.20, 0.15, 0.12, 0.08])[0]
        bytes_transferred = int(np_rng.integers(128, 2_000_000))
        device_type = rng.choice(["workstation", "server", "firewall", "router"])
        country = rng.choices(NORMAL_COUNTRIES + HIGH_RISK_COUNTRIES, weights=[9] * len(NORMAL_COUNTRIES) + [1] * len(HIGH_RISK_COUNTRIES))[0]
        source_ip = _pick_ip(rng, external=(rng.random() < 0.25))
        severity = "Low"
        alert_type = "Normal Traffic"

    elif label == "Brute Force":
        event_type = rng.choices(["login_failure", "login_success"], weights=[0.90, 0.10])[0]
        login_status = "failed" if event_type == "login_failure" else "success"
        failed_attempts = int(np_rng.integers(4, 35))
        destination_port = rng.choice([22, 3389, 21, 445])
        protocol = rng.choice(["SSH", "RDP", "FTP", "SMB"])
        bytes_transferred = int(np_rng.integers(256, 25_000))
        device_type = rng.choice(["server", "workstation", "firewall"])
        country = rng.choices(HIGH_RISK_COUNTRIES + NORMAL_COUNTRIES, weights=[6] * len(HIGH_RISK_COUNTRIES) + [2] * len(NORMAL_COUNTRIES))[0]
        source_ip = _pick_ip(rng, external=True)
        severity = "High" if failed_attempts >= 8 else "Medium"
        alert_type = "Authentication Attack"

    elif label == "Port Scan":
        event_type = "network_connection"
        login_status = "n/a"
        failed_attempts = rng.choices([0, 1], weights=[0.85, 0.15])[0]
        destination_port = rng.choice([21, 22, 23, 25, 80, 135, 139, 443, 445, 1433, 3306, 3389, 5432, 8080, rng.randint(1024, 65000)])
        protocol = rng.choices(["TCP", "UDP", "ICMP"], weights=[0.65, 0.25, 0.10])[0]
        bytes_transferred = int(np_rng.integers(40, 2048))
        device_type = rng.choice(["firewall", "router", "server"])
        country = rng.choices(HIGH_RISK_COUNTRIES + NORMAL_COUNTRIES, weights=[5] * len(HIGH_RISK_COUNTRIES) + [3] * len(NORMAL_COUNTRIES))[0]
        source_ip = _pick_ip(rng, external=True)
        severity = "Medium"
        alert_type = "Reconnaissance"

    elif label == "Malware":
        event_type = rng.choices(["system_alert", "network_connection", "file_access"], weights=[0.50, 0.35, 0.15])[0]
        login_status = "n/a"
        failed_attempts = rng.choices([0, 1, 2, 3], weights=[0.60, 0.20, 0.10, 0.10])[0]
        destination_port = rng.choice([4444, 5555, 6667, 8080, 8443, 445, 443])
        protocol = rng.choice(["TCP", "HTTP", "DNS", "SMB"])
        bytes_transferred = int(np_rng.integers(50_000, 15_000_000))
        device_type = rng.choice(["workstation", "server", "iot_sensor"])
        country = rng.choices(HIGH_RISK_COUNTRIES + NORMAL_COUNTRIES, weights=[6] * len(HIGH_RISK_COUNTRIES) + [2] * len(NORMAL_COUNTRIES))[0]
        source_ip = _pick_ip(rng, external=True)
        severity = rng.choice(["High", "Critical"])
        alert_type = "Malware Activity"

    elif label == "Data Exfiltration":
        event_type = rng.choices(["data_transfer", "file_access"], weights=[0.75, 0.25])[0]
        login_status = "n/a"
        failed_attempts = rng.choices([0, 1, 2], weights=[0.75, 0.15, 0.10])[0]
        destination_port = rng.choice([21, 22, 443, 53, 8080])
        protocol = rng.choice(["FTP", "HTTPS", "SSH", "DNS"])
        # Large outbound transfers (10 MB to 900 MB)
        bytes_transferred = int(np_rng.integers(10_000_000, 900_000_000))
        device_type = rng.choice(["database", "server", "workstation"])
        country = rng.choices(HIGH_RISK_COUNTRIES + NORMAL_COUNTRIES, weights=[5] * len(HIGH_RISK_COUNTRIES) + [3] * len(NORMAL_COUNTRIES))[0]
        source_ip = _pick_ip(rng, external=(rng.random() < 0.4))
        severity = "Critical" if bytes_transferred > 200_000_000 else "High"
        alert_type = "Data Loss"

    elif label == "Suspicious Login":
        event_type = rng.choices(["login_success", "login_failure"], weights=[0.55, 0.45])[0]
        login_status = "success" if event_type == "login_success" else "failed"
        failed_attempts = int(np_rng.integers(1, 7))
        destination_port = rng.choice([22, 3389, 443])
        protocol = rng.choice(["SSH", "RDP", "HTTPS"])
        bytes_transferred = int(np_rng.integers(512, 80_000))
        device_type = rng.choice(["server", "workstation", "database"])
        # Primarily high-risk origin countries with realistic 15% overlap from standard regions
        country = rng.choices(HIGH_RISK_COUNTRIES + NORMAL_COUNTRIES, weights=[10] * len(HIGH_RISK_COUNTRIES) + [1] * len(NORMAL_COUNTRIES))[0]
        source_ip = _pick_ip(rng, external=True)
        severity = "High" if failed_attempts >= 3 else "Medium"
        alert_type = "Authentication Anomaly"

    else:  # Privilege Escalation
        event_type = rng.choices(["privilege_change", "system_alert"], weights=[0.75, 0.25])[0]
        login_status = "success"
        failed_attempts = int(np_rng.integers(0, 6))
        destination_port = rng.choice([22, 445, 3389, 5432])
        protocol = rng.choice(["SSH", "SMB", "RDP", "TCP"])
        bytes_transferred = int(np_rng.integers(1024, 500_000))
        device_type = rng.choice(["server", "database", "workstation"])
        country = rng.choices(HIGH_RISK_COUNTRIES + NORMAL_COUNTRIES, weights=[4] * len(HIGH_RISK_COUNTRIES) + [4] * len(NORMAL_COUNTRIES))[0]
        source_ip = _pick_ip(rng, external=(rng.random() < 0.5))
        severity = rng.choice(["High", "Critical"])
        alert_type = "Privilege Abuse"

    is_malicious = label != "Normal"
    return {
        "timestamp": ts.strftime("%Y-%m-%d %H:%M:%S"),
        "source_ip": source_ip,
        "destination_ip": dest_ip,
        "username": username,
        "event_type": event_type,
        "login_status": login_status,
        "failed_attempts": failed_attempts,
        "destination_port": destination_port,
        "protocol": protocol,
        "bytes_transferred": bytes_transferred,
        "device_type": device_type,
        "country": country,
        "alert_type": alert_type,
        "severity": severity,
        "label": label,
        "ml_prediction": "malicious" if is_malicious else "normal",
        "escalation": is_malicious and severity in ("High", "Critical"),
    }


def generate_dataset(output_path: str = OUTPUT_CSV, seed: int = RANDOM_SEED) -> pd.DataFrame:
    """
    Generate the deterministic 10,000-sample SIEM dataset and save to CSV.
    """
    rng = random.Random(seed)
    np_rng = np.random.default_rng(seed)
    base_time = datetime(2026, 11, 1, 12, 0, 0, tzinfo=timezone.utc)

    rows = []
    idx = 0
    for label, count in CLASS_COUNTS.items():
        for _ in range(count):
            rows.append(_generate_row(label, idx, rng, np_rng, base_time))
            idx += 1

    # Shuffle deterministically so samples are not grouped by class
    rng.shuffle(rows)

    df = pd.DataFrame(rows)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    df.to_csv(output_path, index=False)
    return df


def validate_dataset(df: pd.DataFrame) -> dict:
    """
    Validate dataset integrity, schema, missing values, types, and class distribution.
    Raises ValueError if any validation check fails.
    """
    required_columns = [
        "timestamp", "source_ip", "destination_ip", "username",
        "event_type", "login_status", "failed_attempts", "destination_port",
        "protocol", "bytes_transferred", "device_type", "country",
        "alert_type", "severity", "label",
    ]
    missing_cols = [c for c in required_columns if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required columns: {missing_cols}")

    if len(df) == 0:
        raise ValueError("Dataset is empty.")

    # Check for missing/null values in critical feature and label columns
    critical_cols = [
        "event_type", "failed_attempts", "destination_port",
        "protocol", "bytes_transferred", "device_type", "country", "label",
    ]
    null_counts = df[critical_cols].isnull().sum()
    cols_with_nulls = null_counts[null_counts > 0].to_dict()
    if cols_with_nulls:
        raise ValueError(f"Null values detected in critical columns: {cols_with_nulls}")

    # Validate numeric ranges
    if (df["failed_attempts"] < 0).any():
        raise ValueError("Negative values found in failed_attempts.")
    if ((df["destination_port"] < 1) | (df["destination_port"] > 65535)).any():
        raise ValueError("destination_port out of valid TCP/UDP range (1-65535).")
    if (df["bytes_transferred"] < 0).any():
        raise ValueError("Negative values found in bytes_transferred.")

    # Validate categorical domain values align with feature_engineering maps
    invalid_events = set(df["event_type"].str.lower()) - set(EVENT_TYPE_MAP.keys())
    if invalid_events:
        raise ValueError(f"Unexpected event_type values: {invalid_events}")

    invalid_protocols = set(df["protocol"].str.upper()) - set(PROTOCOL_MAP.keys())
    if invalid_protocols:
        raise ValueError(f"Unexpected protocol values: {invalid_protocols}")

    invalid_devices = set(df["device_type"].str.lower()) - set(DEVICE_TYPE_MAP.keys())
    if invalid_devices:
        raise ValueError(f"Unexpected device_type values: {invalid_devices}")

    # Verify all 7 expected label categories exist
    expected_labels = set(CLASS_COUNTS.keys())
    actual_labels = set(df["label"].unique())
    if expected_labels != actual_labels:
        raise ValueError(f"Label mismatch. Expected {expected_labels}, got {actual_labels}")

    class_dist = df["label"].value_counts().to_dict()
    binary_dist = {
        "normal": int((df["label"] == "Normal").sum()),
        "malicious": int((df["label"] != "Normal").sum()),
    }

    return {
        "total_rows": len(df),
        "columns": list(df.columns),
        "class_distribution": class_dist,
        "binary_distribution": binary_dist,
        "null_counts": {col: int(cnt) for col, cnt in df.isnull().sum().items()},
    }


def main():
    print(f"[*] Generating deterministic synthetic SIEM dataset ({TOTAL_SAMPLES} samples, seed={RANDOM_SEED})...")
    df = generate_dataset(OUTPUT_CSV, seed=RANDOM_SEED)
    stats = validate_dataset(df)

    print(f"[OK] Saved dataset to {OUTPUT_CSV}")
    print(f"[OK] Total rows: {stats['total_rows']} | Columns: {len(stats['columns'])}")
    print("[OK] Class distribution:")
    for label, count in stats["class_distribution"].items():
        pct = (count / stats["total_rows"]) * 100
        print(f"     - {label:22s}: {count:5d} ({pct:5.1f}%)")
    print(f"[OK] Binary target balance: Normal={stats['binary_distribution']['normal']}, Malicious={stats['binary_distribution']['malicious']}")


if __name__ == "__main__":
    main()
