"""What a farmer reads on the phone when an order moves (#711).

One table for every farmer alert, in plain English and Telugu, so the push
and the in-app alert always say the same thing. An alert can show on a locked
phone, so no codes, phone numbers or addresses here.
"""
from datetime import timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
LANGS = ("en", "te")
# Pointless, or wrong, once the farmer has paid or the order moved on.
PAY_ALERTS = ("pay_now", "driver_found", "pay_soon")

TEXT = {
    "pay_now": {
        "en": ("Time to pay", "{shop} accepted your order. Pay ₹{amount} by {time}."),
        "te": ("చెల్లించే సమయం", "{shop} మీ ఆర్డర్‌ను అంగీకరించింది. {time} లోపు ₹{amount} చెల్లించండి.")},
    "driver_found": {
        "en": ("Driver found. Time to pay", "Pay the shop ₹{amount} by {time}. You pay the driver at delivery."),
        "te": ("డ్రైవర్ దొరికారు. చెల్లించే సమయం",
               "{time} లోపు దుకాణానికి ₹{amount} చెల్లించండి. డ్రైవర్‌కు డెలివరీ సమయంలో ఇవ్వండి.")},
    "pay_soon": {
        "en": ("Only a few minutes left to pay",
               "Pay ₹{amount} by {time} or the order closes. If you paid, open the order and tap I have paid."),
        "te": ("చెల్లించడానికి కొద్ది నిమిషాలే ఉన్నాయి",
               "{time} లోపు ₹{amount} చెల్లించండి, లేకపోతే ఆర్డర్ ముగుస్తుంది. చెల్లించి ఉంటే ఆర్డర్ తెరిచి ఆ విషయం తెలపండి.")},
    "finding_driver": {
        "en": ("The shop accepted your order", "We are looking for a driver. Do not pay yet."),
        "te": ("దుకాణం మీ ఆర్డర్‌ను అంగీకరించింది", "డ్రైవర్ కోసం వెతుకుతున్నాం. ఇప్పుడే చెల్లించకండి.")},
    "driver_left": {
        "en": ("Looking for another driver", "The first driver cannot come. We will tell you when a new one accepts."),
        "te": ("మరో డ్రైవర్ కోసం వెతుకుతున్నాం", "మొదటి డ్రైవర్ రాలేకపోతున్నారు. కొత్త డ్రైవర్ అంగీకరించగానే చెబుతాం.")},
    "new_driver": {
        "en": ("New driver found", "A new driver will bring your order."),
        "te": ("కొత్త డ్రైవర్ దొరికారు", "కొత్త డ్రైవర్ మీ ఆర్డర్ తెస్తారు.")},
    "no_driver": {
        "en": ("No driver yet", "Open the order to pick it up yourself, or to see what else you can do."),
        "te": ("ఇంకా డ్రైవర్ దొరకలేదు", "మీరే వెళ్లి తీసుకోవడానికి లేదా ఇతర మార్గాలు చూడటానికి ఆర్డర్ తెరవండి.")},
    "rejected": {
        "en": ("The shop could not take your order", "Open the order to see why. You can order from another shop."),
        "te": ("దుకాణం మీ ఆర్డర్ తీసుకోలేకపోయింది", "కారణం చూడటానికి ఆర్డర్ తెరవండి. మరో దుకాణం నుంచి ఆర్డర్ చేయవచ్చు.")},
    "payment_confirmed": {
        "en": ("The shop got your money", "{shop} is packing your order."),
        "te": ("మీ డబ్బు దుకాణానికి చేరింది", "{shop} మీ ఆర్డర్ ప్యాక్ చేస్తోంది.")},
    "payment_refused": {
        "en": ("The shop says your money has not come",
               "Check your UPI app, then open the order to pay, cancel or report it."),
        "te": ("మీ డబ్బు రాలేదని దుకాణం చెబుతోంది",
               "మీ UPI యాప్ చూడండి. తర్వాత చెల్లించడానికి, రద్దు చేయడానికి లేదా సమస్య తెలపడానికి ఆర్డర్ తెరవండి.")},
    "payment_unchecked": {
        "en": ("Your payment is being checked", "The shop has not answered. The RythuLink team will look at it."),
        "te": ("మీ చెల్లింపును పరిశీలిస్తున్నాం", "దుకాణం స్పందించలేదు. RythuLink బృందం దీన్ని చూస్తుంది.")},
    "ready_pickup": {
        "en": ("Your order is ready", "Go to {shop} and show the code in the app."),
        "te": ("మీ ఆర్డర్ సిద్ధంగా ఉంది", "{shop} దగ్గరకు వెళ్లి యాప్‌లోని కోడ్ చూపించండి.")},
    "on_the_way": {
        "en": ("Your order is on the way", "Keep your phone with you. You will need the code in the app."),
        "te": ("మీ ఆర్డర్ దారిలో ఉంది", "ఫోన్ దగ్గర ఉంచుకోండి. యాప్‌లోని కోడ్ అవసరం అవుతుంది.")},
    "driver_close": {
        "en": ("Driver is close", "Your driver is about 10 minutes away. Please be at the drop point with your code."),
        "te": ("డ్రైవర్ దగ్గరలో ఉన్నారు", "మీ డ్రైవర్ సుమారు 10 నిమిషాల్లో వస్తారు. మీ కోడ్‌తో డెలివరీ స్థలం దగ్గర ఉండండి.")},
    "driver_waiting": {
        "en": ("The driver cannot reach you", "The driver is at the drop point. Please answer the phone or go there now."),
        "te": ("డ్రైవర్ మిమ్మల్ని చేరలేకపోతున్నారు",
               "డ్రైవర్ డెలివరీ స్థలం దగ్గర ఉన్నారు. దయచేసి ఫోన్ ఎత్తండి లేదా ఇప్పుడే అక్కడికి వెళ్లండి.")},
    "driver_report": {
        "en": ("The driver reported a problem", "Open the order to see it."),
        "te": ("డ్రైవర్ ఒక సమస్య తెలిపారు", "చూడటానికి ఆర్డర్ తెరవండి.")},
    "delivered": {
        "en": ("Order delivered", "If something is wrong, open the order and report it."),
        "te": ("ఆర్డర్ అందింది", "ఏదైనా సమస్య ఉంటే ఆర్డర్ తెరిచి తెలపండి.")},
    "returning": {
        "en": ("Your order is going back to the shop", "The driver could not hand it over. Open the order to see more."),
        "te": ("మీ ఆర్డర్ తిరిగి దుకాణానికి వెళుతోంది", "డ్రైవర్ అందించలేకపోయారు. వివరాలకు ఆర్డర్ తెరవండి.")},
    "returned": {
        "en": ("Your bags are back at the shop", "Open the order to see more."),
        "te": ("మీ బస్తాలు తిరిగి దుకాణానికి చేరాయి", "వివరాలకు ఆర్డర్ తెరవండి.")},
    "returned_refund": {
        "en": ("Your bags are back at the shop", "The shop has to give you ₹{amount} back."),
        "te": ("మీ బస్తాలు తిరిగి దుకాణానికి చేరాయి", "దుకాణం మీకు ₹{amount} తిరిగి ఇవ్వాలి.")},
    "cancelled": {
        "en": ("The shop cancelled your order", "Open the order to see why. You can order from another shop."),
        "te": ("దుకాణం మీ ఆర్డర్ రద్దు చేసింది", "కారణం చూడటానికి ఆర్డర్ తెరవండి. మరో దుకాణం నుంచి ఆర్డర్ చేయవచ్చు.")},
    "cancelled_refund": {
        "en": ("The shop cancelled your order", "The shop has to give you ₹{amount} back."),
        "te": ("దుకాణం మీ ఆర్డర్ రద్దు చేసింది", "దుకాణం మీకు ₹{amount} తిరిగి ఇవ్వాలి.")},
    "refund_given": {
        "en": ("Did you get your money back?", "The shop says it gave you ₹{amount}. Open the order and tell us."),
        "te": ("మీ డబ్బు తిరిగి వచ్చిందా?", "₹{amount} ఇచ్చామని దుకాణం చెబుతోంది. ఆర్డర్ తెరిచి మాకు చెప్పండి.")},
    "report_answered": {
        "en": ("We looked at your problem", "Open the order to see what happens next."),
        "te": ("మీ సమస్యను చూశాం", "తర్వాత ఏమిటో చూడటానికి ఆర్డర్ తెరవండి.")},
    "report_refund": {
        "en": ("We looked at your problem", "The shop has to give you ₹{amount} back."),
        "te": ("మీ సమస్యను చూశాం", "దుకాణం మీకు ₹{amount} తిరిగి ఇవ్వాలి.")},
    "expired_shop": {
        "en": ("The shop did not answer in time", "This order is closed. You can order from another shop."),
        "te": ("దుకాణం సమయానికి స్పందించలేదు", "ఈ ఆర్డర్ ముగిసింది. మరో దుకాణం నుంచి ఆర్డర్ చేయవచ్చు.")},
    "expired_payment": {
        "en": ("The time to pay ran out", "This order is closed. If you paid, open the order and report it."),
        "te": ("చెల్లించే సమయం ముగిసింది", "ఈ ఆర్డర్ ముగిసింది. మీరు చెల్లించి ఉంటే ఆర్డర్ తెరిచి తెలపండి.")},
    "expired_driver": {
        "en": ("No driver was found", "This order is closed. You have not paid anything."),
        "te": ("డ్రైవర్ దొరకలేదు", "ఈ ఆర్డర్ ముగిసింది. మీరు ఏమీ చెల్లించలేదు.")},
}


