# Changelog

All notable changes to **CodeSync** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [Unreleased]

No version has been released yet. Earlier entries here described features and a release that did not exist, and were removed.

### Fixed
- The server starts again. Room routes referred to two handlers that had been removed.
- `npm ci` works: the backend lockfile matches `package.json`.
- Login cookies are read, so cookie authentication works.
- Malformed socket events no longer crash the server.
- Simultaneous joins add a member once.

### Security
- Only room members can listen, send or read room details. Leaving takes effect on open connections.
- The public fallback JWT secret is gone, and the server refuses to start without `JWT_SECRET`.
- Password hashes are never included in responses.
- Login and registration accept text only, which blocks query operators.
- Login cookies are `HttpOnly` and `SameSite=Lax`, and `Secure` in production.

### Added
- API and socket tests against the real application, and a frontend lint and build check in CI.
- The room page joins through the API, rejoins after a dropped connection, and has a working leave button.
