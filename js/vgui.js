/*
 * vgui.js — tiny widget kit for the Source-style interface:
 * draggable framed windows with tabs, checkboxes, dropdowns, sliders, list panels.
 */
(function (global) {
  'use strict';

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  }

  const UI = { click: () => {}, hover: () => {} }; // sound hooks, set by ui.js

  // ---------- frame (window) ----------
  // opts: { title, width, tabs:[{id,label,render(body)}], buttons:[{label, primary, onclick}], onclose, modal }
  function frame(opts) {
    const layer = h('div', { class: 'v-layer' + (opts.modal === false ? ' passive' : '') });
    const win = h('div', { class: 'v-frame' + (opts.cls ? ' ' + opts.cls : ''), style: { width: opts.width || '560px' } });
    const close = h('button', { class: 'v-x', title: 'Close', html: '<svg viewBox="0 0 10 10" width="9" height="9"><path d="M1 1L9 9M9 1L1 9" stroke="currentColor" stroke-width="1.6"/></svg>', onclick: () => api.close() });
    const titleBar = h('div', { class: 'v-title' }, h('span', {}, opts.title), close);
    win.append(titleBar);

    let body;
    let current = null;
    const tabBtns = [];
    if (opts.tabs) {
      const tabRow = h('div', { class: 'v-tabs' });
      opts.tabs.forEach(t => {
        const b = h('button', { class: 'v-tab', onclick: () => { UI.click(); show(t.id); } }, t.label);
        b.dataset.tab = t.id;
        tabBtns.push(b);
        tabRow.append(b);
      });
      win.append(tabRow);
    }
    body = h('div', { class: 'v-body' + (opts.tabs ? ' v-page' : '') });
    win.append(body);

    if (opts.buttons) {
      const row = h('div', { class: 'v-buttons' });
      opts.buttons.forEach(b => row.append(button(b.label, () => b.onclick(api), b.primary ? 'primary' : '')));
      win.append(row);
    }

    function show(id) {
      current = id;
      tabBtns.forEach(b => b.classList.toggle('on', b.dataset.tab === id));
      body.innerHTML = '';
      const t = opts.tabs.find(x => x.id === id);
      t.render(body);
    }

    // drag by title bar
    let drag = null;
    titleBar.addEventListener('pointerdown', e => {
      if (window.innerWidth < 700 || e.pointerType === 'touch') return;
      if (e.target === close) return;
      const r = win.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      win.style.position = 'fixed';
      win.style.margin = '0';
      win.style.left = r.left + 'px';
      win.style.top = r.top + 'px';
      titleBar.setPointerCapture(e.pointerId);
    });
    titleBar.addEventListener('pointermove', e => {
      if (!drag) return;
      const x = Math.max(0, Math.min(window.innerWidth - 80, e.clientX - drag.dx));
      const y = Math.max(0, Math.min(window.innerHeight - 40, e.clientY - drag.dy));
      win.style.left = x + 'px';
      win.style.top = y + 'px';
    });
    titleBar.addEventListener('pointerup', () => { drag = null; });

    layer.append(win);
    document.body.append(layer);

    const api = {
      el: win, body,
      close() { layer.remove(); if (opts.onclose) opts.onclose(); },
      refresh() { if (current) show(current); else if (opts.render) { body.innerHTML = ''; opts.render(body); } },
      tab: () => current,
      show,
    };
    if (opts.tabs) show(opts.startTab || opts.tabs[0].id);
    else if (opts.render) opts.render(body);
    return api;
  }

  // ---------- controls ----------
  function button(label, onclick, cls) {
    return h('button', { class: 'v-btn ' + (cls || ''), onclick: e => { UI.click(); onclick(e); }, onmouseenter: () => UI.hover() }, label);
  }

  function checkbox(label, checked, onchange, desc) {
    const input = h('input', { type: 'checkbox' });
    input.checked = !!checked;
    input.addEventListener('change', () => { UI.click(); onchange(input.checked); });
    return h('label', { class: 'v-check' }, input, h('span', { class: 'v-box' }), h('span', { class: 'v-check-text' }, label, desc ? h('small', {}, desc) : null));
  }

  function select(options, value, onchange) {
    const s = h('select', { class: 'v-select' });
    options.forEach(([v, l]) => {
      const o = h('option', { value: v }, l);
      if (v === value) o.selected = true;
      s.append(o);
    });
    s.addEventListener('change', () => { UI.click(); onchange(s.value); });
    return h('span', { class: 'v-combo' }, s);
  }

  function slider(min, max, step, value, oninput) {
    const s = h('input', { type: 'range', class: 'v-slider', min, max, step });
    s.value = value;
    s.addEventListener('input', () => oninput(+s.value));
    return s;
  }

  function row(label, control, desc) {
    return h('div', { class: 'v-row' }, h('div', { class: 'v-label' }, label), h('div', { class: 'v-ctrl' }, control, desc ? h('div', { class: 'v-desc' }, desc) : null));
  }

  function group(title, ...kids) {
    return h('fieldset', { class: 'v-group' }, h('legend', {}, title), ...kids);
  }

  // list panel: columns [{label, key, width}], rows [obj], selectedIndex, onselect(row, i)
  function listPanel(columns, rows, selected, onselect, opts) {
    const wrap = h('div', { class: 'v-list' + (opts && opts.cls ? ' ' + opts.cls : '') });
    const head = h('div', { class: 'v-list-head' });
    columns.forEach(c => head.append(h('span', { style: { width: c.width || 'auto', flex: c.width ? 'none' : '1' } }, c.label)));
    wrap.append(head);
    const scroller = h('div', { class: 'v-list-body' });
    rows.forEach((r, i) => {
      if (r.section) { scroller.append(h('div', { class: 'v-list-section' }, r.section)); return; }
      const line = h('div', { class: 'v-list-row' + (i === selected ? ' on' : ''), onclick: () => { UI.click(); onselect(r, i); } });
      columns.forEach(c => {
        const cell = h('span', { style: { width: c.width || 'auto', flex: c.width ? 'none' : '1' } });
        const v = c.render ? c.render(r) : r[c.key];
        if (v && v.nodeType) cell.append(v); else cell.innerHTML = v == null ? '' : v;
        line.append(cell);
      });
      scroller.append(line);
    });
    wrap.append(scroller);
    // show the selected row by scrolling this list only (never the window or page around it);
    // opts.noScroll keeps the list exactly where it is
    if (!(opts && opts.noScroll)) requestAnimationFrame(() => {
      const on = scroller.querySelector('.on');
      if (!on) return;
      const r = on.getBoundingClientRect(), sr = scroller.getBoundingClientRect();
      if (r.top < sr.top) scroller.scrollTop -= sr.top - r.top;
      else if (r.bottom > sr.bottom) scroller.scrollTop += r.bottom - sr.bottom;
    });
    return wrap;
  }

  // segmented radio buttons
  function radios(options, value, onchange, cls) {
    const wrap = h('div', { class: 'v-radios ' + (cls || '') });
    options.forEach(([v, l]) => {
      const b = h('button', { class: 'v-btn small' + (v === value ? ' on' : ''), onclick: () => { UI.click(); onchange(v); } });
      if (l && l.nodeType) b.append(l); else b.innerHTML = l;
      wrap.append(b);
    });
    return wrap;
  }

  global.VGUI = { h, frame, button, checkbox, select, slider, row, group, listPanel, radios, UI };
})(window);
