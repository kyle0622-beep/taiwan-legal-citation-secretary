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

Set at least one provider key:

```bash
OPENAI_API_KEY=...
LLM_PROVIDER=openai
```

OpenAI is the default provider. Anthropic can be used by setting:

```bash
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=...
```

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `LLM_PROVIDER` | `openai` | `openai` or `anthropic` |
| `OPENAI_API_KEY` | empty | Required for OpenAI provider |
| `OPENAI_MODEL` | `gpt-5.4-mini` | OpenAI Responses API model |
| `ANTHROPIC_API_KEY` | empty | Required for Anthropic provider |
| `ANTHROPIC_MODEL` | `claude-sonnet-4-20250514` | Anthropic Messages API model |
| `ENABLE_WEB_SEARCH` | `false` | Enables hosted web search for detected URLs |
| `MAX_OUTPUT_TOKENS` | `1500` | Output budget for provider calls |
| `CITATION_API_TOKEN` | empty | Optional bearer token for direct API callers. Use platform/app authentication for public browser deployments. |
| `CITATION_RATE_LIMIT_MAX` | `60` | Requests allowed per client key in each in-memory rate-limit window. Set `0` to disable. |
| `CITATION_RATE_LIMIT_WINDOW_MS` | `60000` | In-memory rate-limit window length. |

API keys are used only in the server-side API route. They are not exposed to the browser bundle.

## Public deployment safety

Before exposing this app beyond your own machine, put authentication in front of the browser UI and keep provider API keys server-side only. The API route includes a per-instance rate limiter and an optional `CITATION_API_TOKEN` for direct machine clients, but public demos should still use deployment-layer protection such as Vercel/Cloudflare limits, body size caps, retention controls, and access control.

Do not submit unpublished thesis drafts, client or party information, case files, national ID numbers, or confidential legal documents. User text and image attachments are sent to the server and then forwarded to the configured LLM provider. Uploaded file names are normalized before provider prompts are built.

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
npm run check:secrets
npm run ci
```

The API route limits request size, text length, number of image attachments, image base64 size, and supported image media types. Images are accepted as PNG, JPEG, or WEBP. CI runs the local secret check and a full Gitleaks scan on pull requests and pushes to `main`.

## OSS maintenance use case

This repository is designed for open maintenance:

- Citation rules are versioned in plain text.
- UI and provider code are separate from citation policy.
- Issues can be filed for citation-rule bugs, new citation types, and model-output regressions.
- Codex or other coding agents can help review rule changes, generate fixtures, triage issues, and prepare releases.

## License

MIT
