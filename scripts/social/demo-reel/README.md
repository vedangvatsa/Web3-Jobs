# Demo job Reel renderer

Shows how new catalog-style job videos can be made **without** stock AI visuals.

## Design rules (matches live reels)

- White background (`#ffffff`), no gradients or neon
- Inter, bold company name + `is hiring.` hook (same beat as `catalog-*-9x16.mp4` on GCS)
- Secondary lines in slate (`#64748b`), accent only on the CTA line (`#3730a3`)
- No em dashes in on-screen copy, no urgency filler, no decorative icons

## Render

```sh
node scripts/social/demo-reel/render-job-reel.mjs
node scripts/social/demo-reel/render-job-reel.mjs --kind event
node scripts/social/demo-reel/render-job-reel.mjs --kind grant
```

Job copy overrides (`--kind job` only):

```sh
node scripts/social/demo-reel/render-job-reel.mjs \
  --company "Uniswap Labs" \
  --title "Senior Protocol Engineer" \
  --facts "Remote"
```

Outputs in this folder (per kind):

- `sample-{job|event|grant}-reel.mp4` (H.264, 1080×1920)
- `sample-*-reel.webm` (Playwright capture)
- `sample-*-reel-end.png` (last frame)

## Production path

Scheduled publishing still uses pre-rendered files in `job-video-library.json` and `hashtagweb3-job-videos/catalog/`. Point this renderer (or a batch wrapper) at `jobs-runtime.json`, upload MP4s to GCS, and append library rows. The social workflow only publishes verified files.