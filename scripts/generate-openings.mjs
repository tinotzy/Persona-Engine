// Reproducible transform of lichess-org/chess-openings (CC0-1.0) TSVs.
// Usage: node scripts/generate-openings.mjs /path/to/tsv-directory
import {Chess} from '../app/src/main/assets/minichess/vendor/chess.mjs';
import fs from 'node:fs';
import path from 'node:path';
const entries = {};
let count = 0;
for (const a of 'abcde') {
  const tsv = fs.readFileSync(path.join(process.argv[2],a+'.tsv'),'utf8').trim().split('\n').slice(1);
  for (const row of tsv) {
    const [eco,name,pgn] = row.split('\t');
    const chess = new Chess();
    try { chess.loadPgn(pgn); } catch (e) { throw Error(`${eco} ${name}: ${e}`); }
    const key = chess.fen().split(' ').slice(0,4).join(' ');
    // One official record per exact position. Multiple named transpositions
    // are ambiguous; first entry wins deterministically by source order.
    if (!entries[key]) entries[key] = [eco,name];
    count++;
  }
}
const output = path.resolve('app/src/main/assets/minichess/openings.json');
fs.writeFileSync(output,JSON.stringify(entries));
console.log(`${count} Lichess records; ${Object.keys(entries).length} unique positions → ${output}`);
