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
