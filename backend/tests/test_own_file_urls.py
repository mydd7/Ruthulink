"""Bill-photo and licence-document URLs must be our own signed upload
links, like every other photo field (#179). Arbitrary external URLs must
not be attachable as a bill photo or licence document shown to the
farmer/driver/admin."""
import pytest
from pydantic import ValidationError

from app.schemas import ReadyIn, ShopClaim, ShopRegister

OWN = "/api/v1/files/0b7c6e2e-1111-4a2b-9c3d-123456789abc?token=abc123"
EVIL = "https://evil.example/x.png"


def test_ready_bill_photo_must_be_own_upload():
    with pytest.raises(ValidationError):
        ReadyIn(bill_photo_url=EVIL)
    assert ReadyIn(bill_photo_url=OWN).bill_photo_url == OWN
    assert ReadyIn().bill_photo_url is None
    assert ReadyIn(bill_photo_url="").bill_photo_url is None


def test_shop_register_document_must_be_own_upload():
    with pytest.raises(ValidationError):
        ShopRegister(name="Shop", document_url=EVIL)
    assert ShopRegister(name="Shop", document_url=OWN).document_url == OWN
    assert ShopRegister(name="Shop").document_url is None


def test_shop_claim_document_must_be_own_upload():
    base = {"authorisation_no": "ABC123", "authorisation_expiry": "2027-01-01",
            "upi_id": "shop@upi"}
    with pytest.raises(ValidationError):
        ShopClaim(**base, document_url=EVIL)
    assert ShopClaim(**base, document_url=OWN).document_url == OWN
    assert ShopClaim(**base).document_url is None
