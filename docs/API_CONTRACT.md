# API contract (shared by backend, apps, admin)

Base `/api/v1`. JSON. Bearer JWT (phone OTP login; mock OTP in dev).
Roles: farmer, shop, driver, admin. Every endpoint role-checked.
Errors: `{detail: string}` with 4xx. Money: integer paise. IDs: UUID strings.
Times: ISO-8601 UTC. Pagination: `?limit=&offset=`.

## Auth
- POST /auth/otp/request {phone} -> {sent, mock_otp? (dev only)}
- POST /auth/otp/verify {phone, code, role} -> {access_token, user}
- GET /me ; DELETE /me (account deletion) ; POST /me/push-token {token}
- GET /app/version -> {min_version, latest_version} (forced update)

## Catalogue (farmer)
- GET /villages ; GET /products ; GET /products/{id}/shops?village_id=&lat=&lng=
  (only approved shops, unexpired authorisation; price, stock, distance_km,
  stock_updated_at) ; GET /shops/{id} ; GET /shops/nearby?lat=&lng=&village_id=
- POST /delivery-fee/quote {shop_id, village_id, weight_kg} -> {fee_paise}

## Orders
- POST /orders {shop_id, fulfilment: pickup|delivery, village_id, address?,
  items:[{product_id, qty}]} -> order (state requested)
- GET /orders (own, by role) ; GET /orders/{id}
- POST /orders/{id}/accept (shop; reserves stock atomically)
- POST /orders/{id}/reject {reason} (shop)
- POST /orders/{id}/cancel (farmer; also pickup-instead after driver timeout:
  POST /orders/{id}/switch-to-pickup)
- GET /driver/offers ; POST /orders/{id}/driver-accept (driver; capacity check)
- POST /orders/{id}/pay {method: upi|cash} (farmer declares; cash pickup only)
- POST /orders/{id}/confirm-payment (shop) -> paid
- POST /orders/{id}/ready {bill_photo_url?} (shop)
- POST /orders/{id}/collect {code} (shop enters pickup/driver code;
  delivery -> out_for_delivery, pickup -> collected)
- POST /orders/{id}/deliver {otp, fee_received: bool} (driver)
- POST /orders/{id}/rate {stars, comment?} ; POST /orders/{id}/dispute {reason}
- POST /orders/{id}/report {kind: damage|farmer_unavailable, note?} (driver)

State machine: requested -(shop accept)-> accepted -(delivery)-> awaiting_driver
-(driver accept)-> awaiting_payment; pickup: accepted -> awaiting_payment.
awaiting_payment -(farmer pay + shop confirm)-> paid -> ready ->
collected | out_for_delivery -> delivered. rejected/cancelled/expired/
disputed as side states. Timeouts: shop 30 min (opening hours), driver 30 min
(then farmer offered pickup/cancel), UPI payment 60 min. Every timeout/expiry/
cancel/reject releases reserved stock. Reservation is a conditional atomic
update: stock never goes negative, two orders never take the same stock.

## Shop
- POST /shops/register {..., authorisation_no, authorisation_expiry, upi_id,
  opening_hours, document_url?} ; GET /shops/me ; PATCH /shops/me {is_open,...}
- GET /shops/me/stock ; PUT /shops/me/stock/{product_id} {qty, price_paise,
  out_of_stock} (price > MRP rejected 422)

## Driver
- POST /drivers/register {name, vehicle_type, capacity_kg, licence_photo_url?}
- GET /drivers/me ; PATCH /drivers/me {is_online}

## Admin
- GET /admin/shops?status= ; POST /admin/shops/{id}/approve|suspend
- GET /admin/drivers?status= ; POST /admin/drivers/{id}/approve|suspend
- CRUD /admin/products, /admin/villages, /admin/fee-rules
- GET /admin/orders ; GET /admin/disputes ; POST /admin/disputes/{id}/resolve
- GET /admin/audit-log

## Uploads
- POST /uploads {filename, content_type} -> {upload_url, file_url}
  (private storage; mock returns local URL when no keys)
