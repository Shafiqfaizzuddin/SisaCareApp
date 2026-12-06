from app.core.config import Settings
from app.services.admin_notification_delivery import build_admin_email


def test_admin_alert_has_escaped_malay_and_english_content():
    settings = Settings(_env_file=None, admin_smtp_from="SisaCare <notify@example.com>",
                        email_public_base_url="https://sisacare.example")
    message = build_admin_email({
        "event_key": "report-1:submitted", "report_id": "report-1", "recipient": "admin@example.com",
        "previous_status": "", "new_status": "submitted", "reference": "SCA-1",
        "title": "<script>Unknown waste</script>", "category": "Needs Confirmation",
        "event_at": "2026-12-06T08:00:00Z",
    }, settings)
    html = message.get_body(preferencelist=("html",)).get_content()
    plain = message.get_body(preferencelist=("plain",)).get_content()
    assert "Aduan baharu dihantar" in html
    assert "New report submitted" in html
    assert "<script>" not in html
    assert "&lt;script&gt;" in html
    assert "Buka aduan / Open report" in plain
