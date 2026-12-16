"""Payment adapter: Razorpay Route / Cashfree Easy Split, switched OFF by env.
v1: farmer pays shop directly (UPI to shop's own ID / cash), delivery fee to driver.
Platform never holds money. Set PAYMENT_ADAPTER=razorpay|cashfree + keys to enable later."""
import os
from .config import settings

def adapter_status():
    return {"adapter": settings.payment_adapter, "enabled": settings.payment_adapter != "off",
            "razorpay_configured": bool(os.getenv("RAZORPAY_KEY_ID")),
            "cashfree_configured": bool(os.getenv("CASHFREE_APP_ID")),
            "note": "v1 direct UPI to shop + cash; fee paid directly to driver"}

async def create_split_payment(order):
    if settings.payment_adapter == "off":
        return {"status": "disabled", "detail": "Payment adapter off; pay shop directly via UPI/cash"}
    raise NotImplementedError(f"{settings.payment_adapter} adapter configured but not enabled in v1")
