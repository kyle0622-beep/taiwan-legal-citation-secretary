# 引註秘書 / Taiwan Legal Citation Secretary

A self-hostable legal citation generator for Taiwan law thesis writing. The project turns Taiwan legal citation rules into a transparent, reviewable, versioned workflow that law students, researchers, and maintainers can improve through pull requests.

## Why this exists

Taiwan legal academic writing depends on citation conventions that are often taught through private notes, department habits, or examples scattered across theses. This project makes those rules inspectable and maintainable in one open repository.

The tool supports:

- Chinese books, journal articles, edited volumes, theses, conference papers, translated works, and government materials.
- English Bluebook-style books, edited volumes, and journal articles.
- Japanese, German, and French source formats commonly seen in Taiwan legal writing.
- Web sources with a clear final-visited-date policy.
- Text, URLs, and image attachments such as cover pages or copyright pages.

Generated citations must still be reviewed by a human. This project is a writing aid, not legal advice, academic advice, or a guarantee of thesis-format compliance.

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>.

Users provide their own OpenAI or Anthropic API key in the browser UI for each
request. The app sends that key to the server-side API route only for the
current request and does not store it in the repository, environment file, or
browser storage.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `LLM_PROVIDER` | `openai` | Default provider when a request omits provider. Browser users can still choose `openai` or `anthropic`. |
| `OPENAI_MODEL` | `gpt-5.4-mini` | OpenAI Responses API model |
| `ANTHROPIC_MODEL` | `claude-sonnet-4-6` | Anthropic Messages API model |
| `ENABLE_WEB_SEARCH` | `false` | Enables hosted web search for detected URLs |
| `MAX_OUTPUT_TOKENS` | `1500` | Output budget for provider calls |
| `CITATION_API_TOKEN` | empty | Optional bearer token for direct API callers. Leave empty for browser UI deployments; use platform/app authentication for public browser deployments. |
| `CITATION_RATE_LIMIT_MAX` | `10` | Requests allowed per client key in each in-memory rate-limit window. Set `0` to disable. |
| `CITATION_RATE_LIMIT_WINDOW_MS` | `600000` | In-memory rate-limit window length. |

Provider API keys are supplied by the user at request time. They are used only
inside the server-side API route and are never exposed through a `NEXT_PUBLIC_`
environment variable or browser bundle.

## Public deployment safety

This app uses a bring-your-own-key model. Public browser users must enter their
own OpenAI or Anthropic API key, so the maintainer's provider quota is not used
by normal citation requests. Do not configure maintainer-owned provider API keys
for a public deployment.

Before exposing this app beyond your own machine, still add platform-level abuse
controls. The API route includes a per-instance rate limiter and an optional
`CITATION_API_TOKEN` for direct machine clients. Do not set
`CITATION_API_TOKEN` for normal browser UI deployments because the built-in UI
does not send that server-side token, and do not expose it in frontend code.
Public demos should use deployment-layer protection such as Vercel/Cloudflare
limits, body size caps, retention controls, and access control.

Do not submit API keys other than your own provider key for the current request,
passwords, national ID numbers, phone numbers, addresses, unpublished thesis
drafts, client or party information, case files, confidential legal documents,
or internal company documents. User text, image attachments, and the user-entered
provider key are sent to the server-side API route. User text and image
attachments may then be forwarded to OpenAI or Anthropic. Uploaded file names are
normalized before provider prompts are built.

## Citation rules

The citation rules live in [`citation-rules/tw-law-thesis.md`](citation-rules/tw-law-thesis.md). Rule changes should be reviewed like code changes:

1. Add or update a fixture that represents the citation pattern.
2. Explain the source or convention behind the rule.
3. Keep the output contract unchanged unless the change is intentional.

## Development

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run check:secrets
npm run ci
```

The API route limits request size, text length, number of image attachments, image base64 size, and supported image media types. Images are accepted as PNG, JPEG, or WEBP. CI runs linting, type checks, tests, the production build, the local secret check, and a full Gitleaks scan on pull requests and pushes to `main`.

## OSS maintenance use case

This repository is designed for open maintenance:

- Citation rules are versioned in plain text.
- UI and provider code are separate from citation policy.
- Issues can be filed for citation-rule bugs, new citation types, and model-output regressions.
- Codex or other coding agents can help review rule changes, generate fixtures, triage issues, and prepare releases.

## License

MIT
