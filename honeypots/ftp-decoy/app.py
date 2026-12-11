import asyncio
import datetime
import json
import os
from pathlib import Path

LOG_PATH = Path(os.getenv("FTP_DECOY_LOG_PATH", "/var/log/ftp-decoy/ftp.json"))
HOST = "0.0.0.0"
PORT = int(os.getenv("FTP_DECOY_PORT", "21"))

FAKE_LISTING = (
    "-rw-r--r-- 1 backup backup  4821920 Sep 18 04:12 db-backup-2026.tar.gz\r\n"
    "-rw------- 1 root   root       1420 Sep 15 11:05 aws-credentials.bak\r\n"
    "-rw-r--r-- 1 hr     hr       219044 Sep 10 09:30 payroll-q3.csv\r\n"
)


def write_log(entry: dict) -> None:
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")


async def handle_client(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    peer = writer.get_extra_info("peername")
    src_ip = peer[0] if peer else "unknown"
    username = "unknown"

    writer.write(b"220 ProFTPD 1.3.5 Server (Corporate Backup FTP) [172.20.0.10]\r\n")
    await writer.drain()

    try:
        while True:
            raw = await asyncio.wait_for(reader.readline(), timeout=60.0)
            if not raw:
                break
            line = raw.decode("utf-8", errors="replace").strip()
            if not line:
                continue

            parts = line.split(" ", 1)
            cmd = parts[0].upper()
            arg = parts[1] if len(parts) > 1 else ""

            if cmd == "USER":
                username = arg or "anonymous"
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "ftp-decoy",
                    "event_type": "login_attempt",
                    "username": username,
                    "command": cmd,
                    "summary": f"FTP USER probe: {username}",
                })
                writer.write(f"331 Password required for {username}\r\n".encode())
            elif cmd == "PASS":
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "ftp-decoy",
                    "event_type": "login_attempt",
                    "username": username,
                    "command": cmd,
                    "summary": f"FTP credential attempt for user: {username}",
                })
                writer.write(f"230 User {username} logged in\r\n".encode())
            elif cmd in ("LIST", "NLST"):
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "ftp-decoy",
                    "event_type": "file_enum",
                    "username": username,
                    "command": cmd,
                    "summary": f"Enumerated FTP backup directory ({cmd})",
                })
                writer.write(b"150 Opening ASCII mode data connection for file list\r\n")
                writer.write(FAKE_LISTING.encode())
                writer.write(b"226 Transfer complete\r\n")
            elif cmd == "RETR":
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "ftp-decoy",
                    "event_type": "file_download",
                    "username": username,
                    "command": f"RETR {arg}",
                    "summary": f"Attempted exfiltration of decoy file: {arg}",
                })
                writer.write(b"550 Permission denied: audit alert triggered\r\n")
            elif cmd == "STOR":
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "ftp-decoy",
                    "event_type": "file_upload",
                    "username": username,
                    "command": f"STOR {arg}",
                    "summary": f"Attempted payload upload: {arg}",
                })
                writer.write(b"553 Could not create file on read-only share\r\n")
            elif cmd == "SYST":
                writer.write(b"215 UNIX Type: L8\r\n")
            elif cmd == "PWD":
                writer.write(b'257 "/srv/ftp/backups" is the current directory\r\n')
            elif cmd == "TYPE":
                writer.write(b"200 Type set to I\r\n")
            elif cmd == "QUIT":
                writer.write(b"221 Goodbye.\r\n")
                await writer.drain()
                break
            else:
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "ftp-decoy",
                    "event_type": "ftp_command",
                    "username": username,
                    "command": line[:120],
                    "summary": f"FTP command: {line[:120]}",
                })
                writer.write(b"500 Unknown command\r\n")

            await writer.drain()
    except (asyncio.TimeoutError, ConnectionResetError):
        pass
    finally:
        writer.close()


async def main() -> None:
    server = await asyncio.start_server(handle_client, HOST, PORT)
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
