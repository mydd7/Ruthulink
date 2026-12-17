from pydantic import BaseModel, Field
from typing import Optional, List

class OtpRequest(BaseModel): phone: str
class OtpVerify(BaseModel): phone: str; code: str; role: str = "farmer"; name: Optional[str] = None; village_id: Optional[str] = None
class PushToken(BaseModel): token: str
class RegisterIn(BaseModel): name: str; phone: str; password: str; role: str = "farmer"; village_id: Optional[str] = None
class PasswordLoginIn(BaseModel): phone: str; password: str; role: str = "farmer"
class GoogleAuthIn(BaseModel): id_token: str; role: str = "farmer"
class FeeQuote(BaseModel): shop_id: str; village_id: Optional[str] = None; weight_kg: float = 0; lat: Optional[float] = None; lng: Optional[float] = None
class OrderItemIn(BaseModel): product_id: str; qty: int = Field(gt=0)
class OrderCreate(BaseModel):
    shop_id: str; fulfilment: str; village_id: Optional[str] = None; address: Optional[str] = None
    items: List[OrderItemIn]
class RejectIn(BaseModel): reason: str = ""
class PayIn(BaseModel): method: str
class ReadyIn(BaseModel): bill_photo_url: Optional[str] = None
class CollectIn(BaseModel): code: str
class DeliverIn(BaseModel): otp: str; fee_received: bool = False
class RateIn(BaseModel): stars: int = Field(ge=1, le=5); comment: Optional[str] = None
class DisputeIn(BaseModel): reason: str
class ReportIn(BaseModel): kind: str; note: Optional[str] = None
class ShopRegister(BaseModel):
    name: str; village_id: Optional[str] = None; authorisation_no: str = ""; authorisation_expiry: Optional[str] = None
    upi_id: str = ""; opening_hours: str = "8:00 AM – 8:00 PM"; open_hour: int = 8; close_hour: int = 20
    document_url: Optional[str] = None; lat: float = 0; lng: float = 0; phone: Optional[str] = None
class ShopPatch(BaseModel):
    is_open: Optional[bool] = None; name: Optional[str] = None; upi_id: Optional[str] = None
    opening_hours: Optional[str] = None; open_hour: Optional[int] = None; close_hour: Optional[int] = None
class StockPut(BaseModel): qty: int = Field(ge=0); price_paise: int = Field(gt=0); out_of_stock: bool = False
class DriverRegister(BaseModel):
    name: str = ""; vehicle_type: str = ""; capacity_kg: float = 0
    licence_photo_url: Optional[str] = None; village_id: Optional[str] = None
class DriverPatch(BaseModel): is_online: Optional[bool] = None; capacity_kg: Optional[float] = None; vehicle_type: Optional[str] = None
class ProductIn(BaseModel):
    name: str; name_te: str = ""; category: str = "fertiliser"; unit: str = "bag"; weight_kg: float = 0
    mrp_paise: int; subsidised: bool = False; availability_only: bool = False; description: str = ""
class VillageIn(BaseModel): name: str; name_te: str = ""; mandal: str = ""; lat: float = 0; lng: float = 0
class FeeRuleIn(BaseModel): base_paise: int = 10000; per_km_paise: int = 2000; round_to_paise: int = 1000; active: bool = True
class ResolveIn(BaseModel): resolution: str = "resolved"
class UploadIn(BaseModel): filename: str; content_type: str = "application/octet-stream"
