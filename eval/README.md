# Evaluation (owned by Ester)

Everything in this folder that decides **what is correct** is written by Ester:
the test cases, the answer key, the scoring rules and the choice of real
open-source bugs. The code only reads these files; it does not make any of
those decisions. The harness (stage e) is built after the scoring rules exist,
so it implements what `SCORING_RULES.md` says rather than the other way round.

## Layout

```
eval/
  SCORING_RULES.md        # written and dated BEFORE any results are run
  cases/
    planted/<case-id>/    # bugs you wrote yourself
    real/<case-id>/       # real, already-fixed bugs from open-source repos
      before/             # files as they were before the change
      after/              # files after the change (the "PR")
      answer.json         # your answer key for this case
      SOURCE.md           # real cases only: repo, commit/PR link, licence
```

Results are reported separately for `planted` and `real`.

## answer.json (proposed format, change it if you want)

```json
{
  "id": "planted-001",
  "description": "One sentence: what this PR changes",
  "issues": [
    { "file": "src/Card.tsx", "line": 12, "issueType": "img-alt", "kind": "meaningless" }
  ],
  "notes": "Anything a reader needs to understand your labels"
}
```

- `issueType`: `img-alt` | `button-name` | `form-label`
- `kind`: `missing` | `meaningless`
- A clean case (no real problems) has `"issues": []`.
