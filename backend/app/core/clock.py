"""Time source. All timestamps are epoch milliseconds (UTC).

Calendar dates (streaks, daily quests, weekly XP) are computed in the
learner's own timezone, never the server's. Tests can freeze time with
`set_now()`.
"""

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

_frozen_ms: int | None = None


def now_ms() -> int:
    if _frozen_ms is not None:
        return _frozen_ms
    return int(datetime.now(timezone.utc).timestamp() * 1000)


def set_now(value: datetime | int | None) -> None:
    """Freeze the clock (tests only). Pass None to unfreeze."""
    global _frozen_ms
    if isinstance(value, datetime):
        value = int(value.timestamp() * 1000)
    _frozen_ms = value


def advance(ms: int) -> None:
    set_now(now_ms() + ms)


def zone(tz: str | None) -> ZoneInfo:
    try:
        return ZoneInfo(tz or "UTC")
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo("UTC")


def is_valid_timezone(tz: str) -> bool:
    try:
        ZoneInfo(tz)
        return True
    except (ZoneInfoNotFoundError, ValueError):
        return False


def local_now(tz: str | None, ms: int | None = None) -> datetime:
    return datetime.fromtimestamp((ms if ms is not None else now_ms()) / 1000, zone(tz))


def local_today(tz: str | None, ms: int | None = None) -> date:
    return local_now(tz, ms).date()


def week_start(d: date) -> date:
    """Monday of the week containing d."""
    return d - timedelta(days=d.weekday())


def key(d: date) -> str:
    return d.isoformat()


def parse(k: str) -> date:
    return date.fromisoformat(k)


def days_between(a: str, b: str) -> int:
    return (parse(b) - parse(a)).days


def add_days(k: str, n: int) -> str:
    return key(parse(k) + timedelta(days=n))
