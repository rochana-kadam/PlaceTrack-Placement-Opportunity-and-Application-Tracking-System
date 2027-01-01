from collections import defaultdict, deque
import threading
import time

from fastapi import HTTPException, Request, status


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter for public auth/invite endpoints."""

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please wait a moment and try again.",
                )
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


invite_verify_limiter = SlidingWindowRateLimiter(max_requests=30, window_seconds=60)
invite_accept_limiter = SlidingWindowRateLimiter(max_requests=10, window_seconds=60)


def _client_key(request: Request, scope: str) -> str:
    host = request.client.host if request.client else "unknown"
    return f"{scope}:{host}"


def limit_invite_verify(request: Request) -> None:
    invite_verify_limiter.check(_client_key(request, "invite_verify"))


def limit_invite_accept(request: Request) -> None:
    invite_accept_limiter.check(_client_key(request, "invite_accept"))