def render(key, lang, params):
    title, body = TEXT[key][lang if lang in LANGS else "en"]
    return title, body.format(**{"shop": "", "amount": "", "time": "", **(params or {})})


def clock(dt):
    """5:40 PM, Indian time, the way the farmer app shows it."""
    if dt is None: return ""
    if dt.tzinfo is None: dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST).strftime("%I:%M %p").lstrip("0")


def rupees(paise):
    """90000 -> 900, 12500000 -> 1,25,000 (Indian grouping, as in the apps)."""
    n = str(int(round((paise or 0) / 100)))
    if len(n) <= 3: return n
    head, tail = n[:-3], n[-3:]
    groups = []
    while head: groups.insert(0, head[-2:]); head = head[:-2]
    return ",".join(groups + [tail])


def farmer_note(order, key, shop=None):
    """One notification instruction for this order's farmer. The language is
    looked up when it is sent; the English text is stored as a fallback."""
    name = " ".join((shop.name if shop else "").split())[:40] or "The shop"
    params = {"shop": name, "amount": rupees(order.item_total_paise), "time": clock(order.payment_deadline)}
    title, body = render(key, "en", params)
    return {"user_id": order.farmer_id, "title": title, "body": body,
            "order_id": order.id, "msg": key, "params": params}


def alert_for_change(order, old, state, event_type=None):
    """The alert for a state change somebody else made, or None when the
    farmer needs none (the next step's alert says it better)."""
    due = order.refund_status == "due"
    if old == "disputed": return "report_refund" if due else "report_answered"
    if state == "awaiting_driver": return "finding_driver" if old == "accepted" else "driver_left"
    # A trip handed back after payment goes on where it was.
    if state in ("paid", "ready") and event_type == "order.driver_accepted.v1": return "new_driver"
    if state == "awaiting_payment": return "driver_found" if order.driver_id else "pay_now"
    if state == "ready": return "ready_pickup" if order.fulfilment == "pickup" else None
    if state in ("cancelled", "returned") and due: return f"{state}_refund"
    return {"rejected": "rejected", "paid": "payment_confirmed", "out_for_delivery": "on_the_way",
            "delivered": "delivered", "cancelled": "cancelled", "returning": "returning",
            "returned": "returned"}.get(state)
