import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ChessGame, algebraicToSq} from '../app/src/main/assets/minichess/rules.mjs';
import {wdl,classify} from '../app/src/main/assets/minichess/analysis.mjs';
const move = (g, from, to, promo=0) => {
  const m = g.getLegalMovesFrom(algebraicToSq(from)).find(m => m.to === algebraicToSq(to) && m.promo === promo);
  assert.ok(m, `${from}${to} legal`); g.makeMove(m);
};
test('start, FEN validation and perft 1/2', () => {
  const g = new ChessGame(); assert.equal(g.getLegalMoves().length,20);
  let nodes=0; for(const m of g.getLegalMoves()){g.makeMove(m);nodes+=g.getLegalMoves().length;g.undoMove();}
  assert.equal(nodes,400); assert.throws(()=>new ChessGame('garbage'));
});
test('en passant, castling, promotion', () => {
  const ep=new ChessGame('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  move(ep,'e5','d6'); assert.equal(ep.board[algebraicToSq('d5')],0);
  const castle=new ChessGame('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  move(castle,'e1','g1'); assert.equal(castle.board[algebraicToSq('f1')],4);
  const promo=new ChessGame('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  move(promo,'a7','a8',5); assert.equal(promo.board[algebraicToSq('a8')],5);
});
test('mate, stalemate, repetition', () => {
  const g=new ChessGame(); move(g,'f2','f3');move(g,'e7','e5');move(g,'g2','g4');move(g,'d8','h4');
  assert.equal(g.getStatus().reason,'checkmate');
  assert.equal(new ChessGame('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').getStatus().reason,'stalemate');
  const r=new ChessGame();for(let i=0;i<2;i++){move(r,'g1','f3');move(r,'g8','f6');move(r,'f3','g1');move(r,'f6','g8');}
  assert.equal(r.getStatus().reason,'repetition');
});
test('PGN and FEN roundtrip; malformed PGN rejected', () => {
  const g=new ChessGame();move(g,'e2','e4');move(g,'e7','e5');
  const h=new ChessGame();h.loadPGN(g.getPGN());assert.equal(h.getFEN(),g.getFEN());
  assert.throws(()=>h.loadPGN('1. Zz9'));
});
test('heuristic WDL and classification', () => {
  for(let cp=-2000;cp<=2000;cp+=13){const p=wdl(cp);assert.equal(p.win+p.draw+p.loss,100);}
  assert.equal(classify(100,-200,'w').label,'Blunder');
  assert.equal(classify(20,30,'w').loss,0);
});
