# Turn on push alerts (Firebase)

Without this, everything works and the apps ring only while they are open.
With it, phones also ring with the app closed. It is free and needs about
three things from your Google account. Only the account owner can do it.

Two files come out of Firebase. Do not mix them up:

| File | Secret? | Where it goes |
|---|---|---|
| `google-services.json` (one covers all three apps) | No | The app build |
| Service account key (a `.json` with `private_key` in it) | **Yes** | Expo only. Never in this repository, a chat or an issue. |

## Steps

1. Open console.firebase.google.com and create one project. You can say no to Analytics.
2. Add three Android apps with these package names:
   `in.rythulink.farmer`, `in.rythulink.shop`, `in.rythulink.delivery`.
   After the third one, download `google-services.json`. It then lists all three.
3. In Firebase, open **Project settings > Service accounts** and press **Generate new private key**.
4. On expo.dev, do this in each of the three projects (farmer, shop, delivery):
   - **Project settings > Environment variables**: add a **file** variable named
     `GOOGLE_SERVICES_JSON` with `google-services.json`, for preview and production.
   - **Project settings > Credentials > Android > FCM V1 service account key**: upload the key from step 3.
5. Build the apps again. The alert file is part of the build, so older installs do not get it.
6. Test on a real phone: turn alerts on in the farmer app, place an order, close the app, accept in the shop app.
   The phone should ring with "Time to pay".

`apps/*/app.config.js` picks up `GOOGLE_SERVICES_JSON`. A build without it is unchanged.
iPhone push needs an Apple developer account and is not covered here.
