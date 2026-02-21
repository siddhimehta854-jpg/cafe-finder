# Cafe Finder (simple JavaScript)

Files:
- [index.html](index.html)
- [style.css](style.css)
- [app.js](app.js)

How to run:

1. Serve the folder with a simple HTTP server (recommended) because some browsers block `fetch` from `file://`:

```powershell
# From this folder
python -m http.server 8000
```

2. Open http://localhost:8000 in your browser. Click "Find Cafes" and allow location access.

Notes:
- Uses Leaflet for maps and the Overpass API (OpenStreetMap) to find amenities with `amenity=cafe`.
- Adjust the search radius in meters in the sidebar.
