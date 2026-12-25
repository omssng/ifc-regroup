// Граф управления: какую проверку не запускают, пока не пройдена другая. Два вида: слои и таблица.
// Связи записаны в gates.js между проверками; для остальных положений ползунка они собираются отсюда же.
window.CONTROL = (() => {
  const W = window.GATES, GX = 110, SX = 14, GY = 12, PAD = 14, HEAD = 34;
  const TW = 180;                                          // в таблице карточки уже, чем на остальных графах (NW)
  const SRC = {"код":"так записано в чекере", "карточка":"так записано в карточке", "предложение":"предложение, в карточках ещё нет"};
  const frameOf = new Map(W.frames.flatMap(f => f.blocks.flatMap(b => b.rows.flat().map(n => [n, [f, b.name]]))));
  const placed = [...Object.keys(W.gates), ...frameOf.keys()];
  const rankOf = k => { const i = W.order.indexOf(k); return i < 0 ? 999 : i; };
  const sum = (l, f) => l.reduce((s, x) => s + f(x), 0), inside = us => nCheck(sum(us, u => u.checks.length));   // проверок внутри блоков
  // чего ждёт проверка: общее условие рамки, допуск или отдельная проверка
  const waits = n => [
    ...(frameOf.has(n) ? frameOf.get(n)[0].wait.map(a => ({a, main:true, text:"общее условие: " + frameOf.get(n)[0].when})) : []),
    ...(W.gates[n] || []).map(([a, src, why]) => ({a, main:true, text:`${why} (${SRC[src]})`})),
    ...W.extra.filter(x => x[1] === n).map(([a, , src, why]) => ({a, idea:src === "предложение", pair:`${a} → ${n}: `, text:`${why} (${SRC[src]})`})),
  ];

  /* ---------- блоки и связи на выбранном уровне ---------- */
  const cache = new Map();
  function model(L){
    if (cache.has(L)) return cache.get(L);
    const gs = groupsAt(L), home = new Map(D.reqs.map(r => [D.groups[r.lv[2]].name, r.lv[L]])), U = new Map();
    gs.forEach((q, k) => U.set(k, {k, q, name:D.groups[k].name, checks:[], in:new Map(), out:new Set(), inner:[]}));
    const known = placed.filter(n => home.has(n));
    known.forEach(n => { const u = U.get(home.get(n)); u.checks.push(n); if (W.gates[n]) u.gate = true; });
    const stage = k => D.stages.indexOf(U.get(k).q.st);
    known.forEach(n => waits(n).forEach(w => {
      const a = home.get(w.a), b = home.get(n), u = U.get(b); if (a === b || !a) return;
      // целая стадия не ждёт более позднюю: такое ожидание остаётся подписью про одну проверку
      if (L === 5 && !w.main && stage(a) > stage(b)) return u.inner.push([n, U.get(a).name]);
      if (!u.in.has(a)) u.in.set(a, {a, b, main:false, idea:true, via:[]});
      const e = u.in.get(a); e.main ||= !!w.main; e.idea &&= !!w.idea; const t = (L > 2 && w.pair || "") + w.text; if (!e.via.includes(t)) e.via.push(t);
      U.get(a).out.add(b);
    }));
    const all = [...U.values()], layer = u => { if (!u.d){ u.d = 1; u.d = 1 + Math.max(0, ...[...u.in.keys()].map(a => layer(U.get(a)))); } return u.d; };
    all.forEach(layer);
    const walk = (k, next) => { const seen = new Set(), q = [k]; while (q.length) for (const v of next(U.get(q.pop()))) if (!seen.has(v)){ seen.add(v); q.push(v); } return seen; };
    all.forEach(u => { u.up = walk(u.k, x => x.in.keys()); u.down = walk(u.k, x => x.out); u.rank = Math.min(...u.checks.map(rankOf), 999); });
    // условие, которое и так следует из другого, отдельной линией не показываем
    const lean = keys => keys.filter(a => !keys.some(b => b !== a && U.get(b).up.has(a)));
    all.forEach(u => { const keep = lean([...u.in.keys()]); u.in.forEach(e => e.implied = e.main && !keep.includes(e.a)); u.key = [...u.in.values()].filter(e => e.main && !e.implied).map(e => e.a).sort().join(); });
    const frames = W.frames.map(f => { const keys = lean([...new Set(f.wait.map(n => home.get(n)))]).sort(); return {f, key:keys.join(), keys, d:1 + Math.max(...keys.map(k => U.get(k).d))}; });
    all.forEach(u => u.frame = u.gate ? null : frames.filter(f => f.key === u.key && f.d === u.d).at(-1) || null);
    all.forEach(u => { const own = [...u.in.values()].filter(e => !e.main); u.gives = [...u.out].some(b => !U.get(b).in.get(u.k).main); u.needs = own.length > 0;
      const names = new Set(u.checks.map(n => frameOf.get(n)?.[1])); u.block = names.size === 1 ? [...names][0] : "Оба раздела"; });
    const lost = [["нет в gates.js", [...home.keys()].filter(n => !placed.includes(n))], ["нет в data.js", [...new Set([...placed, ...W.extra.flatMap(x => [x[0], x[1]])])].filter(n => !home.has(n))]]
      .filter(x => x[1].length).map(x => x[0] + ": " + x[1].join(", ")).join("; ");
    const m = {L, gs, U, all, frames, lost}; cache.set(L, m); return m;
  }

  /* ---------- общее для двух видов ---------- */
  const place = (e, x, y) => { e.style.left = x + "px"; e.style.top = y + "px"; };
  const bend = (x1, y1, x2, y2) => Math.abs(y1 - y2) < 1.5 ? `H${x2}` : `C${(x1+x2)/2},${y1} ${(x1+x2)/2},${y2} ${x2},${y2}`;
  const inner = u => [...new Set(u.inner.map(x => x[0]))].map(n => `<div class="far">внутри «${esc(n)}» ждёт: ${[...new Set(u.inner.filter(x => x[0] === n).map(x => esc(x[1])))].join(", ")}</div>`).join("");
  function cards(w, m, L, tail){
    w.innerHTML = m.all.map(u => nodeHtml(u.k, u.q, L, "ctl" + (u.gate ? " gate" : ""), tail(u) + inner(u))).join("");
    m.all.forEach(u => { u.el = [...w.children].find(e => e.dataset.k === u.k); u.h = u.el.offsetHeight; });
  }
  // линии лежат над рамками и под карточками. lines: [связь, путь, скрытая ли, рамка]; скрытые видны при наведении на карточку или с галочкой в подвале
  function finish(w, m, W1, H1, lines){
    const mk = (id, c, s) => `<marker id="${id}" viewBox="0 -4 8 8" refX="7" markerUnits="userSpaceOnUse" markerWidth="${s}" markerHeight="${s}" orient="auto"><path d="M0,-4L8,0L0,4Z" fill="${c}"/></marker>`;
    w.querySelector(".node").insertAdjacentHTML("beforebegin", `<svg width="${W1}" height="${H1}"><defs>${mk("c-main","var(--c-main)",14)}${mk("c-more","var(--c-more)",10)}</defs>${lines.map(([e, d, far, f], i) => {
      const cls = `${e.main ? " main" : " more"}${e.idea ? " idea" : ""}${far ? " far" : ""}`, tip = `${m.U.get(e.a).name} → ${f ? `группа «${f.name}»` : m.U.get(e.b).name}\n${f ? "общее условие: " + f.when : e.via.slice(0, 4).join("\n") + (e.via.length > 4 ? `\nи ещё ${e.via.length - 4}` : "")}`;
      return `<path class="e c${cls}" data-i="${i}" d="${d}" marker-end="url(#c-${e.main ? "main" : "more"})"/><path class="hit${far ? " far" : ""}" data-i="${i}" d="${d}" data-tip="${esc(tip)}"/>`; }).join("")}</svg>`);
    if (m.lost) w.insertAdjacentHTML("beforeend", `<div class="lost" style="left:0;top:${H1 + 12}px">Порядок запуска не совпадает с данными. ${esc(m.lost)}</div>`);
    const focus = k => {
      const u = k && m.U.get(k), up = new Set(u ? [k, ...u.up] : []), down = new Set(u ? [k, ...u.down] : []), of = (s, f) => m.all.some(x => x.frame?.f === f && s.has(x.k));
      w.classList.toggle("focus", !!u); w.classList.remove("rfocus");
      w.querySelectorAll(".node").forEach(n => n.classList.toggle("hi", up.has(n.dataset.k) || down.has(n.dataset.k)));
      w.querySelectorAll(".e,.hit").forEach(p => { const [e, , , f] = lines[+p.dataset.i];
        p.classList.toggle("hi", !!u && (f ? down.has(e.a) || (up.has(e.a) && of(up, f)) : (up.has(e.a) && up.has(e.b)) || (down.has(e.a) && down.has(e.b)))); });
    };
    G = {g:{edges:[]}, gs:m.gs, best:{W:W1, H:H1}, ctl:{focus, panel:k => panel(m, k)}};
    fit(); select(null);
  }
  function panel(m, k){
    const u = m.U.get(k), dep = (name, l) => l.length ? `<details class="fold"><summary>${name}: ${l.length}</summary>${l.map(([n, t]) => `<div class="dep">${esc(n)}${t ? `<small>${esc(t)}</small>` : ""}</div>`).join("")}</details>` : `<div class="nofold">${name}: нет</div>`;
    const note = u.checks.length === 1 && W.notes[u.checks[0]];
    return {note:note ? `<div class="why">${esc(note)}</div>` : "",
      deps:dep("Ждёт", [...u.in.values()].sort((a, b) => m.U.get(a.a).d - m.U.get(b.a).d).map(e => [m.U.get(e.a).name, e.via.join("; ")])) + dep("Без неё не запустятся", [...u.down].map(x => m.U.get(x)).sort((a, b) => a.d - b.d || a.rank - b.rank).map(x => [x.name, ""]))};
  }

  /* ---------- слои ---------- */
  // карточки рамки по колонкам: кого ждут другие, стоит справа; кто сам ждёт отдельную проверку, слева внизу. Так линии не идут под карточками
  function split(us, c){
    const by = (a, b) => a.rank - b.rank, src = us.filter(u => u.gives).sort(by), tgt = us.filter(u => u.needs && !u.gives), rest = us.filter(u => !u.gives && !u.needs);
    if (c === 1) return [[...src, ...rest, ...tgt]];
    const col = Array.from({length:c}, () => []), h = Array(c).fill(0), tall = l => sum(l, u => u.h + GY);
    col[c-1] = src; h[c-1] = tall(src); h[0] += tall(tgt);
    rest.forEach(u => { const i = h.indexOf(Math.min(...h)); col[i].push(u); h[i] += u.h + GY; });
    col[0].push(...tgt); return col.filter(l => l.length);
  }
  function boxLayout(us, c){
    const names = [...new Set(us.map(u => u.block))].sort((a, b) => rankOf(a) - rankOf(b)), pos = [], heads = [];
    let y = HEAD;
    names.forEach((name, i) => {
      if (i) y += 8; if (name){ heads.push([name, y]); y += 20; }
      const col = split(us.filter(u => u.block === name), c); let tall = 0;
      col.forEach((l, x) => { let t = 0; l.forEach(u => { pos.push([u, PAD + x * (NW + SX), y + t]); t += u.h + GY; }); tall = Math.max(tall, t); });
      y += tall;
    });
    return {w:PAD * 2 + Math.max(...pos.map(p => p[1])) - PAD + NW, h:y - GY + PAD, pos, heads};
  }
  // высота: каждый блок тянется к тем, с кем связан, порядок в колонке сохраняется
  function settle(cols){
    cols.forEach(c => { let y = 0; c.forEach((it, i) => { y += c.gap[i]; it.y = y; y += it.h; }); });
    for (let t = 0; t < 40; t++) (t % 2 ? [...cols].reverse() : cols).forEach(c => {
      let off = 0; const runs = [];
      c.forEach((it, i) => { off += c.gap[i]; it.off = off; off += it.h;
        runs.push({s:(it.ends.length ? sum(it.ends, ([rel, o, r]) => o.y + r - rel) / it.ends.length : it.y) - it.off, n:1, l:[it]});
        while (runs.length > 1 && runs.at(-2).s / runs.at(-2).n > runs.at(-1).s / runs.at(-1).n){ const r = runs.pop(), q = runs.at(-1); q.s += r.s; q.n += r.n; q.l.push(...r.l); }
      });
      runs.forEach(r => r.l.forEach(it => it.y = r.s / r.n + it.off));
    });
    const all = cols.flat(), top = Math.min(...all.map(i => i.y)); all.forEach(i => i.y += TOP - top);
    return Math.max(...all.map(i => i.y + i.h));
  }
  function layers(w, m, L, room){
    const deep = (u, e) => u.d - m.U.get(e.a).d > 1;
    cards(w, m, L, u => { const l = [...u.in.values()].filter(e => !e.main && deep(u, e)); return l.length ? `<div class="far">ещё ждёт: ${l.map(e => esc(m.U.get(e.a).name)).join(", ")}</div>` : ""; });
    const last = Math.max(...m.all.map(u => u.d));
    const build = cap => {
      const cols = Array.from({length:last}, () => []), home = new Map();
      m.frames.forEach(fr => { const us = m.all.filter(u => u.frame === fr); if (!us.length) return;
        let c = 1, lay = boxLayout(us, 1); while (lay.h > cap && c < Math.min(8, us.length)) lay = boxLayout(us, ++c);
        const it = {fr, h:lay.h, w:lay.w, lay, ends:[], rank:rankOf(fr.f.id)}; cols[fr.d-1].push(it); lay.pos.forEach(([u, x, y]) => home.set(u.k, {it, x, y})); });
      m.all.filter(u => !u.frame).forEach(u => { const it = {u, h:u.h, w:NW, ends:[], rank:u.rank}; cols[u.d-1].push(it); home.set(u.k, {it, x:0, y:0}); });
      cols.forEach(c => { c.sort((a, b) => a.rank - b.rank); c.w = Math.max(...c.map(i => i.w)); c.gap = c.map((it, i) => !i ? 0 : it.fr || c[i-1].fr || it.u.gate || c[i-1].u.gate ? 40 : 18); });
      const tie = (a, ra, b, rb) => { a.ends.push([ra, b, rb]); b.ends.push([rb, a, ra]); }, mid = k => { const p = home.get(k); return p.y + m.U.get(k).h / 2; };
      cols.flat().filter(i => i.fr).forEach(i => i.fr.keys.forEach(k => tie(home.get(k).it, mid(k), i, i.h / 2)));
      m.all.forEach(u => u.in.forEach(e => { if (!(e.main && (u.frame || e.implied)) && !deep(u, e)) tie(home.get(e.a).it, mid(e.a), home.get(u.k).it, mid(u.k)); }));
      const H1 = settle(cols); let x = 0; cols.forEach(c => { c.x = x; c.forEach(i => i.x = x); x += c.w + GX; });
      return {cols, home, W:x - GX, H:H1, k:Math.min(room.w / (x - GX), room.h / H1)};
    };
    let best = null;
    for (let cap = 160; cap < 9000; cap *= 1.15){ const b = build(cap); if (!best || b.k > best.k) best = b; if (b.cols.flat().every(i => !i.lay || i.h <= cap && i.w < NW * 2)) break; }
    const {cols, home} = best, R = k => { const p = home.get(k), u = m.U.get(k), x = p.it.x + p.x, y = p.it.y + p.y; return {l:x, r:x + NW, y:y + u.h / 2, edge:cols[u.d-1].x + cols[u.d-1].w}; };
    m.all.forEach(u => { const p = home.get(u.k); place(u.el, p.it.x + p.x, p.it.y + p.y); });
    const boxes = cols.flat().filter(i => i.fr);
    w.insertAdjacentHTML("afterbegin", boxes.map(i => `<section class="cbox" style="left:${i.x}px;top:${i.y}px;width:${i.w}px;height:${i.h}px"><h2>${esc(i.fr.f.name)}<small>${inside(i.lay.pos.map(p => p[0]))}</small></h2>${i.lay.heads.map(([t, y]) => `<h3 style="top:${y}px">${esc(t)}</h3>`).join("")}</section>`).join(""));
    cols.forEach((c, d) => w.insertAdjacentHTML("beforeend", `<div class="ch" style="left:${c.x}px">Слой ${d+1} · ${inside(m.all.filter(u => u.d === d + 1))}</div>`));
    // через чужой слой линия идёт в просвет между блоками
    const path = (a, to, x2, into) => {
      let d = `M${a.r},${a.y}H${a.edge}`, px = a.edge, py = a.y;
      for (let c = m.U.get(a.k).d; c < to - 1; c++){
        const col = cols[c], gaps = [col[0].y - 16, ...col.slice(1).map((it, j) => (col[j].y + col[j].h + it.y) / 2), col.at(-1).y + col.at(-1).h + 16], y = gaps.reduce((p, g) => Math.abs(g - py) < Math.abs(p - py) ? g : p);
        d += bend(px, py, col.x, y) + `H${col.x + col.w}`; px = col.x + col.w; py = y;
      }
      return d + bend(px, py, x2 - 2, into(py));
    };
    const lines = [];
    boxes.forEach(i => i.fr.keys.forEach(k => lines.push([{a:k, main:true, via:[]}, path({...R(k), k}, i.fr.d, i.x, y => Math.min(i.y + i.h - 24, Math.max(i.y + 24, y))), false, i.fr.f])));
    m.all.forEach(u => u.in.forEach(e => { if (e.main && (u.frame || e.implied)) return; const a = R(e.a), b = R(u.k);
      lines.push(!e.main && deep(u, e) ? [e, `M${a.r},${a.y}${bend(a.r, a.y, b.l - 2, b.y)}`, true] : [e, path({...a, k:e.a}, u.d, b.l, () => b.y), false]); }));
    finish(w, m, best.W, best.H, lines);
  }

  /* ---------- таблица: строка на стадию, столбец на шаг ---------- */
  function table(w, m, L, room){
    const show = u => [...u.in.values()].filter(e => !e.main || (!u.frame && !e.implied));
    w.style.setProperty("--nw", TW + "px");
    cards(w, m, L, u => { const l = show(u); return l.length ? `<div class="far">ждёт: ${l.map(e => esc(m.U.get(e.a).name)).join(", ")}</div>` : ""; });
    const n = Math.max(...m.all.map(u => u.d)), LEFT = 132, TH = 50, first = u => u.gate ? 0 : u.gives ? 1 : u.needs ? 2 : 3;
    const cell = D.stages.map(s => Array.from({length:n}, (_, d) => m.all.filter(u => u.q.st === s && u.d === d + 1).sort((a, b) => first(a) - first(b) || a.rank - b.rank)));
    const pack = (us, c) => { const h = Array(c).fill(0), pos = us.map(u => { const i = h.indexOf(Math.min(...h)), y = h[i]; h[i] += u.h + GY; return [u, i * (TW + SX), y]; }); return {pos, h:Math.max(0, ...h) - (us.length ? GY : 0)}; };
    const most = Array.from({length:n}, (_, d) => Math.min(6, Math.max(1, ...cell.map(r => r[d].length)))), tall = cell.map(r => r.map((us, d) => Array.from({length:most[d]}, (_, c) => pack(us, c + 1).h)));
    // сколько карточек ставить в ряд на каждом шаге: перебираем и берём вариант, при котором таблица выходит крупнее
    let best = {k:0}; const cs = Array(n).fill(1);
    const wide = c => c * TW + (c - 1) * SX + PAD * 2, high = r => Math.max(...cs.map((c, d) => tall[r][d][c-1])) + PAD * 2;
    (function go(d){ if (d < n){ for (cs[d] = 1; cs[d] <= most[d]; cs[d]++) go(d + 1); cs[d] = 1; return; }
      const W1 = LEFT + sum(cs, wide), H1 = TH + sum(D.stages.map((_, r) => r), high), k = Math.min(room.w / W1, room.h / H1); if (k > best.k + 1e-6) best = {k, W:W1, H:H1, cs:[...cs]}; })(0);
    best.cs.forEach((c, d) => cs[d] = c);
    let x = LEFT, html = `<div class="tb" style="width:${best.W}px;height:${best.H}px"></div>`; const xs = cs.map(c => { const v = x; x += wide(c); return v; });
    const step = d => d === 1 ? "запускается первым" : m.frames.filter(f => f.d === d && m.all.some(u => u.frame === f)).map(f => f.f.step).join(", ") || (m.all.some(u => u.d === d && u.key && !u.needs) ? "контейнер открыт" : "пройдены нужные проверки");
    xs.forEach((v, d) => html += `<i class="tv" style="left:${v}px;height:${best.H}px"></i><div class="th" style="left:${v + PAD}px">Шаг ${d+1}<small>${step(d + 1)}</small></div>`);
    let y = TH;
    D.stages.forEach((s, r) => { const l = cell[r].flat();
      html += `<i class="tr" style="top:${y}px;width:${best.W}px"></i><div class="rh" style="top:${y + PAD}px;--c:${color(s)}">${esc(D.groups[s]?.name || s)}<small>${inside(l)}</small></div>`;
      cell[r].forEach((us, d) => pack(us, cs[d]).pos.forEach(([u, cx, cy]) => { u.x = xs[d] + PAD + cx; u.y = y + PAD + cy; place(u.el, u.x, u.y); }));
      y += high(r); });
    w.insertAdjacentHTML("afterbegin", html);
    const lines = []; m.all.forEach(u => u.in.forEach(e => { if (e.main && (u.frame || e.implied)) return; const a = m.U.get(e.a);
      lines.push([e, `M${a.x + TW},${a.y + a.h / 2}${bend(a.x + TW, a.y + a.h / 2, u.x - 2, u.y + u.h / 2)}`, true]); }));
    finish(w, m, best.W, best.H, lines);
  }
  return {draw(L, kind, room){ const m = model(Math.max(2, L)); (kind === "table" ? table : layers)($("world"), m, L, room); }, model};
})();
