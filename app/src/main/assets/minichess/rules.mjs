// chess.js 1.4.0 is the single source of truth for legal moves and game state.
import {Chess, validateFen} from './vendor/chess.mjs';
export const WHITE = 1, BLACK = -1, PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const types = {p:1,n:2,b:3,r:4,q:5,k:6};
const reverse = {1:'p',2:'n',3:'b',4:'r',5:'q',6:'k'};
export const sqToAlgebraic = i => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
export function algebraicToSq(s) {
  if (!/^[a-h][1-8]$/.test(s)) return -1;
  return (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
}
function adapt(m) {
  return {from:algebraicToSq(m.from),to:algebraicToSq(m.to),piece:types[m.piece] * (m.color === 'w' ? 1 : -1),
    captured:m.captured ? types[m.captured] * (m.color === 'w' ? -1 : 1) : 0,
    promo:m.promotion ? types[m.promotion] : 0,isEP:m.flags.includes('e'),san:m.san};
}
export class ChessGame {
  constructor(fen) { this.chess = new Chess(); this.future = []; if (fen) this.loadFEN(fen); }
  get board() { return Array.from(this.chess.board().flat(), p => p ? types[p.type] * (p.color === 'w' ? 1 : -1) : 0); }
  get turn() { return this.chess.turn() === 'w' ? WHITE : BLACK; }
  get history() { return this.chess.history({verbose:true}).map(m => ({move:adapt(m),captured:adapt(m).captured})); }
  getFEN() { return this.chess.fen(); }
  loadFEN(fen) { const result = validateFen(fen); if (!result.ok) throw Error(result.error); this.chess.load(fen); this.future = []; }
  loadPGN(pgn) { const next = new Chess(); next.loadPgn(pgn); this.chess = next; this.future = []; }
  getPGN() { return this.chess.pgn(); }
  get ply() { return this.chess.history().length; }
  get totalPly() { return this.ply + this.future.length; }
  getTimeline() { return this.chess.history({verbose:true}).concat([...this.future].reverse()); }
  goToPly(ply) {
    if (!Number.isInteger(ply) || ply < 0 || ply > this.totalPly) throw Error('Invalid ply');
    while (this.ply > ply) this.undoMove();
    while (this.ply < ply) this.redoMove();
  }
  redoMove() {
    if (!this.future.length) return null;
    const m = this.future.pop();
    return this.chess.move({from:m.from,to:m.to,promotion:m.promotion});
  }
  getLegalMoves() { return this.chess.moves({verbose:true}).map(adapt); }
  getLegalMovesFrom(i) { return this.chess.moves({square:sqToAlgebraic(i),verbose:true}).map(adapt); }
  makeMove(m) {
    const played = this.chess.move({from:sqToAlgebraic(m.from),to:sqToAlgebraic(m.to),promotion:m.promo ? reverse[m.promo] : undefined});
    this.future = [];
    return played;
  }
  undoMove() {
    const m = this.chess.undo();
    if (m) this.future.push(m);
    return m;
  }
  moveToSAN(m) { return this.getLegalMoves().find(x => x.from === m.from && x.to === m.to && x.promo === m.promo)?.san || ''; }
  inCheck() { return this.chess.isCheck(); }
  findKing(side) { return this.board.indexOf(side * KING); }
  getStatus() {
    const c = this.chess;
    if (c.isCheckmate()) return {over:true,reason:'checkmate',result:c.turn() === 'w' ? 'black' : 'white'};
    if (c.isStalemate()) return {over:true,reason:'stalemate',result:'draw'};
    if (c.isThreefoldRepetition()) return {over:true,reason:'repetition',result:'draw'};
    if (c.isDrawByFiftyMoves()) return {over:true,reason:'50-move',result:'draw'};
    if (c.isInsufficientMaterial()) return {over:true,reason:'insufficient',result:'draw'};
    return {over:false,inCheck:c.isCheck()};
  }
}
