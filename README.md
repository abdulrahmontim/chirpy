# Chirpy

Chirpy is the backend for a small social network where people post short messages called "chirps". It is a JSON API built with TypeScript, Express and PostgreSQL.

## Why Chirpy?

Chirpy covers the parts most real web backends need, in a codebase small enough to read in one sitting:

- **Accounts and login:** passwords are hashed with Argon2. Login returns a one-hour access token and a 60-day refresh token that can be revoked.
- **Permissions:** users can only post as themselves and delete their own chirps.
- **Payments webhook:** a payment provider can upgrade users to Chirpy Red, protected by an API key.
- **Type-safe database access:** Drizzle ORM, with migrations that run when the server starts.
- **Consistent errors:** API errors are returned as JSON with a matching status code.

## Getting started

You need [Node.js](https://nodejs.org) 22 and [PostgreSQL](https://www.postgresql.org) 14 or later.

1. Clone the project and install its dependencies:

   ```bash
   git clone https://github.com/abdulrahmontim/chirpy.git
   cd chirpy
   npm install
   ```

2. Create a database:

   ```bash
   createdb chirpy
   ```

3. Create a file called `.env` in the project folder, using your own values:

   ```bash
   DB_URL="postgres://USER:PASSWORD@localhost:5432/chirpy"
   PORT=8080
   PLATFORM="dev"
   SECRET="a-long-random-string"
   POLKA_KEY="any-key-you-choose"
   ```

   | Variable | What it is for |
   | --- | --- |
   | `DB_URL` | PostgreSQL connection string |
   | `PORT` | Port the server listens on |
   | `PLATFORM` | Set to `dev` to allow `/admin/reset` |
   | `SECRET` | Signs access tokens. Generate one with `openssl rand -base64 64` |
   | `POLKA_KEY` | API key that webhook requests must send |

4. Start the server:

   ```bash
   npm run dev
   ```

The server creates its tables the first time it starts, then runs at `http://localhost:8080`.

## Try it

Create a user:

```bash
curl -X POST http://localhost:8080/api/users \
  -H "Content-Type: application/json" \
  -d '{"email": "saul@example.com", "password": "better-call-me"}'
```

Log in, and copy the `token` from the response:

```bash
curl -X POST http://localhost:8080/api/login \
  -H "Content-Type: application/json" \
  -d '{"email": "saul@example.com", "password": "better-call-me"}'
```

Post a chirp:

```bash
curl -X POST http://localhost:8080/api/chirps \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"body": "Hello, Chirpy!"}'
```

## API

| Method | Path | What it does | Authorization header |
| --- | --- | --- | --- |
| `POST` | `/api/users` | Create a user | None |
| `PUT` | `/api/users` | Change your email and password | `Bearer <access token>` |
| `POST` | `/api/login` | Log in and get tokens | None |
| `POST` | `/api/refresh` | Get a new access token | `Bearer <refresh token>` |
| `POST` | `/api/revoke` | Revoke a refresh token | `Bearer <refresh token>` |
| `GET` | `/api/chirps?sort=asc` | List chirps | None |
| `GET` | `/api/chirps/:chirpId` | Get one chirp | None |
| `POST` | `/api/chirps` | Post a chirp of up to 140 characters | `Bearer <access token>` |
| `DELETE` | `/api/chirps/:chirpId` | Delete your own chirp | `Bearer <access token>` |
| `POST` | `/api/polka/webhooks` | Upgrade a user to Chirpy Red | `ApiKey <POLKA_KEY>` |
| `GET` | `/api/healthz` | Check that the server is running | None |
| `GET` | `/admin/metrics` | See how many times `/app` was visited | None |
| `POST` | `/admin/reset` | Delete all users and reset the visit count (`dev` only) | None |

When listing chirps, set `sort` to `asc` for oldest first or `desc` for newest first. Add `authorId` to see one user's chirps, for example `/api/chirps?sort=desc&authorId=USER_ID`.

## Tests

```bash
npm test
```

The tests do not need a database or a `.env` file.
