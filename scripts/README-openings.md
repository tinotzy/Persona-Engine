# Opening database provenance

`app/src/main/assets/minichess/openings.json` was generated from all five TSV
files (`a.tsv`–`e.tsv`) at `lichess-org/chess-openings` commit
`48a8c0e733facfdc9a3723fe882e51ec28014074` (CC0 1.0 Universal).
The license is included in `OPENINGS-LICENSE.txt`.

To regenerate, download the five TSVs from that commit into a directory and run
`node scripts/generate-openings.mjs /path/to/directory` from the repository root.
The transform parses each PGN with the vendored chess.js and indexes exact
four-field FEN positions; no fuzzy/guessed opening names are produced.
