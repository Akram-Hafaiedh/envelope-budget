# Envelope Budget (v0)

A personal budget app based on the envelope method, in TND.

## Run

```bash
npm install
npx expo start          # scan the QR code with Expo Go
npx expo start --tunnel # if your Wi-Fi blocks the connection
```

## Test the core logic

```bash
npx jest
```

## Structure

- `app/`        screens (Expo Router)
- `src/core/`   pure TypeScript logic, no React
- `src/components/`, `src/hooks/`, `src/lib/`  UI and integrations (later phases)
