"""Abuse and overload protection for a public deployment.

* ``BodySizeLimitMiddleware`` rejects oversized requests *while* they stream in,
  before FastAPI parses them (a fake Content-Length doesn't get around it).
* ``RateLimitMiddleware`` caps requests per client IP per minute for the whole API.
* ``RateLimiter`` is reused for stricter per-IP limits on the expensive voice
  endpoints.
* ``Gate`` limits how many heavy jobs (Whisper, Piper) run at once. Extra
  requests wait briefly, then get a 503 instead of piling up and starving the
  server of CPU and memory.

Everything is in memory and per process: enough for one instance. Behind a
proxy, start uvicorn with ``--proxy-headers --forwarded-allow-ips='*'`` (or
the proxy's address) so ``request.client.host`` is the real visitor's IP.
"""

from __future__ import annotations

import json
import threading
import time
from collections import deque

from starlette.requests import Request
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.exceptions import AppError


def _error(code: str, message: str) -> bytes:
    return json.dumps({"error": {"code": code, "message": message}}).encode()


async def _send_json(send: Send, status: int, body: bytes, headers: list[tuple[bytes, bytes]] | None = None) -> None:
    await send(
        {
            "type": "http.response.start",
            "status": status,
            "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode()), *(headers or [])],
        }
    )
    await send({"type": "http.response.body", "body": body})


def client_ip(scope_or_request: Scope | Request) -> str:
    client = scope_or_request.client if isinstance(scope_or_request, Request) else scope_or_request.get("client")
    return (client[0] if client else None) or "unknown"


# --------------------------------------------------------------------------
# Rate limiting
# --------------------------------------------------------------------------


class RateLimiter:
    """Sliding-window limit: at most ``limit`` hits per ``window`` seconds per key."""

    MAX_KEYS = 10_000  # bounded memory even under an IP-spoofing flood

    def __init__(self, limit: int, window: float = 60.0):
        self.limit, self.window = limit, window
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def hit(self, key: str) -> float | None:
        """Record a hit. Returns None if allowed, else seconds until the next free slot."""
        if self.limit <= 0:
            return None  # disabled
        now = time.monotonic()
        with self._lock:
            q = self._hits.get(key)
            if q is None:
                if len(self._hits) >= self.MAX_KEYS:
                    self._prune(now)
                q = self._hits[key] = deque()
            while q and now - q[0] >= self.window:
                q.popleft()
            if len(q) >= self.limit:
                return self.window - (now - q[0])
            q.append(now)
            return None

    def _prune(self, now: float) -> None:
        stale = [k for k, q in self._hits.items() if not q or now - q[-1] >= self.window]
        for k in stale:
            del self._hits[k]
        if len(self._hits) >= self.MAX_KEYS:  # still full: drop the oldest half
            for k in sorted(self._hits, key=lambda k: self._hits[k][-1])[: self.MAX_KEYS // 2]:
                del self._hits[k]

    def check(self, key: str, what: str) -> None:
        """Raise a 429 AppError when ``key`` is over the limit."""
        wait = self.hit(key)
        if wait is not None:
            raise AppError(429, "RATE_LIMITED", f"Too many {what}. Please wait {max(1, round(wait))} seconds and try again.")


class RateLimitMiddleware:
    """Per-IP request limit for the whole API (``/health`` is exempt)."""

    def __init__(self, app: ASGIApp, per_minute: int):
        self.app = app
        self.limiter = RateLimiter(per_minute)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope.get("method") == "OPTIONS" or scope.get("path") == "/health":
            return await self.app(scope, receive, send)
        wait = self.limiter.hit(client_ip(scope))
        if wait is None:
            return await self.app(scope, receive, send)
        seconds = max(1, round(wait))
        await _send_json(
            send,
            429,
            _error("RATE_LIMITED", f"Too many requests. Please wait {seconds} seconds and try again."),
            [(b"retry-after", str(seconds).encode())],
        )


# --------------------------------------------------------------------------
# Request size
# --------------------------------------------------------------------------


class _TooLarge(Exception):
    pass


class BodySizeLimitMiddleware:
    """Rejects bodies over the limit (larger limit for audio uploads)."""

    def __init__(self, app: ASGIApp, default_bytes: int, upload_bytes: int, upload_paths: tuple[str, ...]):
        self.app = app
        self.default_bytes, self.upload_bytes, self.upload_paths = default_bytes, upload_bytes, upload_paths

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        limit = self.upload_bytes if scope.get("path") in self.upload_paths else self.default_bytes
        too_large = _error("PAYLOAD_TOO_LARGE", "This request is too large.")

        declared = dict(scope.get("headers") or []).get(b"content-length")
        if declared is not None and declared.isdigit() and int(declared) > limit:
            return await _send_json(send, 413, too_large)

        received = 0
        exceeded = False
        replied = False  # our 413 (or the app's normal response) has started

        async def counted_receive() -> Message:
            nonlocal received, exceeded
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    exceeded = True
                    raise _TooLarge
            return message

        async def guarded_send(message: Message) -> None:
            nonlocal replied
            if exceeded:
                # FastAPI turns the read error into its own 400/500: answer 413 instead, once.
                if not replied:
                    replied = True
                    await _send_json(send, 413, too_large)
                return
            if message["type"] == "http.response.start":
                replied = True
            await send(message)

        try:
            await self.app(scope, counted_receive, guarded_send)
        except Exception:
            if not exceeded:
                raise
            if not replied:
                await _send_json(send, 413, too_large)


# --------------------------------------------------------------------------
# Concurrency
# --------------------------------------------------------------------------


class Gate:
    """At most ``slots`` heavy jobs at a time; others wait up to ``wait_s``."""

    def __init__(self, slots: int, wait_s: float, code: str, message: str):
        self._sem = threading.BoundedSemaphore(max(1, slots))
        self.wait_s, self.code, self.message = wait_s, code, message

    def __enter__(self) -> Gate:
        if not self._sem.acquire(timeout=self.wait_s):
            raise AppError(503, self.code, self.message)
        return self

    def __exit__(self, *exc) -> None:
        self._sem.release()
