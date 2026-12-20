# Pivotal Vectors Project Lab

Three **standalone JavaScript demos** based on the Python/SQL starters. No backend, sign-in, external files, or live data. Changes disappear on refresh; only use synthetic data. This repo contains no private Python source.

## Try it offline
Open `docs/index.html` (double-click after extracting the ZIP). Try applying and replaying a mandi correction, recording a payment and refund, and crashing/replaying a migration.

## Publish to GitHub Pages
Create a public `AirflowNinja/project-lab-demos` repo and add these files to `main`. In **Settings → Pages**, choose **Deploy from a branch → main → /docs → Save**. Copy the verified live URL from Pages before adding it to Google Sites.

## Test
Run `node --test demo.test.mjs` with Node.js 18+. The deployed file is self-contained; `engine.mjs` is the same logic in a testable module. If it changes, refresh the inline engine in `docs/index.html`.

These are browser simulations, not production payment or migration tools. The original apps run Python/SQLite separately.
