# BluePrinter

BluePrinter is a beginner-friendly visual blueprint builder. It runs in the browser and lets users drag rooms, walls, doors, windows, furniture, fixtures, and materials onto a blueprint-style canvas.

## Features

- Drag items from the Add Items panel onto the blueprint.
- Draw and move walls with grid snapping.
- Door and window items snap to walls and use distinct colors.
- Editable room and item names.
- Resizable Blueprint, Add Items, and Properties columns.
- Save, autosave, recent-load, JSON import, and JSON export support.
- Blueprint themes, including a light pink/white theme.
- Optional upright wall measurement labels for easier reading.

## Run Locally

No install step is required.

```bash
./start.sh
```

Or:

```bash
npm start
```

Then open:

```text
http://localhost:4173
```

You can also run the server directly:

```bash
python3 -m http.server 4173
```

## Check JavaScript

```bash
npm run check
```

## Files

- `index.html` - app structure
- `styles.css` - responsive layout and blueprint themes
- `app.js` - blueprint model, rendering, snapping, rooms, saving/loading, autosave, and UI behavior

## Save Data

BluePrinter stores recent saves and autosaves in browser `localStorage`. Users can also import/export complete prints as JSON files.
