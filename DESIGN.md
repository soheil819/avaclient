# avaTUN mobile design direction

The mobile app now follows the web panel's two layout concepts:

- **Neon** is the operational view: deep teal surfaces, mint accent, restrained glow, and high-contrast live Mesh states.
- **Atlas** is the map-oriented view: the panel's warm-paper palette (`#eeeee7` page, `#f5f4ed` panels, `#567862` accent), square editorial surfaces, and dark readable navigation.

The panel uses “Atlas” as a layout theme rather than a separate product mode. Its visual anchor is the equirectangular world map plus the Mesh topology/matrix views; the mobile equivalent keeps the same semantic hierarchy while using the existing responsive `MeshMap` and status cards.

Theme selection is presentation-only and stored locally under `avatun.layoutTheme`. API paths, authentication, and network behavior are unchanged.
