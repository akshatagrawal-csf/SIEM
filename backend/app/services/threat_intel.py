"""
SIEM Analytics System - Centralized Threat Intelligence Service

Centralizes static threat indicators (high-risk countries, known malicious C2
ports, and common service port mappings) and provides structured, deterministic
lookup and event-enrichment helpers.

Note on Intelligence Provenance:
  - All indicators returned by this module are explicitly tagged with
    `source_type="static_indicator"` and `external_feed_verified=False`.
  - No fabricated IP blacklists, synthetic reputation scores, or unverified
    external threat-feed claims are generated here.
"""
import ipaddress
from typing import Dict, List, Optional, Any

# Centralized high-risk country codes (ISO 3166-1 alpha-2)
HIGH_RISK_COUNTRIES: Dict[str, str] = {
    "CN": "High-risk origin indicator (CN)",
    "RU": "High-risk origin indicator (RU)",
    "IR": "High-risk origin indicator (IR)",
    "KP": "High-risk origin indicator (KP)",
    "RO": "Elevated-risk origin indicator (RO)",
}

# Centralized known malicious / C2 ports with descriptions
MALICIOUS_PORTS: Dict[int, str] = {
    4444: "Common Metasploit / reverse shell C2 port",
    5555: "Common Android ADB / backdoor C2 port",
    6666: "Common IRC / botnet C2 port",
    8443: "Alternative HTTPS / C2 web port",
    9090: "Common web console / proxy C2 port",
}

# Common legitimate service port names (centralized from threat_routes)
COMMON_PORT_NAMES: Dict[int, str] = {
    21: "FTP",
    22: "SSH",
    23: "Telnet",
    25: "SMTP",
    53: "DNS",
    80: "HTTP",
    110: "POP3",
    143: "IMAP",
    443: "HTTPS",
    445: "SMB",
    1433: "MSSQL",
    1521: "Oracle",
    3306: "MySQL",
    3389: "RDP",
    5432: "PostgreSQL",
    8080: "HTTP-Proxy",
}

RISK_ORDER = {"Informational": 0, "Low": 1, "Medium": 2, "High": 3, "Critical": 4}


def lookup_ip(ip_str: str) -> Dict[str, Any]:
    """
    Validate and classify an IPv4/IPv6 address using deterministic RFC properties.
    Does not fabricate external reputation scores or synthetic malicious IP lists.
    """
    if not isinstance(ip_str, str) or not ip_str.strip():
        raise ValueError("IP address must be a non-empty string.")

    try:
        ip_obj = ipaddress.ip_address(ip_str.strip())
    except ValueError as exc:
        raise ValueError(f"Invalid IP address '{ip_str}': {exc}") from exc

    if ip_obj.is_loopback:
        scope = "loopback"
        desc = f"Loopback IPv{ip_obj.version} address ({ip_obj})"
        risk = "Informational"
    elif ip_obj.is_private:
        scope = "private_rfc1918"
        desc = f"Private internal IPv{ip_obj.version} address ({ip_obj})"
        risk = "Informational"
    elif ip_obj.is_multicast or ip_obj.is_reserved or ip_obj.is_link_local:
        scope = "reserved_special"
        desc = f"Reserved/special-use IPv{ip_obj.version} address ({ip_obj})"
        risk = "Low"
    else:
        scope = "public_routable"
        desc = f"Publicly routable IPv{ip_obj.version} address ({ip_obj}); no external threat feed configured"
        risk = "Low"

    return {
        "indicator_type": "ip",
        "matched_value": str(ip_obj),
        "matched": False,  # Static module does not maintain a fabricated IP blocklist
        "scope": scope,
        "description": desc,
        "risk_classification": risk,
        "source_type": "static_indicator",
        "external_feed_verified": False,
    }


