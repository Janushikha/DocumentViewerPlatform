# Document Viewer Platform

A local-only proof of concept for browsing and previewing controlled sample documents. The Nx workspace contains a React catalogue and preview UI, a NestJS streaming API, shared TypeScript contracts, synthetic fixtures, automated checks, and a Docker Compose stack with ONLYOFFICE Docs.

The local catalogue previews PDF, PNG, JPEG, TXT, CSV, and JSON through the backend. Week 3 adds read-only DOCX, XLSX, and PPTX previews through ONLYOFFICE.

Week 4 adds advisory classification and risk labels for TXT, CSV, and JSON fixtures.
Week 5 adds mock summaries and questions about the open document, with source line references.

## Architecture

```text
Browser
  React + Vite (apps/web)
       | Catalogue, metadata, and content requests by document ID
       v
  NestJS API (apps/api) ---> fixed fixture manifest ---> fixtures/documents

Browser ---> ONLYOFFICE Docs ---> signed file link on the NestJS API
```

`libs/shared-types` contains the public API contracts. The API resolves approved document IDs through the local manifest. It streams non-Office files directly and issues a signed, read-only editor configuration for Office files. ONLYOFFICE retrieves the selected Office file through an expiring link scoped to its ID. Fixture filenames and local filesystem paths stay on the server.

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

From the repository root in PowerShell, create your local configuration if needed and generate a secret.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

In `.env`, set `ONLYOFFICE_JWT_SECRET` to the generated value. This file is ignored by Git. Start the containers after saving it.

```powershell
docker compose up -d --build
docker compose ps --all
```

Open the catalogue at <http://localhost:5173>. The API health check is at <http://localhost:3000/health>, the document list is at <http://localhost:3000/api/documents>, and ONLYOFFICE health is at <http://localhost:8080/healthcheck>.

All published ports bind to `127.0.0.1`. Stop the local stack with:

```powershell
docker compose down
```

To run the UI and API directly with Node while keeping ONLYOFFICE in Docker,
start only the document server first.

```powershell
npm.cmd ci
docker compose up -d onlyoffice
npm.cmd run dev
```

Choose **Preview** on a sample. In this hybrid mode, ONLYOFFICE downloads Office
fixtures from the host API through `host.docker.internal`. Keep the Compose
`web` and `api` services stopped because the local development servers use the
same ports.

The browser loads ONLYOFFICE at `http://localhost:8080`. The ONLYOFFICE container fetches documents from `http://api:3000` on the Compose network. Change published ports in `.env` if needed. The API mounts the fixtures read-only, and JWT validation uses the same secret in the API and Document Server. The stack is intended for local synthetic fixtures.

## Fixtures

`fixtures/manifest.json` maps stable IDs to synthetic files in `fixtures/documents/`. Use `npm.cmd run fixtures` to regenerate the eleven fictional samples, including two PNG images.

The API checks the manifest structure, duplicate IDs, safe filenames, and whether every listed fixture file exists before it starts.

| Preview type | Sample IDs                                                     |
| ------------ | -------------------------------------------------------------- |
| PDF          | `sample-policy`                                                |
| Image        | `sample-image`, `sample-image-alt`                             |
| Text         | `sample-notes`, `sample-risk-review`, `sample-stock-reference` |
| CSV          | `sample-records` (text preview)                                |
| JSON         | `sample-data` (formatted preview)                              |
| Word         | `sample-guide` (ONLYOFFICE)                                    |
| Excel        | `sample-metrics` (ONLYOFFICE)                                  |
| PowerPoint   | `sample-briefing` (ONLYOFFICE)                                 |

## Classification and risk detection

Open any TXT, CSV, or JSON sample and select **Classify** under the preview. The panel shows the category, sensitivity, risk level, rule confidence, and explanations for matched patterns. Preview remains usable if classification fails.

Try **Sample Risk Review** for synthetic examples of identifiers, email, Sri Lankan phone numbers, card-like values, credentials, URLs, and prompt-injection phrases. **Sample Stock Reference** intentionally contains an inventory ID shaped like a phone number. The resulting phone label demonstrates why findings are advisory and should be checked against the original document.

