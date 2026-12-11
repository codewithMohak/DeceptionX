from fastapi.testclient import TestClient

from agent.main import app


client = TestClient(app)


def test_health():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "deception-agent",
    }


def test_process_returns_success():
    fake_result = {
        "status": "success",
        "target": "cowrie",
        "action": "start",
    }

    from unittest.mock import patch

    with patch(
        "agent.main.process_event",
        return_value=fake_result,
    ):
        response = client.post(
            "/process",
            json={
                "timestamp": "2026-09-16T12:00:00Z",
                "src_ip": "192.168.56.20",
                "service": "ssh",
                "summary": "Repeated SSH activity observed",
            },
        )

    assert response.status_code == 200
    assert response.json() == {
        "status": "success",
        "potctl": fake_result,
    }


def test_process_rejects_invalid_event():
    response = client.post(
        "/process",
        json={
            "timestamp": "2026-09-16T12:00:00Z",
            "src_ip": "192.168.56.20",
            "service": "ssh",
        },
    )

    assert response.status_code == 422


def test_watcher_starts_on_startup():
    from unittest.mock import patch

    with patch("agent.main.threading.Thread") as mock_thread:
        # Trigger the lifespan context manager
        with TestClient(app):
            pass

        assert mock_thread.call_count == 5

        targets = [
            call.kwargs["target"].__name__
            for call in mock_thread.call_args_list
        ]

        assert "watch_suricata" in targets
        assert "watch_cowrie" in targets
        assert "watch_http" in targets
        assert "watch_ftp" in targets
        assert "watch_redis" in targets

        # Every watcher thread must run as a daemon
        for call in mock_thread.call_args_list:
            assert call.kwargs["daemon"] is True


def test_list_sessions_returns_array():
    from unittest.mock import patch

    sample = [
        {
            "session_id": "192.168.242.1:2026-09-19T07:42:10+00:00",
            "src_ip": "192.168.242.1",
            "last_seen": "2026-09-19T07:43:46",
            "event_count": 2,
        }
    ]
    with patch("agent.main.store.get_recent_sessions", return_value=sample):
        response = client.get("/sessions")

    assert response.status_code == 200
    assert response.json() == {"sessions": sample}