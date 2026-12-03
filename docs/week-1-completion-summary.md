# Document Viewer Platform — Week 1 Summary

**Meeting date:** 3 December 2026  
**Week 1 goal:** A clean local foundation that starts the UI, API, fixtures, and ONLYOFFICE service.

## Overall result

The Week 1 foundation is complete in the repository. The project is an Nx monorepo with a React/Vite frontend, a NestJS backend, shared TypeScript types, controlled synthetic fixtures, automated quality checks, and a Docker Compose definition for the full local stack.

The React catalogue gets its document list from the API. The browser receives safe public metadata only and does not receive local file paths.

## Work completed

- Fixed the invalid Docker Compose YAML so the stack configuration parses correctly.
- Kept document catalogue code together in a standard NestJS `DocumentsModule` feature folder.
- Moved frontend API calling and response validation out of the React page component into a small service.
- Added startup checks for manifest structure, duplicate document IDs, safe filenames, and missing fixture files.
- Kept eight fictional fixtures: PDF, DOCX, XLSX, PPTX, PNG, TXT, CSV, and JSON.
- Added `npm.cmd run check` to run formatting, linting, tests, and production builds with one command.
- Added a beginner-friendly pull-request checklist for task links, tests, screenshots, configuration changes, and known limitations.
- Updated the README with the folder structure, setup commands, scope, and Windows troubleshooting.
- Cleaned the API startup file and its console message.

## Verification completed

| Check                                  | Result                             |
| -------------------------------------- | ---------------------------------- |
| Formatting                             | Passed                             |
| Lint                                   | Passed                             |
| Frontend and backend unit tests        | Passed                             |
| Frontend and backend production builds | Passed                             |
| `docker compose config`                | Passed                             |
| `GET /health`                          | Returned `{"status":"ok"}`         |
| `GET /api/documents`                   | Returned all 8 controlled fixtures |
| React development server               | Returned HTTP 200                  |

## Current limitations

The live ONLYOFFICE health check was not run because Docker Desktop was not running during verification. The Compose file itself is valid. After starting Docker Desktop, run `docker compose up --build` and check <http://localhost:8080/healthcheck>.

This workspace copy does not contain Git metadata, so a remote repository, pull-request review, and `main` branch protection could not be verified. The CI workflow and pull-request template are ready to use after the project is connected to its team repository.

## Useful demo commands

```powershell
# Run all quality checks
npm.cmd run check

# Start the frontend and API without Docker
npm.cmd run dev

# Start the complete local stack after Docker Desktop is running
Copy-Item .env.example .env
docker compose up --build
```

Demo URLs:

- Frontend catalogue: <http://localhost:5173>
- API health: <http://localhost:3000/health>
- Document list: <http://localhost:3000/api/documents>
- ONLYOFFICE health: <http://localhost:8080/healthcheck>

## Short meeting explanation

> Week 1 establishes a reproducible local foundation. The frontend requests a controlled catalogue from the NestJS API, the API validates a fixed fixture manifest, and shared TypeScript types keep both applications consistent. Docker Compose defines the web, API, and ONLYOFFICE services. The repository passes lint, tests, builds, and live Node-based endpoint checks. Week 2 can now focus on safe document streaming and the non-Office viewers.

## Next planned work

Week 2 adds metadata and safe content-streaming endpoints plus PDF, image, text/CSV, and JSON viewers with loading, error, and retry states.

Preview, streaming, ONLYOFFICE document rendering, and AI features were not pulled into Week 1.
