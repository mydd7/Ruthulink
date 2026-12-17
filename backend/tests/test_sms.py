"""SMS provider selection + production failure behaviour (httpx mocked)."""
import asyncio
import pytest
from app import sms
from app.config import settings

ALL_FIELDS = ["sms_provider", "fast2sms_api_key", "fast2sms_sender_id",
              "fast2sms_template_id", "twofactor_api_key", "twofactor_template",
              "msg91_auth_key", "msg91_template_id", "twilio_account_sid",
              "twilio_auth_token", "twilio_from_number", "app_env"]

@pytest.fixture(autouse=True)
def clean_settings(monkeypatch):
    for f in ALL_FIELDS:
        monkeypatch.setattr(settings, f, "")
    monkeypatch.setattr(settings, "app_env", "production")

class FakeResponse:
    def __init__(self, status_code=200):
        self.status_code = status_code

class FakeClient:
    calls = []
    status = 200
    def __init__(self, *a, **kw): pass
    async def __aenter__(self): return self
    async def __aexit__(self, *a): return False
    async def post(self, url, **kw):
        FakeClient.calls.append(("POST", url, kw))
        return FakeResponse(FakeClient.status)
    async def get(self, url, **kw):
        FakeClient.calls.append(("GET", url, kw))
        return FakeResponse(FakeClient.status)

@pytest.fixture(autouse=True)
def fake_httpx(monkeypatch):
    FakeClient.calls = []
    FakeClient.status = 200
    monkeypatch.setattr(sms.httpx, "AsyncClient", FakeClient)

def send():
    return asyncio.run(sms.send_sms_otp("9876543210", "123456"))

def test_fast2sms_priority_and_payload(monkeypatch):
    monkeypatch.setattr(settings, "fast2sms_api_key", "fk")
    monkeypatch.setattr(settings, "fast2sms_sender_id", "RYTHU")
    monkeypatch.setattr(settings, "fast2sms_template_id", "tpl1")
    monkeypatch.setattr(settings, "twofactor_api_key", "tk")
    assert send() == "fast2sms"
    method, url, kw = FakeClient.calls[0]
    assert method == "POST" and url == "https://www.fast2sms.com/dev/bulkV2"
    assert kw["headers"]["Authorization"] == "fk"
    assert kw["json"] == {"route": "dlt", "sender_id": "RYTHU", "message": "tpl1",
                          "variables_values": "123456", "numbers": "9876543210"}

def test_twofactor_url_with_template(monkeypatch):
    monkeypatch.setattr(settings, "twofactor_api_key", "tk")
    monkeypatch.setattr(settings, "twofactor_template", "OTP1")
    assert send() == "2factor"
    method, url, _ = FakeClient.calls[0]
    assert method == "GET"
    assert url == "https://2factor.in/API/V1/tk/SMS/9876543210/123456/OTP1"

def test_sms_provider_override(monkeypatch):
    monkeypatch.setattr(settings, "fast2sms_api_key", "fk")
    monkeypatch.setattr(settings, "fast2sms_sender_id", "RYTHU")
    monkeypatch.setattr(settings, "fast2sms_template_id", "tpl1")
    monkeypatch.setattr(settings, "twofactor_api_key", "tk")
    monkeypatch.setattr(settings, "sms_provider", "2factor")
    assert send() == "2factor"

def test_unconfigured_raises_in_prod():
    with pytest.raises(sms.SmsError):
        send()

def test_provider_http_failure_raises_in_prod(monkeypatch):
    monkeypatch.setattr(settings, "twofactor_api_key", "tk")
    FakeClient.status = 500
    with pytest.raises(sms.SmsError):
        send()

def test_unconfigured_mocks_in_dev(monkeypatch):
    monkeypatch.setattr(settings, "app_env", "development")
    assert send() == "mock"
    assert FakeClient.calls == []
