# Document Viewer Platform

A local-only proof of concept for browsing and previewing controlled sample documents. The Nx workspace contains a React catalogue and preview UI, a NestJS streaming API, shared TypeScript contracts, synthetic fixtures, automated checks, and a Docker Compose stack with ONLYOFFICE Docs.

Week 2 previews PDF, PNG, JPEG, TXT, CSV, and JSON through the backend. Office previews and AI features are planned for later milestones.

## Architecture

```text
Browser
  React + Vite (apps/web)
       | Catalogue, metadata, and content requests by document ID
       v
  NestJS API (apps/api) ---> fixed fixture manifest ---> fixtures/documents

Docker Compose also starts local ONLYOFFICE Docs for the later Office-preview work.
```

`libs/shared-types` contains the public API contracts. The API reads the local manifest, returns public metadata, and streams approved non-Office files by ID. Fixture filenames and local filesystem paths stay on the server.

## Project structure

```text
apps/
  api/                 NestJS API
    src/app/documents/ Document catalogue, metadata, and streaming
  web/                 React + Vite application
    src/app/services/  Calls and validates API responses
    src/app/document-viewer/  Viewer shell, format registry, and previews
libs/
  shared-types/        Types shared by the API and web app
fixtures/              Synthetic manifest and sample documents
tools/                 Fixture generation script
docs/                  Short project notes and meeting summaries
```

## Requirements

- Node.js 22.13+ on the Node.js 22 line, or Node.js 24+
- npm 11+
- Python 3 for regenerating the synthetic sample files
- Docker Desktop with the Linux container engine running for the full Compose stack

## Start the local stack

From the repository root in PowerShell:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --build
```

Open the catalogue at <http://localhost:5173>. The API health check is at <http://localhost:3000/health>, the document list is at <http://localhost:3000/api/documents>, and ONLYOFFICE health is at <http://localhost:8080/healthcheck>.

All published ports bind to `127.0.0.1`. Stop the local stack with:

```powershell
docker compose down
```

To run the UI and API directly with Node, use the committed fixtures.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the catalogue and choose **Preview** on a sample. Use this mode or Compose to run the UI and API, since both use the same default ports. Separate terminals can use `npm.cmd run dev:web` and `npm.cmd run dev:api`.

The ports can be changed in `.env`. The Compose API service mounts `fixtures/` read-only. The ONLYOFFICE JWT setting is disabled only for this local foundation; do not expose this setup to a network or use it for real documents.

## Fixtures

`fixtures/manifest.json` maps stable IDs to synthetic files in `fixtures/documents/`. Use `npm.cmd run fixtures` to regenerate the nine fictional samples, including two PNG images.

The API checks the manifest structure, duplicate IDs, safe filenames, and whether every listed fixture file exists before it starts.

| Preview type | Sample IDs                         |
| ------------ | ---------------------------------- |
| PDF          | `sample-policy`                    |
| Image        | `sample-image`, `sample-image-alt` |
| Text         | `sample-notes`                     |
| CSV          | `sample-records` (text preview)    |
| JSON         | `sample-data` (formatted preview)  |

## API

| Method | Endpoint                     | Purpose                                                 |
| ------ | ---------------------------- | ------------------------------------------------------- |
| `GET`  | `/health`                    | API health                                              |
| `GET`  | `/api/documents`             | List public catalogue metadata                          |
| `GET`  | `/api/documents/:id`         | Fetch public metadata and a mock read-only policy       |
| `GET`  | `/api/documents/:id/content` | Stream a non-Office fixture and support PDF byte ranges |

Unknown IDs return `404`. The PDF endpoint serves one byte range at a time and returns `416` for a range outside the file. The mock policy describes the local demo's read-only behavior.

```powershell
curl.exe -i -H "Range: bytes=0-4" http://localhost:3000/api/documents/sample-policy/content
```

## Quality checks

```powershell
npm.cmd run check
```

This checks formatting, linting, unit tests, and production builds. The same checks run in GitHub Actions on pushes to `main` and pull requests. The workflow does not build or publish a deployment image.

## Troubleshooting

- If Compose cannot connect to Docker, start Docker Desktop and make sure its Linux container engine is running, then retry `docker compose up --build`.
- If PowerShell says `npm.ps1` is not digitally signed, use `npm.cmd` as shown in this README. This avoids changing the machine-wide execution policy.
- If the API reports a missing manifest or fixture file, run `npm.cmd run fixtures` from the workspace root.
- If the browser cannot reach the API, confirm both services are running and that `WEB_PORT` and `API_PORT` in `.env` match the browser URL and the API URL used by the Vite app.
- ONLYOFFICE may take a minute to become healthy on its first start while its image initializes.
