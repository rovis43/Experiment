---
name: Experiment project
description: "Use when working on the Experiment folder: browser choice experiment, trials, CSV/JSON data, JavaScript, PHP result saving, audio cues, or participant results."
---

# Experiment Project Instructions

## Project context

- This is a browser-based choice experiment.
- The active frontend entry point is `index.html`.
- The active experiment logic is `experiment_json.js`.
- `trials.json` is loaded by the browser at runtime.
- `values.csv` is the source data for generating trials.
- Use `convert_values_to_trials.js` to regenerate `trials.json`.
- `save_trial.php` receives trial data and appends it to `results/*.csv`.
- `silent.mp3` and `noisy.mp3` are experiment audio assets.
- `experiment_matrix.js` is an alternative/legacy implementation and is not currently loaded by `index.html`.

## Change guidelines

- Inspect related files before making changes.
- Preserve the experiment flow: participant name, trial counter, choices, reward, balance, cue playback, reaction time, and result saving.
- Keep the number of choice buttons consistent with the number of values and cues in every trial.
- Do not modify participant result files, audio assets, `values.csv`, or `trials.json` unless the task explicitly requires it.
- Treat `values.csv` as the source of truth when changing trial values.
- Validate generated JSON before using it in the browser.
- Preserve existing data formats and CSV column names.
- Do not introduce dependencies unless necessary.

## Validation

- For frontend changes, run the experiment through a local HTTP server; do not rely on opening `index.html` directly because `fetch("trials.json")` requires HTTP.
- Check the browser console for JavaScript errors.
- Test loading trials, entering a participant name, completing choices, cue playback, balance updates, and result saving.
- For converter changes, run:
  `node convert_values_to_trials.js`
- For PHP changes, validate syntax with:
  `php -l save_trial.php`
- Avoid changing generated or participant data during validation unless explicitly requested.