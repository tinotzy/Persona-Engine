// These are directly observable board facts, not engine evaluations or tactical forecasts.
import {Chess} from './vendor/chess.mjs';
const value = {p:1,n:3,b:3,r:5,q:9,k:0};
export function boardInsights(fen) {
  const g = new Chess(fen), turn = g.turn(), pieces = g.board().flat().filter(Boolean);
  const material = {w:0,b:0};
  const attacked = [], undefended = [];
  for (const p of pieces) {
    material[p.color] += value[p.type];
    if (p.type === 'k') continue;
    const enemy = p.color === 'w' ? 'b' : 'w';
    const enemyAttack = g.isAttacked(p.square,enemy);
    const defense = g.isAttacked(p.square,p.color);
    if (enemyAttack) attacked.push({square:p.square,piece:p.type,color:p.color,defended:defense});
    if (!defense) undefended.push({square:p.square,piece:p.type,color:p.color,attacked:enemyAttack});
  }
  // Only one-ply *legal* checking and mating moves by the side to move.
  // No claim that a check is a winning tactic or that an attack wins material.
  let checks = 0, mates = 0;
  for(const m of g.moves({verbose:true})) {
    g.move(m);
    if(g.isCheck()) checks++;
    if(g.isCheckmate()) mates++;
    g.undo();
  }
  const kingCenterDistance = {w:null,b:null};
  for (const p of pieces.filter(p=>p.type === 'k')) {
    const file = p.square.charCodeAt(0)-97, rank = Number(p.square[1])-1;
    kingCenterDistance[p.color] = Math.abs(file-3.5)+Math.abs(rank-3.5);
  }
  const pawnPush = {w:[],b:[]};
  for(const p of pieces.filter(p=>p.type === 'p')) {
    const rank = Number(p.square[1]);
    if ((p.color === 'w' && rank === 7) || (p.color === 'b' && rank === 2)) pawnPush[p.color].push(p.square);
  }
  return {material,attacked,undefended,checks,mates,pawnPush,kingCenterDistance,inCheck:g.isCheck(),side:turn,
    phase:pieces.filter(p=>p.type !== 'p' && p.type !== 'k').length <= 4 ? 'endgame (material heuristic)' : 'middlegame/unknown'};
}
