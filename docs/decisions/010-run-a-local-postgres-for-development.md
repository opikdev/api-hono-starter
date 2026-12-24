# 010. Run a local Postgres for development

- **Status**: accepted
- **Context**: Working on the API needed Docker, a `.env` file, and a separate migration step. Coding tools that open several copies of a project need one command that runs without setup and doesn't collide with the other copies. The schema needs Postgres 18 for `uuidv7()`.
- **Decision**: `pnpm dev` and the tests start real Postgres 18 binaries from the `embedded-postgres` package, through `scripts/postgres.ts`. Each folder gets its own data in `.data/postgres` and a random port on `127.0.0.1`. `DATABASE_URL` and `TEST_DATABASE_URL` still select another server.
- **Alternatives**: PGlite is smaller, at 27 MB, but serves every connection from one session. With the API's pool of 10 connections, parallel requests got wrong 401s, 500s, and timeouts. It worked with a pool of 1, which would hide concurrency bugs until production.
- **Consequences**:
  - Development, tests, and production run the same database engine, roles, and permissions. CI also runs the tests on the `postgres:18-alpine` image.
  - Installing downloads about 120 MB on a Mac and less on Linux. The production image leaves it out.
  - The package's versions are all tagged beta, so `package.json` pins an exact one.
  - If `pnpm dev` is killed with `SIGKILL`, Postgres keeps running. The next `pnpm dev` in that folder reuses it, and stops it on exit.
