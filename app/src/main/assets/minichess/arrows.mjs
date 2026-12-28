import {Chess} from './vendor/chess.mjs';
import {algebraicToSq} from './rules.mjs';
export const arrowColors = ['#1997d4','#e5a43b','#b277d7','#59b897','#e06f61'];
export function arrowGeometry(uci, flipped) {
  if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null;
  const point = s => {
    const index = algebraicToSq(s), row = Math.floor(index/8), col = index%8;
    return {x:(flipped ? 7-col : col)*100+50,y:(flipped ? 7-row : row)*100+50};
  };
  return {from:point(uci.slice(0,2)),to:point(uci.slice(2,4))};
}
export function candidateArrows(lines, fen, flipped) {
  const game = new Chess(fen), legal = game.moves({verbose:true});
  const used = new Set();
  return Object.values(lines).sort((a,b)=>a.multipv-b.multipv).flatMap(line => {
    const uci = line.pv?.split(' ')[0];
    if (!uci || used.has(uci)) return [];
    if (!legal.some(m=>m.from+m.to+(m.promotion||'')===uci)) return [];
    used.add(uci);
    return [{...arrowGeometry(uci,flipped),color:arrowColors[(line.multipv-1)%arrowColors.length],rank:line.multipv,uci}];
  });
}
