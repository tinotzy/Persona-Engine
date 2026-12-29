/**
 * MiniChess Engine — Aturan catur lengkap + AI (Negamax, Alpha-Beta, Quiescence, PST)
 * Berjalan murni di browser maupun Node.js tanpa dependensi eksternal.
 */
(function (root) {
  'use strict';

  const WHITE = 1;
  const BLACK = -1;
  const EMPTY = 0;

  // Kode bidak: positif = Putih, negatif = Hitam
  // 1:P, 2:N, 3:B, 4:R, 5:Q, 6:K
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;

  const PIECE_CHAR = {
    1: 'P', 2: 'N', 3: 'B', 4: 'R', 5: 'Q', 6: 'K',
    [-1]: 'p', [-2]: 'n', [-3]: 'b', [-4]: 'r', [-5]: 'q', [-6]: 'k'
  };

  const CHAR_PIECE = {
    'P': 1, 'N': 2, 'B': 3, 'R': 4, 'Q': 5, 'K': 6,
    'p': -1, 'n': -2, 'b': -3, 'r': -4, 'q': -5, 'k': -6
  };

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // Nilai material dalam centipawn
  const PIECE_VALUE = [0, 100, 320, 330, 500, 900, 20000];

  // Piece-Square Tables dari sudut pandang Putih (index 0 = a8, index 63 = h1)
  const PST_PAWN = [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0
  ];

  const PST_KNIGHT = [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50
  ];

  const PST_BISHOP = [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20
  ];

  const PST_ROOK = [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0
  ];

  const PST_QUEEN = [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20
  ];

  const PST_KING_MID = [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20
  ];

  const PST_KING_END = [
    -50,-40,-30,-20,-20,-30,-40,-50,
    -30,-20,-10,  0,  0,-10,-20,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-30,  0,  0,  0,  0,-30,-30,
    -50,-30,-30,-30,-30,-30,-30,-50
  ];

  const PST = [null, PST_PAWN, PST_KNIGHT, PST_BISHOP, PST_ROOK, PST_QUEEN, PST_KING_MID];

  function idxToCoord(idx) {
    return { r: idx >> 3, c: idx & 7 };
  }

  function coordToIdx(r, c) {
    return (r << 3) | c;
  }

  function sqToAlgebraic(idx) {
    return FILES[idx & 7] + (8 - (idx >> 3));
  }

  function algebraicToSq(sq) {
    const c = sq.charCodeAt(0) - 97;
    const r = 8 - parseInt(sq[1], 10);
    if (r < 0 || r > 7 || c < 0 || c > 7) return -1;
    return coordToIdx(r, c);
  }

  class ChessGame {
    constructor(fen = START_FEN) {
      this.board = new Int8Array(64);
      this.turn = WHITE;
      this.castling = 0; // 1=WK, 2=WQ, 4=BK, 8=BQ
      this.ep = -1;
      this.halfmove = 0;
      this.fullmove = 1;
      this.history = [];
      this.loadFEN(fen);
    }

    loadFEN(fen) {
      const parts = fen.trim().split(/\s+/);
      this.board.fill(0);
      const rows = parts[0].split('/');
      for (let r = 0; r < 8; r++) {
        let c = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') {
            c += parseInt(ch, 10);
          } else {
            this.board[coordToIdx(r, c)] = CHAR_PIECE[ch] || 0;
            c++;
          }
        }
      }
      this.turn = parts[1] === 'b' ? BLACK : WHITE;
      const cast = parts[2] || '-';
      this.castling = 0;
      if (cast.includes('K')) this.castling |= 1;
      if (cast.includes('Q')) this.castling |= 2;
      if (cast.includes('k')) this.castling |= 4;
      if (cast.includes('q')) this.castling |= 8;
      this.ep = (!parts[3] || parts[3] === '-') ? -1 : algebraicToSq(parts[3]);
      this.halfmove = parseInt(parts[4] || '0', 10);
      this.fullmove = parseInt(parts[5] || '1', 10);
      this.history = [];
    }

    getFEN() {
      const rows = [];
      for (let r = 0; r < 8; r++) {
        let row = '';
        let empty = 0;
        for (let c = 0; c < 8; c++) {
          const p = this.board[coordToIdx(r, c)];
          if (p === 0) {
            empty++;
          } else {
            if (empty > 0) { row += empty; empty = 0; }
            row += PIECE_CHAR[p];
          }
        }
        if (empty > 0) row += empty;
        rows.push(row);
      }
      let cast = '';
      if (this.castling & 1) cast += 'K';
      if (this.castling & 2) cast += 'Q';
      if (this.castling & 4) cast += 'k';
      if (this.castling & 8) cast += 'q';
      if (!cast) cast = '-';
      const epStr = this.ep === -1 ? '-' : sqToAlgebraic(this.ep);
      return `${rows.join('/')} ${this.turn === WHITE ? 'w' : 'b'} ${cast} ${epStr} ${this.halfmove} ${this.fullmove}`;
    }

    clone() {
      const g = new ChessGame(START_FEN);
      g.board.set(this.board);
      g.turn = this.turn;
      g.castling = this.castling;
      g.ep = this.ep;
      g.halfmove = this.halfmove;
      g.fullmove = this.fullmove;
      g.history = this.history.slice();
      return g;
    }

    findKing(color) {
      const target = color * KING;
      for (let i = 0; i < 64; i++) {
        if (this.board[i] === target) return i;
      }
      return -1;
    }

    isSquareAttacked(sq, byColor) {
      const r = sq >> 3;
      const c = sq & 7;
      const b = this.board;

      // Serangan pion
      const pRow = byColor === WHITE ? r + 1 : r - 1;
      if (pRow >= 0 && pRow <= 7) {
        if (c > 0 && b[coordToIdx(pRow, c - 1)] === byColor * PAWN) return true;
        if (c < 7 && b[coordToIdx(pRow, c + 1)] === byColor * PAWN) return true;
      }

      // Serangan kuda
      const kOffsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (const [dr, dc] of kOffsets) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7 && b[coordToIdx(nr, nc)] === byColor * KNIGHT) {
          return true;
        }
      }

      // Serangan raja
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7 && b[coordToIdx(nr, nc)] === byColor * KING) {
            return true;
          }
        }
      }

      // Serangan diagonal (Gajah / Menteri)
      const diagDirs = [[-1,-1],[-1,1],[1,-1],[1,1]];
      for (const [dr, dc] of diagDirs) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
          const p = b[coordToIdx(nr, nc)];
          if (p !== 0) {
            if (p === byColor * BISHOP || p === byColor * QUEEN) return true;
            break;
          }
          nr += dr; nc += dc;
        }
      }

      // Serangan lurus (Benteng / Menteri)
      const orthoDirs = [[-1,0],[1,0],[0,-1],[0,1]];
      for (const [dr, dc] of orthoDirs) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
          const p = b[coordToIdx(nr, nc)];
          if (p !== 0) {
            if (p === byColor * ROOK || p === byColor * QUEEN) return true;
            break;
          }
          nr += dr; nc += dc;
        }
      }

      return false;
    }

    inCheck(color = this.turn) {
      const kSq = this.findKing(color);
      if (kSq === -1) return false;
      return this.isSquareAttacked(kSq, -color);
    }

    generatePseudoMoves(capturesOnly = false) {
      const moves = [];
      const b = this.board;
      const side = this.turn;

      for (let i = 0; i < 64; i++) {
        const p = b[i];
        if (p === 0 || (p > 0 ? WHITE : BLACK) !== side) continue;
        const type = Math.abs(p);
        const r = i >> 3;
        const c = i & 7;

        if (type === PAWN) {
          const dir = side === WHITE ? -1 : 1;
          const startRow = side === WHITE ? 6 : 1;
          const promoRow = side === WHITE ? 0 : 7;

          // Maju
          if (!capturesOnly) {
            const nr = r + dir;
            if (nr >= 0 && nr <= 7) {
              const fwd = coordToIdx(nr, c);
              if (b[fwd] === 0) {
                if (nr === promoRow) {
                  for (const pr of [QUEEN, ROOK, BISHOP, KNIGHT]) {
                    moves.push({ from: i, to: fwd, piece: p, captured: 0, promo: pr });
                  }
                } else {
                  moves.push({ from: i, to: fwd, piece: p, captured: 0, promo: 0 });
                  if (r === startRow) {
                    const fwd2 = coordToIdx(r + dir * 2, c);
                    if (b[fwd2] === 0) {
                      moves.push({ from: i, to: fwd2, piece: p, captured: 0, promo: 0, doublePush: true });
                    }
                  }
                }
              }
            }
          }

          // Makan / en passant
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            const nr = r + dir;
            if (nc < 0 || nc > 7 || nr < 0 || nr > 7) continue;
            const targetIdx = coordToIdx(nr, nc);
            const target = b[targetIdx];
            if (target !== 0 && (target > 0 ? WHITE : BLACK) === -side) {
              if (nr === promoRow) {
                for (const pr of [QUEEN, ROOK, BISHOP, KNIGHT]) {
                  moves.push({ from: i, to: targetIdx, piece: p, captured: target, promo: pr });
                }
              } else {
                moves.push({ from: i, to: targetIdx, piece: p, captured: target, promo: 0 });
              }
            } else if (targetIdx === this.ep) {
              moves.push({ from: i, to: targetIdx, piece: p, captured: -side * PAWN, promo: 0, isEP: true });
            }
          }
        } else if (type === KNIGHT) {
          const offsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
          for (const [dr, dc] of offsets) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
            const to = coordToIdx(nr, nc);
            const t = b[to];
            if (t === 0) {
              if (!capturesOnly) moves.push({ from: i, to, piece: p, captured: 0, promo: 0 });
            } else if ((t > 0 ? WHITE : BLACK) === -side) {
              moves.push({ from: i, to, piece: p, captured: t, promo: 0 });
            }
          }
        } else if (type === BISHOP || type === ROOK || type === QUEEN) {
          const dirs = [];
          if (type === BISHOP || type === QUEEN) dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
          if (type === ROOK || type === QUEEN) dirs.push([-1,0],[1,0],[0,-1],[0,1]);
          for (const [dr, dc] of dirs) {
            let nr = r + dr, nc = c + dc;
            while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
              const to = coordToIdx(nr, nc);
              const t = b[to];
              if (t === 0) {
                if (!capturesOnly) moves.push({ from: i, to, piece: p, captured: 0, promo: 0 });
              } else {
                if ((t > 0 ? WHITE : BLACK) === -side) {
                  moves.push({ from: i, to, piece: p, captured: t, promo: 0 });
                }
                break;
              }
              nr += dr; nc += dc;
            }
          }
        } else if (type === KING) {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr, nc = c + dc;
              if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
              const to = coordToIdx(nr, nc);
              const t = b[to];
              if (t === 0) {
                if (!capturesOnly) moves.push({ from: i, to, piece: p, captured: 0, promo: 0 });
              } else if ((t > 0 ? WHITE : BLACK) === -side) {
                moves.push({ from: i, to, piece: p, captured: t, promo: 0 });
              }
            }
          }

          // Rokade
          if (!capturesOnly) {
            if (side === WHITE && i === 60) {
              if ((this.castling & 1) && b[61] === 0 && b[62] === 0 && b[63] === ROOK &&
                  !this.isSquareAttacked(60, BLACK) && !this.isSquareAttacked(61, BLACK) && !this.isSquareAttacked(62, BLACK)) {
                moves.push({ from: 60, to: 62, piece: p, captured: 0, promo: 0, castle: 'K' });
              }
              if ((this.castling & 2) && b[59] === 0 && b[58] === 0 && b[57] === 0 && b[56] === ROOK &&
                  !this.isSquareAttacked(60, BLACK) && !this.isSquareAttacked(59, BLACK) && !this.isSquareAttacked(58, BLACK)) {
                moves.push({ from: 60, to: 58, piece: p, captured: 0, promo: 0, castle: 'Q' });
              }
            } else if (side === BLACK && i === 4) {
              if ((this.castling & 4) && b[5] === 0 && b[6] === 0 && b[7] === -ROOK &&
                  !this.isSquareAttacked(4, WHITE) && !this.isSquareAttacked(5, WHITE) && !this.isSquareAttacked(6, WHITE)) {
                moves.push({ from: 4, to: 6, piece: p, captured: 0, promo: 0, castle: 'k' });
              }
              if ((this.castling & 8) && b[3] === 0 && b[2] === 0 && b[1] === 0 && b[0] === -ROOK &&
                  !this.isSquareAttacked(4, WHITE) && !this.isSquareAttacked(3, WHITE) && !this.isSquareAttacked(2, WHITE)) {
                moves.push({ from: 4, to: 2, piece: p, captured: 0, promo: 0, castle: 'q' });
              }
            }
          }
        }
      }

      return moves;
    }

    makeMove(move) {
      const undo = {
        move,
        castling: this.castling,
        ep: this.ep,
        halfmove: this.halfmove,
        fullmove: this.fullmove,
        captured: move.captured
      };
      const b = this.board;
      const side = this.turn;

      b[move.from] = 0;
      if (move.isEP) {
        const capSq = side === WHITE ? move.to + 8 : move.to - 8;
        b[capSq] = 0;
      }
      b[move.to] = move.promo ? side * move.promo : move.piece;

      if (move.castle === 'K') { b[63] = 0; b[61] = ROOK; }
      else if (move.castle === 'Q') { b[56] = 0; b[59] = ROOK; }
      else if (move.castle === 'k') { b[7] = 0; b[5] = -ROOK; }
      else if (move.castle === 'q') { b[0] = 0; b[3] = -ROOK; }

      // Perbarui hak rokade
      if (move.from === 60 || move.to === 60) this.castling &= ~3;
      if (move.from === 4 || move.to === 4) this.castling &= ~12;
      if (move.from === 63 || move.to === 63) this.castling &= ~1;
      if (move.from === 56 || move.to === 56) this.castling &= ~2;
      if (move.from === 7 || move.to === 7) this.castling &= ~4;
      if (move.from === 0 || move.to === 0) this.castling &= ~8;

      this.ep = move.doublePush ? ((move.from + move.to) >> 1) : -1;
      this.halfmove = (Math.abs(move.piece) === PAWN || move.captured !== 0) ? 0 : this.halfmove + 1;
      if (side === BLACK) this.fullmove++;
      this.turn = -side;
      this.history.push(undo);
      return undo;
    }

    undoMove() {
      if (this.history.length === 0) return null;
      const undo = this.history.pop();
      const move = undo.move;
      const b = this.board;

      this.turn = -this.turn;
      const side = this.turn;
      this.castling = undo.castling;
      this.ep = undo.ep;
      this.halfmove = undo.halfmove;
      this.fullmove = undo.fullmove;

      b[move.from] = move.piece;
      if (move.isEP) {
        b[move.to] = 0;
        const capSq = side === WHITE ? move.to + 8 : move.to - 8;
        b[capSq] = undo.captured;
      } else {
        b[move.to] = undo.captured;
      }

      if (move.castle === 'K') { b[61] = 0; b[63] = ROOK; }
      else if (move.castle === 'Q') { b[59] = 0; b[56] = ROOK; }
      else if (move.castle === 'k') { b[5] = 0; b[7] = -ROOK; }
      else if (move.castle === 'q') { b[3] = 0; b[0] = -ROOK; }

      return move;
    }

    getLegalMoves(capturesOnly = false) {
      const pseudo = this.generatePseudoMoves(capturesOnly);
      const legal = [];
      const side = this.turn;
      for (const m of pseudo) {
        this.makeMove(m);
        if (!this.inCheck(side)) legal.push(m);
        this.undoMove();
      }
      return legal;
    }

    getLegalMovesFrom(sq) {
      return this.getLegalMoves().filter(m => m.from === sq);
    }

    moveToSAN(move) {
      if (move.castle === 'K' || move.castle === 'k') return 'O-O';
      if (move.castle === 'Q' || move.castle === 'q') return 'O-O-O';

      const type = Math.abs(move.piece);
      let san = '';
      if (type !== PAWN) {
        san += PIECE_CHAR[type];
        // Disambiguasi bila ada bidak sejenis yang bisa ke petak tujuan sama
        const others = this.getLegalMoves().filter(
          m => m.to === move.to && m.from !== move.from && m.piece === move.piece
        );
        if (others.length > 0) {
          const sameFile = others.some(m => (m.from & 7) === (move.from & 7));
          const sameRank = others.some(m => (m.from >> 3) === (move.from >> 3));
          if (!sameFile) san += FILES[move.from & 7];
          else if (!sameRank) san += (8 - (move.from >> 3));
          else san += sqToAlgebraic(move.from);
        }
      } else if (move.captured !== 0) {
        san += FILES[move.from & 7];
      }

      if (move.captured !== 0) san += 'x';
      san += sqToAlgebraic(move.to);
      if (move.promo) san += '=' + PIECE_CHAR[move.promo];

      this.makeMove(move);
      const oppInCheck = this.inCheck();
      const oppMoves = this.getLegalMoves().length;
      this.undoMove();

      if (oppInCheck) san += oppMoves === 0 ? '#' : '+';
      return san;
    }

    getStatus() {
      const legal = this.getLegalMoves();
      const check = this.inCheck();
      if (legal.length === 0) {
        if (check) return { over: true, result: this.turn === WHITE ? 'black' : 'white', reason: 'checkmate' };
        return { over: true, result: 'draw', reason: 'stalemate' };
      }
      if (this.halfmove >= 100) {
        return { over: true, result: 'draw', reason: '50-move' };
      }
      if (this.isInsufficientMaterial()) {
        return { over: true, result: 'draw', reason: 'insufficient' };
      }
      return { over: false, inCheck: check, legalCount: legal.length };
    }

    isInsufficientMaterial() {
      const pieces = [];
      for (let i = 0; i < 64; i++) {
        const p = Math.abs(this.board[i]);
        if (p !== 0 && p !== KING) pieces.push(p);
      }
      if (pieces.length === 0) return true;
      if (pieces.length === 1 && (pieces[0] === KNIGHT || pieces[0] === BISHOP)) return true;
      return false;
    }

    // Evaluasi posisi dari sudut pandang pihak yang sedang melangkah (centipawn)
    evaluate() {
      let score = 0;
      let nonPawnMaterial = 0;
      const b = this.board;

      for (let i = 0; i < 64; i++) {
        const p = b[i];
        if (p === 0) continue;
        const type = Math.abs(p);
        if (type !== PAWN && type !== KING) nonPawnMaterial += PIECE_VALUE[type];
      }
      const isEndgame = nonPawnMaterial <= 2600;

      for (let i = 0; i < 64; i++) {
        const p = b[i];
        if (p === 0) continue;
        const type = Math.abs(p);
        const isWhite = p > 0;
        const pstIdx = isWhite ? i : (i ^ 56); // mirror baris vertikal
        const pstVal = (type === KING && isEndgame) ? PST_KING_END[pstIdx] : PST[type][pstIdx];
        const total = PIECE_VALUE[type] + pstVal;
        score += isWhite ? total : -total;
      }

      return this.turn === WHITE ? score : -score;
    }

    // Urutkan langkah (MVV-LVA + promosi) agar Alpha-Beta lebih efisien
    orderMoves(moves) {
      return moves.sort((a, b) => {
        let sa = 0, sb = 0;
        if (a.captured) sa += 10 * PIECE_VALUE[Math.abs(a.captured)] - PIECE_VALUE[Math.abs(a.piece)];
        if (b.captured) sb += 10 * PIECE_VALUE[Math.abs(b.captured)] - PIECE_VALUE[Math.abs(b.piece)];
        if (a.promo) sa += PIECE_VALUE[a.promo];
        if (b.promo) sb += PIECE_VALUE[b.promo];
        if (a.castle) sa += 60;
        if (b.castle) sb += 60;
        return sb - sa;
      });
    }

    perft(depth) {
      if (depth === 0) return 1;
      const moves = this.getLegalMoves();
      if (depth === 1) return moves.length;
      let nodes = 0;
      for (const m of moves) {
        this.makeMove(m);
        nodes += this.perft(depth - 1);
        this.undoMove();
      }
      return nodes;
    }
  }

  class ChessEngine {
    constructor(game) {
      this.game = game;
      this.nodes = 0;
      this.INF = 1000000;
    }

    quiescence(alpha, beta, qDepth = 0) {
      this.nodes++;
      const standPat = this.game.evaluate();
      if (standPat >= beta) return beta;
      if (alpha < standPat) alpha = standPat;
      if (qDepth >= 4) return standPat;

      const captures = this.game.orderMoves(this.game.getLegalMoves(true));
      for (const m of captures) {
        this.game.makeMove(m);
        const score = -this.quiescence(-beta, -alpha, qDepth + 1);
        this.game.undoMove();

        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    negamax(depth, alpha, beta, ply = 0) {
      this.nodes++;
      if (depth === 0) {
        return this.quiescence(alpha, beta, 0);
      }

      const moves = this.game.orderMoves(this.game.getLegalMoves());
      if (moves.length === 0) {
        if (this.game.inCheck()) return -this.INF + ply; // skakmat lebih cepat lebih baik
        return 0; // stalemate
      }

      let best = -this.INF;
      for (const m of moves) {
        this.game.makeMove(m);
        const score = -this.negamax(depth - 1, -beta, -alpha, ply + 1);
        this.game.undoMove();

        if (score > best) best = score;
        if (score > alpha) alpha = score;
        if (alpha >= beta) break; // Alpha-Beta cutoff
      }
      return best;
    }

    /**
     * Cari langkah terbaik menggunakan Iterative Deepening.
     * @param {number} maxDepth - Kedalaman pencarian (1–4 disarankan di browser).
     * @param {number} randomness - Noise centipawn opsional untuk simulasi bot level rendah.
     */
    getBestMove(maxDepth = 3, randomness = 0) {
      this.nodes = 0;
      const startTime = Date.now();
      const legal = this.game.orderMoves(this.game.getLegalMoves());
      if (legal.length === 0) return null;

      let bestMove = legal[0];
      let bestScore = -this.INF;
      let candidates = [];

      for (let d = 1; d <= maxDepth; d++) {
        let alpha = -this.INF;
        const beta = this.INF;
        const scored = [];

        for (const m of legal) {
          this.game.makeMove(m);
          const score = -this.negamax(d - 1, -beta, -alpha, 1);
          this.game.undoMove();
          scored.push({ move: m, score });
          if (score > alpha) alpha = score;
        }

        scored.sort((a, b) => b.score - a.score);
        // Gunakan urutan terbaik untuk iterasi depth berikutnya
        legal.length = 0;
        for (const item of scored) legal.push(item.move);
        candidates = scored;
        bestMove = scored[0].move;
        bestScore = scored[0].score;
      }

      // Tambahkan variasi acak untuk tingkat kesulitan pemula
      if (randomness > 0 && candidates.length > 1) {
        const pool = candidates.filter(c => bestScore - c.score <= randomness);
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        if (chosen) {
          bestMove = chosen.move;
          bestScore = chosen.score;
        }
      }

      const elapsedMs = Date.now() - startTime;
      // Konversi skor selalu dari perspektif Putih untuk evaluation bar
      const whiteScore = this.game.turn === WHITE ? bestScore : -bestScore;
      return {
        move: bestMove,
        uci: sqToAlgebraic(bestMove.from) + sqToAlgebraic(bestMove.to) + (bestMove.promo ? PIECE_CHAR[bestMove.promo].toLowerCase() : ''),
        score: bestScore,
        whiteScore,
        nodes: this.nodes,
        depth: maxDepth,
        timeMs: elapsedMs
      };
    }
  }

  const exportsObj = {
    WHITE, BLACK, EMPTY, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
    PIECE_CHAR, START_FEN, sqToAlgebraic, algebraicToSq,
    ChessGame, ChessEngine
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.MiniChess = exportsObj;
  }
})(typeof window !== 'undefined' ? window : globalThis);
