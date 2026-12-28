import {Chess, validateFen} from './vendor/chess.mjs';
import {algebraicToSq} from './rules.mjs';
const validPiece = /^[prnbqkPRNBQK]$/;
const files = 'abcdefgh';
/** Draft is separate from the legal game. Nothing reaches Stockfish until validatePosition succeeds. */
export class PositionEditor {
  constructor(fen) {
    const parts = fen.trim().split(/\s+/);
    if (!validateFen(fen).ok) throw Error('FEN awal tidak valid');
    this.board = [];
    for (const row of parts[0].split('/')) for (const ch of row)
      if (/[1-8]/.test(ch)) this.board.push(...Array(Number(ch)).fill(null));
      else this.board.push(ch);
    [ , this.turn, this.castling, this.ep, this.halfmove, this.fullmove] = parts;
  }
  place(square, piece) {
    if (!Number.isInteger(square) || square < 0 || square > 63) throw Error('Petak tidak valid');
    if (piece !== null && !validPiece.test(piece)) throw Error('Bidak tidak valid');
    this.board[square] = piece;
  }
  move(from, to) {
    if (!this.board[from]) throw Error('Petak asal tidak berisi bidak');
    if (from === to) return;
    const piece = this.board[from]; this.place(to, piece); this.place(from, null);
  }
  toFen() {
    let rows = [];
    for (let r = 0; r < 8; r++) {
      let row = '', blanks = 0;
      for (let c = 0; c < 8; c++) {
        const p = this.board[r*8+c];
        if (!p) blanks++;
        else { if (blanks) row += blanks; blanks = 0; row += p; }
      }
      if (blanks) row += blanks;
      rows.push(row);
    }
    return `${rows.join('/')} ${this.turn} ${this.castling || '-'} ${this.ep || '-'} ${this.halfmove} ${this.fullmove}`;
  }
  validate() { return validatePosition(this.toFen()); }
}
export function validatePosition(fen) {
  const valid = validateFen(fen);
  if (!valid.ok) throw Error(valid.error);
  const [placement, turn, rights, ep] = fen.split(/\s+/);
  const rows = placement.split('/');
  const flat = rows.flatMap(row => [...row].flatMap(c => /[1-8]/.test(c) ? Array(Number(c)).fill(null) : [c]));
  if (flat.filter(p => p === 'K').length !== 1 || flat.filter(p => p === 'k').length !== 1) throw Error('Tepat satu raja per warna diperlukan');
  if (flat.slice(0,8).concat(flat.slice(56)).some(p => p?.toLowerCase() === 'p')) throw Error('Pion tidak boleh pada rank 1/8');
  for (const [flag, king, rook] of [['K','e1','h1'],['Q','e1','a1'],['k','e8','h8'],['q','e8','a8']])
    if (rights.includes(flag) && (flat[algebraicToSq(king)] !== (flag === flag.toUpperCase() ? 'K' : 'k') || flat[algebraicToSq(rook)] !== (flag === flag.toUpperCase() ? 'R' : 'r')))
      throw Error(`Castling ${flag} memerlukan raja dan benteng di petak asal`);
  if (ep !== '-') {
    const file = ep[0], target = algebraicToSq(ep);
    const moved = file + (turn === 'b' ? '4' : '5');
    const origin = file + (turn === 'b' ? '2' : '7');
    const pawn = turn === 'b' ? 'P' : 'p';
    if (flat[target] || flat[algebraicToSq(moved)] !== pawn || flat[algebraicToSq(origin)])
      throw Error('En passant memerlukan pion yang baru melangkah dua petak');
  }
  const white = flat.indexOf('K'), black = flat.indexOf('k');
  if (Math.max(Math.abs(white%8-black%8),Math.abs(Math.floor(white/8)-Math.floor(black/8))) <= 1) throw Error('Kedua raja tidak boleh bersebelahan');
  const game = new Chess(fen);
  // A legal previous move cannot leave the player who just moved in check.
  const previousKing = turn === 'w' ? 'k' : 'K';
  if (game.isAttacked(files[flat.indexOf(previousKing)%8] + (8-Math.floor(flat.indexOf(previousKing)/8)), turn))
    throw Error('Raja lawan sedang skak saat bukan gilirannya');
  return fen;
}
