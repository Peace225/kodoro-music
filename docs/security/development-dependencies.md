# KODORO MUSIC — Development dependency security

Review date: 2026-12-05

## Resolved

- Package: minimatch
- Previous version: 11.0.8
- Patched version: 11.0.10
- Advisory: GHSA-3924-r96c-gp9w
- Status: Resolved according to pnpm audit.

## Open

- Package: glob
- Installed version: 7.2.3
- Severity: Moderate
- Advisory: GHSA-c6wh-w8c3-cv3g
- Patched version indicated by audit: >=14.0.6
- Dependency: Jest 29.7.0 and its transitive dependencies.
- Status: Open.
- Scope: Development dependency paths.

## Remediation plan

- Review Jest upgrade compatibility.
- Evaluate alternative supported test tooling if necessary.
- Avoid forcing incompatible glob major versions.
- Re-run all frontend tests, lint and production build.
- Re-run production and global dependency audits.

## Current restrictions

- Do not process untrusted projects through affected tooling.
- Do not treat the dependency audit as a security certification.
- Public authentication remains disabled pending integration tests.
