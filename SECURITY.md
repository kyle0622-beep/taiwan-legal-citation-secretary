# Security Policy

## Supported versions

The current `main` branch and latest tagged release are supported.

## Reporting a vulnerability

Please open a private security advisory on GitHub if available, or contact the maintainer listed in the repository profile.

Do not include real API keys, private legal materials, unpublished thesis drafts, or confidential documents in public issues.

## Secret handling

This app uses a bring-your-own-key model for provider access. Browser users
enter their own OpenAI or Anthropic API key for the current request. The server
uses that key only to call the selected provider and must not log, persist, or
return it.

Do not configure maintainer-owned `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` values
for public deployments. Do not place provider API keys in `NEXT_PUBLIC_*`
variables, source code, browser storage, or committed env files.

The browser sends provider choice, the user's provider API key, user text, and
image attachments to the local server route. The server route forwards user text
and image attachments to the selected provider.

Never commit real `.env*` files. Keep only `.env.example` in version control. CI runs the local secret-pattern check and Gitleaks on pull requests and pushes to `main`, but maintainers should still rotate any key that may have been exposed.

## Abuse and privacy limits

Self-hosters must add platform-level rate limits, request body size limits, and
retention controls before deploying this for a class, law office, or public
demo. The app includes a per-instance API rate limiter and optional
`CITATION_API_TOKEN` for direct API callers, but that token must not be embedded
in browser code.

Set deployment-level request body caps because chunked or inaccurate `content-length` headers may otherwise allow large payloads to reach the server runtime before app code rejects them.

Do not enter API keys other than your own provider key for the current request,
passwords, national ID numbers, phone numbers, addresses, unpublished thesis
drafts, client or party information, case files, confidential legal documents,
or internal company documents unless your deployment and selected provider are
approved for that use. Image file names can contain private context, so the app
normalizes attachment names before provider prompts are built.
