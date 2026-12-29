import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classifyReviewedMove,wdl} from '../app/src/main/assets/minichess/analysis.mjs';
import {ChessGame,algebraicToSq} from '../app/src/main/assets/minichess/rules.mjs';
import {PositionEditor,validatePosition} from '../app/src/main/assets/minichess/position-editor.mjs';
import {arrowGeometry,candidateArrows} from '../app/src/main/assets/minichess/arrows.mjs';
import {boardInsights} from '../app/src/main/assets/minichess/insights.mjs';
import {recognizeOpening} from '../app/src/main/assets/minichess/opening.mjs';
import {botDepth} from '../app/src/main/assets/minichess/bot-settings.mjs';
test('all four bot presets select increasing search depths',()=>{
  assert.deepEqual(['1','2','3','4'].map(botDepth),[7,10,13,16]);
  assert.equal(botDepth('invalid'),10);
});
const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const play=(g,from,to)=>g.makeMove(g.getLegalMovesFrom(algebraicToSq(from)).find(m=>m.to===algebraicToSq(to)));
test('undo, redo, jump and branch discard keep FEN/SAN',()=>{
  const g=new ChessGame(); const start=g.getFEN();play(g,'e2','e4');const after=g.getFEN();play(g,'e7','e5');
  const end=g.getFEN();assert.equal(g.totalPly,2);
  g.goToPly(0);assert.equal(g.getFEN(),start);assert.equal(g.totalPly,2);
  g.goToPly(1);assert.equal(g.getFEN(),after);assert.equal(g.getTimeline()[1].san,'e5');
  g.redoMove();assert.equal(g.getFEN(),end);assert.equal(g.getPGN().includes('e5'),true);
  g.undoMove();play(g,'c7','c5');assert.equal(g.totalPly,2);assert.equal(g.redoMove(),null);
  assert.equal(g.getPGN().includes('e5'),false);
  assert.throws(()=>g.goToPly(3));
});
test('editor validates kings, pawn, rights, ep and roundtrip',()=>{
  const e=new PositionEditor(START);assert.equal(e.validate(),START);
  assert.throws(()=>e.move(algebraicToSq('e4'),algebraicToSq('a5')),/Petak asal/);
  e.place(algebraicToSq('e4'),'P');e.place(algebraicToSq('e2'),null);
  e.turn='b';e.ep='e3';assert.equal(e.validate(),e.toFen());
  e.place(algebraicToSq('e4'),null);assert.throws(()=>e.validate(),/En passant/);
  e.ep='-';e.place(algebraicToSq('e1'),null);assert.throws(()=>e.validate(),/raja|Castling|king/i);
  e.place(algebraicToSq('e1'),'K');e.place(algebraicToSq('h1'),null);assert.throws(()=>e.validate(),/Castling/);
  e.castling='-';e.place(algebraicToSq('a8'),'P');assert.throws(()=>e.validate(),/Pion|pawns/i);
  assert.throws(()=>validatePosition('8/8/8/8/8/8/4k3/4K3 w - - 0 1'),/bersebelahan/);
});
test('arrows only from legal PV and flip transforms endpoints',()=>{
  const lines={1:{multipv:1,pv:'e2e4 e7e5'},2:{multipv:2,pv:'g1f3'},3:{multipv:3,pv:'a1a8'}};
  const a=candidateArrows(lines,START,false);assert.equal(a.length,2);assert.equal(a[0].uci,'e2e4');
  assert.deepEqual(arrowGeometry('e2e4',false).from,{x:450,y:650});
  assert.deepEqual(arrowGeometry('e2e4',true).from,{x:350,y:150});
  assert.equal(candidateArrows(lines,START,true).length,2);
});
test('threats are board facts; no inferred material loss',()=>{
  const info=boardInsights(START);assert.deepEqual(info.material,{w:39,b:39});assert.equal(info.mates,0);
  const attack=boardInsights('4k3/8/8/8/8/4r3/4P3/4K3 w - - 0 1');
  assert.ok(attack.attacked.some(x=>x.square==='e2' && x.color==='w'));
});
test('opening database exact position, unknown never guessed',()=>{
  const data=JSON.parse(fs.readFileSync('app/src/main/assets/minichess/openings.json'));
  const g=new ChessGame();play(g,'e2','e4');
  assert.equal(recognizeOpening(g.getFEN(),data)?.name,'King\'s Pawn Game');
  assert.equal(recognizeOpening('4k3/8/8/8/8/8/8/4K3 w - - 0 1',data),null);
});

test('move classifications respect black perspective and evidence-based labels',()=>{
  const base={beforeCp:-120,afterCp:100,mover:'b',played:'a7a6',best:'g8f6',legalCount:20,opening:null};
  assert.equal(classifyReviewedMove(base).label,'Blunder');
  assert.equal(classifyReviewedMove({...base,afterCp:-130}).loss,0);
  assert.equal(classifyReviewedMove({...base,legalCount:1}).label,'Forced');
  assert.equal(classifyReviewedMove({...base,afterCp:-130,opening:'A00'}).label,'Book');
  assert.equal(classifyReviewedMove({...base,opening:'A00'}).label,'Blunder');
  assert.equal(classifyReviewedMove({...base,played:base.best,opening:null}).label,'Best');
  assert.equal(classifyReviewedMove({...base,beforeCp:null}),null);
  for(const cp of [-1000,-1,0,1,1000]){ const r=wdl(cp);assert.equal(r.win+r.draw+r.loss,100); }
});
