"""An isolated Compose trial must not dispatch copied notification queues."""

import asyncio
from types import SimpleNamespace

from app import main as application


def test_background_delivery_can_be_disabled_for_trial(monkeypatch):
    called = []
    monkeypatch.setattr(application, "settings", SimpleNamespace(background_delivery_enabled=False))
    monkeypatch.setattr(application, "dispatch_pending_report_emails", lambda: called.append("resident"))
    monkeypatch.setattr(application, "dispatch_pending_admin_notifications", lambda: called.append("admin"))

    async def inspect_lifespan():
        async with application.lifespan(application.app):
            await asyncio.sleep(0)

    asyncio.run(inspect_lifespan())

    assert called == []
