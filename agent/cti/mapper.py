from dataclasses import dataclass
from pathlib import Path
import yaml


@dataclass(frozen=True)
class TechniqueMatch:
    technique_id: str
    technique_name: str
    tactic: str


MAP_FILE = Path(__file__).with_name("mitre_map.yaml")


def map_alert_to_technique(signature_id: int) -> TechniqueMatch | None:
    with MAP_FILE.open("r", encoding="utf-8") as file:
        mappings = yaml.safe_load(file) or {}

    mapping = mappings.get(signature_id)

    if mapping is None:
        print(f"unmapped signature: {signature_id}")
        return None

    return TechniqueMatch(
        technique_id=mapping["technique_id"],
        technique_name=mapping["technique_name"],
        tactic=mapping["tactic"],
    )


def map_telemetry_to_technique(
    source: str,
    event_type: str,
    summary: str,
) -> TechniqueMatch | None:
    """
    Map normalized honeypot telemetry to MITRE ATT&CK techniques in real time.
    """
    src = source.lower()
    ev = event_type.lower()
    text = summary.lower()

    if ev in ("login_failed", "credential_probe", "login_attempt"):
        return TechniqueMatch(
            technique_id="T1110",
            technique_name="Brute Force",
            tactic="Credential Access",
        )

    if ev == "login":
        return TechniqueMatch(
            technique_id="T1078",
            technique_name="Valid Accounts",
            tactic="Initial Access",
        )

    if ev == "file_download":
        if src == "ftp-decoy":
            return TechniqueMatch(
                technique_id="T1005",
                technique_name="Data from Local System",
                tactic="Collection",
            )
        return TechniqueMatch(
            technique_id="T1105",
            technique_name="Ingress Tool Transfer",
            tactic="Command and Control",
        )

    if ev == "file_upload":
        return TechniqueMatch(
            technique_id="T1105",
            technique_name="Ingress Tool Transfer",
            tactic="Command and Control",
        )

    if ev == "file_enum":
        return TechniqueMatch(
            technique_id="T1083",
            technique_name="File and Directory Discovery",
            tactic="Discovery",
        )

    if ev == "command":
        if any(tok in text for tok in ("wget ", "curl ", "scp ", "tftp ")):
            return TechniqueMatch(
                technique_id="T1105",
                technique_name="Ingress Tool Transfer",
                tactic="Command and Control",
            )
        if any(
            tok in text
            for tok in ("whoami", "uname", "id", "hostname", "/etc/passwd", "ls", "pwd")
        ):
            return TechniqueMatch(
                technique_id="T1082",
                technique_name="System Information Discovery",
                tactic="Discovery",
            )
        return TechniqueMatch(
            technique_id="T1059.004",
            technique_name="Unix Shell",
            tactic="Execution",
        )

    if ev == "exploit_attempt":
        return TechniqueMatch(
            technique_id="T1190",
            technique_name="Exploit Public-Facing Application",
            tactic="Initial Access",
        )

    if ev in ("sensitive_file", "api_probe", "recon_scan", "recon"):
        return TechniqueMatch(
            technique_id="T1595.002",
            technique_name="Vulnerability Scanning",
            tactic="Reconnaissance",
        )

    if ev == "discovery":
        return TechniqueMatch(
            technique_id="T1046",
            technique_name="Network Service Discovery",
            tactic="Discovery",
        )

    if ev == "http_request":
        if any(
            marker in text
            for marker in ("nmap", "/.env", "/.git", "/admin", "/login", "/backup", "/wp-login")
        ):
            return TechniqueMatch(
                technique_id="T1595.002",
                technique_name="Vulnerability Scanning",
                tactic="Reconnaissance",
            )
        return TechniqueMatch(
            technique_id="T1083",
            technique_name="File and Directory Discovery",
            tactic="Discovery",
        )

    if ev in ("ftp_command", "redis_command"):
        return TechniqueMatch(
            technique_id="T1046",
            technique_name="Network Service Discovery",
            tactic="Discovery",
        )

    return None
