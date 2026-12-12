/*
 * boardview.js — a reusable interactive board for Puzzles and Learn.
 *   const bv = new BoardView(el, { onMove(m) {...} });
 *   bv.set(position, { lastMove: [from, to], flipped, interactive: color|null, animate: [from, to] })
 *   bv.arrows([[from, to, color]]); bv.marks({ sq: 'good'|'bad'|'hint' })
 * Squares are 0..63 with a8 = 0.
 */
(function (global) {
  'use strict';
  const ARROW = { green: 'rgba(110,200,60,.85)', red: 'rgba(225,55,40,.8)', blue: 'rgba(70,165,255,.85)', orange: 'rgba(255,170,0,.85)' };

  class BoardView {
    constructor(el, opts) {
      this.el = el;
      this.opts = opts || {};
      this.C = opts.C;
      el.classList.add('bv');
      el.innerHTML = '<div class="board"></div><svg class="arrows" viewBox="0 0 800 800"></svg><div class="promo hidden"></div>';
      this.board = el.querySelector('.board');
      this.svg = el.querySelector('.arrows');
      this.promo = el.querySelector('.promo');
      this.sqEls = [];
      for (let i = 0; i < 64; i++) { const d = document.createElement('div'); this.board.appendChild(d); this.sqEls.push(d); }
      this.pos = null; this.flipped = false; this.interactive = null; this.lastMove = null;
      this.sel = -1; this.targets = []; this._arrows = []; this._marks = {}; this.userArrows = []; this.userMarks = new Set();
      this._bind();
    }

    disp(s) { return this.flipped ? 63 - s : s; }
    sqAt(i) { return this.flipped ? 63 - i : i; }

    set(pos, o) {
      o = o || {};
      this.pos = pos;
      if (o.flipped != null) this.flipped = o.flipped;
      if ('interactive' in o) this.interactive = o.interactive;
      this.lastMove = o.lastMove || null;
      this.sel = -1; this.targets = []; this.userArrows = []; this.userMarks.clear();
      this.hidePromo();
      this.render();
      if (o.animate) this.animate(o.animate[0], o.animate[1], o.animMs);
    }
    arrows(list) { this._arrows = list || []; this.renderArrows(); }
    marks(m) { this._marks = m || {}; if (this.pos) this.renderClasses(); }
    sqClass(i) {
      const s = this.sqAt(i), r = s >> 3, f = s & 7;
      const checkSq = this.pos.inCheck() ? this.pos.kingSq[this.pos.turn] : -1;
      let cls = 'sq ' + (((r + f) & 1) ? 'dark' : 'light');
      if (this.lastMove && (this.lastMove[0] === s || this.lastMove[1] === s)) cls += ' hl';
      if (this.sel === s) cls += ' sel';
      if (this._marks[s]) cls += ' m-' + this._marks[s];
      if (this.userMarks.has(s)) cls += ' mark';
      if (s === checkSq) cls += ' check';
      return cls;
    }
    renderClasses() { for (let i = 0; i < 64; i++) this.sqEls[i].className = this.sqClass(i); }

    render() {
      this.board.dataset.me = this.pos && this.canMove() ? (this.interactive ? 'b' : 'w') : '';
      if (!this.pos) return;
      const pos = this.pos, C = this.C;
      for (let i = 0; i < 64; i++) {
        const s = this.sqAt(i), el = this.sqEls[i], r = s >> 3, f = s & 7;
        el.className = this.sqClass(i);
        let h = '';
        if (i % 8 === 0) h += `<span class="coord rank">${8 - r}</span>`;
        if (i >= 56) h += `<span class="coord file">${'abcdefgh'[f]}</span>`;
        const p = pos.board[s];
        if (p) h += `<div class="piece pc-${(p >> 3) ? 'b' : 'w'}${' PNBRQK'[p & 7]}"></div>`;
        if (this.targets.includes(s)) h += `<div class="dot${p ? ' cap' : ''}"></div>`;
        el.innerHTML = h;
      }
      this.renderArrows();
    }

    renderArrows() {
      const list = this._arrows.concat(this.userArrows.map(a => [a[0], a[1], 'orange']));
      this.svg.innerHTML = list.map(([a, b, c]) => `<path d="${this.path(a, b)}" fill="${ARROW[c] || c}"/>`).join('');
    }
    center(s) { const i = this.disp(s); return [(i & 7) * 100 + 50, (i >> 3) * 100 + 50]; }
    path(from, to) {
      const [x1, y1] = this.center(from), [x2, y2] = this.center(to);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len, px = -uy, py = ux, w = 9, hw = 22, hl = 34, st = 22;
      const sx = x1 + ux * st, sy = y1 + uy * st, bx = x2 - ux * hl, by = y2 - uy * hl;
      const pts = [[sx + px * w, sy + py * w], [bx + px * w, by + py * w], [bx + px * hw, by + py * hw], [x2, y2], [bx - px * hw, by - py * hw], [bx - px * w, by - py * w], [sx - px * w, sy - py * w]];
      return 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z';
    }

    animate(from, to, ms) {
      const a = this.sqEls[this.disp(from)], b = this.sqEls[this.disp(to)];
      const el = b.querySelector('.piece');
      if (!el) return;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      el.style.transition = 'none';
      el.style.transform = `translate(${ra.left - rb.left}px, ${ra.top - rb.top}px)`;
      el.style.zIndex = 6;
      el.getBoundingClientRect();
      el.style.transition = `transform ${ms || 200}ms ${ms > 250 ? 'ease-in-out' : 'ease-out'}`;
      el.style.transform = '';
    }

    sqFromPoint(x, y) {
      const r = this.board.getBoundingClientRect();
      const f = Math.floor((x - r.left) / r.width * 8), rr = Math.floor((y - r.top) / r.height * 8);
      if (f < 0 || f > 7 || rr < 0 || rr > 7) return -1;
      return this.sqAt(rr * 8 + f);
    }
    canMove() { return this.pos && this.interactive != null && this.pos.turn === this.interactive; }
    legalFrom(sq) { return this.pos.legalMoves().filter(m => this.C.mFrom(m) === sq); }
    select(sq) { this.sel = sq; this.targets = [...new Set(this.legalFrom(sq).map(this.C.mTo))]; this.render(); }
    deselect() { this.sel = -1; this.targets = []; this.render(); }

    tryMove(from, to, animate) {
      const C = this.C;
      const cands = this.legalFrom(from).filter(m => C.mTo(m) === to);
      if (!cands.length) return;
      if (cands.length > 1) { this.showPromo(to, cands); return; }
      this.deselect();
      if (this.opts.onMove) this.opts.onMove(cands[0], animate);
    }

    showPromo(to, cands) {
      const C = this.C, box = this.promo, col = this.disp(to) & 7, top = (this.disp(to) >> 3) === 0;
      box.innerHTML = '';
      for (const t of [C.Q, C.N, C.R, C.B]) {
        const b = document.createElement('button');
        b.innerHTML = `<div class="piece pc-${this.interactive ? 'b' : 'w'}${' PNBRQK'[t]}"></div>`;
        b.onclick = e => { e.stopPropagation(); this.hidePromo(); this.deselect(); const m = cands.find(x => C.mPromo(x) === t); if (m && this.opts.onMove) this.opts.onMove(m, false); };
        box.appendChild(b);
      }
      box.style.left = (col * 12.5) + '%';
      box.style.top = top ? '0' : 'auto';
      box.style.bottom = top ? 'auto' : '0';
      box.style.flexDirection = top ? 'column' : 'column-reverse';
      box.classList.remove('hidden');
    }
    hidePromo() { this.promo.classList.add('hidden'); }

    _bind() {
      this.board.addEventListener('contextmenu', e => e.preventDefault());
      this.board.addEventListener('pointerdown', e => {
        const sq = this.sqFromPoint(e.clientX, e.clientY);
        if (sq < 0 || !this.pos) return;
        if (e.button === 2) { this.rdrag = sq; return; }
        if (e.button !== 0) return;
        if (this.userArrows.length || this.userMarks.size) { this.userArrows = []; this.userMarks.clear(); this.render(); }
        if (!this.promo.classList.contains('hidden')) { this.hidePromo(); this.deselect(); return; }
        if (!this.canMove()) return;
        e.preventDefault();
        const p = this.pos.board[sq];
        if (this.sel >= 0 && this.targets.includes(sq)) { this.tryMove(this.sel, sq, true); return; }
        if (p && (p >> 3) === this.interactive) {
          const was = this.sel === sq;
          if (!was) this.select(sq);
          this.drag = { sq, x: e.clientX, y: e.clientY, ghost: null, was };
        } else this.deselect();
      });
      window.addEventListener('pointermove', e => {
        const d = this.drag;
        if (!d) return;
        if (!d.ghost) {
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
          const src = this.sqEls[this.disp(d.sq)].querySelector('.piece');
          if (!src) return;
          d.ghost = DragGhost.start(src, this.board.getBoundingClientRect().width / 8, e);
          src.classList.add('ghosted');
        }
        DragGhost.move(d.ghost, e.clientX, e.clientY);
      });
      // the phone took over the gesture (notification, system swipe...): drop the piece back
      window.addEventListener('pointercancel', () => {
        const d = this.drag;
        if (!d) return;
        this.drag = null;
        if (d.ghost) { DragGhost.end(d.ghost); this.render(); }
      });
      window.addEventListener('pointerup', e => {
        if (e.button === 2 && this.rdrag != null) {
          const to = this.sqFromPoint(e.clientX, e.clientY), from = this.rdrag;
          this.rdrag = null;
          if (to < 0) return;
          if (to === from) { if (this.userMarks.has(to)) this.userMarks.delete(to); else this.userMarks.add(to); }
          else {
            const i = this.userArrows.findIndex(a => a[0] === from && a[1] === to);
            if (i >= 0) this.userArrows.splice(i, 1); else this.userArrows.push([from, to]);
          }
          this.render();
          return;
        }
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

  // The piece that follows your mouse or finger while dragging. It is moved with a GPU transform (no relayout
  // or repaint per move). On touch screens it is lifted above the finger and enlarged so you can see it.
  const DragGhost = {
    start(src, size, e) {
      const touch = e.pointerType && e.pointerType !== 'mouse';
      const el = src.cloneNode(true);
      el.classList.add('dragging');
      el.style.width = el.style.height = size + 'px';
      document.body.appendChild(el);
      document.body.classList.toggle('touch-drag', !!touch);
      const g = { el, size, lift: touch ? size * 0.85 : 0, scale: touch ? 1.5 : 1.1 };
      DragGhost.move(g, e.clientX, e.clientY);
      return g;
    },
    move(g, x, y) { g.el.style.transform = `translate3d(${x - g.size / 2}px, ${y - g.size / 2 - g.lift}px, 0) scale(${g.scale})`; },
    end(g) { if (g) g.el.remove(); document.body.classList.remove('touch-drag'); },
  };
  global.DragGhost = DragGhost;

  global.BoardView = BoardView;
})(window);
