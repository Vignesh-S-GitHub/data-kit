# DATAKIT

[Open the toolbox](https://vignesh-s-github.github.io/data-kit/)

Ten browser utilities for everyday data engineering. Compare text and schemas, test JavaScript regex, transform lists, format SQL and JSON, create IN clauses, convert data formats and timestamps, and build cron schedules.

Press Ctrl/⌘ + K to open a tool. Use the star to pin favorites. Tabs retain inputs until closed or refreshed. Only preferences and recent tool identifiers are saved in browser storage. Processing happens locally. Follow your organization's rules for work data.

## Development

Use Node.js 26 with npm. Run `npm ci`, then `npm run dev`. Vite serves the app under /data-kit/. Run `npm test` for unit tests and `npm run build` for strict TypeScript checking and a production bundle. Run `npm run preview` to inspect dist. After building, run `node smoke.mjs` with Google Chrome installed to exercise both screen sizes.

GitHub Actions builds main and publishes dist to GitHub Pages. Keep Pages set to GitHub Actions. If renaming the repository, update the Vite base and smoke test URL.

## Scope

Excel input uses copied tab-separated cells. Tabular conversion expects flat records and may stringify nested values. The regex tester uses JavaScript syntax with a worker timeout. Cron previews are estimates for the selected dialect and timezone. Check unusual SQL quoting and scheduler-specific extensions against your target platform. This app does not run SQL or schedule jobs.

Register new tools in src/App.tsx with a unique hash and a lazy component. Share src/ui.tsx panels and keep transformations testable outside React.
