// Heuristic estimate, NOT calibrated match outcome probabilities. cp from white's view.
// Logistic decisive share with a draw prior decaying as |cp| grows; sum is exactly 100.
export function wdl(cp) {
  if (!Number.isFinite(cp)) throw Error('Centipawn score required');
  const decisive = 1 / (1 + Math.exp(-(Math.abs(cp) - 180) / 135));
  const winShare = 1 / (1 + Math.exp(-cp / 110));
  const win = Math.round(100 * decisive * winShare);
  const loss = Math.round(100 * decisive * (1 - winShare));
  return {win,draw:100-win-loss,loss};
}
// Expected score of mover; accuracy is an estimate of retained expected score,
// not win probability. Requires comparable engine searches BEFORE and AFTER a move.
export function classify(beforeCp, afterCp, mover) {
  const before = mover === 'w' ? beforeCp : -beforeCp;
  const after = mover === 'w' ? afterCp : -afterCp;
  const loss = Math.max(0, before - after);
  const label = loss < 15 ? 'Best/Excellent' : loss < 40 ? 'Good' : loss < 90 ? 'Inaccuracy' : loss < 180 ? 'Mistake' : 'Blunder';
  const accuracy = Math.round(100 * Math.exp(-loss / 180));
  return {label,loss,accuracy,reason:`${loss} cp lost from the mover's perspective`};
}
// Only evidence-backed special labels. Book means exact recorded position, not
// engine approval; brilliant/great intentionally require criteria not implemented.
export function classifyReviewedMove({beforeCp,afterCp,mover,played,best,legalCount,opening}) {
  if (!Number.isFinite(beforeCp) || !Number.isFinite(afterCp)) return null;
  const quality = classify(beforeCp,afterCp,mover);
  if (legalCount === 1) {
    quality.label = 'Forced'; quality.reason = 'Satu-satunya langkah legal';
  } else if (opening && quality.loss < 40) {
    quality.label = 'Book'; quality.reason = `Posisi tercatat dalam referensi ${opening}; bukan jaminan langkah terbaik`;
  } else if (played === best) {
    quality.label = 'Best'; quality.reason = 'Sama dengan rekomendasi Stockfish pada posisi sebelumnya';
  } else if (quality.label === 'Best/Excellent') {
    quality.label = 'Excellent';
  }
  return quality;
}
