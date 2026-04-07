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

New features:
- Search by address or place using OpenStreetMap Nominatim (enter an address and click Search).
- Results are sorted by distance from the chosen location.
- Diet classification (Vegan/Vegetarian/Non-vegetarian/Unknown) with colored markers.
- Click a list item to see details (hours, phone, website) and get directions links.


Notes:
- Uses Leaflet for maps and the Overpass API (OpenStreetMap) to find amenities with `amenity=cafe`.
- Adjust the search radius in meters in the sidebar.
