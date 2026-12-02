# Metroland

Installable iPhone web app: next Chiltern and Metropolitan line trains from Rickmansworth, Chorleywood, Chalfont & Latimer or Amersham to London, and back.

## Put it online (it needs HTTPS hosting)
Upload this folder's files (everything except `tests/`) to any static host, for example Netlify Drop, Cloudflare Pages or GitHub Pages.
Then open the address in Safari on the iPhone, tap Share, then Add to Home Screen, and open it once with a connection.

## Live Chiltern times
Add a National Rail Darwin token under Data and sync. Without one, Chiltern times come from the stored timetable.
The token is sent to the live-service address in that screen (default: the public Huxley2 proxy). To keep the token private, run your own Huxley2 and put its address there.

## How it works
- Metropolitan line: TfL timetable (stopping patterns decide Fast / Semi-fast / Normal) plus TfL live arrivals.
- Chiltern: timetable from the TfL journey planner (today + 2 days), plus Darwin live departures.
- Each launch re-checks the timetables against the stored copy; near-term Chiltern times are compared every launch, full days every 24 hours.
- Offline: stored timetables only.

## Tests
`node tests/test_core.js` (logic) and `python3 tests/ui_test.py` (browser, mocked network).

## Pre-built Chiltern timetables

`.github/workflows/timetables.yml` runs `scripts/build-timetables.js` four times a day, walks TfL's journey planner for all four stations (slowly, with the `TFL_KEY` repository secret) and force-pushes the result to an orphan `data` branch as `chiltern.json`. The app downloads that one small file; if it is missing or older than 36 hours it falls back to walking the planner on the phone.

Setup: Settings → Secrets and variables → Actions → New repository secret `TFL_KEY`; then Actions → "Build Chiltern timetables" → Run workflow. If the push step is refused, set Settings → Actions → General → Workflow permissions to "Read and write".
