# Document Viewer Platform

A local-only proof of concept for browsing controlled sample documents. The Week 1 foundation is complete: the Nx workspace contains a React catalogue, a NestJS API, shared TypeScript contracts, synthetic fixtures, automated checks, and a Docker Compose stack with ONLYOFFICE Docs.

Document previews, content streaming, and AI features belong to later weeks and are intentionally not implemented yet.

## Architecture

```text
Browser
  React + Vite (apps/web)
       | GET /api/documents
       v
  NestJS API (apps/api) ---> fixed fixture manifest ---> fixtures/documents

Docker Compose also starts local ONLYOFFICE Docs for the later Office-preview work.
```

`libs/shared-types` contains the public API contracts. The API reads the local manifest and returns only safe catalogue metadata; it never accepts a path from the browser. The browser does not receive fixture filenames or local filesystem paths.

## Project structure

```text
apps/
  api/                 NestJS API
    src/app/documents/ Week 1 document catalogue feature
  web/                 React + Vite application
    src/app/services/  Calls and validates API responses
libs/
  shared-types/        Types shared by the API and web app
fixtures/              Synthetic manifest and sample documents
tools/                 Fixture generation script
docs/                  Short project notes and meeting summaries
```

Each feature keeps its controller, service, and tests together. This makes later document metadata and streaming work easier to add without growing one large folder.

## Requirements

- Node.js 22+
- npm 11+
- Python 3 for regenerating the synthetic sample files
- Docker Desktop with the Linux container engine running for the full Compose stack

## Start the local stack

From the repository root in PowerShell:

```powershell
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run fixtures
docker compose up --build
```

Open the catalogue at <http://localhost:5173>. The API health check is at <http://localhost:3000/health>, the document list is at <http://localhost:3000/api/documents>, and ONLYOFFICE health is at <http://localhost:8080/healthcheck>.

All published ports bind to `127.0.0.1`. Stop the local stack with:

```powershell
docker compose down
```

To run only the UI and API directly with Node, first generate fixtures, then use `npm.cmd run dev`. Separate terminals can use `npm.cmd run dev:web` and `npm.cmd run dev:api`.

The ports can be changed in `.env`. The Compose API service mounts `fixtures/` read-only. The ONLYOFFICE JWT setting is disabled only for this local foundation; do not expose this setup to a network or use it for real documents.

## Fixtures

`fixtures/manifest.json` maps stable IDs to synthetic files in `fixtures/documents/`. The API returns each ID, title, format, MIME type, and category. `npm.cmd run fixtures` regenerates a one-page PDF, DOCX, XLSX, PPTX, PNG, TXT, CSV, and JSON sample. All fixture content is fictional and intended only for local testing.

The API checks the manifest structure, duplicate IDs, safe filenames, and whether every listed fixture file exists before it starts.

## API

| Method | Endpoint         | Purpose                                            |
| ------ | ---------------- | -------------------------------------------------- |
| `GET`  | `/health`        | API health                                         |
| `GET`  | `/api/documents` | Safe metadata for the controlled fixture catalogue |

Unknown IDs, content streaming, Office preview configuration, and AI endpoints are intentionally not part of this Week 1 slice.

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
