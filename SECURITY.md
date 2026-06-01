# Security Policy

## Supported versions

The current `main` branch and latest tagged release are supported.

## Reporting a vulnerability

Please open a private security advisory on GitHub if available, or contact the maintainer listed in the repository profile.

Do not include real API keys, private legal materials, unpublished thesis drafts, or confidential documents in public issues.

## Secret handling

Provider API keys must stay in server-side environment variables:

- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`

The browser sends only user text and image attachments to the local server route. The server route forwards requests to the configured provider.

Never commit real `.env*` files. Keep only `.env.example` in version control. CI runs the local secret-pattern check and Gitleaks on pull requests and pushes to `main`, but maintainers should still rotate any key that may have been exposed.

## Abuse and privacy limits

Self-hosters must add authentication, platform-level rate limits, request body size limits, and retention controls before deploying this for a class, law office, or public demo. The app includes a per-instance API rate limiter and optional `CITATION_API_TOKEN` for direct API callers, but that token must not be embedded in browser code.

Set deployment-level request body caps because chunked or inaccurate `content-length` headers may otherwise allow large payloads to reach the server runtime before app code rejects them.

Do not enter unpublished thesis drafts, client or party information, case files, national ID numbers, or confidential legal documents unless your deployment and selected provider are approved for that use. Image file names can contain private context, so the app normalizes attachment names before provider prompts are built.
