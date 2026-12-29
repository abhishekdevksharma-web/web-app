# BGE Arena Web

This is the browser version of the player app, kept separate from the static landing page in `website/`. It shares the player routes and backend API.

## Configure

Copy `.env.example` to `.env` and set:

- `EXPO_PUBLIC_API_URL_DEVELOPMENT` to the reachable backend URL used by the local web server.
- `EXPO_PUBLIC_API_URL_PRODUCTION` to the deployed HTTPS backend URL used by the static web build.
- `EXPO_PUBLIC_PHONE_EMAIL_CLIENT_ID` to the Phone.Email client ID used by the player app.

The backend must allow the web app's origin in `ALLOWED_ORIGINS`. Never put backend secrets in these `EXPO_PUBLIC_*` values.

Web phone sign-in uses Phone.Email's `sign_in_button_v1.js` widget and `phoneEmailListener`; the verified `user_json_url` is sent to the backend for validation. The callback page also supports Phone.Email's legacy access-token redirect flow.

## Run and build

From this directory:

```sh
npm ci
npm run web
npm run typecheck
npm run lint
npm run build
```

`npm run build` writes the static site to `dist/`. Deploy that directory with SPA fallback routing so paths such as `/login` and `/tournament/:id` load correctly. The auth refresh token is held in browser session storage for the active tab; it is not protected from scripts running in the same origin.

Web sign-in uses a 30-day, rolling, HttpOnly refresh cookie so a session can be restored across tabs and browser restarts. The backend must allow the exact web origin in `ALLOWED_ORIGINS` and support credentialed CORS. Production cookies are `Secure` and `SameSite=None`; browsers that block third-party cookies require the API to be exposed through the web app's site (for example, with a same-site reverse proxy). Existing tab-scoped refresh tokens are exchanged for cookies on the next session refresh.

The web app does not use mobile OTA updates. Tournament and wallet data continue to come from the backend.