The local mock provider uses deterministic rules and requires no API key. The API accepts fixture IDs from the manifest, analyzes up to 512 KiB of UTF-8 text, and keeps results in memory by document version. Responses contain labels and counts rather than matched values. The confidence score is a rule-based estimate. PDF, images, and Office documents are preview-only for this milestone.

## Document assistant

Open **Sample Notes** and choose **Generate summary** in the **Document assistant** panel. Then ask **What is the due date?**. The answer cites line 4 of the preview. You can also ask **What are the risks?** or **What action should I take?**.

The mock provider works locally on TXT, CSV, and JSON. It takes short excerpts for summaries, recognizes labeled actions and risks and ISO-style dates, and uses keyword matches for questions. It keeps summaries in memory for the current document version and returns a no-answer state when there is no matching excerpt. It treats the fixture as data and filters recognized instruction-like phrases. The results and line references are advisory.

## API

| Method | Endpoint                                | Purpose                                                             |
| ------ | --------------------------------------- | ------------------------------------------------------------------- |
| `GET`  | `/health`                               | API health                                                          |
| `GET`  | `/api/documents`                        | List public catalogue metadata                                      |
| `GET`  | `/api/documents/:id`                    | Fetch public metadata and a mock read-only policy                   |
| `GET`  | `/api/documents/:id/content`            | Stream a non-Office fixture and support PDF byte ranges             |
| `GET`  | `/api/documents/:id/onlyoffice-config`  | Create a signed, read-only Office preview configuration             |
| `GET`  | `/api/documents/:id/onlyoffice-content` | Stream the Office fixture identified by a valid signed link         |
| `POST` | `/api/documents/:id/classify`           | Classify a TXT, CSV, or JSON fixture and return advisory findings   |
| `POST` | `/api/documents/:id/insights/generate`  | Generate and cache versioned summary, actions, dates, and risks     |
| `POST` | `/api/documents/:id/assistant`          | Answer a question about this document using `{ "question": "..." }` |

Unknown IDs return `404`. The PDF endpoint serves one byte range at a time and returns `416` for a range outside the file. The mock policy describes the local demo's read-only behavior.

```powershell
curl.exe -i -H "Range: bytes=0-4" http://localhost:3000/api/documents/sample-policy/content
```

## Quality checks

```powershell
npm.cmd run check
```

This checks formatting, linting, unit tests, and production builds. The same checks run in GitHub Actions on pushes to `main` and pull requests. The workflow does not build or publish a deployment image.

Run the browser tests separately. The tests start their own API and web servers on ports 5300 and 5273.

```powershell
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

If you already have Microsoft Edge, you can set `$env:E2E_BROWSER_CHANNEL = 'msedge'` instead of installing Chromium. To include the DOCX browser test, start `docker compose up -d onlyoffice` with the JWT secret in `.env`, then set `$env:E2E_ONLYOFFICE = '1'` before running the tests. This case uses Docker Desktop's `host.docker.internal` to reach the test API.

For the Office demo, open **Sample Guide**, **Sample Metrics**, and **Sample Briefing** in the browser. To check recovery, return to the catalogue, stop ONLYOFFICE with `docker compose stop onlyoffice`, and open an Office sample. Start it again with `docker compose up -d onlyoffice`, wait for its health check, and click **Retry**.

## Troubleshooting

- If Compose cannot connect to Docker, start Docker Desktop and make sure its Linux container engine is running, then retry `docker compose up --build`.
- If PowerShell says `npm.ps1` is not digitally signed, use `npm.cmd` as shown in this README. This avoids changing the machine-wide execution policy.
- If the API reports a missing manifest or fixture file, run `npm.cmd run fixtures` from the workspace root.
- If the browser cannot reach the API, confirm both services are running and that `WEB_PORT` and `API_PORT` in `.env` match the browser URL and the API URL used by the Vite app.
- The first ONLYOFFICE start can take a few minutes. Its health endpoint can respond while the editor is still initializing. If the preview times out, wait for the service to finish starting and click **Retry**.
- If the Office viewer reports an unavailable setup, check that `ONLYOFFICE_JWT_SECRET` is set in `.env` and that ONLYOFFICE is healthy. Run `docker compose up -d` after changing the secret so Compose updates both services.
