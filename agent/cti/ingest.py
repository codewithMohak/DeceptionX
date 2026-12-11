import json
from pathlib import Path
from typing import Callable

from agent.cti.cowrie import parse_cowrie_line
from agent.cti.dedup import event_fingerprint
from agent.cti.ftp_decoy import parse_ftp_line
from agent.cti.http_decoy import parse_http_line
from agent.cti.mapper import map_telemetry_to_technique
from agent.cti.models import CTIEvent
from agent.cti.redis_decoy import parse_redis_line
from agent.cti.service import enrich_event
from agent.cti.session import SessionManager
from agent.cti.store import CTIStore
from agent.cti.telemetry import TelemetryEvent

telemetry_store = CTIStore()
session_manager = SessionManager()
seen_events: set[str] = set()


def _ingest_telemetry(
    line: str,
    parser: Callable[[str], TelemetryEvent | None],
) -> TelemetryEvent | None:
    event = parser(line)
    if event is None:
        return None

    session_id = session_manager.get_session_id(
        event.src_ip,
        event.timestamp,
    )
    technique = map_telemetry_to_technique(
        source=event.source,
        event_type=event.event_type,
        summary=event.summary,
    )

    event = event.model_copy(
        update={
            "session_id": session_id,
            "technique_id": technique.technique_id if technique else None,
            "technique_name": technique.technique_name if technique else None,
            "tactic": technique.tactic if technique else None,
        }
    )

    telemetry_store.add_telemetry(event)
    return event


def ingest_cowrie_line(line: str) -> TelemetryEvent | None:
    return _ingest_telemetry(line, parse_cowrie_line)


def ingest_http_line(line: str) -> TelemetryEvent | None:
    return _ingest_telemetry(line, parse_http_line)


def ingest_ftp_line(line: str) -> TelemetryEvent | None:
    return _ingest_telemetry(line, parse_ftp_line)


def ingest_redis_line(line: str) -> TelemetryEvent | None:
    return _ingest_telemetry(line, parse_redis_line)


def ingest_alert_line(line: str) -> dict | None:
    """
    Convert one Suricata eve.json alert into a CTI event.
    """

    try:
        data = json.loads(line)
    except json.JSONDecodeError:
        return None

    if data.get("event_type") != "alert":
        return None

    flow_id = data.get("flow_id")
    if flow_id is None:
        return None

    # Extract the alert object before using it.
    alert = data.get("alert")

    if not isinstance(alert, dict):
        return None

    signature_id = alert.get("signature_id")
    signature = alert.get("signature")

    if signature_id is None or signature is None:
        return None

    src_ip = data.get("src_ip")

    if not src_ip:
        return None

    timestamp = data.get("timestamp", "")

    session_id = session_manager.get_session_id(
        src_ip,
        timestamp,
    )

    fingerprint = event_fingerprint(
        session_id,
        flow_id,
        signature_id,
    )

    if fingerprint in seen_events:
        return None

    seen_events.add(fingerprint)

    event = CTIEvent(
        session_id=session_id,
        timestamp=timestamp,
        src_ip=src_ip,
        flow_id=flow_id,
        signature_id=signature_id,
        signature=signature,
        evidence=f"{signature} detected from {src_ip}",
    )

    return enrich_event(event)


def ingest_file(path: str) -> int:
    """
    Process existing Suricata alert events from eve.json.
    """

    count = 0

    with Path(path).open("r", encoding="utf-8") as file:
        for line in file:
            result = ingest_alert_line(line)

            if result is not None:
                count += 1

    return count
