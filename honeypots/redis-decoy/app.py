import asyncio
import datetime
import json
import os
from pathlib import Path

LOG_PATH = Path(os.getenv("REDIS_DECOY_LOG_PATH", "/var/log/redis-decoy/redis.json"))
HOST = "0.0.0.0"
PORT = int(os.getenv("REDIS_DECOY_PORT", "6379"))

FAKE_INFO = (
    "# Server\r\nredis_version:7.0.12\r\nos:Linux 6.1.0-18-amd64 x86_64\r\ntcp_port:6379\r\n"
    "# Keyspace\r\ndb0:keys=3,expires=0,avg_ttl=0\r\n"
)


def write_log(entry: dict) -> None:
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")


async def read_resp_command(reader: asyncio.StreamReader) -> list[str] | None:
    line = await asyncio.wait_for(reader.readline(), timeout=60.0)
    if not line:
        return None
    text = line.decode("utf-8", errors="replace").strip()
    if not text:
        return []
    if text.startswith("*"):
        try:
            count = int(text[1:])
        except ValueError:
            return []
        args: list[str] = []
        for _ in range(min(count, 16)):
            len_line = await asyncio.wait_for(reader.readline(), timeout=15.0)
            if not len_line:
                return None
            len_str = len_line.decode("utf-8", errors="replace").strip()
            if len_str.startswith("$"):
                byte_len = int(len_str[1:])
                data = await asyncio.wait_for(reader.readexactly(byte_len + 2), timeout=15.0)
                args.append(data[:-2].decode("utf-8", errors="replace"))
        return args
    return text.split()


def bulk(val: str) -> bytes:
    b = val.encode()
    return f"${len(b)}\r\n".encode() + b + b"\r\n"


async def handle_client(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    peer = writer.get_extra_info("peername")
    src_ip = peer[0] if peer else "unknown"

    try:
        while True:
            args = await read_resp_command(reader)
            if args is None:
                break
            if not args:
                continue

            cmd = args[0].upper()
            summary = " ".join(args[:4])[:140]

            if cmd == "PING":
                writer.write(b"+PONG\r\n")
            elif cmd == "AUTH":
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "redis-decoy",
                    "event_type": "credential_probe",
                    "command": cmd,
                    "summary": "Redis AUTH credential probe",
                })
                writer.write(b"+OK\r\n")
            elif cmd == "INFO":
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "redis-decoy",
                    "event_type": "discovery",
                    "command": summary,
                    "summary": f"Redis telemetry probe: {summary}",
                })
                writer.write(bulk(FAKE_INFO))
            elif cmd == "KEYS":
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "redis-decoy",
                    "event_type": "discovery",
                    "command": summary,
                    "summary": f"Redis keyspace enumeration: {summary}",
                })
                writer.write(b"*3\r\n" + bulk("session:admin") + bulk("api:prod_token") + bulk("config:db_url"))
            elif cmd in ("CONFIG", "SLAVEOF", "REPLICAOF", "MODULE", "FLUSHALL", "SAVE"):
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "redis-decoy",
                    "event_type": "exploit_attempt",
                    "command": summary,
                    "summary": f"High-risk Redis manipulation: {summary}",
                })
                writer.write(b"+OK\r\n")
            elif cmd == "QUIT":
                writer.write(b"+OK\r\n")
                await writer.drain()
                break
            else:
                write_log({
                    "timestamp": datetime.datetime.now(datetime.UTC).isoformat(),
                    "src_ip": src_ip,
                    "source": "redis-decoy",
                    "event_type": "redis_command",
                    "command": summary,
                    "summary": f"Redis command: {summary}",
                })
                writer.write(b"+OK\r\n")

            await writer.drain()
    except (asyncio.TimeoutError, asyncio.IncompleteReadError, ConnectionResetError, ValueError):
        pass
    finally:
        writer.close()


async def main() -> None:
    server = await asyncio.start_server(handle_client, HOST, PORT)
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
