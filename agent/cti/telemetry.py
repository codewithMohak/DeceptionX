from pydantic import BaseModel


class TelemetryEvent(BaseModel):
    session_id: str
    timestamp: str
    src_ip: str
    source: str
    event_type: str
    summary: str
    technique_id: str | None = None
    technique_name: str | None = None
    tactic: str | None = None
