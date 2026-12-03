# Relling

Prototype deployment tracker for Relling robot workcells, built from public Relling material. It is not Relling's internal system and uses no real customer data.

- `pm/` is the main app. Open `pm/index.html` in a browser. Demo login: `demo@relling.demo` / `relling-demo` (a prototype gate only).
- `index.html` is the earlier single-file tracker with four sections.

Plain HTML, CSS and JavaScript. No server or build step. Data is saved in the browser.

## Map tiles
Opened as a local file, the Portfolio map uses Esri's street map, because OpenStreetMap blocks tile requests from `file://` pages. To use OpenStreetMap tiles like EQORE does, serve the folder over http:

```bash
python3 -m http.server 8000 --directory pm
```

Then open http://localhost:8000.
