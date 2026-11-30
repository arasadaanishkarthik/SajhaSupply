# SajhaSupply Mobile

## Run on Android

From `mobile/`, run:

```shell
flutter pub get
flutter run -d <device-id>
```

The Android emulator API default is `http://10.0.2.2:5000/api`. Override it at
build time with `--dart-define=API_BASE_URL=...`.

### Connect a USB-connected phone to a local backend

Start the backend from `backend/` with a configured `.env` and MongoDB, then
forward the phone's localhost port to the development computer:

```shell
adb -s ZA223C8DQJ reverse tcp:5000 tcp:5000
cd ..\mobile
flutter run -d ZA223C8DQJ --dart-define=API_BASE_URL=http://127.0.0.1:5000/api
```

For a phone connected over Wi-Fi, use the computer's reachable LAN address
instead of `127.0.0.1`. Do not put credentials in the app or in
`--dart-define`.

If the backend is unavailable, product and cart screens show an error with a
retry action, and authentication reports that the API could not be reached.
Debug builds permit local HTTP for development; use HTTPS for release APIs.

The Flutter app uses native screens styled to match the website's SajhaSupply
palette and product catalog. The home banner reuses the website's market
photography; product data, cart updates, and checkout continue to use the API.