def lookup_port(port: int) -> Dict[str, Any]:
    """
    Evaluate a TCP/UDP destination port against centralized malicious C2 port indicators.
    """
    if isinstance(port, bool) or not isinstance(port, int) or port < 1 or port > 65535:
        raise ValueError(f"Port must be an integer between 1 and 65535 (got {port!r}).")

    if port in MALICIOUS_PORTS:
        return {
            "indicator_type": "port",
            "matched_value": str(port),
            "matched": True,
            "service": COMMON_PORT_NAMES.get(port, "Suspicious/C2"),
            "description": f"Known suspicious/C2 port {port}: {MALICIOUS_PORTS[port]}",
            "risk_classification": "High",
            "source_type": "static_indicator",
            "external_feed_verified": False,
        }

    service = COMMON_PORT_NAMES.get(port, "Unknown")
    return {
        "indicator_type": "port",
        "matched_value": str(port),
        "matched": False,
        "service": service,
        "description": f"Port {port} ({service}) is not in static malicious port indicators",
        "risk_classification": "Informational",
        "source_type": "static_indicator",
        "external_feed_verified": False,
    }


def lookup_country(country_code: str) -> Dict[str, Any]:
    """
    Evaluate an ISO 3166-1 alpha-2 country code against centralized high-risk country indicators.
    """
    if not isinstance(country_code, str) or len(country_code.strip()) != 2 or not country_code.strip().isalpha():
        raise ValueError(f"Country code must be a 2-letter alphabetic ISO code (got {country_code!r}).")

    code = country_code.strip().upper()
    if code in HIGH_RISK_COUNTRIES:
        return {
            "indicator_type": "country",
            "matched_value": code,
            "matched": True,
            "description": HIGH_RISK_COUNTRIES[code],
            "risk_classification": "High",
            "source_type": "static_indicator",
            "external_feed_verified": False,
        }

    return {
        "indicator_type": "country",
        "matched_value": code,
        "matched": False,
        "description": f"Country code '{code}' is not in static high-risk country indicators",
        "risk_classification": "Informational",
        "source_type": "static_indicator",
        "external_feed_verified": False,
    }


def enrich_event(event_dict: Dict[str, Any]) -> Dict[str, Any]:
    """
    Enrich a security event dictionary using centralized static threat indicators
    (source_ip, destination_ip, destination_port, country).
    """
    matched_indicators: List[Dict[str, Any]] = []
    highest_risk = "Informational"

    def _consider(result: Dict[str, Any], include_if_unmatched: bool = False):
        nonlocal highest_risk
        if result.get("matched") or include_if_unmatched:
            matched_indicators.append(result)
        r = result.get("risk_classification", "Informational")
        if RISK_ORDER.get(r, 0) > RISK_ORDER.get(highest_risk, 0):
            highest_risk = r

    source_ip = event_dict.get("source_ip")
    if source_ip:
        try:
            _consider(lookup_ip(str(source_ip)), include_if_unmatched=False)
        except ValueError:
            pass

    dest_port = event_dict.get("destination_port")
    if dest_port is not None:
        try:
            res = lookup_port(int(dest_port))
            if res["matched"]:
                _consider(res)
        except (ValueError, TypeError):
            pass

    country = event_dict.get("country")
    if country:
        try:
            res = lookup_country(str(country))
            if res["matched"]:
                _consider(res)
        except ValueError:
            pass

    return {
        "matched_indicators": matched_indicators,
        "indicator_count": len(matched_indicators),
        "highest_risk_classification": highest_risk,
        "source_type": "static_indicator",
        "external_feed_verified": False,
    }


def get_intel_summary() -> Dict[str, Any]:
    """Return metadata describing all configured static threat intelligence indicators."""
    return {
        "high_risk_countries": sorted(HIGH_RISK_COUNTRIES.keys()),
        "malicious_ports": [
            {"port": p, "description": desc} for p, desc in sorted(MALICIOUS_PORTS.items())
        ],
        "common_services_count": len(COMMON_PORT_NAMES),
        "source_type": "static_indicator",
        "external_feeds_configured": [],
        "external_feed_verified": False,
    }
