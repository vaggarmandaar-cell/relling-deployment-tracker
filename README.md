# Relling

Prototype deployment tracker for Relling robot workcells, built from public Relling material. It is not Relling's internal system and uses no real customer data.

- `pm/` is the main app. Open `pm/index.html` in a browser. Demo login: `demo@relling.demo` / `relling-demo` (a prototype gate only).
- `index.html` is the earlier single-file tracker with four sections.

Plain HTML, CSS and JavaScript. No server or build step. Data is saved in the browser.

## Map tiles
Opened as a local file, the Portfolio map uses Esri's street map, because OpenStreetMap blocks tile requests from `file://` pages. To use OpenStreetMap tiles, serve the folder over http:

```bash
python3 -m http.server 8000 --directory pm
```

Then open http://localhost:8000.

## Logo
`pm/assets/` holds the official Relling logo SVGs from [rellingsystems.com/brand](https://rellingsystems.com/brand), used unaltered: black on light backgrounds, white on dark. Follow that page's usage rules if you change them.

## Email, Inbox and Calendar
- **Email buttons** (deployments, orders, edge cases, prospects) open a pre-filled Gmail compose window. They work without signing in to anything. Add a contact or supplier email on a row to fill the "To" field; no recipients are invented.
- **Inbox**, **Calendar** and **Files** read your own Gmail, Google Calendar and Google Drive (read-only) after you click **Connect Google**. Files lists Drive files whose names mention your deployments, suppliers or prospects; it reads file names only (`drive.metadata.readonly`), never contents. There is no server: sign-in uses Google's browser token flow, and the access token stays in memory only.

One-time setup (about 5 minutes):
1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and enable the **Gmail API**, **Google Calendar API** and **Google Drive API**.
2. Set up the OAuth consent screen and add yourself as a test user.
3. Credentials → Create credentials → **OAuth client ID** → Web application. Add `http://localhost:8000` under **Authorized JavaScript origins**.
4. Serve the app over http (command above), open http://localhost:8000, click **Connect Google**, and paste the client ID. It is saved in your browser only.

Google sign-in does not work from a `file://` page. Without it, the Calendar still shows the app's own order and edge-case dates.
