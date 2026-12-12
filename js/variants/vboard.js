/*
 * vboard.js — board component for chess variants (any width x height, drops, duck).
 * Separate from the regular chess board; it only shares the CSS look (square colours, piece images).
 *   const vb = new VBoard(el, { VC, onMove(m, animate) })
 *   vb.set(pos, { flipped, interactive: color|null, lastMove: [from, to], hill, goal, duckPick: fn(sq)|null })
 *   vb.selectDrop(type)   // choose a piece from the pocket, then tap a square
 */
(function (global) {
  'use strict';

  // the duck, drawn in the same outlined style as the pieces
  const DUCK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset=".6" stop-color="#ffc629"/><stop offset="1" stop-color="#e89a10"/></linearGradient></defs>
<g stroke="#4a3000" stroke-width="5" stroke-linejoin="round" fill="#4a3000">
<path d="M18 62c0 16 14 24 34 24s32-8 32-26c-8 4-17 4-24 0 5-5 7-11 7-18a16 16 0 0 0-32 0c0 7 2 12 6 16-8 4-15 5-23 4z"/></g>
<path d="M18 62c0 16 14 24 34 24s32-8 32-26c-8 4-17 4-24 0 5-5 7-11 7-18a16 16 0 0 0-32 0c0 7 2 12 6 16-8 4-15 5-23 4z" fill="url(#d)"/>
<path d="M30 72c8 6 22 7 34 2" fill="none" stroke="#c98200" stroke-width="3" stroke-linecap="round"/>
<path d="M66 37l14-4c3-1 4 3 1 5l-14 6z" fill="#ff8a1c" stroke="#4a3000" stroke-width="3" stroke-linejoin="round"/>
<circle cx="56" cy="36" r="4" fill="#1c1c1c"/><circle cx="57.4" cy="34.6" r="1.3" fill="#fff"/></svg>`;
  const DUCK_URI = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(DUCK_SVG);
  (function addDuckCss() {
    const st = document.createElement('style');
    st.textContent = `.pc-duck{background-image:url("${DUCK_URI}")}`;
    document.head.appendChild(st);
  })();

  const TYPE_LETTER = ' PNBRQK';

  class VBoard {
    constructor(el, opts) {
      this.el = el;
      this.opts = opts;
      this.VC = opts.VC;
      el.classList.add('vb');
      el.innerHTML = '<div class="vboard"></div><div class="promo hidden"></div>';
      this.grid = el.querySelector('.vboard');
      this.promo = el.querySelector('.promo');
      this.W = 0; this.H = 0;
      this.pos = null; this.flipped = false; this.interactive = null;
      this.sel = -1; this.dropType = 0; this.targets = []; this.legal = [];
      this.duckPick = null; this.marks = {};
      this._bind();
    }

    build(W, H) {
      if (W === this.W && H === this.H) return;
      this.W = W; this.H = H;
      this.grid.style.gridTemplateColumns = `repeat(${W}, 1fr)`;
      this.grid.style.gridTemplateRows = `repeat(${H}, 1fr)`;
      const M = Math.max(W, H);
      this.el.style.width = `calc(var(--size) * ${W / M})`;
      this.el.style.height = `calc(var(--size) * ${H / M})`;
      this.grid.innerHTML = '';
      this.sqEls = [];
      for (let i = 0; i < W * H; i++) { const d = document.createElement('div'); this.grid.appendChild(d); this.sqEls.push(d); }
    }

    // display index <-> square
    sqAt(i) {
      const row = Math.floor(i / this.W), col = i % this.W;
      return this.flipped ? row * this.W + (this.W - 1 - col) : (this.H - 1 - row) * this.W + col;
    }
    disp(s) {
      const r = Math.floor(s / this.W), f = s % this.W;
      return this.flipped ? r * this.W + (this.W - 1 - f) : (this.H - 1 - r) * this.W + f;
    }

    set(pos, o) {
      o = o || {};
      this.pos = pos;
      this.build(pos.W, pos.H);
      if (o.flipped != null) this.flipped = o.flipped;
      this.interactive = 'interactive' in o ? o.interactive : this.interactive;
      this.lastMove = o.lastMove || null;
      this.hill = !!o.hill; this.goal = !!o.goal;
      this.duckPick = o.duckPick || null;
      this.marks = o.marks || {};
      this.legal = this.canMove() ? pos.legalMoves() : [];
      this.sel = -1; this.dropType = 0; this.targets = this.duckPick ? pos.duckSquares() : [];
      this.hidePromo();
      this.render();
      if (o.animate) this.animate(o.animate[0], o.animate[1]);
      if (o.boom && o.boom.length) this.explode(o.boom);
      if (this.opts.onSelect) this.opts.onSelect(0);
    }

    canMove() { return this.pos && this.interactive != null && this.pos.turn === this.interactive; }

    render() {
      if (this.grid) this.grid.dataset.me = this.pos && this.canMove && this.canMove() ? (this.interactive ? 'b' : 'w') : '';
      const pos = this.pos, VC = this.VC;
      if (!pos) return;
      if (global.VPieces) VPieces.apply(global.Settings && Settings.get('pieces'));
      const checked = pos.v.noCheck ? [] : pos.checkedRoyals(pos.turn);
      const id = pos.v.id, W = this.W;
      const altars = pos.v.altar ? pos.v.altar.map(a => pos.sqIndex(a)) : [];
      for (let i = 0; i < this.sqEls.length; i++) {
        const s = this.sqAt(i), el = this.sqEls[i];
        const r = Math.floor(s / this.W), f = s % this.W;
        let cls = 'sq ' + (((r + f) & 1) ? 'light' : 'dark');
        if (this.lastMove && (this.lastMove[0] === s || this.lastMove[1] === s)) cls += ' hl';
        if (this.sel === s) cls += ' sel';
        if (checked.includes(s)) cls += ' check';
        if (id === 'chak' && r === (this.H - 1) / 2) cls += ' river';
        if (altars.includes(s)) cls += ' altar';
        if (id === 'chennis' && (f === 0 || f === W - 1)) cls += ' side';
        if (this.hill && pos.onHill(s)) cls += ' hill';
        if (this.goal && r === this.H - 1) cls += ' goal';
        if (this.marks[s]) cls += ' m-' + this.marks[s];
        el.className = cls;
        let h = '';
        if (i % this.W === 0) h += `<span class="coord rank">${r + 1}</span>`;
        if (i >= this.W * (this.H - 1)) h += `<span class="coord file">${'abcdefghijkl'[f]}</span>`;
        const p = pos.board[s];
        if (p) h += `<div class="${this.pieceClass(p)}"></div>`;
        if (this.targets.includes(s)) h += `<div class="dot${p ? ' cap' : ''}${this.duckPick ? ' duck' : ''}"></div>`;
        el.innerHTML = h;
      }
    }

    pieceClass(p) {
      const VC = this.VC;
      if (VC.pType(p) === VC.DUCK) return 'piece pc-duck';
      if (global.VPieces) return VPieces.classFor(VC, this.pos.v, p);
      return `piece pc-${VC.pColor(p) ? 'b' : 'w'}${TYPE_LETTER[VC.pType(p)] || 'P'}`;
    }

    animate(from, to) {
      if (from == null || from < 0 || from >= this.W * this.H) return;
      const a = this.sqEls[this.disp(from)], b = this.sqEls[this.disp(to)];
      const el = b && b.querySelector('.piece');
      if (!el || !a) return;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      el.style.transition = 'none';
      el.style.transform = `translate(${ra.left - rb.left}px, ${ra.top - rb.top}px)`;
      el.style.zIndex = 6;
      el.getBoundingClientRect();
      el.style.transition = 'transform 200ms ease-out';
      el.style.transform = '';
    }

    explode(squares) {
      squares.forEach(s => {
        const el = this.sqEls[this.disp(s)];
        if (!el) return;
        const b = document.createElement('div');
        b.className = 'boom';
        el.appendChild(b);
        setTimeout(() => b.remove(), 650);
      });
    }

    sqFromPoint(x, y) {
      const r = this.grid.getBoundingClientRect();
      const col = Math.floor((x - r.left) / r.width * this.W), row = Math.floor((y - r.top) / r.height * this.H);
      if (col < 0 || col >= this.W || row < 0 || row >= this.H) return -1;
      return this.sqAt(row * this.W + col);
    }

    movesFrom(sq) { const VC = this.VC; return this.legal.filter(m => !(VC.mFlags(m) & VC.F_DROP) && VC.mFrom(m) === sq); }
    handTypeOf(m) {
      const VC = this.VC, v = this.pos.v, t = VC.mType(m);
      return (VC.mFlags(m) & VC.F_PROMO) && v.demote && v.demote[t] ? v.demote[t] : t;
    }
    dropsOf(t) { const VC = this.VC; return this.legal.filter(m => (VC.mFlags(m) & VC.F_DROP) && this.handTypeOf(m) === t); }
    // castling is entered by moving the king onto its rook, or two squares towards it
    castleTarget(m) {
      const VC = this.VC, pos = this.pos;
      if (!(VC.mFlags(m) & VC.F_CASTLE)) return [VC.mTo(m)];
      const rank = Math.floor(VC.mFrom(m) / pos.W), kingSide = VC.mTo(m) % pos.W > VC.mFrom(m) % pos.W;
      const cfg = pos.v.castle || {};
      const kTo = rank * pos.W + (cfg.kingTo ? cfg.kingTo[kingSide ? 0 : 1] : (kingSide ? pos.W - 2 : 2));
      // tapping the king's landing square castles only when it is at least two squares away
      return Math.abs(kTo - VC.mFrom(m)) >= 2 && kTo !== VC.mTo(m) ? [VC.mTo(m), kTo] : [VC.mTo(m)];
    }

    select(sq) {
      this.sel = sq; this.dropType = 0;
      this.targets = [...new Set(this.movesFrom(sq).flatMap(m => this.castleTarget(m)))];
      this.render();
      if (this.opts.onSelect) this.opts.onSelect(0);
    }
    selectDrop(t) {
      if (!this.canMove() || this.duckPick) return;
      if (this.dropType === t) { this.deselect(); return; }
      this.sel = -1; this.dropType = t;
      this.targets = this.dropsOf(t).map(m => this.VC.mTo(m));
      this.render();
      if (this.opts.onSelect) this.opts.onSelect(t);
    }
    deselect() { this.sel = -1; this.dropType = 0; this.targets = this.duckPick ? this.pos.duckSquares() : []; this.render(); if (this.opts.onSelect) this.opts.onSelect(0); }

    tryMove(from, to, animate) {
      const VC = this.VC;
      let cands;
      if (this.dropType) cands = this.dropsOf(this.dropType).filter(m => VC.mTo(m) === to);
      else cands = this.movesFrom(from).filter(m => this.castleTarget(m).includes(to));
      if (!cands.length) return;
      if (cands.length > 1) { this.showPromo(to, cands); return; }
      const m = cands[0];
      this.sel = -1; this.dropType = 0; this.targets = [];
      if (this.opts.onMove) this.opts.onMove(m, animate);
    }

    // what a candidate move leaves on the board, for the chooser
    optionView(m) {
      const VC = this.VC, pos = this.pos, fl = VC.mFlags(m), us = pos.turn;
      let code, label = '';
      if (fl & VC.F_DROP) { code = VC.piece(VC.mType(m), us, fl & VC.F_PROMO); label = ''; }
      else if ((fl & VC.F_PROMO) && !(fl & VC.F_CASTLE)) {
        const before = pos.board[VC.mFrom(m)];
        code = VC.piece(VC.mType(m), us, pos.v.flipIds ? !(before & VC.PROM) : true);
        label = pos.v.pmap ? 'promote' : '';
      } else {
        code = pos.board[VC.mFrom(m)];
        if (pos.v.pmap && !(fl & VC.F_GATE)) label = 'keep';
      }
      let gate = '';
      if (fl & VC.F_GATE) {
        gate = `<div class="gate ${this.pieceClass(VC.piece(VC.mExtra(m), us))}"></div>`;
        label = (fl & VC.F_CASTLE) ? ((fl & VC.F_PROMO) ? 'on rook sq.' : 'on king sq.') : 'gate in';
      } else if (pos.v.gateIds && !(fl & VC.F_DROP)) label = label || 'no gate';
      return { code, label, gate };
    }

    showPromo(to, cands) {
      const VC = this.VC, box = this.promo, col = this.disp(to) % this.W, top = Math.floor(this.disp(to) / this.W) < this.H / 2;
      box.innerHTML = '';
      for (const m of cands) {
        const b = document.createElement('button');
        const o = this.optionView(m);
        b.innerHTML = `<div class="${this.pieceClass(o.code)}"></div>${o.gate}${o.label ? `<span class="plabel">${o.label}</span>` : ''}`;
        b.onclick = e => { e.stopPropagation(); this.hidePromo(); this.sel = -1; this.targets = []; if (this.opts.onMove) this.opts.onMove(m, false); };
        box.appendChild(b);
      }
      box.style.width = (100 / this.W) + '%';
      box.style.left = (Math.min(col, this.W - 1) * 100 / this.W) + '%';
      box.style.top = top ? '0' : 'auto';
      box.style.bottom = top ? 'auto' : '0';
      box.style.flexDirection = top ? 'column' : 'column-reverse';
      box.querySelectorAll('button').forEach(b => { b.style.width = '100%'; b.style.height = 'auto'; b.style.aspectRatio = '1'; });
      box.classList.remove('hidden');
    }
    hidePromo() { this.promo.classList.add('hidden'); }

    _bind() {
      this.grid.addEventListener('contextmenu', e => e.preventDefault());
      this.grid.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !this.pos) return;
        const sq = this.sqFromPoint(e.clientX, e.clientY);
        if (sq < 0) return;
        if (!this.promo.classList.contains('hidden')) { this.hidePromo(); this.deselect(); return; }
        if (this.duckPick) {
          if (this.targets.includes(sq)) { const fn = this.duckPick; this.duckPick = null; this.targets = []; fn(sq); }
          return;
        }
        if (!this.canMove()) return;
        e.preventDefault();
        if ((this.sel >= 0 || this.dropType) && this.targets.includes(sq)) { this.tryMove(this.sel, sq, true); return; }
        const p = this.pos.board[sq];
        const VC = this.VC;
        if (p && VC.pType(p) !== VC.DUCK && VC.pColor(p) === this.interactive && this.movesFrom(sq).length) {
          const was = this.sel === sq;
          if (!was) this.select(sq);
          this.drag = { sq, x: e.clientX, y: e.clientY, ghost: null, was };
        } else this.deselect();
      });
      window.addEventListener('pointermove', e => {
        const d = this.drag;
        if (!d) return;
        if (!d.ghost) {
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
          const src = this.sqEls[this.disp(d.sq)].querySelector('.piece');
          if (!src) return;
          d.ghost = DragGhost.start(src, this.grid.getBoundingClientRect().width / this.W, e);
          src.classList.add('ghosted');
        }
        DragGhost.move(d.ghost, e.clientX, e.clientY);
      });
      window.addEventListener('pointercancel', () => {
        const d = this.drag;
        if (!d) return;
        this.drag = null;
        if (d.ghost) { DragGhost.end(d.ghost); this.render(); }
      });
      window.addEventListener('pointerup', e => {
        const d = this.drag;
        if (!d) return;
        this.drag = null;
        if (d.ghost) {
          DragGhost.end(d.ghost);
          const to = this.sqFromPoint(e.clientX, e.clientY);
          if (to >= 0 && to !== d.sq && this.targets.includes(to)) this.tryMove(d.sq, to, false);
          else this.render();
        } else if (d.was) this.deselect();
      });
    }
  }

  global.VBoard = VBoard;
  global.VBoard.DUCK_URI = DUCK_URI;
})(window);
