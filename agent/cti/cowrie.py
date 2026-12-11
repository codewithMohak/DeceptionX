import json

from agent.cti.telemetry import TelemetryEvent


def parse_cowrie_line(line: str) -> TelemetryEvent | None:
    try:
        data = json.loads(line)
    except json.JSONDecodeError:
        return None

    timestamp = data.get("timestamp")
    src_ip = data.get("src_ip")
    event_id = data.get("eventid")

    if not timestamp or not src_ip:
        return None

    if event_id == "cowrie.login.failed":
        username = data.get("username") or "unknown"
        return TelemetryEvent(
            session_id="",
            timestamp=timestamp,
            src_ip=src_ip,
            source="cowrie",
            event_type="login_failed",
            summary=f"Failed SSH login attempt for user: {username}",
        )

    if event_id == "cowrie.login.success":
        username = data.get("username")
        if not username:
            return None
        return TelemetryEvent(
            session_id="",
            timestamp=timestamp,
            src_ip=src_ip,
            source="cowrie",
            event_type="login",
            summary=f"Successful login for user: {username}",
        )

    if event_id == "cowrie.command.input":
        command = data.get("input")
        if not command:
            return None
        return TelemetryEvent(
            session_id="",
            timestamp=timestamp,
            src_ip=src_ip,
            source="cowrie",
            event_type="command",
            summary=f"Executed command: {command}",
        )

    if event_id == "cowrie.session.file_download":
        url = data.get("url") or data.get("outfile")
        if not url:
            return None
        return TelemetryEvent(
            session_id="",
            timestamp=timestamp,
            src_ip=src_ip,
            source="cowrie",
            event_type="file_download",
            summary=f"Downloaded payload from: {url}",
        )

    if event_id == "cowrie.client.version":
        version = data.get("version")
        if not version:
            return None
        return TelemetryEvent(
            session_id="",
            timestamp=timestamp,
            src_ip=src_ip,
            source="cowrie",
            event_type="recon",
            summary=f"SSH client banner: {version}",
        )

    return None
