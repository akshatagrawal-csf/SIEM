"""
SIEM Analytics System - In-Memory Sliding-Window Rate Limiter

Provides configurable per-key rate limiting for sensitive endpoints such as
/api/auth/login and /api/auth/register to mitigate brute-force and automated abuse.
"""
import ipaddress
import time
import threading
from collections import deque
from typing import Deque, Dict, Iterable, List, Union
from fastapi import HTTPException, Request, status


class SlidingWindowRateLimiter:
    """Thread-safe sliding-window rate limiter with bounded bucket cleanup."""

    def __init__(self):
        self._buckets: Dict[str, Deque[float]] = {}
        self._lock = threading.Lock()
        self._last_cleanup = time.monotonic()

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        """
        Record a request for `key` and raise HTTP 429 if `max_requests`
        is exceeded within `window_seconds`.
        """
        if max_requests <= 0 or window_seconds <= 0:
            return

        now = time.monotonic()
        cutoff = now - window_seconds

        with self._lock:
            # Periodic cleanup of expired buckets to bound memory growth
            if now - self._last_cleanup > max(window_seconds, 60):
                stale_keys = [
                    k for k, dq in self._buckets.items()
                    if not dq or dq[-1] < cutoff
                ]
                for k in stale_keys:
                    del self._buckets[k]
                self._last_cleanup = now

            bucket = self._buckets.get(key)
            if bucket is None:
                bucket = deque()
                self._buckets[key] = bucket

            while bucket and bucket[0] < cutoff:
                bucket.popleft()

            if len(bucket) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - bucket[0])) + 1)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many authentication attempts. Please try again later.",
                    headers={"Retry-After": str(retry_after)},
                )

            bucket.append(now)

    def reset(self) -> None:
        """Clear all rate-limit buckets (used in automated tests)."""
        with self._lock:
            self._buckets.clear()


auth_rate_limiter = SlidingWindowRateLimiter()


def _parse_trusted_networks(trusted_proxies: Union[str, Iterable[str], None]) -> List[ipaddress._BaseNetwork]:
    """Parse a comma-separated string or iterable of IPs/CIDRs into ip_network objects."""
    if not trusted_proxies:
        return []
    entries = (
        [p.strip() for p in trusted_proxies.split(",") if p.strip()]
        if isinstance(trusted_proxies, str)
        else [str(p).strip() for p in trusted_proxies if str(p).strip()]
    )
    networks = []
    for entry in entries:
        try:
            networks.append(ipaddress.ip_network(entry, strict=False))
        except ValueError:
            continue
    return networks


def _is_trusted_ip(ip_str: str, trusted_networks: List[ipaddress._BaseNetwork]) -> bool:
    """Return True if `ip_str` is a valid IP belonging to any configured trusted proxy network."""
    if not trusted_networks:
        return False
    try:
        ip_obj = ipaddress.ip_address(ip_str)
    except ValueError:
        return False
    return any(ip_obj in net for net in trusted_networks)


def get_client_ip(
    request: Request,
    trusted_proxies: Union[str, Iterable[str], None] = "",
) -> str:
    """
    Extract the client IP address safely without trusting spoofable headers.

    Reverse-proxy behavior:
      - By default (when `trusted_proxies` is empty or the immediate peer IP is not
        in `trusted_proxies`), `X-Forwarded-For` is ignored and `request.client.host`
        is returned directly.
      - When the immediate peer (`request.client.host`) IS in `trusted_proxies`,
        `X-Forwarded-For` is parsed right-to-left, skipping any trusted proxy hops,
        and returning the first untrusted valid IP address.
    """
    peer_ip = request.client.host if (request.client and request.client.host) else "unknown"
    trusted_networks = _parse_trusted_networks(trusted_proxies)

    if not _is_trusted_ip(peer_ip, trusted_networks):
        return peer_ip

    forwarded = request.headers.get("x-forwarded-for")
    if not forwarded:
        return peer_ip

    # Walk right-to-left so spoofed leftmost entries cannot fool the limiter
    hops = [h.strip() for h in forwarded.split(",") if h.strip()]
    for hop in reversed(hops):
        try:
            ip_obj = ipaddress.ip_address(hop)
        except ValueError:
            return peer_ip
        if not any(ip_obj in net for net in trusted_networks):
            return str(ip_obj)

    return peer_ip
