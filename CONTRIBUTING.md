# Contributing to Tilekin Desktop

Start with a small reproducible example. Use the [first run form](https://github.com/Jaryn2/Tilekin-Desktop/issues/new?template=first-run.yml) for confusing workflows. Use public sample art and leave personal paths out of reports. Keep Unity editor changes in their separate repository.

For a code change, describe the failing workflow, expected output and smallest safe fix. Include a regression test. Run npm ci, npm run build and cargo test --release --locked after installing the desktop prerequisites in README. Run node tests/algorithms.mjs with the release CLI available for procedural tools. Record skipped platform checks. For interface changes include narrow and wide screenshots, keyboard steps and a reduced-motion check.

A useful first contribution is a new reproducible fixture for an engine import. Include the engine version, generated example, steps to import it and what you verified inside the editor. Ask another contributor to reproduce the issue before describing it as independently verified.
