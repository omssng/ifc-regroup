// Поиск в шапке: только по открытому модулю, в любом его виде. Щелчок по находке показывает её в том виде, который сейчас на экране.
(() => {
  const header = document.querySelector("header"), body = document.body;
  const LIMIT = 40;
  const clean = s => String(s).toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
  const words = q => clean(q).split(" ").filter(Boolean);
  const all = (text, ws) => { const t = clean(text); return ws.every(w => t.includes(w)); };

  const css = document.createElement("style");
  css.textContent = `
  #find{position:absolute;left:36px;top:50%;transform:translateY(-50%);z-index:6}
  /* пока мышь не над шапкой, на месте поиска стоит подпись открытого раздела */
  #find{opacity:0;transition:opacity .18s}
  header:hover #find,#find:focus-within,#find.used{opacity:1}
  #mtitle{position:absolute;left:36px;top:50%;transform:translateY(-50%);line-height:1.35;white-space:nowrap;pointer-events:none;transition:opacity .18s}
  #mtitle b{display:block;font-size:14px;color:var(--mc)}
  #mtitle div{font-size:12px;color:var(--muted)}
  header:hover #mtitle,header:has(#find:focus-within) #mtitle,header:has(#find.used) #mtitle{opacity:0}
  #mtitle.short div{display:none}
  #mtitle.out,body.gmode #mtitle,body.tmode>header #ttitle{display:none}
  body.tmode>header:hover #mtitle,body[data-mod=other]>header:hover #mtitle{opacity:1}
  @media (hover:none){#find{opacity:1}body:not(.tmode):not([data-mod=other]) #mtitle{display:none}}
  #find.out:focus-within{left:8px!important}   /* вытесненный поиск по клавише «/» выезжает обратно поверх центра */
  body[data-mod=other] #find{display:none}
  #findBox{display:flex;align-items:center;gap:6px;width:160px;height:29px;padding:0 8px;border:1px solid #cfd3dc;border-radius:8px;background:#fff;color:var(--muted);transition:width .15s;cursor:text}
  #find:focus-within #findBox{width:260px;border-color:var(--mc)}
  #findBox svg{flex:none}
  #findIn{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:13px;color:var(--ink)}
  #findX{flex:none;width:16px;height:16px;padding:0;border:0;border-radius:50%;background:none;color:#a7aebc;font-size:15px;line-height:14px;cursor:pointer}
  #findX:hover{background:#eef0f4;color:var(--ink)}
  #find:not(.has) #findX{visibility:hidden}
  #findList{position:fixed;z-index:30;width:420px;max-width:calc(100vw - 32px);max-height:min(560px,70vh);overflow:auto;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 10px 30px rgba(16,24,40,.18);padding:4px}
  #findList .hd{font-size:11.5px;color:var(--muted);padding:5px 9px}
  #findList button{display:block;width:100%;text-align:left;border:0;background:none;border-radius:7px;padding:6px 9px;cursor:pointer}
  #findList button.cur,#findList button:hover{background:#f0f2f7}
  #findList b{display:block;font-size:13px;font-weight:600}
  #findList small{display:block;font-size:11.5px;color:var(--muted)}
  #findList span{display:block;font-size:12px;line-height:1.35;margin-top:1px}
  mark{background:#ffe58a;color:inherit;border-radius:2px}
  /* находку обозначает лупа из кружка и палочки: одного размера при любом масштабе графа */
  #world:has(.node.found) .cloud{display:none}   /* у найденного блока вместо облачка лупа */
  #lens{position:fixed;inset:0;z-index:4;pointer-events:none}
  #lens[hidden]{display:none}
  #lens svg{position:absolute;left:0;top:0;width:300px;height:300px;overflow:visible}
  #lens g{fill:none;stroke:var(--mc);stroke-width:3;stroke-linecap:round;transform-origin:135px 135px;animation:lensIn .35s cubic-bezier(.25,1.4,.45,1)}
  @keyframes lensIn{from{transform:scale(1.3);opacity:0}}
  .mx tr.found td{background:#ffefb8!important}
  .list li.hitli,#fpanel .dep.hitli{background:#fff2c4}
  `;
  document.head.append(css);
  header.insertAdjacentHTML("beforeend", `<div id="find"><label id="findBox"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="findIn" type="text" placeholder="Поиск" autocomplete="off" spellcheck="false" aria-label="Поиск по открытому модулю"><button type="button" id="findX" aria-label="Стереть запрос" title="Стереть">×</button></label></div>`);
  body.insertAdjacentHTML("beforeend", `<div id="findList" hidden></div>`);
  const TITLES = {
    trm:["TRM контейнер","сборка и разбор комплекта для заявки на САГР"],
    app:["Заявка АГР","бланки заявления и порядок их заполнения"],
    m11:["ФЛК и комплектность","анкета, файлы и базовые ТЭП"],
    m241:["IFC-чекер","требования к ЦИМ, разложенные по проверкам"],
    m12:["Буклет АГР","разделы и листы буклета"],
    m242:["НПМ и ВПМ","модели низкой и высокой детализации"],
    m21:["Градостроительный анализ","участок и показатели объекта"],
    ext:["Внешние данные","запросы к городским и федеральным системам"],
    m23:["Облик здания","буклет против моделей: фасады и подсветка"],
    rep:["Отчёт эксперту","статусы и комментарии всех модулей"],
    m22p:["Транспорт (СТО): PDF","схема из листов буклета и тома СТО"],
  };
  header.insertAdjacentHTML("beforeend", `<div id="mtitle"><b></b><div></div></div>`);
  const mtitle = $("mtitle");
  // подпись прячется, если до неё доходит середина шапки
  function fitTitle(){
    mtitle.classList.remove("out","short");
    const mid = $(body.classList.contains("fmode") ? "ftypes" : "hbar");
    const hit = () => mid && mid.getClientRects().length && mid.getBoundingClientRect().left < mtitle.getBoundingClientRect().right + 12;
    if (hit()) mtitle.classList.add("short");
    if (hit()) mtitle.classList.add("out");
  }
  function setTitle(id){
    const v = TITLES[id]; mtitle.hidden = !v; if (!v) return;
    mtitle.querySelector("b").textContent = v[0]; mtitle.querySelector("div").textContent = v[1];
    setTimeout(fitTitle, 60);
  }
  setTitle((document.querySelector("#scheme .part.on") || {}).dataset?.part || (document.querySelector("#scheme .sn.on") || {}).dataset?.id);
  addEventListener("modulechange", e => setTitle(e.detail));
  new ResizeObserver(() => setTimeout(fitTitle, 0)).observe(header);
  // центр кружка в точке (135,135), палочка вниз и вправо
  body.insertAdjacentHTML("beforeend", `<div id="lens" aria-hidden="true" hidden><svg viewBox="0 0 300 300"><g><circle cx="135" cy="135" r="130"/><path d="M232 222 L284 269"/></g></svg></div>`);
  const lens = $("lens"), glass = lens.querySelector("svg");
  let watching = 0;
  // лупа держится на находке при прокрутке, сдвиге и масштабе; пропадает, когда находки на экране больше нет
  function follow(){
    const el = document.querySelector(".card.found,.node.found,.gn.found,.frow.found,.ffl.found");
    if (el && el.matches("#world .node") && S.sel !== el.dataset.k) el.classList.remove("found");   // выбрали другой блок
    if (!el || !el.classList.contains("found") || !el.getClientRects().length){ lens.hidden = true; watching = 0; return; }
    const r = (el.querySelector(".hitli") || el).getBoundingClientRect();   // в большой карточке: на найденной строке
    glass.style.transform = `translate(${r.left + r.width/2 - 135}px,${r.top + r.height/2 - 135}px)`;
    // не заезжать на шапку, левую панель и панель подробностей
    const area = el.closest("#tables,#graph,#fview") || el.parentElement, box = area.getBoundingClientRect();
    const side = area.querySelector("#panel,#fpanel");
    const right = side && !side.hidden ? side.getBoundingClientRect().left : box.right;
    const top = Math.max(box.top, header.getBoundingClientRect().bottom);
    lens.style.clipPath = `inset(${top}px ${Math.max(0, innerWidth - right)}px ${Math.max(0, innerHeight - box.bottom)}px ${Math.max(0, box.left)}px)`;
    lens.hidden = false;
    watching = requestAnimationFrame(follow);
  }
  const input = $("findIn"), list = $("findList");
  headerFit();
  let found = [], cur = 0;

  // подсветка найденных слов в уже экранированной строке
  function hl(text, ws){
    const low = String(text).toLowerCase().replace(/ё/g, "е"), cut = [];
    ws.forEach(w => { for (let i = low.indexOf(w); i >= 0; i = low.indexOf(w, i + w.length)) cut.push([i, i + w.length]); });
    cut.sort((a,b) => a[0] - b[0]);
    let out = "", at = 0;
    cut.forEach(([a,b]) => { if (b <= at) return; out += esc(text.slice(at, Math.max(a, at))) + `<mark>${esc(text.slice(Math.max(a, at), b))}</mark>`; at = b; });
    return out + esc(text.slice(at));
  }
  // кусок длинного текста вокруг первого найденного слова
  function snip(text, ws){
    const low = String(text).toLowerCase().replace(/ё/g, "е"), i = Math.max(0, Math.min(...ws.map(w => low.indexOf(w)).filter(x => x >= 0), text.length));
    const a = i === text.length ? 0 : Math.max(0, i - 50), b = Math.min(text.length, a + 150);
    return (a ? "…" : "") + text.slice(a, b) + (b < text.length ? "…" : "");
  }

  /* ---------- модули с проверками: IFC-чекер, ФЛК ---------- */
  const level = () => S.m === "g" ? Math.max(2, S.L) : S.L;
  function checks(ws){
    const L = level(), out = [];
    for (const g of groupsAt(L).values()){
      const G = D.groups[g.key], first = g.reqs[0];
      const name = L === 0 || !G ? lab(first) : G.name, head = L === 0 ? "" : `${name} ${G.why || ""}`;
      const hits = g.reqs.filter(r => all(`${head} ${pathOf(r, L, name)} ${D.groups[r.lv[2]].name} ${lab(r)} ${r.text} ${r.ifc.join(" ")}`, ws));
      const byName = !!head && all(head, ws);
      if (!hits.length && !byName) continue;
      const inText = hits.find(r => ws.some(w => clean(`${lab(r)} ${r.text} ${r.ifc.join(" ")}`).includes(w)));
      const line = inText ? `${lab(inText)} ${snip(inText.text, ws)}${inText.ifc.length ? ` (${inText.ifc.join(", ")})` : ""}` : (G && G.why) || "";
      out.push({rank: byName ? 0 : 1, title: name, sub: `${D.groups[g.st].name} · ${nReq(g.reqs.length)}`, line, go: () => showCheck(g.key, ws)});
    }
    return out.sort((a,b) => a.rank - b.rank);
  }
  const mine = (els, ws) => els.forEach(e => e.classList.toggle("hitli", all(e.textContent, ws)));
  function showCheck(key, ws){
    const sel = `[data-k="${CSS.escape(key)}"]`;
    if (S.m === "t"){
      const c = $("board").querySelector(".card" + sel); if (!c) return;
      if (c.classList.contains("x")) c.classList.add("open");
      c.classList.add("found"); mine(c.querySelectorAll(".list li"), ws);
      (c.querySelector(".hitli") || c).scrollIntoView({block:"center", inline:"nearest"});   // крупная карточка: к самой найденной строке
      return;
    }
    const n = $("world").querySelector(".node" + sel); if (!n) return;
    const b = gr.getBoundingClientRect(), k = Math.max(T.k, .9), free = Math.max(300, b.width - 340);   // справа откроется панель
    T = {k, x: free/2 - (n.offsetLeft + n.offsetWidth/2)*k, y: b.height/2 - (n.offsetTop + n.offsetHeight/2)*k}; own = true; apply();
    select(key); n.classList.add("found"); mine($("panel").querySelectorAll(".list li"), ws);
  }

  /* ---------- заявка: поля выбранного вида ---------- */
  function fields(ws){
    const F = window.REGROUP_FORM, V = window.FORM_VIEW, type = V.type();
    const condById = new Map(F.conds.map(c => [c.id, c])), blockById = new Map(F.blocks.map(b => [b.id, b]));
    const hits = F.fields.filter(f => all(`${f.name} ${f.key} ${blockById.get(f.block).name} ${f.cond.map(c => condById.get(c).label).join(" ")} ${f.format || ""}`, ws));
    const item = (f, other) => {
      const b = blockById.get(f.block), types = F.types.filter(t => f.t[t.id]).map(t => t.id);
      const conds = f.cond.map(c => condById.get(c)).filter(c => c.types.includes(type)).map(c => c.label);
      return {rank: all(f.name, ws) ? 0 : 1, title: f.name, sub: `Шаг ${b.step} · ${b.name}`, line: other ? `есть в видах: ${types.join(", ")}` : conds.length ? "если " + conds.join("; ") : "", go: () => V.reveal(f.id, ws)};
    };
    const here = hits.filter(f => f.t[type]);
    const out = (here.length ? here.map(f => item(f, false)) : hits.map(f => item(f, true))).sort((a,b) => a.rank - b.rank);
    out.note = !here.length && hits.length ? `В виде ${type} такого нет. Есть в других видах:` : "";
    return out;
  }

  /* ---------- список ---------- */
  const place = () => { const r = $("findBox").getBoundingClientRect(); list.style.left = Math.max(8, r.left) + "px"; list.style.top = r.bottom + 6 + "px"; };
  const close = () => list.hidden = true;
  function mark(i){
    cur = Math.max(0, Math.min(found.length - 1, i));
    list.querySelectorAll("button").forEach((b, j) => b.classList.toggle("cur", j === cur));
    list.querySelectorAll("button")[cur]?.scrollIntoView({block:"nearest"});
  }
  function run(){
    $("find").classList.toggle("has", !!input.value);
    const ws = words(input.value);
    $("find").classList.toggle("used", !!ws.length);
    if (!ws.length || input.value.trim().length < 2) return close();
    found = body.classList.contains("fmode") ? fields(ws) : checks(ws);
    const head = found.note || (found.length ? `Найдено: ${found.length}${found.length > LIMIT ? `, показаны первые ${LIMIT}` : ""}` : "Ничего не найдено");
    list.innerHTML = `<div class="hd">${esc(head)}</div>` + found.slice(0, LIMIT).map((x, i) => `<button type="button" data-i="${i}"><b>${hl(x.title, ws)}</b><small>${esc(x.sub)}</small>${x.line ? `<span>${hl(x.line, ws)}</span>` : ""}</button>`).join("");
    list.hidden = false; place(); list.scrollTop = 0; mark(0);
  }
  const unfind = () => { document.querySelectorAll(".found").forEach(e => e.classList.remove("found")); document.querySelectorAll(".hitli").forEach(e => e.classList.remove("hitli")); };
  function open(i){
    const x = found[i]; if (!x) return;
    close(); unfind(); x.go();
    input.blur();
    cancelAnimationFrame(watching); lens.hidden = true; follow();
  }
  const reset = () => { input.value = ""; $("find").classList.remove("used", "has"); close(); unfind(); };
  $("findX").addEventListener("mousedown", e => e.preventDefault());   // курсор остаётся в строке
  $("findX").addEventListener("click", () => { reset(); input.focus(); });
  input.addEventListener("input", () => { unfind(); run(); });
  input.addEventListener("focus", run);
  input.addEventListener("keydown", e => {
    e.stopPropagation();                                   // стрелки и Esc не должны двигать уровень и виды
    if (e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); if (list.hidden) run(); else mark(cur + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "Enter"){ e.preventDefault(); if (!list.hidden) open(cur); }
    else if (e.key === "Escape"){ if (!list.hidden) close(); else { reset(); input.blur(); } }
  });
  list.addEventListener("click", e => { const b = e.target.closest("button"); if (b) open(+b.dataset.i); });
  document.addEventListener("pointerdown", e => { if (!e.target.closest("#find, #findList")) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") unfind(); });
  document.addEventListener("keydown", e => { if (e.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){ e.preventDefault(); input.focus(); input.select(); } });
  addEventListener("resize", close);
  // другой модуль: прежний запрос к нему не относится
  addEventListener("modulechange", reset);
})();
