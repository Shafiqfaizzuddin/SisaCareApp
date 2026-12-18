# Phase 4: administrative analytics, maps, and exports

## Data scope and definitions

The backend reads the configured report database (SQLite locally or Supabase PostgreSQL through the existing adapter). Analytics default to `data_origin=production`. Administrators may explicitly switch to `legacy_unknown` or `demo`; these sources are never merged silently. Date filters are inclusive UTC **submission** dates, and category, current status, and observed 1 km area filters select one submitted-report cohort.

- **Total submitted:** number of reports in the selected cohort, regardless of current status.
- **By status/category:** current report status and saved report waste category for that cohort.
- **Resolution rate:** reports currently in `resolved` status divided by cohort submissions. Empty cohorts return `null`.
- **Verified resolution duration:** time from original submission to a `pending_verification` to `resolved` status-history event for a report still resolved. Average and median use only these durations. Older direct resolutions and records without that event are counted separately and excluded from timing, never given an invented verification timestamp.
- **Trends:** daily submitted counts for the selected cohort and daily verified-resolved event counts for that cohort. A resolution can fall after the selected submission end date. The dashboard shows the latest 30 dates; the PDF chart and table show the latest 12.
- **Staff tasks:** assignment rows attached to the cohort, active assignments with no end time, and verified completions with cleanup proof attached to an assignment. Reassignment/ended tasks without proof are not treated as completed. Per-staff counts use the trusted staff UUID, abbreviated in the dashboard.
- **Observed analytics:** submitted-report counts remain available in fixed 1,000 m Web Mercator cells for the area filter, metrics and exports. Missing, invalid, or out-of-projection coordinates are counted separately.
- **Observed admin map:** a separate admin-only response groups coordinates rounded to four decimal places. Each group carries a report count and equal heat weight. The deck.gl heatmap adds these weights with `SUM`; individual report markers appear at high zoom. Rounding is an approximate location grouping, not a guaranteed 11 m distance test. The response includes exact report coordinates and references for admin drill-down but no reporter names, contact details or descriptions. Do not reuse it for a public map without a separate privacy policy and coarser aggregation.

The forecast layer comes from the existing versioned hotspot endpoint and retains its separate 0.05° cells; it is not rescaled into observed report locations. Its predictions are for incident **report counts**, not waste volume. The model was trained across all categories, so category, status, submission-date, and observed-area filters do not apply to forecasts. The dashboard labels this difference and separates `synthetic_demo` forecasts from observed production or demonstration reports. Synthetic forecasts come from a reproducible dataset separate from observed demonstration reports. Observed heat colors show relative report concentration in the current viewport, never a likelihood-times-severity risk score; exact counts are in the location table.

The observed map uses deck.gl `HeatmapLayer` through `GoogleMapsOverlay` on the existing Google map. Selecting a location row pans to it and lists links to its reports. At zoom 16 or above, clickable individual report points open their admin detail pages. The forecast map retains its larger shaded cells and approximate predicted counts. "Find my location" requests browser geolocation only when clicked and pans the map; it does not write coordinates to a report. "Show all areas" restores the data view. The location table and report links provide a keyboard-accessible alternative to map clicks. The overlay is detached and finalized on unmount.

## APIs

All routes require the existing authenticated administrator dependency; citizens, staff, and unauthenticated callers cannot read them.

| Route | Purpose |
| --- | --- |
| `GET /api/admin/analytics` | Metrics, trends, aggregated observed heatmap and source/filter metadata. |
| `GET /api/admin/analytics/map` | Filtered four-decimal observed spots, report counts and admin-only report points for drill-down. Sends `Cache-Control: private, no-store`. |
| `GET /api/admin/analytics/export.csv` | Filtered safe report rows, UTF-8 CSV. |
| `GET /api/admin/analytics/export.pdf` | Formatted aggregate report with filter range, UTC generation timestamp, metrics, definitions, chart, tables and data-quality counts. |
| `GET /api/admin/hotspots/forecasts` | Existing saved forecast endpoint used as a distinct modeled map layer. |

Analytics endpoints accept `start=YYYY-MM-DD`, `end=YYYY-MM-DD`, `category`, `status`, `area=g1km:<x-index>:<y-index>`, and `provenance=production|legacy_unknown|demo`. The analytics response retains 1 km cell boundaries; the separate map response contains `spots` (`key`, `lat`, `lng`, `report_count`, `weight`) and `reports` (`id`, `reference`, exact coordinates, `spot_key`, category, status). An inverted date range or old `g005` area key returns 422. Existing saved forecast keys remain `g005`. Responses are built in the backend; the browser does not calculate authoritative metrics or build exports from the recent-report list.

CSV columns are explicitly limited to `reference`, `category`, `status`, `submitted_at`, `area`, and `verified_resolved_at`. The export excludes reporter names, emails, contact details, free-text descriptions, street addresses, and exact coordinates. Values beginning with spreadsheet formula operators (including after leading whitespace) are prefixed with a single quote before CSV encoding. CSV and PDF responses use `private, no-store` and download headers.

## Setup and verification

Install the updated backend dependencies with `pip install -e '.[dev,analytics]'` from `backend`; `reportlab` is a required backend dependency and `pypdf` is used by export tests. Install frontend dependencies with `npm ci`. The existing Google Maps API key is required for the dashboard map. A configured vector map ID enables interleaved drawing; deck.gl can use overlaid mode when the map renders as raster. No new database migration or frontend secret is required. The report, status-event, assignment, and cleanup-proof tables must have the existing Phase 1/2 schema.

```powershell
cd backend
$env:PERSISTENCE_BACKEND='sqlite'
python -m pytest tests/test_admin_analytics.py tests/test_hotspots.py
cd ../frontend
npm test -- --run src/components/admin/AdminDensityMap.test.tsx src/pages/AdminDashboardPage.test.tsx src/components/location/GoogleMap.test.tsx
npm run build
```

The fixture verifies four reports: three currently resolved, two with verified events at 24 and 72 hours, one resolved without a verification event, and one unresolved without coordinates. Expected resolution rate is 75%; verified average and median are both 48 hours. Three assignment records include one active task and one verified completion with cleanup proof. Tests also cover date/category/area filters, empty results, formula-like CSV values, PDF content, and admin authorization.
