# Contributing

Thanks for helping improve Taiwan Legal Citation Secretary.

## Good first contributions

- Add a failing citation fixture for a real formatting problem.
- Improve the wording of a citation rule.
- Add examples for a source type used in Taiwan legal writing.
- Improve accessibility or error handling in the UI.

## Rule changes

Citation rule pull requests should include:

- The affected source type.
- A short explanation of the convention.
- Before/after examples.
- Tests when the change affects parsing or prompt construction.

Do not submit copyrighted thesis chapters, proprietary style manuals, private notes, or confidential materials unless you have permission to publish them.

## Local checks

```bash
npm run ci
```

## Maintainer workflow

Small fixes can be merged after one maintainer review. Rule changes that affect output format should stay open long enough for legal-writing users to comment.
