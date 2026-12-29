import {WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, sqToAlgebraic, ChessGame} from './rules.mjs';
import {classifyReviewedMove, wdl} from './analysis.mjs';
import {PositionEditor, validatePosition} from './position-editor.mjs';
import {candidateArrows} from './arrows.mjs';
import {boardInsights} from './insights.mjs';
import {recognizeOpening} from './opening.mjs';
import {botDepth} from './bot-settings.mjs';
(function () {
  'use strict';


  // Ikon bidak SVG inline agar tajam & bekerja 100% offline
  function pieceSVG(code) {
    const isWhite = code > 0;
    const type = Math.abs(code);
    const fill = isWhite ? '#ffffff' : '#222222';
    const stroke = isWhite ? '#1e1e1e' : '#f2f2f2';
    const detail = isWhite ? '#1e1e1e' : '#e0e0e0';

    const shapes = {
      [PAWN]: `<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`,
      [ROOK]: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none"/></g>`,
      [KNIGHT]: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/><circle cx="15" cy="15.5" r="1.2" fill="${detail}" stroke="none"/></g>`,
      [BISHOP]: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="${detail}"/></g>`,
      [QUEEN]: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2"/><circle cx="14" cy="9" r="2"/><circle cx="22.5" cy="8" r="2"/><circle cx="31" cy="9" r="2"/><circle cx="39" cy="12" r="2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="${detail}"/></g>`,
      [KING]: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" fill="none" stroke="${stroke}"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="${detail}"/></g>`
    };
    return `<svg class="piece" viewBox="0 0 45 45" aria-hidden="true">${shapes[type]}</svg>`;
  }

  const UNICODE_CAP = {
    1: '♙', 2: '♘', 3: '♗', 4: '♖', 5: '♕',
    [-1]: '♟', [-2]: '♞', [-3]: '♝', [-4]: '♜', [-5]: '♛'
  };

  const boardEl = document.getElementById('board');
  const statusEl = document.getElementById('status');
  const movesEl = document.getElementById('moves-list');
  const statsEl = document.getElementById('engine-stats');
  const evalFillEl = document.getElementById('eval-fill');
  const evalLabelEl = document.getElementById('eval-label');
  const diffEl = document.getElementById('difficulty');
  const modeEl = document.getElementById('mode');
  const promoModal = document.getElementById('promo-modal');
  const promoOptions = document.getElementById('promo-options');
  const topNameEl = document.getElementById('top-name');
  const bottomNameEl = document.getElementById('bottom-name');
  const topAvatarEl = document.getElementById('top-avatar');
  const bottomAvatarEl = document.getElementById('bottom-avatar');
  const topCapEl = document.getElementById('top-captured');
  const bottomCapEl = document.getElementById('bottom-captured');

  let game = new ChessGame();
  let flipped = false;
  let selectedSq = -1;
  let legalTargets = [];
  let lastMove = null;
  let hintMove = null;
  let sanHistory = [];
  let thinking = false;
  let pendingPromo = null;
  let editor = null;
  let editorPiece = 'P';
  let editorFrom = -1;
  let openingData = {};
  let insightFen = null, insightCache = null;
  let reviewResults = [];
  let arrowFen = null;
  fetch('./openings.json').then(r => {if (!r.ok) throw Error('Opening database unavailable'); return r.json();})
    .then(data => {openingData = data; renderContext();})
    .catch(() => { document.getElementById('opening').textContent = 'Unknown Opening (database unavailable)'; });

  function isHumanTurn() {
    const mode = modeEl.value;
    if (mode === 'pvp') return true;
    return (mode === 'w' && game.turn === WHITE) || (mode === 'b' && game.turn === BLACK);
  }

  function updatePlayerBars() {
    const mode = modeEl.value;
    if (mode === 'pvp') {
      topNameEl.textContent = flipped ? 'Putih' : 'Hitam';
      bottomNameEl.textContent = flipped ? 'Hitam' : 'Putih';
      topAvatarEl.textContent = flipped ? '♙' : '♟';
      bottomAvatarEl.textContent = flipped ? '♟' : '♙';
    } else if (mode === 'w') {
      topNameEl.textContent = flipped ? 'Kamu (Putih)' : 'Stockfish';
      bottomNameEl.textContent = flipped ? 'Stockfish' : 'Kamu (Putih)';
      topAvatarEl.textContent = flipped ? '♙' : '🤖';
      bottomAvatarEl.textContent = flipped ? '🤖' : '♙';
    } else {
      topNameEl.textContent = flipped ? 'Stockfish' : 'Kamu (Hitam)';
      bottomNameEl.textContent = flipped ? 'Kamu (Hitam)' : 'Stockfish';
      topAvatarEl.textContent = flipped ? '🤖' : '♟';
      bottomAvatarEl.textContent = flipped ? '♟' : '🤖';
    }

    const whiteCap = [];
    const blackCap = [];
    for (const h of game.history) {
      if (h.captured > 0) blackCap.push(UNICODE_CAP[h.captured] || '');
      else if (h.captured < 0) whiteCap.push(UNICODE_CAP[h.captured] || '');
    }
    topCapEl.textContent = flipped ? whiteCap.join('') : blackCap.join('');
    bottomCapEl.textContent = flipped ? blackCap.join('') : whiteCap.join('');
  }

  function updateEvalBar(whiteCp) {
    if (whiteCp === null) { evalFillEl.style.height = '50%'; evalLabelEl.textContent = '—'; document.getElementById('wdl').textContent = 'Estimasi: menunggu Stockfish'; return; }
    const clamped = Math.max(-1000, Math.min(1000, whiteCp));
    const pct = 50 + (clamped / 1000) * 45;
    evalFillEl.style.height = `${pct}%`;

    if (Math.abs(whiteCp) > 90000) {
      evalLabelEl.textContent = 'M';
    } else {
      const pawns = (whiteCp / 100).toFixed(1);
      evalLabelEl.textContent = whiteCp > 0 ? `+${pawns}` : pawns;
    }
    evalLabelEl.classList.toggle('bottom', whiteCp > 0);
  }

  const charPiece = {p:PAWN,n:KNIGHT,b:BISHOP,r:ROOK,q:QUEEN,k:KING};
  function editorPieceCode(ch) { return ch ? (ch === ch.toUpperCase() ? 1 : -1)*charPiece[ch.toLowerCase()] : 0; }
  function renderArrows() {
    boardEl.querySelector('.board-arrows')?.remove();
    if (editor || !document.getElementById('show-arrows').checked || arrowFen !== game.getFEN()) return;
    const arrows = candidateArrows(stockfishLines, game.getFEN(), flipped);
    if (!arrows.length) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('class','board-arrows'); svg.setAttribute('viewBox','0 0 800 800');
    svg.setAttribute('aria-label',`Panah Stockfish: ${arrows.map(a=>a.uci).join(', ')}`);
    for (const a of arrows) {
      const dx=a.to.x-a.from.x, dy=a.to.y-a.from.y, len=Math.hypot(dx,dy);
      if(!len) continue;
      const ux=dx/len,uy=dy/len;
      const endX=a.to.x-ux*20,endY=a.to.y-uy*20;
      const line=document.createElementNS(ns,'line');
      for(const [k,v] of Object.entries({x1:a.from.x,y1:a.from.y,x2:endX-ux*11,y2:endY-uy*11,stroke:a.color,'stroke-width':'13','stroke-linecap':'round',opacity:'.85'})) line.setAttribute(k,String(v));
      const tip=document.createElementNS(ns,'polygon');
      const baseX=endX-ux*28,baseY=endY-uy*28;
      tip.setAttribute('points',`${endX},${endY} ${baseX-uy*15},${baseY+ux*15} ${baseX+uy*15},${baseY-ux*15}`);
      tip.setAttribute('fill',a.color); tip.setAttribute('opacity','.85');
      svg.append(line,tip);
    }
    boardEl.appendChild(svg);
  }
  function renderContext() {
    if(editor) { document.getElementById('opening').textContent='Editor posisi · belum diterapkan'; return; }
    const match = recognizeOpening(game.getFEN(),openingData);
    document.getElementById('opening').textContent = match ? `${match.eco} · ${match.name}` : 'Unknown Opening';
    const fen = game.getFEN();
    if (fen !== insightFen) { insightCache=boardInsights(fen); insightFen=fen; }
    const info = insightCache;
    const attacked = info.attacked.map(p=>`${p.color==='w'?'W':'B'}${p.piece.toUpperCase()} ${p.square}${p.defended?' (terlindungi)':' (tanpa pelindung)'}`);
    const endgameEl=document.getElementById('endgame');
    endgameEl.hidden=!info.phase.startsWith('endgame');
    if(!endgameEl.hidden) endgameEl.textContent=`Endgame (perkiraan fase dari materi): P/H ${info.material.w}/${info.material.b}; jarak raja ke pusat ${info.kingCenterDistance.w}/${info.kingCenterDistance.b}; pion di rank promosi terdekat ${[...info.pawnPush.w,...info.pawnPush.b].join(', ')||'tidak ada'}. Evaluasi menang/remis/kalah menunggu engine.`;
    document.getElementById('insights').textContent =
      `Materi P/H: ${info.material.w}/${info.material.b} (P=1 N/B=3 R=5 Q=9). `+
      `Petak bidak yang diserang secara geometris: ${attacked.length ? attacked.join(', ') : 'tidak ada'}. `+
      `Bidak tanpa pelindung geometris: ${info.undefended.map(p=>p.square).join(', ') || 'tidak ada'} (bidak terpin dapat mengubah legalitas). `+
      `Langkah legal yang memberi skak: ${info.checks}; skakmat langsung: ${info.mates}. `+
      `Pion di rank 7/2: ${[...info.pawnPush.w,...info.pawnPush.b].join(', ') || 'tidak ada'}. `+
      `Fase: ${info.phase}. Ini fakta papan, bukan prediksi menang dari engine.`;
  }
  document.getElementById('show-arrows').addEventListener('change',renderArrows);

  function renderBoard() {
    boardEl.innerHTML = '';
    const checkKingSq = !editor && game.inCheck() ? game.findKing(game.turn) : -1;
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const position = editor ? editor.board.map(editorPieceCode) : game.board;

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flipped ? 7 - vr : vr;
        const c = flipped ? 7 - vc : vc;
        const idx = (r << 3) | c;
        const isLight = (r + c) % 2 === 0;

        const sqEl = document.createElement('div');
        sqEl.className = `square ${isLight ? 'light' : 'dark'}`;
        sqEl.dataset.sq = idx;

        if (!editor && lastMove && (idx === lastMove.from || idx === lastMove.to)) sqEl.classList.add('last-move');
        if (idx === selectedSq) sqEl.classList.add('selected');
        if (!editor && hintMove && (idx === hintMove.from || idx === hintMove.to)) sqEl.classList.add('hint');
        if (idx === checkKingSq) sqEl.classList.add('in-check');

        if (vc === 0) {
          const rankLbl = document.createElement('span');
          rankLbl.className = 'coord-rank';
          rankLbl.textContent = 8 - r;
          sqEl.appendChild(rankLbl);
        }
        if (vr === 7) {
          const fileLbl = document.createElement('span');
          fileLbl.className = 'coord-file';
          fileLbl.textContent = files[c];
          sqEl.appendChild(fileLbl);
        }

        const p = position[idx];
        if (p !== 0) {
          sqEl.insertAdjacentHTML('beforeend', pieceSVG(p));
        }

        const targetMove = editor ? null : legalTargets.find(m => m.to === idx);
        if (targetMove) {
          const marker = document.createElement('div');
          marker.className = (p !== 0 || targetMove.isEP) ? 'legal-ring' : 'legal-dot';
          sqEl.appendChild(marker);
        }

        sqEl.addEventListener('click', () => {
          if (boardEl.dataset.skipClick === String(idx)) { delete boardEl.dataset.skipClick; return; }
          handleSquareClick(idx);
        });
        sqEl.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { boardEl.dataset.dragFrom = idx; } });
        sqEl.addEventListener('pointerup', e => {
          const from = Number(boardEl.dataset.dragFrom);
          delete boardEl.dataset.dragFrom;
          if (from === idx || !Number.isInteger(from)) return;
          if (editor) {
            if (!editor.board[from]) return;
            editor.move(from,idx); editorFrom=-1; boardEl.dataset.skipClick=String(idx); renderBoard(); return;
          }
          const source = game.board[from];
          if (source === 0 || (source > 0 ? WHITE : BLACK) !== game.turn) return;
          selectedSq = from; legalTargets = game.getLegalMovesFrom(from);
          boardEl.dataset.skipClick=String(idx);
          handleSquareClick(idx);
        });
        boardEl.appendChild(sqEl);
      }
    }
    updatePlayerBars();
    renderArrows();
    renderContext();
  }

  function renderMoves() {
    movesEl.replaceChildren();
    const timeline = game.getTimeline();
    let row = null, lastNumber = null;
    for (let i = 0; i < timeline.length; i++) {
      const m=timeline[i], parts=m.before.split(' '), number=Number(parts[5]);
      if (number !== lastNumber) {
        row=document.createElement('div');row.className='move-row';
        const n=document.createElement('span');n.className='move-num';n.textContent=`${number}.`;row.appendChild(n);
        movesEl.appendChild(row);lastNumber=number;
        if (parts[1] === 'b') row.appendChild(document.createElement('span'));
      }
      if (game.ply === i+1) row.classList.add('active');
      const btn=document.createElement('button');btn.textContent=m.san;
      if (game.ply === i+1) btn.className='current';
      btn.addEventListener('click',()=>navigateTo(i+1));row.appendChild(btn);
    }
    document.getElementById('btn-first').disabled = document.getElementById('btn-prev').disabled = game.ply === 0;
    document.getElementById('btn-next').disabled = document.getElementById('btn-last').disabled = document.getElementById('btn-redo').disabled = game.ply === game.totalPly;
    document.getElementById('btn-undo').disabled = game.ply === 0;
  }

  function updateStatus() {
    const st = game.getStatus();
    statusEl.classList.toggle('over', !!st.over);
    if (st.over) {
      if (st.reason === 'checkmate') {
        statusEl.textContent = `Skakmat! ${st.result === 'white' ? 'Putih' : 'Hitam'} menang`;
      } else if (st.reason === 'stalemate') {
        statusEl.textContent = 'Seri (Stalemate)';
      } else if (st.reason === 'repetition') {
        statusEl.textContent = 'Seri (repetisi tiga kali)';
      } else if (st.reason === '50-move') {
        statusEl.textContent = 'Seri (Aturan 50 langkah)';
      } else {
        statusEl.textContent = 'Seri (Material tidak cukup)';
      }
      return st;
    }
    if (thinking) {
      statusEl.textContent = 'Stockfish sedang berpikir...';
    } else {
      const side = game.turn === WHITE ? 'Putih' : 'Hitam';
      statusEl.textContent = st.inCheck ? `Skak! Giliran ${side}` : `Giliran ${side}`;
    }
    return st;
  }

  function applyMove(move) {
    cancelSearch();
    clearReport();
    reviewResults = [];
    const san = game.moveToSAN(move);
    game.makeMove(move);
    sanHistory.push(san);
    lastMove = move;
    hintMove = null;
    selectedSq = -1;
    legalTargets = [];

    updateEvalBar(null);
    statsEl.textContent = 'Posisi baru · belum dianalisis';
    renderBoard();
    renderMoves();
    const st = updateStatus();

    if (!st.over && !isHumanTurn()) {
      triggerBotMove();
    }
  }

  let review = null;
  let activeInfo = null;
  let pendingStockfishAction = null;
  let requestId = 0;
  let requestedFen = null;
  const stockfishLines = {};
  const settings = {depth:12,multiPv:3,threads:1,hash:16,skill:20};
  function squareFromUci(value) {
    if (!/^[a-h][1-8]$/.test(value)) return -1;
    return (8 - Number(value[1])) * 8 + value.charCodeAt(0) - 97;
  }
  function moveFromUci(uci) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null;
    const from = squareFromUci(uci.slice(0, 2)), to = squareFromUci(uci.slice(2, 4));
    const promoMap = {q:QUEEN,r:ROOK,b:BISHOP,n:KNIGHT};
    return game.getLegalMovesFrom(from).find(m => m.to === to && m.promo === (promoMap[uci[4]] || 0)) || null;
  }
  function clearReport() {
    document.getElementById('review-report').replaceChildren();
    document.getElementById('eval-graph').replaceChildren();
  }
  function cancelSearch() {
    requestId++;
    pendingStockfishAction = null;
    review = null;
    thinking = false;
    arrowFen = null;
    Object.keys(stockfishLines).forEach(key => delete stockfishLines[key]);
    renderArrows();
    if (window.AndroidStockfish) AndroidStockfish.stop();
  }
  function requestStockfish(action, multiPv, fen = game.getFEN()) {
    if (!window.AndroidStockfish || typeof AndroidStockfish.analyze !== 'function') {
      statusEl.textContent = 'Stockfish hanya tersedia di aplikasi Android dengan binary resmi.';
      thinking = false;
      return false;
    }
    pendingStockfishAction = action;
    requestedFen = fen;
    activeInfo = null;
    Object.keys(stockfishLines).forEach(key => delete stockfishLines[key]);
    const id = ++requestId;
    if (!review && action !== 'bot') updateEvalBar(null);
    arrowFen = action === 'hint' ? fen : null;
    statsEl.textContent = 'Stockfish: memulai analisis…';
    const depth = action === 'bot' ? botDepth(diffEl.value) : settings.depth;
    AndroidStockfish.analyze(id, requestedFen, depth, multiPv, settings.threads, settings.hash, settings.skill);
    return true;
  }
  window.onStockfishInfo = function(id, info) {
    if (id !== requestId || (review ? review.moves[review.index]?.[review.phase] !== requestedFen : game.getFEN() !== requestedFen)) return;
    stockfishLines[info.multipv || 1] = info;
    if (info.multipv === 1) activeInfo = info;
    if (!review && info.multipv === 1 && info.scoreType === 'cp') {
      renderContext();
      const cp = (game.turn === WHITE ? 1 : -1) * info.score;
      updateEvalBar(cp);
      const chance = wdl(cp);
      document.getElementById('wdl').textContent = `Est. putih: ${chance.win}% menang · ${chance.draw}% remis · ${chance.loss}% kalah`;
      const endgameEl=document.getElementById('endgame');
      if(!endgameEl.hidden) endgameEl.textContent+=` · Stockfish depth ${info.depth}: ${cp > 150 ? 'putih unggul' : cp < -150 ? 'hitam unggul' : 'posisi seimbang menurut eval'}. Tidak menjamin hasil.`;
    } else if (!review && info.multipv === 1 && info.scoreType === 'mate') {
      renderContext();
      evalLabelEl.textContent = `M${info.score}`;
      document.getElementById('wdl').textContent = 'Mate: persentase tidak dihitung';
      const endgameEl=document.getElementById('endgame');
      if(!endgameEl.hidden) endgameEl.textContent+=` · Stockfish depth ${info.depth}: mate ${info.score} dari pihak yang melangkah.`;
    }
    if (arrowFen === game.getFEN()) renderArrows();
    statsEl.replaceChildren();
    const summary = document.createElement('span');
    summary.textContent = `Stockfish · depth ${info.depth} · ${Number(info.nodes).toLocaleString()} nodes · ${info.nps} nps · ${info.time} ms · hash ${info.hashfull}‰`;
    statsEl.appendChild(summary);
    for (const key of Object.keys(stockfishLines).sort((a,b)=>a-b)) {
      const line = stockfishLines[key];
      const row = document.createElement('span');
      row.textContent = `${key}. ${line.scoreType === 'mate' ? 'M'+line.score : (line.score/100).toFixed(2)} · ${line.pv || '-'}`;
      statsEl.appendChild(row);
    }
  };
  window.onStockfishBestMove = function(id, uci) {
    if (id !== requestId || (review ? review.moves[review.index]?.[review.phase] !== requestedFen : game.getFEN() !== requestedFen)) return;
    const action = pendingStockfishAction;
    pendingStockfishAction = null;
    if (action === 'review') { reviewBestMove(uci); return; }
    thinking = false;
    const move = moveFromUci(uci);
    if (action === 'bot' && move) applyMove(move);
    else if (action === 'hint' && move) { hintMove = move; renderBoard(); updateStatus(); }
    else { statusEl.textContent = `Langkah engine tidak legal: ${uci}`; }
  };
  window.onStockfishError = function(id, message) {
    if (arguments.length === 1) { message = id; id = requestId; }
    if (id !== requestId) return;
    pendingStockfishAction = null;
    review = null;
    thinking = false;
    statsEl.textContent = 'Engine tidak tersedia';
    statusEl.textContent = message;
  };
  function triggerBotMove() {
    thinking = true;
    updateStatus();
    requestStockfish('bot', 1);
  }

  function scoreWhite(info, fen) {
    if (!info || info.scoreType !== 'cp') return null;
    return info.score * (fen.split(' ')[1] === 'w' ? 1 : -1);
  }
  function reviewBestMove(uci) {
    if (!review) return;
    const m = review.moves[review.index];
    if (review.phase === 'before') {
      review.beforeInfo = activeInfo;
      review.best = uci;
      review.phase = 'after';
      requestStockfish('review', 1, m.after);
      return;
    }
    const beforeCp = scoreWhite(review.beforeInfo, m.before);
    const afterCp = scoreWhite(activeInfo, m.after);
    let result = {move:m.san,color:m.color,beforeCp,afterCp,best:review.best,played:m.lan,
      before:beforeCp === null ? null : wdl(beforeCp),after:afterCp === null ? null : wdl(afterCp)};
    if (beforeCp !== null && afterCp !== null) {
      const legalCount = new ChessGame(m.before).getLegalMoves().length;
      const known = review.index < 20 ? recognizeOpening(m.after, openingData) : null;
      const quality = classifyReviewedMove({beforeCp,afterCp,mover:m.color,played:m.lan,best:review.best,legalCount,opening:known?.eco});
      result = {...result,...quality};
    }
    result.beforeFen = m.before; result.afterFen = m.after; result.depth = activeInfo?.depth ?? null;
    review.results.push(result);
    review.index++;
    renderReview();
    if (review.index < review.moves.length) {
      review.phase = 'before';
      requestStockfish('review', 1, review.moves[review.index].before);
    } else {
      review = null; thinking = false;
      statusEl.textContent = 'Review selesai · hasil dari Stockfish';
      statsEl.textContent = 'Review selesai · navigasikan langkah untuk melihat evaluasi yang tersimpan';
    }
  }
  function renderReview() {
    const report = document.getElementById('review-report');
    const svg = document.getElementById('eval-graph');
    const data = review.results;
    reviewResults = data.slice();
    report.replaceChildren();
    const score = {w:[],b:[]};
    for (const r of data) {
      if (r.accuracy !== undefined) score[r.color].push(r.accuracy);
      const row = document.createElement('div');
      row.className = 'review-row';
      const before = r.beforeCp === null ? 'mate/unknown' : (r.beforeCp/100).toFixed(2);
      const after = r.afterCp === null ? 'mate/unknown' : (r.afterCp/100).toFixed(2);
      row.textContent = `${r.move} · ${r.label || 'Mate/unknown (not classified)'} · ${before} → ${after} · best ${r.best} · ${r.accuracy ?? '—'}% accuracy`;
      report.appendChild(row);
      if (r.before && r.after) {
        const detail = document.createElement('small');
        detail.textContent = `Est. W/D/L before ${r.before.win}/${r.before.draw}/${r.before.loss}% · after ${r.after.win}/${r.after.draw}/${r.after.loss}% · ${r.reason}`;
        report.appendChild(detail);
      }
    }
    for(const side of ['w','b']) if(score[side].length) {
      const line = document.createElement('div');
      line.textContent = `${side === 'w' ? 'White' : 'Black'} mean retained-score accuracy: ${Math.round(score[side].reduce((a,b)=>a+b,0)/score[side].length)}% (${score[side].length} analyzed moves)`;
      report.prepend(line);
    }
    const x = i => data.length === 1 ? 50 : 100*i/(data.length-1);
    const y = cp => 50-Math.max(-800,Math.min(800,cp))/16;
    let path='', continuation=false;
    for(let i=0;i<data.length;i++) {
      const cp=data[i].afterCp;
      if(cp === null) { continuation=false; continue; }
      path+=`${continuation?'L':'M'}${x(i)},${y(cp)} `; continuation=true;
    }
    svg.innerHTML=`<line x1="0" y1="50" x2="100" y2="50" stroke="#777" stroke-width=".5"/><path d="${path}" fill="none" stroke="#81b64c" stroke-width="1.5"/>`;
    const ns='http://www.w3.org/2000/svg';
    data.forEach((r,i)=>{
      if(r.afterCp === null || !['Mistake','Blunder'].includes(r.label)) return;
      const dot=document.createElementNS(ns,'circle');
      dot.setAttribute('cx',String(x(i)));dot.setAttribute('cy',String(y(r.afterCp)));
      dot.setAttribute('r','2');dot.setAttribute('fill',r.label === 'Blunder' ? '#e05a47':'#e5a43b');
      svg.appendChild(dot);
    });
  }
  document.getElementById('btn-review').addEventListener('click', () => {
    const moves = game.chess.history({verbose:true});
    if (editor || !moves.length || !window.AndroidStockfish) { statusEl.textContent = 'Review memerlukan game dan binary Stockfish Android'; return; }
    cancelSearch();
    review = {moves,index:0,phase:'before',results:[]};
    thinking = true;
    requestStockfish('review', 1, moves[0].before);
    statusEl.textContent = `Review: ${moves.length} langkah (Stop untuk batal)`;
  });

  function showPromoModal(candidates) {
    pendingPromo = candidates;
    promoOptions.innerHTML = '';
    const order = [QUEEN, ROOK, BISHOP, KNIGHT];
    for (const pr of order) {
      const m = candidates.find(c => c.promo === pr);
      if (!m) continue;
      const btn = document.createElement('button');
      btn.className = 'promo-btn';
      btn.innerHTML = pieceSVG(game.turn * pr);
      btn.addEventListener('click', () => {
        promoModal.classList.add('hidden');
        pendingPromo = null;
        applyMove(m);
      });
      promoOptions.appendChild(btn);
    }
    promoModal.classList.remove('hidden');
  }

  function handleSquareClick(sq) {
    if (editor) {
      if (editorFrom >= 0 && editorFrom !== sq) { editor.move(editorFrom, sq); editorFrom = -1; }
      else if (editorPiece === 'move') {
        if (!editor.board[sq]) {document.getElementById('editor-error').textContent='Pilih petak yang berisi bidak'; return;}
        editorFrom = sq; renderBoard(); return;
      }
      else editor.place(sq, editorPiece);
      document.getElementById('editor-error').textContent = '';
      renderBoard(); return;
    }
    if (thinking || pendingPromo || !isHumanTurn()) return;
    if (game.getStatus().over) return;

    const matching = legalTargets.filter(m => m.to === sq);
    if (matching.length > 0) {
      if (matching.some(m => m.promo)) {
        showPromoModal(matching);
      } else {
        applyMove(matching[0]);
      }
      return;
    }

    const p = game.board[sq];
    if (p !== 0 && (p > 0 ? WHITE : BLACK) === game.turn) {
      selectedSq = sq;
      legalTargets = game.getLegalMovesFrom(sq);
    } else {
      selectedSq = -1;
      legalTargets = [];
    }
    renderBoard();
  }

  document.getElementById('btn-new').addEventListener('click', () => {
    editor=null; editorPanel.classList.add('hidden');
    cancelSearch();
    game = new ChessGame();
    clearReport();
    reviewResults = [];
    selectedSq = -1;
    legalTargets = [];
    lastMove = null;
    hintMove = null;
    sanHistory = [];
    thinking = false;
    flipped = modeEl.value === 'b';
    statsEl.innerHTML = '<span>Depth: -</span><span>Nodes: 0</span><span>0 ms</span>';
    updateEvalBar(null);
    renderBoard();
    renderMoves();
    updateStatus();
    if (!isHumanTurn()) triggerBotMove();
  });

  function navigateTo(ply) {
    if (editor || ply < 0 || ply > game.totalPly) return;
    cancelSearch();
    game.goToPly(ply);
    sanHistory = game.chess.history();
    lastMove = game.history.at(-1)?.move || null;
    hintMove = null; selectedSq = -1; legalTargets = [];
    // Boolean 0 is a valid engine score; avoid falling back to a fabricated value.
    const score = ply === 0 && reviewResults[0]?.beforeFen === game.getFEN() ? reviewResults[0].beforeCp
      : ply > 0 && reviewResults[ply-1]?.afterFen === game.getFEN() ? reviewResults[ply-1].afterCp : null;
    updateEvalBar(score);
    statsEl.textContent = score === null ? 'Posisi ini belum dianalisis' : `Review Stockfish · depth ${reviewResults[ply ? ply-1 : 0]?.depth ?? '—'}`;
    if (score !== null) { const c=wdl(score); document.getElementById('wdl').textContent=`Est. putih: ${c.win}% menang · ${c.draw}% remis · ${c.loss}% kalah`; }
    renderBoard(); renderMoves(); updateStatus();
  }
  document.getElementById('btn-undo').addEventListener('click', () => navigateTo(game.ply-1));
  document.getElementById('btn-redo').addEventListener('click', () => navigateTo(game.ply+1));
  document.getElementById('btn-first').addEventListener('click', () => navigateTo(0));
  document.getElementById('btn-prev').addEventListener('click', () => navigateTo(game.ply-1));
  document.getElementById('btn-next').addEventListener('click', () => navigateTo(game.ply+1));
  document.getElementById('btn-last').addEventListener('click', () => navigateTo(game.totalPly));

  document.getElementById('btn-flip').addEventListener('click', () => {
    flipped = !flipped;
    renderBoard();
  });

  document.getElementById('btn-bot').addEventListener('click', () => {
    if (editor || thinking || modeEl.value === 'pvp' || isHumanTurn() || game.getStatus().over) {
      statusEl.textContent = 'Bot hanya dapat dilanjutkan pada giliran Stockfish'; return;
    }
    triggerBotMove();
  });
  document.getElementById('btn-hint').addEventListener('click', () => {
    if (thinking || editor || game.getStatus().over) return;
    thinking = true;
    updateStatus();
    requestStockfish('hint', settings.multiPv);
  });
  document.getElementById('btn-stop').addEventListener('click', () => {
    cancelSearch(); updateStatus(); statsEl.textContent = 'Analisis dihentikan';
  });
  for (const key of ['depth','multiPv','threads','hash','skill']) {
    const input = document.getElementById('setting-'+key);
    input.addEventListener('change', () => { settings[key] = Number(input.value); });
  }
  document.getElementById('btn-import-fen').addEventListener('click', () => {
    const fen = prompt('Tempel FEN:'); if (fen === null) return;
    try { validatePosition(fen); const next = new ChessGame(fen); cancelSearch(); game = next; resetImported(); }
    catch (e) { statusEl.textContent = `FEN ditolak: ${e.message}`; }
  });
  document.getElementById('btn-import-pgn').addEventListener('click', () => {
    const pgn = prompt('Tempel PGN:'); if (pgn === null) return;
    try { const next = new ChessGame(); next.loadPGN(pgn); cancelSearch(); game = next; resetImported(); }
    catch (e) { statusEl.textContent = `PGN ditolak: ${e.message}`; }
  });
  function resetImported() {
    clearReport();
    reviewResults = [];
    sanHistory = game.chess.history();
    lastMove = game.history.at(-1)?.move || null;
    hintMove = null; selectedSq = -1; legalTargets = [];
    updateEvalBar(null); statsEl.textContent='Posisi impor · belum dianalisis'; renderBoard(); renderMoves(); updateStatus();
  }
  document.getElementById('btn-pgn').addEventListener('click', () => {
    prompt('Salin PGN:', game.getPGN());
  });

  document.getElementById('btn-fen').addEventListener('click', async () => {
    const fen = game.getFEN();
    try {
      await navigator.clipboard.writeText(fen);
      statusEl.textContent = 'FEN disalin ke clipboard!';
      setTimeout(updateStatus, 1400);
    } catch {
      prompt('Salin FEN ini:', fen);
    }
  });

  const editorPanel=document.getElementById('editor-panel');
  const editorPalette=document.getElementById('editor-palette');
  const palette=[...'KQRBNPkqrbnp'];
  function paintPalette() {
    editorPalette.replaceChildren();
    for(const symbol of ['move',...palette,null]) {
      const btn=document.createElement('button');
      btn.type='button';
      if(symbol === editorPiece) btn.classList.add('chosen');
      btn.title = symbol === 'move' ? 'Pindahkan bidak: asal lalu tujuan' : symbol === null ? 'Hapus bidak' : `Tempatkan ${symbol}`;
      if(symbol === 'move') btn.textContent='↔';
      else if(symbol === null) btn.textContent='×';
      else btn.innerHTML=pieceSVG(editorPieceCode(symbol));
      btn.addEventListener('click',()=>{editorPiece=symbol;editorFrom=-1;paintPalette();});
      editorPalette.appendChild(btn);
    }
  }
  function editorForm() {
    document.getElementById('editor-turn').value=editor.turn;
    document.getElementById('editor-ep').value=editor.ep;
    for(const box of editorPanel.querySelectorAll('[data-castle]')) box.checked=editor.castling.includes(box.dataset.castle);
    document.getElementById('editor-error').textContent='';
    paintPalette();
  }
  document.getElementById('btn-editor').addEventListener('click',()=>{
    cancelSearch();
    editor=new PositionEditor(game.getFEN()); editorFrom=-1; editorPiece='P';
    editorForm(); editorPanel.classList.remove('hidden');
    renderBoard(); editorPanel.scrollIntoView({block:'nearest'});
  });
  document.getElementById('editor-cancel').addEventListener('click',()=>{
    editor=null;editorFrom=-1;editorPanel.classList.add('hidden');renderBoard();updateStatus();
  });
  document.getElementById('editor-clear').addEventListener('click',()=>{
    editor.board.fill(null);editor.castling='-';editor.ep='-';editorForm();renderBoard();
  });
  document.getElementById('editor-apply').addEventListener('click',()=>{
    if(!editor) return;
    editor.turn=document.getElementById('editor-turn').value;
    editor.castling=[...editorPanel.querySelectorAll('[data-castle]:checked')].map(b=>b.dataset.castle).join('')||'-';
    editor.ep=document.getElementById('editor-ep').value.trim().toLowerCase()||'-';
    try {
      const fen=editor.validate();
      cancelSearch(); game=new ChessGame(fen); editor=null;editorFrom=-1;
      editorPanel.classList.add('hidden');modeEl.value='pvp';
      resetImported(); statusEl.textContent='Posisi editor diterapkan; analisis perlu dimulai kembali';
    } catch(e) {document.getElementById('editor-error').textContent=e.message;}
  });

  modeEl.addEventListener('change', () => {
    document.getElementById('btn-new').click();
  });

  renderBoard();
  renderMoves();
  updateStatus();
  updateEvalBar(null);
  if (window.AndroidStockfish?.pageReady) AndroidStockfish.pageReady();
})();
