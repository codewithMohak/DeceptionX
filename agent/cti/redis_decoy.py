import json

from agent.cti.telemetry import TelemetryEvent


def parse_redis_line(line: str) -> TelemetryEvent | None:
    try:
        data = json.loads(line)
    except json.JSONDecodeError:
        return None

    timestamp = data.get("timestamp")
    src_ip = data.get("src_ip")
    event_type = data.get("event_type")
    summary = data.get("summary")

    if not timestamp or not src_ip or not event_type or not summary:
        return None

    return TelemetryEvent(
        session_id="",
        timestamp=timestamp,
        src_ip=src_ip,
        source="redis-decoy",
        event_type=event_type,
        summary=summary,
    )
