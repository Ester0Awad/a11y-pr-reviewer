# Observations while building (dated)

Raw notes for the process documentation. Ester: add your own entries; keep the
dates.

- 2026-12-13 (built by Claude Code, stage a): `jsx-a11y/control-has-associated-label`
  flags `<label>Email <input type="email" /></label>` as unlabeled, although a
  wrapping label does give the input a name. This is a false warning from the
  rules-only approach. Left unchanged on purpose so the evaluation measures the
  tool as it is.
- 2026-12-13: in a quick probe, the same rule did NOT flag `<select>` that has
  `<option>` children, and does not see `<label htmlFor>` elsewhere in the file.
- 2026-12-13 (Claude Code, stage b tests): found that stage (a) silently treated a
  file ESLint could not parse as "no issues". A broken or unusual file would have
  looked clean. Fixed: it now prints a warning that the file was not checked, and
  a test covers it.
- 2026-12-13 (Claude Code, stage d local run against a fake GitHub API): the posted
  comment for the wrapped-label false warning advises "wrap the field in a
  `<label>`", which it already is. A rules-only false warning plus generic fix
  text reads as wrong advice to a developer: evidence for why the false-warning
  count matters, not just recall.
