# API Hono starter

A production-ready TypeScript API you can run with one command and customize with coding agents. It uses Hono, Drizzle, Postgres, and OpenAPI, and it's already wired with auth, rate limits, tests, and tracing.

[![CI](https://github.com/opikdev/api-hono-starter/actions/workflows/ci.yml/badge.svg)](https://github.com/opikdev/api-hono-starter/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## Features

- **Contract first:** OpenAPI 3.1 is generated from the routes, with self-hosted docs at `/docs` when `DOCS_ENABLED` is on.
- **Feature generator:** `pnpm gen:feature` creates a full CRUD feature with tests that pass every gate. Answer prompts, or pass it all on one line.
- **Typed client:** `AppType` gives TypeScript callers every route and response type through Hono RPC. See [Call the API from TypeScript](docs/client.md).
- **Auth:** registration, login, revocable sessions, and account deletion, with per-user data access. Send the token as a bearer header, or [keep it in an `HttpOnly` cookie](docs/client.md#log-in-from-a-browser) for a browser app on the same origin.
- **Reliable by default:** rate limits per network and per account, idempotency keys, optimistic concurrency, cursor pagination, and graceful draining on shutdown.
- **Consistent errors:** RFC 9457 Problem Details everywhere. See the [error reference](docs/errors.md).
- **Safe data layer:** Drizzle migrations, constraints in the database, and an app role that can't change the schema.
- **Ready to operate:** a read-only, non-root Docker image pinned by digest, health checks, JSON logs with trace IDs, and OpenTelemetry traces and metrics.
- **Agent-ready:** `AGENTS.md`, skills, and a pre-commit hook that checks the agent docs, links, decisions, skills, and `.mcp.json`. `pnpm verify` and CI run the full gates.
- **Strict gates:** strict types, lint, 90% coverage, architecture tests, and real end-to-end tests.

## Quick start

You need Node 26 or later and pnpm:

```sh
git clone https://github.com/opikdev/api-hono-starter
cd api-hono-starter
pnpm install
pnpm dev
```

`pnpm dev` starts its own Postgres in `.data/postgres`, applies the migrations, adds demo data, and restarts the API when you save a file. The API is now at <http://localhost:3001>, with interactive docs at <http://localhost:3001/docs>. If port 3001 is taken, it uses the next free one and prints the address. Log in with the fake seed user:

```sh
curl -X POST localhost:3001/v1/sessions \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@example.com","password":"demo-password-123"}'
```

Send the returned token to list the seeded notes:

```sh
curl localhost:3001/v1/notes -H 'Authorization: Bearer <YOUR_TOKEN>'
```

To run the production image instead, with only Docker installed, run `docker compose up --build --wait api`. It serves on port 3000. If port 3000 or 5432 is taken, set `API_PORT` or `POSTGRES_PORT` first.

## Start your own project

Create a renamed copy with [pik](https://github.com/opikdev/pik). It downloads this starter's latest release, then sets your project name and GitHub owner:

```sh
pik new api-hono-starter my-api
```

Or select **Use this template** on GitHub. That copy keeps the name `api-hono-starter` and the owner `opikdev`, so follow `pik.yaml` by hand: swap the `replace` text, delete the `exclude` paths, and run the `setup` commands.

## Usage

`pnpm dev` needs no settings. To change one, copy `.env.example` to `.env`. To use your own Postgres 18 server, set `DATABASE_URL` and `MIGRATION_DATABASE_URL`, then run `pnpm db:migrate` yourself. To start over with an empty database, stop `pnpm dev` and delete `.data`.

The first `pnpm install` downloads Postgres for your machine, about 120 MB on a Mac. It's a development dependency, so the Docker image doesn't include it.

| Task                                                      | Command                 |
| --------------------------------------------------------- | ----------------------- |
| Run lint, types, migrations check, tests, and repo checks | `pnpm verify`           |
| Test the real image end to end, which needs Docker        | `pnpm test:e2e`         |
| Generate a CRUD feature, with prompts | `pnpm gen:feature` |
| Generate a CRUD feature in one line | `pnpm gen:feature projects name:string dueAt:datetime:optional` |
| Create a migration after editing `src/db/schema.ts`       | `pnpm db:generate --name <what_it_does>` |
| Update `openapi.json` after changing a route              | `pnpm openapi:generate` |

Tests start their own temporary Postgres. To run them on another Postgres 18 server instead:

```sh
TEST_DATABASE_URL=postgres://<SUPERUSER>@localhost:5432/postgres pnpm verify
```

Each run creates a temporary database and drops it afterward, so existing data is never touched. The user needs permission to create databases and roles. To add a feature, rename the project, or remove a module, see [Customize the starter](docs/customize.md). Before you deploy, read [Go live](docs/deploy.md) and [Operate the API](docs/operations.md).

## Project structure

| Path            | Purpose                                                                        |
| --------------- | ------------------------------------------------------------------------------ |
| `src/features/` | Routes and queries for each feature. `notes` is the sample feature             |
| `src/platform/` | Errors, rate limits, idempotency, and logging                                  |
| `src/db/`       | Schema, connections, migration runner, and seed data                           |
| `migrations/`   | Generated SQL migrations, which are append-only                                |
| `test/`         | Unit, integration, and end-to-end tests                                        |
| `docs/`         | [Architecture](docs/architecture.md), guides, and [decisions](docs/decisions/) |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and follow the [code of conduct](CODE_OF_CONDUCT.md).

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
