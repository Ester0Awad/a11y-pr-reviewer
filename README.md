# a11y-pr-reviewer

A small GitHub Action that reviews the **changed frontend lines** of a pull request for three common accessibility problems and posts **one grouped comment**:

| Check | Example it catches |
|---|---|
| Images without useful alt text | `<img src="hero.png">` (missing), `alt="image of cat"` (meaningless) |
| Buttons without a name | `<button><svg/></button>` (icon-only, no label) |
| Form fields without a label | `<input type="email">` with no label or `aria-label` |

Each item in the comment says where the problem is, why it matters for screen reader users, and how to fix it. On new pushes the bot edits its earlier comment instead of adding a new one, and it stays quiet on clean pull requests.

> **Status: prototype (nano capstone).** The rule-based checks, the grouped comment and the Action work. The AI step that judges whether existing text is *meaningful* has an interface but is not connected to a live model yet, so the Action currently runs rules only and says so in its comment.

## Install

Add `.github/workflows/a11y-review.yml` to your repository:

```yaml
name: Accessibility review
on:
  pull_request:
    paths: ["**/*.jsx", "**/*.tsx", "**/*.html", "**/*.htm"]
permissions:
  contents: read
  pull-requests: write
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      - uses: Ester0Awad/a11y-pr-reviewer@main
        # with:
        #   fail-on-findings: "true"   # fail the check instead of only commenting
```

## Settings (optional)

Put `.a11y-review.json` in the repository root:

```json
{
  "checks": ["img-alt", "button-name", "form-label"],
  "ignore": ["node_modules/", "dist/", "vendor/"]
}
```

## Run it locally (no GitHub needed)

```bash
npm ci
npm run check-diff -- --base main          # review your branch against main
npm run check-diff -- --diff changes.patch # or review a saved diff
```

## How it works

The reviewer has three parts that only share one small data type (a *finding*), so each can change without rebuilding the others:

1. **Rules** (`src/rules/`): runs [eslint-plugin-jsx-a11y](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y) on changed `.jsx/.tsx` files and [axe-core](https://github.com/dequelabs/axe-core) (in jsdom) on changed `.html` files, and keeps only results on lines the pull request changed.
2. **AI context check** (`src/ai/`): a model interface for judging whether *existing* names are meaningful. Answers can be saved and replayed, so tests and evaluations run without an API key.
3. **Comment** (`src/comment/`): formats one grouped Markdown comment and creates or updates it through the GitHub API.

`src/action.ts` is the glue that the Action runs.

## Known limitations

- `jsx-a11y/control-has-associated-label` flags an input wrapped in its `<label>` as unlabeled (a false warning). It is left as-is on purpose so evaluations measure the tools as they really behave.
- jsdom has no layout engine, so axe-core checks markup only, not what is visually rendered.
- Only three issue types are checked. This is not a full accessibility audit.

## Development

```bash
npm ci
npm run typecheck
npm test
```

The `eval/` folder holds the templates for a planned comparison of rules only, AI only and combined.

## License

MIT
