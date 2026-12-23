# App access / reviewer instructions — TEMPLATE (Farmer + Shop)

Placeholders only. Real reviewer credentials are created at submission time
with Sathish's approval and entered **only in Play Console** — never commit
them to this public repo, never reuse a personal account, and never use the
demo-mode logins (demo mode is off in production builds and does not sync
with the live backend).

## Before filling this in (submission day)

- [ ] Sathish approves creating reviewer/test accounts.
- [ ] Create one Farmer reviewer account and one Shop reviewer account on
      the live backend (mobile + password; Google sign-in also works in
      Farmer once the Android client ID is wired — see runbook).
- [ ] Shop reviewer account: claim a test shop and get it approved with a
      small real catalogue/stock so the reviewer can see ordering end to
      end. Do not fake prices/ratings for the reviewer; use the shop's own
      test listing clearly, or a real pilot shop with the owner's consent.
- [ ] Confirm both accounts sign in on the exact AAB being submitted
      (internal-test track) before sending for review.
- [ ] Note the date the credentials were last verified; re-verify if review
      is delayed, and rotate/disable the accounts after approval.

## Text to paste into Play Console → App access

> All functionality is available with the test accounts below. No payment
> is required to review: RythuLink never holds money — farmers pay the shop
> directly (UPI/cash) and any delivery fee directly to the driver, outside
> the app. Please do not complete a real payment during review; the order
> flow can be reviewed up to the payment step, and pickup orders need no
> driver.
>
> RythuLink Farmer (in.rythulink.farmer)
> - Sign in with mobile number + password: <TODO-REVIEWER-FARMER-PHONE> /
>   <TODO-REVIEWER-FARMER-PASSWORD>
> - Or continue as guest to browse shops/products; sign-in is asked only at
>   checkout.
> - Location is optional: tap to use it for nearest shops, or pick a
>   village instead. Urea is availability-only by design (booked via the
>   Telangana Fertilizer Booking App / MeeSeva); subsidised products are
>   pickup-only.
>
> RythuLink Shop (in.rythulink.shop)
> - Sign in with mobile number + password: <TODO-REVIEWER-SHOP-PHONE> /
>   <TODO-REVIEWER-SHOP-PASSWORD>
> - This account owns an approved test shop: open Orders to see incoming
>   farmer orders, Stock to edit price (never above MRP) and quantity.
> - Camera/photos are used only if you choose to upload a licence or bill
>   photo; location only if you tap to set the shop pin.
>
> Account deletion: Profile → Delete account in either app (refused while
> an order is live), or the web deletion page linked in the listing.
> Support: <TODO-SUPPORT-CONTACT — real monitored contact, issue #4>
