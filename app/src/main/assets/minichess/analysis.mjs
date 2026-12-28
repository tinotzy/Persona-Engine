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
