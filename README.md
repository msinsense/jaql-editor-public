# JAQL Editor

Connects to a Sisense instance, loads a dashboard's filters (or filter JSON
you paste) into Compose SDK's filters panel, and shows them as the filter
JAQL that Sisense dashboards and the Report Manager use. Edit the filters on
the left; see a live dashboard preview or copy and download the JAQL on the
right. The JAQL can also be edited by hand; the filters follow it.

No Sisense access? **Work offline** pastes filter JSON and edits it without
signing in (no member lists or preview).

**Live:** https://jaql-editor.onrender.com/

## Disclaimer: a custom, unofficial app

**JAQL Editor is *not* an official Sisense product, plugin or add-on.** It
is a custom, external solution built on Sisense's public APIs and Compose SDK,
shared as-is.

- **No SLA or official support:** it isn't covered by any Sisense Service
  Level Agreement or support contract. Don't open Sisense Support tickets for
  it.
- **Not part of Sisense's product processes:** it doesn't go through
  Sisense's product QA, security review or release lifecycle.
- **No compatibility guarantees:** Sisense and Compose SDK may change between
  versions, and the app may break as a result.
- **No guaranteed updates:** this repository is where the app is published,
  not a maintained product. Fork it and make the changes you need in your
  own copy.
- **Use at your own risk:** test it in a non-production environment first.

## Getting started

Requires Node >= 24.15 and npm.

```bash
npm install
npm run dev
```

Your Sisense instance must allow this app's origin in its CORS settings
(the connect screen shows the exact origin). You need an API token for a
user who can see the dashboard.

You can also open a dashboard directly:

```
http://localhost:5173/?url=https://your-instance.sisense.com&dashboardId=<oid>#token=<api-token>
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build to `dist/` |
| `npm test` | Run the tests once (`npm run test:watch` to keep watching) |
| `npm run lint` | Check lint and formatting with Biome (`lint:fix` to fix) |

## Deploy your own

It's a static site: `npm run build` writes it to `dist/`. `render.yaml`
deploys it as a [Render](https://render.com) static site (New → Blueprint,
pick your fork). Any static host works the same way.

## Output example

```json
[
  {
    "jaql": {
      "table": "Country",
      "column": "Country",
      "dim": "[Country.Country]",
      "datatype": "text",
      "title": "Country",
      "datasource": { "title": "Sample ECommerce", "live": false },
      "filter": { "explicit": true, "multiSelection": true, "members": ["Brazil"] }
    },
    "instanceid": "5BE57-434B-09",
    "isCascading": false,
    "disabled": false
  }
]
```

## Limitations

- Not yet checked against a live Sisense instance, including whether the
  Report Manager reads AND/OR `filterRelations`.
- Offline mode edits existing filters only: it can't add or remove filters
  or change AND/OR relations.
