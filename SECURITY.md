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

## Abuse and privacy limits

Self-hosters should consider adding authentication, rate limits, and retention controls before deploying this for a class, law office, or public demo.
