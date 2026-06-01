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

API keys are used only in the server-side API route. They are not exposed to the browser bundle.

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

The API route limits request size, number of image attachments, and supported image media types. Images are accepted as PNG, JPEG, or WEBP.

## OSS maintenance use case

This repository is designed for open maintenance:

- Citation rules are versioned in plain text.
- UI and provider code are separate from citation policy.
- Issues can be filed for citation-rule bugs, new citation types, and model-output regressions.
- Codex or other coding agents can help review rule changes, generate fixtures, triage issues, and prepare releases.

## License

MIT
