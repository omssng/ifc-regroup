// Модуль «Заявка АГР»: бланки заявления по видам материалов и порядок их открытия. Проверки здесь не показываются, они в модуле ФЛК.
// Четыре вида: карточки, граф порядка бланков, матрица «поле × вид» и макет самой формы. Данные: data-form.js.
(() => {
  const F = window.REGROUP_FORM;
  if (!F) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const header = document.querySelector("header"), body = document.body;
  const fieldById = new Map(F.fields.map(f => [f.id, f]));
  const condById = new Map(F.conds.map(c => [c.id, c]));
  const typeById = new Map(F.types.map(t => [t.id, t]));
  const MARK = {"О":["●","обязательное"], "УО":["◐","обязательное при условии"], "НО":["○","необязательное"], "С":["Σ","форма считает сама"]};
  const VIEWS = {form:"Форма", cards:"Карточки", graph:"Граф", matrix:"Матрица"};
  const S = {on:false, view:"form", type:"САГР", sel:null, step:1, hidden:false, drv:{}, agreed:false};
  const resetDrivers = () => Object.entries(F.radio).forEach(([k, v]) => S.drv[k] = v[0][0]);
  resetDrivers();

  const css = document.createElement("style");
  css.textContent = `
  body.fmode>header #hbar,body.fmode #lv,body.fmode #mode,body.fmode #tables,body.fmode #graph{display:none!important}
  #fmode{position:absolute;right:16px;top:50%;transform:translateY(-50%);z-index:2}
  body:not(.fmode) #fmode,body:not(.fmode) #ftypes{display:none}
  #ftypes{display:flex;flex-direction:column;align-items:center;gap:3px;width:max-content;flex:none;margin-top:-6px}
  #ftypes .row{display:flex;gap:2px}
  #ftypes button{border:0;background:none;padding:2px 7px;border-radius:6px;cursor:pointer;font-weight:600;font-size:13px;color:var(--muted)}
  #ftypes button:hover{background:var(--bg)}
  #ftypes button[aria-pressed=true]{background:var(--mc);color:#fff}
  #ftypes .nm{font-size:11.5px;color:var(--muted);font-weight:400;width:0;min-width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #fview{flex:1;min-height:0;position:relative;display:flex;overflow:hidden}
  body:not(.fmode) #fview{display:none}
  #fmain{flex:1;min-width:0;overflow:auto;padding:14px 16px calc(40px + var(--dock,0px));position:relative}
  #fpanel{width:320px;flex:none;border-left:1px solid var(--line);background:var(--panel);overflow:auto;padding:14px 16px calc(30px + var(--dock,0px))}
  #fpanel h3{margin:2px 0 4px;font-size:15px}#fpanel h4{margin:14px 0 3px;font-size:12px;color:var(--muted)}
  #fpanel .x{float:right;border:1px solid var(--line);background:var(--panel);border-radius:8px;width:30px;height:30px;cursor:pointer}
  #fpanel code{font-size:12px;background:var(--bg);padding:1px 5px;border-radius:4px;overflow-wrap:anywhere}
  #fpanel .dep{font-size:12px;padding:3px 0;border-top:1px dotted var(--line)}
  .fk{font-size:9.5px;font-weight:700;padding:0 4px;border-radius:4px;background:#e6f4ef;color:#1d6b57;white-space:nowrap}
  .mk{display:inline-block;width:13px;flex:none;text-align:center;font-style:normal;color:var(--mc)}
  .mk.n{color:#9aa1ae}
  .fcols{display:grid;grid-template-columns:repeat(4,minmax(200px,1fr));gap:12px;align-items:start;margin-top:18px}
  .fcols h2{font-size:13px;margin:0 0 8px;padding:6px 10px;border-radius:8px;color:#fff;background:var(--c)}
  .fcard{background:var(--panel);border:1px solid var(--line);border-left:4px solid var(--c);border-radius:8px;padding:7px 9px 6px;margin-bottom:8px}
  .fcard b{font-size:13px}.fcard .meta{font-size:11.5px;color:var(--muted);margin-bottom:4px}
  .frow{display:flex;gap:5px;align-items:baseline;width:100%;text-align:left;border:0;border-top:1px dotted var(--line);background:none;padding:3px 0;font-size:12px;cursor:pointer}
  .frow:hover,.frow.on{background:#f0f1fc}
  .frow span.t{flex:1;min-width:0}
  .frow small{display:block;color:#a8641b;font-size:10.5px}
  .mx{border-collapse:separate;border-spacing:0;background:var(--panel);font-size:12px;table-layout:fixed}
  .mx th,.mx td{border-bottom:1px solid var(--line);padding:2px 0;text-align:center;white-space:nowrap}
  .mx thead th{position:sticky;top:-14px;background:var(--panel);z-index:2;cursor:pointer;font-size:12px;padding:6px 0}
  .mx td:first-child,.mx th:first-child{text-align:left;position:sticky;left:-16px;background:var(--panel);z-index:1;white-space:normal;padding-left:8px;padding-right:8px;cursor:pointer}
  .mx thead th:first-child{z-index:3;cursor:default}
  .mx tr.blk td{background:#f1f2f8;font-weight:600;cursor:default}
  .mx .cur{background:#e9ebfb!important}.mx thead th.cur{background:var(--mc)!important;color:#fff}
  #fg{position:absolute;inset:0;overflow:hidden;cursor:grab;touch-action:none;user-select:none}
  #fg.drag{cursor:grabbing}
  #fw{position:absolute;left:0;top:0;transform-origin:0 0}
  #fw svg{position:absolute;left:0;top:0;overflow:visible}
  .gn{position:absolute;width:214px;background:var(--panel);border:1px solid var(--line);border-left:5px solid var(--c);border-radius:8px;padding:6px 8px;cursor:pointer;box-shadow:0 1px 3px rgba(20,25,40,.1)}
  .gn .nm{font-weight:600;font-size:12.5px;line-height:1.25}
  .gn .row{font-size:10.5px;line-height:1.3;border-top:1px solid var(--line);padding:2px 0;margin-top:2px}
  .gn .row.drv{font-weight:600}
  .gn .row.more,.gn .sub{color:var(--muted)}
  .gn .sub{font-size:10.5px;margin-top:2px}
  .gn.cond{background:#fffaf1}
  .gn.gate{border-style:dashed;border-left-style:solid;background:#f3f4f7}
  .gn.next{background:#eef0fb}
  .gn.start{cursor:default}
  .gn .q{font-size:11px;margin:5px 0 2px}
  .gn .gr{font-size:9.5px;color:var(--muted);text-transform:uppercase;letter-spacing:.03em;margin:4px 0 1px}
  .gn .pick{display:block;width:100%;text-align:left;border:0;background:none;border-radius:5px;padding:1px 5px;font-size:11px;cursor:pointer}
  .gn .pick:hover{background:var(--bg)}
  .gn .pick.on{background:var(--c);color:#fff;font-weight:600}
  .ge{fill:none;stroke-width:1.5;opacity:.75}
  .ge.seq{stroke:#8b93a5}
  .ge.open{stroke:#c77700}
  .ge.list{stroke:#c77700;stroke-dasharray:5 4}
  .focus .gn:not(.hi):not(.start){opacity:.2}.focus .ge{opacity:.07}.focus .ge.hi{opacity:1;stroke-width:2.4}
  .gh{position:absolute;top:0;font-size:12.5px;font-weight:600;color:var(--muted);white-space:nowrap}
  .gh.side{font-weight:400}
  .frep{position:absolute;border:1.5px dashed #9aa6c4;border-radius:12px;pointer-events:none}
  .frep span{position:absolute;left:10px;top:-9px;background:var(--canvas,#f2f2f3);padding:0 6px;font-size:11px;color:var(--muted);white-space:nowrap}
  .sheet{max-width:640px;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:12px;padding:20px 30px 26px}
  .steps{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-bottom:18px}
  .steps button{border:0;padding:7px 0;cursor:pointer;background:#eef4fb;color:#7b8494;font-size:12.5px;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 50%,calc(100% - 10px) 100%,0 100%,10px 50%)}
  .steps button[aria-pressed=true]{background:#dbe8ff;color:#0d5bd7;font-weight:600}
  .sheet h2{font-size:21px;margin:22px 0 10px}.sheet h2:first-of-type{margin-top:4px}
  .sheet h3{font-size:14px;margin:14px 0 6px}
  .ffl{margin:0 0 13px}
  .ffl>label{display:block;font-size:12.5px;margin-bottom:4px}
  .ffl .st{color:#d0342c;margin-left:2px}
  .ffl input[type=text],.ffl select{width:100%;font:inherit;font-size:13px;padding:8px 10px;border:1px solid #c7d0df;border-radius:3px;background:#fff;color:var(--ink)}
  .ffl input[readonly]{background:#f1f3f6;color:var(--muted)}
  .ffl .opt{display:flex;gap:8px;align-items:center;font-size:12.5px;min-height:24px;cursor:pointer}
  .ffl .drop{border:1.5px dashed #b9c4d8;border-radius:6px;padding:10px;font-size:12px;color:var(--muted);text-align:center}
  .ffl .hint{font-size:11px;color:#a8641b;margin-top:3px}
  .ffl.off{opacity:.42}
  .ffl .info{border:0;background:none;color:#8a93a5;cursor:pointer;padding:0 3px;font-size:12px}
  .nav{display:flex;gap:10px;margin-top:20px}
  .nav button{border:0;border-radius:4px;padding:8px 34px;cursor:pointer;background:#e4eeff;color:#0d5bd7}
  .nav button.go{background:#0d6bff;color:#fff}
  .sheetnote{max-width:640px;margin:0 auto 10px;font-size:11.5px;color:var(--muted);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
  @media (max-width:1100px){.fcols{grid-template-columns:repeat(2,minmax(200px,1fr))}#fpanel{position:absolute;right:0;top:0;bottom:0;z-index:4}}
  `;
  document.head.append(css);

  header.insertAdjacentHTML("beforeend", `<div id="ftypes"></div><div class="seg" id="fmode">${Object.entries(VIEWS).map(([k,v])=>`<button data-v="${k}">${v}</button>`).join("")}</div>`);
  $("stub").insertAdjacentHTML("afterend", `<div id="fview"><div id="fmain"></div><aside id="fpanel" hidden></aside></div>`);

  const has = (f, t = S.type) => t in f.t;
  const inType = () => F.fields.filter(f => has(f));
  const condsOf = (f, t = S.type) => f.cond.map(c => condById.get(c)).filter(c => c.types.includes(t));
  const condText = f => condsOf(f).map(c => c.label).join("; ");
  const auto = f => f.auto[S.type] ? `<i class="fk" data-tip="${esc("форма подставляет сама " + f.auto[S.type])}">само</i>` : "";
  const mark = r => `<i class="mk${r === "НО" ? " n" : ""}" data-tip="${MARK[r][1]}">${MARK[r][0]}</i>`;
  // условные обозначения живут в общем подвале страницы, как у модулей с проверками
  function legend(){
    const li = (m, t) => `<div class="li">${m}${t}</div>`, col = (h, body) => `<div><h4>${h}</h4>${body}</div>`;
    const sw = c => `<i class="sw" style="background:${c}"></i>`, ln = (c, dash) => `<i class="ln" style="border-color:${c}${dash ? ";border-top-style:dashed" : ""}"></i>`;
    $("dockRow").innerHTML = `<div id="dockIn">` +
      col("блоки графа", li(sw("#3b6fb6"), "бланк формы") + li(sw("#c77700"), "появляется по условию") + li(sw("#24806f"), "итоги считает форма") + li(sw("#6b778c"), "без галочки дальше нельзя")) +
      col("связи", li(ln("#8b93a5"), "порядок бланков") + li(ln("#c77700"), "ответ открывает поля") + li(ln("#c77700", true), "по чьему ИНН искать проекты") + li(`<i style="width:22px;border:1.5px dashed #9aa6c4;height:11px;border-radius:3px"></i>`, "на каждый объект свой")) +
      col("поля", Object.values(MARK).map(([m,t]) => li(`<i class="mk">${m}</i>`, t)).join("") + li(`<i class="fk">само</i>`, "форма подставляет сама")) +
      `<div class="txt"><h4>Заявка АГР</h4><p>Бланки заявления по видам материалов и порядок их открытия. Проверки лежат в модуле «ФЛК и комплектность».</p><p>Щелчок по блоку показывает его поля и что откроется дальше. Колесо меняет масштаб, стрелки ← → переключают вид материалов.</p><p>Источник: ${esc(F.source)}. Разобрано ИИ, черновик.</p></div></div>`;
    dockSize();
  }

  /* ---------- карточки ---------- */
  const COLS = [["Шаг 2 · участники", "var(--s0)", b => b.step === 2], ["Шаг 3 · объект", "var(--s1)", b => ["basis","object","address","land","terms"].includes(b.id)],
    ["Шаг 3 · показатели", "var(--s3)", b => ["size","areas","flats","green","parking","special","totals"].includes(b.id)], ["Шаг 4 · файлы", "var(--s2)", b => b.step === 4]];
  function cards(){
    const list = inType();
    return `<div class="fcols">${COLS.map(([title, c, pick]) => `<section style="--c:${c}"><h2>${title}</h2>${F.blocks.filter(pick).map(b => {
      const l = list.filter(f => f.block === b.id); if (!l.length) return "";
      const n = r => l.filter(f => f.t[S.type] === r).length;
      const meta = b.id === "totals" ? `${l.length} считается из полей объектов` : [n("О") && `обязательных ${n("О")}`, n("УО") && `по условию ${n("УО")}`, n("НО") && `необязательных ${n("НО")}`].filter(Boolean).join(" · ");
      return `<div class="fcard" style="--c:${c}"><b>${esc(b.name)}</b><div class="meta">${meta}</div>${l.map(f => `<button type="button" class="frow${S.sel === f.id ? " on" : ""}" data-f="${esc(f.id)}">${mark(f.t[S.type])}<span class="t">${esc(f.name)}${condText(f) ? `<small>если ${esc(condText(f))}</small>` : ""}</span><span>${auto(f)}</span></button>`).join("")}</div>`;
    }).join("")}</section>`).join("")}</div>`;
  }

  /* ---------- матрица ---------- */
  const MXW = 40;                              // ширина столбца вида
  // столбцы видов встают по центру холста, под переключателем номеров; первый столбец занимает место слева от них.
  // Считаем от шапки, а не от поля матрицы, чтобы она не съезжала, когда справа открывается панель поля.
  function centerMatrix(){
    const t = $("fmain").querySelector(".mx"); if (!t) return;
    const h = header.getBoundingClientRect(), m = $("fmain").getBoundingClientRect(), cols = F.types.length*MXW;
    const room = h.left + h.width/2 - m.left - 16 - cols/2, first = Math.max(240, Math.min(330, room));
    t.firstElementChild.firstElementChild.style.width = first + "px";
    t.style.width = first + cols + "px";
    t.style.marginLeft = Math.max(0, room - first) + "px";
  }
  function matrix(){
    const th = F.types.map(t => `<th data-t="${t.id}" class="${t.id === S.type ? "cur" : ""}" data-tip="${esc(t.name)}">${t.id}</th>`).join("");
    const cell = (f, t) => `<td class="${t === S.type ? "cur" : ""}">${f.t[t] ? mark(f.t[t]) : ""}</td>`;
    const rows = F.blocks.map(b => { const l = F.fields.filter(f => f.block === b.id);
      return l.length ? `<tr class="blk"><td>${esc(b.name)}</td>${F.types.map(t=>`<td class="${t.id === S.type ? "cur" : ""}"></td>`).join("")}</tr>` +
        l.map(f => `<tr data-f="${esc(f.id)}"><td>${esc(f.name)}</td>${F.types.map(t => cell(f, t.id)).join("")}</tr>`).join("") : ""; }).join("");
    return `<table class="mx"><colgroup><col>${F.types.map(()=>`<col style="width:${MXW}px">`).join("")}</colgroup><thead><tr><th>Поле</th>${th}</tr></thead><tbody>${rows}</tbody></table>`;
  }

  /* ---------- граф ---------- */
  const GW = 214, GX = 150, GY = 12, SG = 26, HEAD = ["Шаг 1 · вид материалов", "Шаг 2 · участники", "Шаг 3 · проект", "Шаг 4 · файлы", "Отправка"];
  const GC = {start:"#5f6b82", block:"#3b6fb6", cond:"#c77700", calc:"#24806f", gate:"#6b778c", next:"#4f5bd5"};
  const EDGE = {seq:"следующий бланк", open:"ответ открывает поля", list:"по чьему ИНН искать проекты"};
  const BASE = "04";                       // по этому виду подбирается масштаб, остальные показываются в нём же и уходят за край
  let T = null, base = null, touched = false;   // touched: вид двигали руками, при смене размера окна не переставляем
  const apply = () => { const w = $("fw"); if (w) w.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.k})`; };
  function fit(){ const b = $("fg").getBoundingClientRect(), k = Math.max(.08, Math.min((b.width-30)/base.w, (b.height-60)/base.h, 1.1)); T = {k, x:Math.max(15, (b.width-base.w*k)/2), y:Math.max(8, (b.height-40-base.h*k)/2)}; touched = false; apply(); }
  const startNode = type => {
    const groups = [...new Set(F.types.filter(t => t.id !== "САГР").map(t => t.group))];
    const pick = t => `<button type="button" class="pick${t.id === type ? " on" : ""}" data-type="${t.id}">${t.id} · ${esc(t.short)}</button>`;
    return `<div class="nm">Вид проектных материалов</div><div class="q">Проект согласован у Мэра?</div><div class="gr">Да</div>${pick(typeById.get("САГР"))}<div class="q">Нет, выбираем вид:</div>` +
      groups.map(g => `<div class="gr">${esc(g)}</div>${F.types.filter(t => t.group === g && t.id !== "САГР").map(pick).join("")}`).join("");
  };
  const rows = n => {                        // в бланке видны только поля, от ответа на которые что-то открывается
    if (n.kind === "cond") return n.items.map(r => `<div class="row${r.d ? " drv" : ""}">${MARK[r.r][0]} ${esc(r.n)}</div>`).join("");
    if (n.kind === "calc") return `<div class="sub">показателей по всем объектам: ${n.items.length}</div>`;
    if (!n.items.length) return n.note ? `<div class="sub">${esc(n.note)}</div>` : "";
    const d = n.items.filter(r => r.d), rest = n.items.length - d.length;
    return d.map(r => `<div class="row drv">${MARK[r.r][0]} ${esc(r.n)}</div>`).join("") + (rest ? `<div class="row more">${d.length ? "и ещё полей: " : "полей: "}${rest}</div>` : "");
  };
  function drawGraph(){
    if (!base){ base = paint(BASE); }
    paint(S.type);
    if (T) apply(); else fit();
    S.sel = null; $("fpanel").hidden = true;
    listen();
  }
  function paint(type){                       // рисует граф вида и возвращает его размер
    const g = F.graphs[type], main = $("fmain");
    main.innerHTML = `<div id="fg"><div id="fw"></div></div>`;
    const W = $("fw"), nodes = [{id:"start", step:1, kind:"start", items:[]}, ...g.nodes];
    W.innerHTML = `<svg></svg>` + nodes.map(n => `<div class="gn ${n.kind}" data-n="${esc(n.id)}" style="--c:${GC[n.kind]}">${n.kind === "start" ? startNode(type) : `<div class="nm">${esc(n.title)}</div>${rows(n)}`}</div>`).join("");
    const el = new Map([...W.querySelectorAll(".gn")].map(e => [e.dataset.n, e])), h = new Map([...el].map(([k,e]) => [k, e.offsetHeight]));
    // слой это колонка: бланки шага в одной, то, что открывается по ответу, в следующей
    const TOP = 46, BUS = 26, SX = 30, P = new Map(), heads = []; let x = 0, H = 0;
    const src = n => g.edges.find(q => q.b === n.id && q.k === "open")?.a;
    for (let step = 1; step <= 4; step++){
      const spine = nodes.filter(n => n.step === step && n.kind !== "cond");
      // колонка «по ответу» перед файлами собирает и блоки четвёртого шага: сам шаг 4 остаётся чистым
      const side = step === 4 ? [] : nodes.filter(n => n.kind === "cond" && (n.step === step || (step === 3 && n.step === 4)));
      heads.push([x, HEAD[step-1], 0]);
      let y = TOP;
      spine.forEach(n => { P.set(n.id, {x, y, h:h.get(n.id)}); y += h.get(n.id) + SG; });
      if (step === 4){                          // отправка встаёт под файлами: так граф уже и крупнее
        y += 14; heads.push([x, HEAD[4], y]); y += 26;
        nodes.filter(n => n.step === 5).forEach(n => { P.set(n.id, {x, y, h:h.get(n.id)}); y += h.get(n.id) + SG; });
      }
      H = Math.max(H, y);
      x += GW + GX;
      if (side.length){                         // открывается по ответу: следующий слой, напротив своего источника
        const ids = new Set(side.map(n => n.id)), next = side.filter(n => ids.has(src(n)));   // открытое из оранжевого же блока: второй ряд
        let bottom = TOP - GY;
        heads.push([x, "открывается по ответу", 0, "side"]);
        side.filter(n => !next.includes(n)).map(n => ({n, at:P.get(src(n))?.y ?? TOP})).sort((a,b) => a.at - b.at).forEach(({n}) => {
          const from = P.get(src(n)), yy = Math.max(from ? from.y : TOP, bottom + GY);
          P.set(n.id, {x, y:yy, h:h.get(n.id)}); bottom = yy + h.get(n.id);
        });
        H = Math.max(H, bottom);
        if (next.length){
          x += GW + SX; let low = TOP - GY;
          next.forEach(n => { const yy = Math.max(P.get(src(n)).y, low + GY); P.set(n.id, {x, y:yy, h:h.get(n.id)}); low = yy + h.get(n.id); });
          H = Math.max(H, low);
        }
        x += GW + GX;
      }
    }
    const size = {w:x - GX, h:H + 8};
    P.forEach((p,k) => { el.get(k).style.left = p.x + "px"; el.get(k).style.top = p.y + "px"; });
    heads.forEach(([hx,text,hy,cls]) => W.insertAdjacentHTML("beforeend", `<div class="gh ${cls || ""}" style="left:${hx}px;top:${hy}px">${text}</div>`));
    if (g.repeat.length){
      const q = g.repeat.map(k => P.get(k)), y1 = Math.min(...q.map(p=>p.y)), y2 = Math.max(...q.map(p=>p.y+p.h));
      W.insertAdjacentHTML("afterbegin", `<div class="frep" style="left:${q[0].x-8}px;top:${y1-8}px;width:${GW+14}px;height:${y2-y1+14}px"><span>на каждый объект свой</span></div>`);
    }
    const curve = (e,i) => {
      const a = P.get(e.a), b = P.get(e.b), mid = q => q.y + Math.min(q.h/2, 40), x1 = a.x+GW, y1 = mid(a), x2 = b.x, y2 = mid(b); let d;
      if (a.x === b.x && e.k === "seq") d = `M${a.x+GW/2},${a.y+a.h}L${b.x+GW/2},${b.y}`;
      else if (a.x === b.x) d = `M${a.x},${y1}C${a.x-40},${y1} ${b.x-40},${y2} ${b.x},${y2}`;
      else if (e.k === "seq" && x2 - x1 > GX)   // переход к следующему шагу через колонку: идём поверх блоков, а не за ними
        d = `M${x1},${y1}C${x1+80},${y1} ${x1+20},${BUS} ${x1+110},${BUS}L${x2-110},${BUS}C${x2-20},${BUS} ${x2-80},${y2} ${x2},${y2}`;
      else { const dx = Math.max(34, (x2-x1)*.5); d = `M${x1},${y1}C${x1+dx},${y1} ${x2-dx},${y2} ${x2},${y2}`; }
      return `<path class="ge ${e.k}" data-i="${i}" d="${d}" marker-end="url(#a-${e.k})"/>`;
    };
    const svg = W.querySelector("svg"); svg.setAttribute("width", size.w); svg.setAttribute("height", size.h);
    svg.innerHTML = `<defs>${[["seq","#8b93a5"],["open","#c77700"],["list","#c77700"]].map(([k,c]) => `<marker id="a-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto"><path d="M0,0L10,5L0,10Z" fill="${c}"/></marker>`).join("")}</defs>` + g.edges.map(curve).join("");
    return size;
  }
  function listen(){
    const gr = $("fg"); let drag = null;
    gr.addEventListener("wheel", e => { e.preventDefault(); const b = gr.getBoundingClientRect(), k = Math.min(3, Math.max(.08, T.k*Math.exp(-e.deltaY*.0015))), f = k/T.k, cx = e.clientX-b.left, cy = e.clientY-b.top; touched = true; T = {k, x:cx-(cx-T.x)*f, y:cy-(cy-T.y)*f}; apply(); }, {passive:false});
    gr.addEventListener("pointerdown", e => { if (!e.button && !e.target.closest(".pick")) drag = {x:e.clientX, y:e.clientY, tx:T.x, ty:T.y, moved:false, node:e.target.closest(".gn:not(.start)")}; });
    gr.addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX-drag.x, dy = e.clientY-drag.y; if (Math.hypot(dx,dy) > 4){ drag.moved = true; gr.classList.add("drag"); } if (drag.moved){ touched = true; T.x = drag.tx+dx; T.y = drag.ty+dy; apply(); } });
    gr.addEventListener("pointerup", () => { if (!drag) return; gr.classList.remove("drag"); const k = drag.node && drag.node.dataset.n, moved = drag.moved; drag = null; if (!moved){ if (k === "next") return goFlk(); graphSelect(k && k !== S.sel ? k : null); } });
    gr.addEventListener("pointerleave", () => { drag = null; gr.classList.remove("drag"); });
  }
  const goFlk = () => document.querySelector('.sn[data-id="m11"]').dispatchEvent(new MouseEvent("click", {bubbles:true}));
  function graphSelect(k){
    S.sel = k;
    const g = F.graphs[S.type], W = $("fw"), hi = new Set(), eh = new Set();
    if (k){                                   // подсвечиваем цепочку «что открывает что» и соседние по порядку бланки
      hi.add(k);
      for (const [from,to] of [["a","b"],["b","a"]]){
        const q = [k], seen = new Set(q);
        while (q.length){ const v = q.pop(); g.edges.forEach((e,i) => { if (e.k === "seq" || e[from] !== v) return; eh.add(i); if (!seen.has(e[to])){ seen.add(e[to]); hi.add(e[to]); q.push(e[to]); } }); }
      }
      g.edges.forEach((e,i) => { if (e.k === "seq" && (e.a === k || e.b === k)){ eh.add(i); hi.add(e.a); hi.add(e.b); } });
    }
    W.classList.toggle("focus", !!k);
    W.querySelectorAll(".gn").forEach(n => n.classList.toggle("hi", hi.has(n.dataset.n)));
    W.querySelectorAll(".ge").forEach(e => e.classList.toggle("hi", eh.has(+e.dataset.i)));
    const n = k && g.nodes.find(x => x.id === k), P = $("fpanel");
    P.hidden = !n; if (!n) return;
    const name = id => id === "start" ? "Вид проектных материалов" : g.nodes.find(x => x.id === id).title;
    const dep = (me, other) => g.edges.filter(e => e[me] === k).map(e => `<div class="dep">${esc(name(e[other]))} <span style="color:var(--muted)">· ${EDGE[e.k]}</span></div>`).join("") || `<div class="dep">нет</div>`;
    const item = r => { const f = fieldById.get(r.id), why = condText(f); return `<div class="dep">${mark(r.r)} ${esc(r.n)} ${auto(f)}${why ? `<br><span style="color:#a8641b;font-size:11px">если ${esc(why)}</span>` : ""}</div>`; };
    P.innerHTML = `<button class="x" aria-label="Закрыть">×</button><h3>${esc(n.title)}</h3>${n.note ? `<div style="font-size:12px;color:var(--muted)">${esc(n.note)}</div>` : ""}${n.items.length ? `<h4>Поля по порядку</h4>${n.items.map(item).join("")}` : ""}<h4>Открывается после</h4>${dep("b","a")}<h4>Что дальше</h4>${dep("a","b")}`;
  }

  /* ---------- макет формы ---------- */
  const visible = f => !condsOf(f).length || condsOf(f).some(c => c.values.includes(S.drv[c.driver === "applicant_INN" ? "person" : c.driver]));
  const radios = (drv, opts) => opts.map(([v,t]) => `<label class="opt"><input type="radio" name="d-${drv}" data-drv="${drv}" value="${v}"${S.drv[drv] === v ? " checked" : ""}>${esc(t)}</label>`).join("");
  function control(f){
    if (f.auto[S.type] && !F.radio[f.key] && f.key !== "applicant_INN" && f.key !== "fno" && (f.auto[S.type] !== "из ЦП ОКС" || S.drv.UIN === "found"))
      return `<input type="text" readonly placeholder="подставляется ${esc(f.auto[S.type])}">`;
    if (f.kind === "sum") return `<input type="text" readonly placeholder="считается из полей объектов">`;
    if (f.kind === "file") return `<div class="drop">Выберите файл${f.format ? " · " + esc(f.format) : ""}${f.multi ? " · можно несколько" : ""}</div>`;
    if (f.key === "applicant_INN") return `<input type="text" placeholder="${esc(f.format)}">${radios("person", F.radio.person)}`;
    if (f.key === "fno") return `<select data-drv="fno">${F.radio.fno.map(([v,t]) => `<option value="${v}"${S.drv.fno === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    if (F.radio[f.key]) return radios(f.key, F.radio[f.key]);
    if (/Справочник/i.test(f.input)) return `<select><option>Выберите из справочника</option></select>`;
    if (/чек/i.test(f.input)) return radios(f.key, [["yes","Да"],["no","Нет"]]);
    if (/дата|календарь/i.test(f.input)) return `<input type="text" placeholder="${esc(f.format || "дд.мм.гггг")}">`;
    return `<input type="text" placeholder="${esc(f.format || (/Число/i.test(f.input) ? "число" : "Введите значение"))}">`;
  }
  function field(f){
    const on = visible(f); if (!on && !S.hidden) return "";
    const r = f.t[S.type], why = condText(f);
    return `<div class="ffl${on ? "" : " off"}"><label>${esc(f.name)}${r === "О" || (r === "УО" && why) ? `<span class="st">*</span>` : ""} ${auto(f)} <button type="button" class="info" data-f="${esc(f.id)}" aria-label="Про поле">ⓘ</button></label>${control(f)}${why ? `<div class="hint">Показывается, если ${esc(why)}</div>` : r === "УО" ? `<div class="hint">Обязательно по условию</div>` : ""}</div>`;
  }
  function sheet(){
    const t = typeById.get(S.type), list = inType(), ex = F.extra[S.type];
    const steps = ["Шаг 1 · вид", "Шаг 2 · участники", "Шаг 3 · проект", "Шаг 4 · файлы"];
    let inner;
    if (S.step === 1){
      const sagr = S.type === "САГР", group = [...new Set(F.types.filter(x => x.id !== "САГР").map(x => x.group))];
      inner = `<h2>Вид проектных материалов</h2><h3>Проект согласован у Мэра?</h3><div class="ffl"><label class="opt"><input type="radio" name="mayor" data-type="САГР"${sagr ? " checked" : ""}>Да</label><label class="opt"><input type="radio" name="mayor" data-type="${sagr ? "01" : S.type}"${sagr ? "" : " checked"}>Нет</label></div>` +
        (sagr ? "" : group.map(g => `<h3>${esc(g)}</h3><div class="ffl">${F.types.filter(x => x.group === g && x.id !== "САГР").map(x => `<label class="opt"><input type="radio" name="type" data-type="${x.id}"${x.id === S.type ? " checked" : ""}>${x.id} · ${esc(x.name)}</label>`).join("")}</div>`).join(""));
    } else if (S.step === 5){
      inner = `<h2>Ознакомьтесь с заявлением и подпишите</h2><div class="ffl"><div class="drop" style="padding:80px 10px">просмотр заявления в PDF</div></div><div class="ffl"><label>Подпись</label><select><option>Выберите подпись</option></select></div>`;
    } else {
      const heads = {2:"Сведения о заявителе", 3:"Сведения о проекте", 4:"Загрузите проектные материалы"};
      inner = `<h2>${heads[S.step]}</h2>` + F.blocks.filter(b => b.step === S.step).map(b => {
        const html = list.filter(f => f.block === b.id).map(field).join("");
        return html ? `<h3>${esc(b.name)}</h3>${html}` : "";
      }).join("");
      if (S.step === 3 && ex.repeat) inner += `<div class="ffl"><span class="fk">блок объекта повторяется на каждый УИН, есть кнопка «Добавить объект»</span></div>`;
      if (S.step === 3 && ex.confirm) inner += `<div class="ffl"><label class="opt"><input type="checkbox" id="fagree"${S.agreed ? " checked" : ""}>Подтверждаю корректность данных</label></div>`;
    }
    const locked = S.step === 3 && ex.confirm && !S.agreed;
    const next = S.step < 5 ? `<button type="button" class="go" data-step="${S.step+1}"${locked ? ' disabled style="opacity:.45;cursor:default"' : ""}>Далее</button>` : `<button type="button" class="go">Подписать и отправить</button>`;
    return `<div class="sheetnote"><span>Макет собран по таблицам полей, это не снимок сервиса. ${esc(t.id)} · ${esc(t.name)}</span><label><input type="checkbox" id="fhid"${S.hidden ? " checked" : ""}> показывать поля, скрытые условиями</label></div>
      <div class="sheet"><div class="steps">${steps.map((s,i) => `<button type="button" data-step="${i+1}" aria-pressed="${S.step === i+1}">${s}</button>`).join("")}</div>${inner}
      <div class="nav">${S.step > 1 ? `<button type="button" data-step="${S.step-1}">Назад</button>` : ""}${next}</div></div>`;
  }

  /* ---------- находка из поиска ---------- */
  function reveal(id){
    const f = fieldById.get(id); if (!f) return;
    if (!has(f)) S.type = F.types.find(t => f.t[t.id]).id;
    const q = CSS.escape(id), show = (el, at = "center") => { if (el){ el.classList.add("found"); el.scrollIntoView({block:at, inline:"nearest"}); } };
    if (S.view === "graph"){
      render();
      const node = F.graphs[S.type].nodes.find(n => n.items.some(r => r.id === id)); if (!node) return;
      const el = $("fw").querySelector(`.gn[data-n="${CSS.escape(node.id)}"]`), b = $("fg").getBoundingClientRect(), k = Math.max(T.k, .95);
      touched = true; T = {k, x:Math.max(300, b.width-320)/2 - (el.offsetLeft + el.offsetWidth/2)*k, y:b.height/2 - (el.offsetTop + el.offsetHeight/2)*k}; apply();
      graphSelect(node.id); el.classList.add("found");
      $("fpanel").querySelectorAll(".dep").forEach(d => d.classList.toggle("hitli", d.textContent.includes(f.name)));
      return;
    }
    S.sel = id;
    if (S.view === "form"){ S.step = F.blocks.find(b => b.id === f.block).step; if (!visible(f)) S.hidden = true; }
    render(true);
    if (S.view === "form") show($("fmain").querySelector(`.info[data-f="${q}"]`)?.closest(".ffl"));
    else show($("fmain").querySelector(S.view === "cards" ? `.frow[data-f="${q}"]` : `tr[data-f="${q}"]`));
  }
  window.FORM_VIEW = {type: () => S.type, reveal};

  /* ---------- общее ---------- */
  function panel(){
    const P = $("fpanel"), f = fieldById.get(S.sel);
    P.hidden = !f; if (!f) return;
    const block = F.blocks.find(b => b.id === f.block);
    const types = F.types.filter(t => f.t[t.id]).map(t => `<div class="dep">${mark(f.t[t.id])} ${t.id} · ${esc(t.short)}</div>`).join("");
    const conds = f.cond.map(c => condById.get(c)).map(c => `<div class="dep">если ${esc(c.label)} <span style="color:var(--muted)">· ${esc(F.drivers[c.driver])}</span></div>`).join("");
    const opens = F.conds.filter(c => c.driver === f.key).map(c => `<div class="dep">${esc(c.label)}: ${F.fields.filter(x => x.cond.includes(c.id)).map(x => esc(x.name)).join(", ")}</div>`).join("");
    P.innerHTML = `<button class="x" aria-label="Закрыть">×</button><div style="font-size:11.5px;color:var(--muted)">Шаг ${block.step} · ${esc(block.name)}</div><h3>${esc(f.name)}</h3>
      <div>${f.kind === "sum" ? "итог, считается из полей объектов" : `ключ <code>${esc(f.key)}</code> · ${esc(f.input)}`}${f.format ? ` · <code>${esc(f.format)}</code>` : ""}</div>
      ${f.auto[S.type] ? `<div class="dep">Форма подставляет сама ${esc(f.auto[S.type])}</div>` : ""}
      ${conds ? `<h4>Показывается</h4>${conds}` : ""}${opens ? `<h4>От этого поля зависят</h4>${opens}` : ""}<h4>В каких видах есть</h4>${types}`;
  }
  function types(){
    $("ftypes").innerHTML = `<div class="row">${F.types.map(t => `<button type="button" data-t="${t.id}" aria-pressed="${t.id === S.type}" data-tip="${esc(t.name)}">${t.id}</button>`).join("")}</div><div class="nm">${esc(typeById.get(S.type).name)}</div>`;
    fitTypes();
  }
  const fitTypes = () => { if (S.on) headerFit(); };   // порядок вытеснения в шапке общий для всех модулей
  function render(keep){
    const main = $("fmain"), top = main.scrollTop, left = main.scrollLeft;
    types(); legend();
    $("fmode").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === S.view));
    main.style.padding = S.view === "graph" ? "0" : "";
    if (S.view === "graph"){ S.sel = null; $("fpanel").hidden = true; drawGraph(); }
    else {
      main.innerHTML = S.view === "cards" ? cards() : S.view === "matrix" ? matrix() : sheet();
      panel(); centerMatrix();
      if (keep){ main.scrollTop = top; main.scrollLeft = left; } else main.scrollTop = 0;
    }
    history.replaceState(null, "", `#app-${S.view}-${S.type}`);
  }
  const setType = t => { if (t === S.type) return; S.type = t; if (S.view === "graph") S.sel = null; else if (S.sel && !has(fieldById.get(S.sel))) S.sel = null; render(true); };
  function turn(on){
    S.on = on; body.classList.toggle("fmode", on);
    if (on){ document.title = "Заявка АГР: бланки и порядок их заполнения"; render(); }
  }

  $("fmode").onclick = e => { const b = e.target.closest("button"); if (b && b.dataset.v !== S.view){ S.view = b.dataset.v; S.sel = null; render(); } };
  $("ftypes").onclick = e => { const b = e.target.closest("button"); if (b) setType(b.dataset.t); };
  $("fview").addEventListener("click", e => {
    if (e.target.closest("#fpanel .x")){ S.view === "graph" ? graphSelect(null) : (S.sel = null, render(true)); return; }
    const pick = e.target.closest(".pick");
    if (pick){ setType(pick.dataset.type); return; }
    const step = e.target.closest("[data-step]"), th = e.target.closest("th[data-t]"), f = e.target.closest("[data-f]");
    if (step){ S.step = +step.dataset.step; S.sel = null; render(); }
    else if (th) setType(th.dataset.t);
    else if (f){ e.preventDefault(); S.sel = f.dataset.f; panel(); $("fmain").querySelectorAll(".frow").forEach(r => r.classList.toggle("on", r.dataset.f === S.sel)); }
  });
  $("fview").addEventListener("change", e => {
    if (e.target.id === "fhid"){ S.hidden = e.target.checked; render(true); }
    else if (e.target.id === "fagree"){ S.agreed = e.target.checked; render(true); }
    else if (e.target.dataset.type){ S.type = e.target.dataset.type; S.sel = null; render(true); }
    else if (e.target.dataset.drv){ S.drv[e.target.dataset.drv] = e.target.value; render(true); }
  });
  document.addEventListener("keydown", e => {
    if (!S.on || e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (e.key === "Escape" && S.sel){ S.view === "graph" ? graphSelect(null) : (S.sel = null, render(true)); }
    const i = F.types.findIndex(t => t.id === S.type);
    if (e.key === "ArrowRight" && i < F.types.length-1) setType(F.types[i+1].id);
    if (e.key === "ArrowLeft" && i > 0) setType(F.types[i-1].id);
  });
  addEventListener("resize", () => { if (S.on) fitTypes(); });
  // смотрим на само поле графа: событие окна приходит раньше, чем устоится раскладка
  new ResizeObserver(() => {
    centerMatrix();
    if (touched || !$("fview").clientWidth) return;   // масштаб, выставленный руками, не трогаем
    if (S.on && S.view === "graph" && base) fit(); else T = null;
  }).observe($("fview"));
  addEventListener("modulechange", e => { const on = e.detail === "app"; if (on !== S.on) turn(on); else if (on) render(true); });

  const h = (window.FIRST_HASH || "").match(/^#app-(cards|graph|matrix|form)-(.+)$/);
  if (h && typeById.has(decodeURIComponent(h[2]))){ S.view = h[1]; S.type = decodeURIComponent(h[2]); }
  if (body.dataset.mod === "form" && !body.classList.contains("tmode") && !body.classList.contains("gmode")) turn(true);   // страницу открыли сразу по ссылке на заявку (экран TRM тоже особый)
})();
