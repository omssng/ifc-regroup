// Модуль «Транспорт (СТО): GeoJSON»: карта с исходными слоями по пилотной территории и требования в трёх частях.
// Данные: data-sto.js (требования и проверки) и data-sto-geo.js (слои). Оба подгружаются при первом открытии модуля.
// Источник этих файлов: SOURCE/ТРАНСПОРТ (СТО)/разработка требований/страница/
(() => {
  window.REGROUP_GEO = true;
  const body = document.body, header = document.querySelector("header");
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const TABS = [["src","Исходные данные"],["scheme","Раздел СТО"],["checks","Проверки"],["map","Карта"]];
  const TABS_PDF = [["sections","Разделы СТО"],["checks","Проверки"],["crit","Критерии"]];
  const HEAD = {geo:["Транспорт (СТО): GeoJSON","исходные данные, схема и проверки"], pdf:["Транспорт (СТО): PDF","разделы, проверки и критерии"]};
  const hash = (window.FIRST_HASH || location.hash).match(/^#(geo|pdf)-(map|src|scheme|checks|sections|crit)(?:-(cards|graph|table))?$/);
  const S = {on:false, mode:hash && hash[1] === "pdf" ? "pdf" : "geo", tab:hash && hash[1] === "geo" ? hash[2] : "src", ptab:hash && hash[1] === "pdf" ? hash[2] : "sections", hidden:new Set(["heritage","szz","bus_routes","a_bus","a_lanes","a_metro_lines","a_metro_st","a_parks","a_tram_ring","a_tram_stop","a_mono","a_access"]), base:"osm", users:[], src:true, srcOff:false, d3:false, view:(hash && hash[3]) || "cards", lightBy:{sat:true}, hiddenBase:new Set(), seenBase:new Set(), site:true, sel:null};
  let D, G, map, loading;

  const css = document.createElement("style");
  css.textContent = `
  body.gmode>header #hbar,body.gmode #lv,body.gmode #blob,body.gmode #mode,body.gmode #tables,body.gmode #graph,body.gmode #stub,body.gmode #dock,body.gmode #find{display:none!important}
  body:not(.gmode) #gview,body:not(.gmode) #gtitle,body:not(.gmode) #gtabs{display:none!important}
  body.gmode>header{justify-content:center;align-items:center;padding-top:0}
  body.gmode.t{display:flex;flex-direction:column;height:100vh}
  #gtitle{position:absolute;left:36px;top:50%;transform:translateY(-50%);line-height:1.35}
  #gtitle b{display:block;font-size:14px;color:var(--mc)}
  #gtitle div{font-size:12px;color:var(--muted)}
  #gtabs{display:flex;gap:4px;background:#eceef2;border-radius:10px;padding:3px}
  #gtabs button{border:0;background:none;border-radius:8px;padding:6px 14px;font:inherit;font-size:13px;color:var(--muted);cursor:pointer;white-space:nowrap}
  #gtabs button.on{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(16,24,40,.14)}
  @media (max-width:1250px){#gtitle{display:none}}
  #gview{flex:1;min-height:0;position:relative;display:flex}
  #gmapwrap{flex:1;display:flex;min-width:0}
  #gmap{flex:1;min-width:0;position:relative}
  #gbar{position:absolute;left:10px;top:10px;right:10px;z-index:2;display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px;pointer-events:none}
  #gbar>*{pointer-events:auto}
  #ggrp,#gfiles{display:flex;gap:3px;background:#fff;border-radius:8px;padding:3px;box-shadow:0 1px 4px rgba(16,24,40,.18)}
  #gbase{position:relative}
  #gbase small{font-size:9px;opacity:.7}
  #gbm{position:absolute;left:0;top:calc(100% + 6px);z-index:5;display:flex;flex-direction:column;min-width:100%;background:#fff;border-radius:8px;padding:3px;box-shadow:0 2px 10px rgba(16,24,40,.22)}
  #gbm[hidden]{display:none}
  #gbm button,#gbase #gbcur{border:0;background:none;border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;line-height:normal;cursor:pointer;color:var(--ink);text-align:left;white-space:nowrap}
  #gbm button:hover,#gbase #gbcur:hover{background:#eceef2}
  #gbm button.on{font-weight:600;background:#f1f2f5}
  #g3d,#gl{display:flex}
  #g3d,#gbase{border-left:1px solid #e3e5ea;padding-left:3px}
  #gbase{margin-left:0}
  #gl button[aria-pressed=true],#g3d button[aria-pressed=true]{background:#eceef2;color:var(--ink);font-weight:600}
  #g3d button,#gl button,#gfiles .btn{border:0;background:none;border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;line-height:normal;cursor:pointer;color:var(--muted);text-decoration:none;white-space:nowrap}
  #gfiles #gpick{border-left:1px solid #e3e5ea;border-radius:0 6px 6px 0;margin-left:3px;padding-left:13px}
  #g3d button:hover,#gl button:hover,#gfiles .btn:hover{background:#eceef2;color:var(--ink)}
  #gmsg{text-align:left;background:#fff;border-radius:8px;padding:7px 10px;font-size:12px;color:var(--ink);box-shadow:0 1px 4px rgba(16,24,40,.18);max-width:340px}
  #gmsg:empty{display:none}
  #gfl{position:absolute;left:4px;top:54px;padding:6px;z-index:3;display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-height:calc(100% - 130px);max-width:calc(100% - 80px);overflow-y:auto;overflow-x:hidden;pointer-events:none}
  #ggrp{position:absolute;right:0;top:0}
  .gf{pointer-events:auto;flex:none;display:flex;align-items:center;gap:8px;max-width:min(420px,70vw);background:#fff;border-radius:8px;padding:4px 4px 4px 10px;font-size:12px;color:var(--ink);box-shadow:0 1px 4px rgba(16,24,40,.18);cursor:pointer}
  .gf button.eye{width:22px;height:22px;margin:0 -5px 0 -6px;display:grid;place-items:center}
  .gf button.eye:hover{background:#f1f2f5}
  .gf i{width:12px;height:12px;border-radius:3px;background:var(--c);box-shadow:inset 0 0 0 2px var(--c)}
  .gf.off i{background:#fff}
  .gf.off b,.gf.off span{opacity:.45}
  .gf button.dlg{width:auto;padding:0 6px;font-size:11px}
  #gpanel{position:absolute;right:10px;top:52px;z-index:4;width:310px;max-height:calc(100% - 130px - var(--gdock,0px));overflow-y:auto;background:#fff;border-radius:12px;padding:10px 14px 12px;box-shadow:0 4px 18px rgba(16,24,40,.24);font-size:12px;color:var(--muted)}
  #gpanel[hidden]{display:none}
  #gpanel h4{margin:0 0 6px;font-size:12px;color:var(--ink)}
  #gpanel .layers{margin-bottom:6px}
  #gpanel label{display:flex;gap:7px;align-items:flex-start;min-height:20px;margin-bottom:2px;cursor:pointer;line-height:1.35}
  #gpanel label input,#gpanel summary input{margin:1px 0 0;cursor:pointer}
  #gpanel label i{width:11px;height:11px;border-radius:3px;flex:none;margin-top:2px}
  #gpanel label img{width:16px;height:16px;flex:none;margin:0 -2.5px}
  #gpanel label span{flex:1}
  #gpanel label small{color:#9aa1b0}
  #gpanel summary{display:flex;align-items:center;gap:7px;cursor:pointer;font-size:12px;font-weight:600;color:var(--ink);margin:0 0 3px;list-style:none}
  #gpanel summary::-webkit-details-marker{display:none}
  #gpanel summary::before{content:"▸";font-size:9px;color:#8a92a3;width:8px}
  #gpanel details[open]>summary::before{content:"▾"}
  #gpanel summary small{font-weight:400;color:#9aa1b0}
  #gpanel details>label{margin-left:23px}
  #gdockRow .attr{margin-top:6px;font-size:11px;color:#8a92a3;line-height:1.35}
  #gpick.on{background:var(--mc);color:#fff;border-color:var(--mc)}
  .gf b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .gf span{flex:none;color:#6b7280;white-space:nowrap}
  .gf button{flex:none;border:0;background:none;border-radius:6px;width:24px;height:24px;font-size:17px;line-height:1;color:#6b7280;cursor:pointer}
  .gf button:hover{background:#f1f2f5;color:#c2334d}
  #gdockRow{display:flex;justify-content:center;overflow-x:clip;padding:12px 0 14px;background:var(--panel);border-top:1px solid var(--line);font-size:12px;color:var(--muted)}
  #gdockIn{columns:5 200px;column-gap:30px;width:100%;max-width:1200px;padding:0 16px;max-height:44vh;overflow-y:auto;overflow-x:hidden}
  #gdockIn>*{break-inside:avoid;margin-bottom:14px}
  #gdockRow label{display:flex;gap:7px;align-items:flex-start;min-height:20px;margin-bottom:2px;cursor:pointer;line-height:1.35}
  #gdockRow label input{margin:1px 0 0;cursor:pointer}
  #gdockRow label i{width:11px;height:11px;border-radius:3px;flex:none;margin-top:2px}
  #gdockRow label img{width:16px;height:16px;flex:none;margin:0 -2.5px}
  #gdockRow label span{flex:1}
  #gdockRow .layers{min-width:0}
  #gdockRow summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--muted);margin:0 0 2px}
  #gdockRow summary small{font-weight:400}
  #gdockRow details>label{margin-left:4px}
  #gdockRow .layers h4+label{margin-top:0}
  #gdockRow .layers h4:not(:first-child){margin-top:9px}
  #gdockRow .miss{position:relative;padding-left:10px;margin-bottom:3px;line-height:1.35}
  #gdockRow .miss::before{content:"";position:absolute;left:0;top:6px;width:4px;height:4px;border-radius:50%;background:#c3c8d2}
  #gdockRow .links{width:220px}
  #gdockRow .links .li{white-space:normal;line-height:1.35;margin-bottom:3px}
  #gmap .maplibregl-ctrl-bottom-right,#gmap .maplibregl-ctrl-bottom-left{bottom:var(--gdock,0px)}
  #gbr{position:absolute;right:10px;bottom:calc(10px + var(--gdock,0px));z-index:6;display:flex;flex-direction:column;align-items:flex-end;gap:6px;pointer-events:none}
  #gbr>*{pointer-events:auto}
  #gcoord{position:absolute;left:10px;bottom:calc(10px + var(--gdock,0px));z-index:6;pointer-events:none;background:rgba(255,255,255,.93);border-radius:8px;padding:6px 10px;font:12px/1.5 ui-monospace,Consolas,monospace;color:var(--ink);box-shadow:0 1px 4px rgba(16,24,40,.18)}
  #gbase button{border:0;background:none;border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer;color:var(--muted)}
  #gbase button.on{background:#eceef2;color:var(--ink);font-weight:600}
  .gpop{font-size:12px;max-height:240px;overflow:auto}
  .gpop b{display:block;margin-bottom:4px}
  .gpop td{padding:1px 6px 1px 0;vertical-align:top}
  .gpop td:first-child{color:var(--muted);white-space:nowrap}
  #gdoc{flex:1;overflow:auto;padding:24px 20px calc(60px + var(--gdock,0px))}
  #gdoc .wrap{max-width:1080px;margin:0 auto}
  #gdoc h2{margin:0 0 4px;font-size:19px}
  #gdoc h3{margin:26px 0 4px;font-size:15px;color:var(--mc)}
  #gdoc svg.pack{display:block;width:100%;max-width:780px;margin:10px 0 4px}
  #gdoc p.lead{margin:0 0 6px;color:var(--muted);font-size:13px;max-width:820px}
  .gcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px;margin-top:10px;align-items:start}
  .gcard{background:#fff;border:1px solid var(--line);border-radius:10px;padding:11px 13px;font-size:13px}
  .gcard b{display:block;margin-bottom:5px;font-size:13.5px}
  .gcard .t{display:inline-block;font-size:11px;border-radius:5px;padding:0 6px;margin:0 4px 4px 0;background:#eef0f4;color:#555f70}
  .gcard .t.new{background:#e6f4ea;color:#1e7b3a}
  .gcard .t.changed{background:#fff2d9;color:#8a5a00}
  .gcard .t.tr{background:color-mix(in srgb,var(--mc) 12%,#fff);color:var(--mc)}
  .gcard .kv{margin:3px 0}
  .gcard .kv span{color:var(--muted)}
  .gcard summary{cursor:pointer;color:var(--mc);margin-top:5px;font-size:12.5px}
  .gcard code{font-size:11.5px;color:var(--muted)}
  #gdoc table{width:100%;border-collapse:collapse;background:#fff;font-size:12.5px;margin-top:10px}
  #gdoc th,#gdoc td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}
  #gdoc th{background:#f6f7f9;font-weight:600}
  @media (min-width:1000px){#gdoc td.ck{white-space:nowrap}}
  #gdoc td.n{white-space:nowrap}
  #gdoc ol.rq{padding:0;list-style:none;font-size:13px}
  #gdoc ol.rq li{background:#fff;border:1px solid var(--line);border-radius:8px;padding:8px 12px;margin-top:6px}
  #gdoc ol.rq b{color:var(--mc);margin-right:8px}
  #gchecks{flex:1;min-width:0;display:flex;flex-direction:column}
  #gchecks #gdoc{padding-top:14px}
  #gchecks .lane h2{margin:0 0 3px}
  #gchecks .wrap h3:first-child{margin-top:4px}
  a.dl{color:var(--mc);text-decoration:underline dotted;text-underline-offset:3px;cursor:pointer}
  a.dl span{opacity:.75}
  a.dl:hover{text-decoration:underline}
  #gchecks .lane h2{font-size:13px}
  .gnote{text-align:center;margin:22px auto 0!important}
  #gg{flex:1;min-height:0;position:relative;overflow:hidden;cursor:grab;touch-action:none;user-select:none}
  #ggw{position:absolute;left:0;top:0;transform-origin:0 0}
  #ggw svg{position:absolute;left:0;top:0;overflow:visible}
  #ggw .e{opacity:.6;stroke-width:1.8}
  #ggw .e.scope{stroke-dasharray:6 4}
  #ggw .e.torep{display:none;stroke:#5f6b82;stroke-width:1.2}
  #ggw.focus .e{opacity:.06}
  #ggw.focus .e.hi{opacity:.95;stroke-width:2.4}
  #ggw.rfocus .e{opacity:.06}
  #ggw.rfocus .e.torep{display:inline;opacity:.5}
    #ggp{position:absolute;right:0;top:0;bottom:var(--gdock,0px);width:340px;max-width:90vw;background:var(--panel);border-left:1px solid var(--line);padding:14px 16px;overflow:auto;cursor:auto;user-select:text;touch-action:auto}
  #ggp .x{float:right;border:1px solid var(--line);background:var(--panel);border-radius:8px;min-width:34px;height:34px;cursor:pointer}
  #ggp h3{font-size:15px;margin:2px 0 4px}
  #ggp h4{font-size:12px;margin:14px 0 2px;color:var(--muted)}
  #ggp .dep{font-size:12px;padding:3px 0;border-top:1px dotted var(--line)}
  #ggp .dep small{display:block;color:var(--muted)}
  body:not(.gmode) #gseg,body:not(.gmode) #gdock{display:none!important}
  #gseg{position:absolute;right:16px;top:50%;transform:translateY(-50%);z-index:2}
  #gdock{position:fixed;left:var(--side);right:0;bottom:0;z-index:8}
  #gdockBtn{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);width:48px;height:21px;padding:0;display:flex;align-items:center;justify-content:center;background:var(--panel);color:var(--muted);border:1px solid var(--line);border-bottom:0;border-radius:8px 8px 0 0;box-shadow:0 -3px 10px rgba(16,24,40,.12);clip-path:inset(-14px -14px 0 -14px);cursor:pointer}
  #gdockBtn:hover{color:var(--ink)}
  #gdockBtn[aria-expanded=true]{bottom:calc(100% - 1px)}
  #gdockBtn[aria-expanded=true] svg{transform:rotate(180deg)}
  #gdockRow h4{margin:0 0 5px;font-size:12px;color:var(--ink);white-space:nowrap}
  #gdockRow .li{display:flex;align-items:center;gap:7px;min-height:20px;white-space:nowrap}
  #gdockRow .sw{width:11px;height:11px;border-radius:3px;flex:none}
  #gdockRow .ln{width:22px;height:0;border-top:2px solid;flex:none}
  #gdockRow .ln.gate{border-color:var(--k-gate)}
  #gdockRow .ln.data{border-color:var(--k-data)}
  #gdockRow .ln.scope{border-color:var(--k-scope);border-top-style:dashed}
  #gdockRow .txt p{margin:0 0 5px}
  @media (max-width:1150px){body.gmode>header{flex-wrap:wrap;gap:6px;padding:6px}#gseg{position:static;transform:none}}
  `;
  document.head.append(css);
  header.insertAdjacentHTML("beforeend", `<div id="gtitle"><b>Транспорт (СТО): GeoJSON</b><div>исходные данные, схема и проверки</div></div>
    <div id="gtabs">${TABS.map(([k,t]) => `<button type="button" data-t="${k}">${t}</button>`).join("")}</div>`);
  const view = document.createElement("div"); view.id = "gview"; $("dock").before(view);
  const VIEWS = [["cards","Карточки"],["graph","Граф"],["table","Таблицы"]];
  header.insertAdjacentHTML("beforeend", `<div class="seg" id="gseg">${VIEWS.map(([k,n]) => `<button type="button" data-v="${k}">${n}</button>`).join("")}</div>`);
  $("dock").insertAdjacentHTML("afterend", `<div id="gdock"><button type="button" id="gdockBtn" aria-label="Условные обозначения" title="Условные обозначения" aria-expanded="false" aria-controls="gdockRow"><svg width="14" height="8" viewBox="0 0 14 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 7l6-6 6 6"/></svg></button><div id="gdockRow" hidden></div></div>`);
  const dockVar = () => document.documentElement.style.setProperty("--gdock", $("gdockRow").offsetHeight + "px");
  // подвал уменьшается вместе с окном, как у IFC-чекера; если пришлось бы мельчить сильнее 0,6, столбики переносятся
  function dockFit(){
    dockVar();
  }
  new ResizeObserver(() => { if (S.on) dockFit(); }).observe(view);
  $("gdockBtn").onclick = () => { const row = $("gdockRow"); row.hidden = !row.hidden; $("gdockBtn").setAttribute("aria-expanded", !row.hidden); dockFit(); };

  /* ---------- загрузка данных и библиотек только когда модуль открыт ---------- */
  const add = src => new Promise((ok, fail) => {
    const s = document.createElement("script"); s.src = src; s.onload = ok;
    s.onerror = () => fail(new Error("не загрузился файл " + src)); document.head.append(s);
  });
  function load(){
    if (loading) return loading;
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://unpkg.com/maplibre-gl@5.17.0/dist/maplibre-gl.css"; document.head.append(l);
    loading = Promise.all([add("data-sto.js?v=87985c67"), add("data-sto-geo.js?v=60607cd9"),
      add("https://unpkg.com/maplibre-gl@5.17.0/dist/maplibre-gl.js"), add("https://unpkg.com/proj4@2.15.0/dist/proj4.js")])
      .then(() => { D = window.STO; G = window.STO_GEO; proj4.defs("MSK77", G.proj4); });
    return loading;
  }

  /* ---------- карта ---------- */
  const fc = features => ({type:"FeatureCollection", features});
  // значки точечных слоёв: метро и остановки (векторные, 48 × 48)
  const svg = body => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48">${body}</svg>`);
  const ICONS = {
    metro_entr:{size:[.42,.66], src:svg(`<circle cx="24" cy="24" r="22" fill="#e31e0f" stroke="#fff" stroke-width="3"/><path fill="#fff" transform="translate(6.5 9.5) scale(.07)" d="M170 45L251 198L330 45L440 322H466V344H312V322H342L311 235L251 343L187 235L156 322H187V344H31V322H60Z"/>`)},
    stops:{size:[.34,.56], src:svg(`<rect x="2" y="2" width="44" height="44" rx="10" fill="#0a7fc2" stroke="#fff" stroke-width="3"/><path fill="#fff" d="M13 14q0-4 4-4h14q4 0 4 4v20H13zM15 34h5v3q0 1.5-1.5 1.5h-2q-1.5 0-1.5-1.5zM28 34h5v3q0 1.5-1.5 1.5h-2q-1.5 0-1.5-1.5z"/><g fill="#0a7fc2"><rect x="18.5" y="12" width="11" height="2.2" rx="1"/><rect x="15.5" y="16.5" width="7.7" height="10" rx="1.2"/><rect x="24.8" y="16.5" width="7.7" height="10" rx="1.2"/><circle cx="17.5" cy="30" r="1.9"/><circle cx="30.5" cy="30" r="1.9"/></g>`)},
  };
  const loadIcons = () => Promise.all(Object.entries(ICONS).map(([id, i]) => new Promise(ok => {
    const img = new Image(96, 96);
    img.onload = () => { map.addImage(id, img, {pixelRatio:2}); ok(); };
    img.onerror = ok; img.src = i.src;
  })));
  const eachPoint = (c, f) => typeof c[0] === "number" ? f(c) : c.forEach(x => eachPoint(x, f));
  const mapCoords = (c, f) => typeof c[0] === "number" ? f(c) : c.map(x => mapCoords(x, f));
  const kinds = l => ({
    "Point": l.features.some(f => f.geometry.type.endsWith("Point")),
    "Line": l.features.some(f => f.geometry.type.endsWith("LineString")),
    "Polygon": l.features.some(f => f.geometry.type.endsWith("Polygon")),
  });
  const allLayers = () => [...S.users, ...S.users.flatMap(u => u.parts || [])];
  const visible = id => !S.hidden.has(id);
  // слой выдачи виден, когда видна сама выдача и слой не выключен в подвале
  const partVisible = l => l.parent ? visible(l.parent) && !S.hiddenBase.has(l.base) : visible(l.id);
  const FILE_COLORS = ["#111827","#7c3aed","#ea580c","#0f766e","#be185d","#1d4ed8"];
  let fileNo = 0;
  const layerIds = id => [id+"-f", id+"-o", id+"-c", id+"-l", id+"-p", id+"-b"].filter(x => map.getLayer(x));
  function addLayer(l){
    map.addSource(l.id, {type:"geojson", data:fc(l.features)});
    const bid = l.base || l.id, k = kinds(l), c = l.color, vis = {visibility:partVisible(l) ? "visible" : "none"};
    if (k.Polygon){
      const fill = {buildings:.55, land:.04, szz:.1, heritage:.3}[bid] ?? .2;
      map.addLayer({id:l.id+"-f", type:"fill", source:l.id, filter:["==",["geometry-type"],"Polygon"], layout:vis, paint:{"fill-color":c, "fill-opacity":fill}});
      map.addLayer({id:l.id+"-o", type:"line", source:l.id, filter:["==",["geometry-type"],"Polygon"], layout:vis,
        paint:{"line-color":c, "line-width":bid === "land" ? .9 : .8, "line-opacity":bid === "land" ? .7 : 1, ...(bid === "szz" ? {"line-dasharray":[3,2]} : {})}});
    }
    // дороги белые, как на картах-подложках; тёмная кайма отделяет их от светлого фона
    if (k.Line && bid === "road_graph") map.addLayer({id:l.id+"-c", type:"line", source:l.id, filter:["==",["geometry-type"],"LineString"], layout:{...vis, "line-cap":"round", "line-join":"round"},
      paint:{"line-color":"#6b7280", "line-width":["interpolate",["linear"],["zoom"],13,3.4,17,9]}});
    if (k.Line) map.addLayer({id:l.id+"-l", type:"line", source:l.id, filter:["==",["geometry-type"],"LineString"], layout:{...vis, "line-cap":"round"},
      paint:{"line-color":c, "line-width":bid === "road_graph" ? ["interpolate",["linear"],["zoom"],13,1.8,17,6] : ["interpolate",["linear"],["zoom"],13,1.4,17,3.2], "line-opacity":.9}});
    if (k.Point && ICONS[bid] && map.hasImage(bid)) map.addLayer({id:l.id+"-p", type:"symbol", source:l.id, filter:["==",["geometry-type"],"Point"],
      layout:{...vis, "icon-image":bid, "icon-allow-overlap":true, "icon-size":["interpolate",["linear"],["zoom"],13,ICONS[bid].size[0],17,ICONS[bid].size[1]]}});
    else if (k.Point) map.addLayer({id:l.id+"-p", type:"circle", source:l.id, filter:["==",["geometry-type"],"Point"], layout:vis,
      paint:{"circle-color":c, "circle-radius":["interpolate",["linear"],["zoom"],13,3,17,7], "circle-stroke-color":"#fff", "circle-stroke-width":1.5}});
  }
  const TILES = {
    osm:["https://tile.openstreetmap.org/{z}/{x}/{y}.png", "© OpenStreetMap"],
    sat:["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", "Esri, Maxar, Earthstar Geographics"],
    none:null,
  };
  // высветление подложки «как через матовое стекло»: [светлая, обычная]
  const LIGHT = {
    "base-osm":{"raster-saturation":[-.8,-.8], "raster-opacity":[.75,.75]},
    "base-sat":{"raster-saturation":[-.2,0], "raster-contrast":[-.08,0], "raster-brightness-min":[.2,0], "raster-opacity":[.6,1]},
  };
  const basePaint = id => Object.fromEntries(Object.entries(LIGHT[id]).map(([k,v]) => [k, v[S.lightBy[id.slice(5)] ? 0 : 1]]));
  function setLight(on){
    if (S.lightBy[S.base] !== undefined) S.lightBy[S.base] = on;      // галочка относится к выбранной подложке
    Object.keys(LIGHT).forEach(id => Object.entries(basePaint(id)).forEach(([k,v]) => map.setPaintProperty(id, k, v)));
  }
  function setBase(id){
    S.base = id;
    ["osm","sat"].forEach(k => map.setLayoutProperty("base-"+k, "visibility", k === id ? "visible" : "none"));
    const lb = document.querySelector("[data-light]"); if (lb){ lb.checked = !!S.lightBy[id]; lb.disabled = S.lightBy[id] === undefined; }
    $("gbase").querySelectorAll("#gbm button").forEach(b => b.classList.toggle("on", b.dataset.b === id));
    $("gbcur").innerHTML = ({osm:"Схема", sat:"Спутник", none:"Без подложки"}[id]) + ' <small>▾</small>';
  }
  // объёмные здания: высоты из OpenStreetMap (векторные плитки OpenFreeMap), в присланных слоях этажности и высот нет
  // плоский вид: север сверху, поворот и наклон отключены; в режиме 3D они включаются
  function lock2d(lock){
    const f = lock ? "disable" : "enable";
    map.dragRotate[f](); map.touchPitch[f](); map.touchZoomRotate[lock ? "disableRotation" : "enableRotation"](); map.keyboard[lock ? "disableRotation" : "enableRotation"]();
    map.setMaxPitch(lock ? 0 : 70);
  }
  function set3d(on, move = true){
    // вместе с объёмом включаются маршруты автобусов; при выключении гаснут, только если их включил объём
    if (on && S.hidden.has("bus_routes")){ showLayer("bus_routes", true); S.busBy3d = true; }
    else if (!on && S.busBy3d){ showLayer("bus_routes", false); S.busBy3d = false; }
    S.d3 = on;
    if (on && !map.getLayer("osm3d")){
      map.addSource("ofm", {type:"vector", url:"https://tiles.openfreemap.org/planet"});
      map.addLayer({id:"osm3d", type:"fill-extrusion", source:"ofm", "source-layer":"building", minzoom:13,
        paint:{"fill-extrusion-color":"#e3f3fd", "fill-extrusion-opacity":.72,
          "fill-extrusion-height":["coalesce",["get","render_height"],6], "fill-extrusion-base":["coalesce",["get","render_min_height"],0]}},
        map.getLayer("stops-p") ? "stops-p" : undefined);
    }
    if (map.getLayer("osm3d")) map.setLayoutProperty("osm3d", "visibility", on ? "visible" : "none");
    if (on) lock2d(false);
    if (move) map.easeTo({pitch:on ? 55 : 0, bearing:on ? map.getBearing() : 0, zoom:on ? Math.max(map.getZoom(), 15) : map.getZoom(), duration:700});
    if (!on){ if (move) setTimeout(() => lock2d(true), 760); else lock2d(true); }
    $("g3d").firstElementChild.setAttribute("aria-pressed", on);
    $("g3d").firstElementChild.textContent = on ? "2D" : "3D";
    const box = $("gdockRow").querySelector("[data-3d]"); if (box) box.checked = on;
  }
  function showLayer(id, on){
    on ? S.hidden.delete(id) : S.hidden.add(id);
    layerIds(id).forEach(x => map.setLayoutProperty(x, "visibility", visible(id) ? "visible" : "none"));
    const u = S.users.find(l => l.id === id);
    (u?.parts || []).forEach(pp => layerIds(pp.id).forEach(x => map.setLayoutProperty(x, "visibility", partVisible(pp) ? "visible" : "none")));
    const box = $("gdockRow").querySelector(`[data-l="${id}"]`); if (box) box.checked = on;
    if (u) files();
  }
  function drawMap(){
    const [w,s,e,n] = G.box;
    // при открытии видно чуть больше выдачи: по 200 м поля с каждой стороны от границы
    const dy = 200 / 111320, dx = dy / Math.cos((s + n) / 2 * Math.PI / 180);
    map = new maplibregl.Map({container:"gmapc", bounds:[[w-dx,s-dy],[e+dx,n+dy]], fitBoundsOptions:{padding:30}, attributionControl:false,
      style:{version:8, sources:Object.fromEntries(["osm","sat"].map(k => [k, {type:"raster", tiles:[TILES[k][0]], tileSize:256, maxzoom:19, attribution:TILES[k][1]}])),
        layers:[{id:"bg", type:"background", paint:{"background-color":"#f2f2f3"}},
          {id:"base-osm", type:"raster", source:"osm", paint:basePaint("base-osm")},
          {id:"base-sat", type:"raster", source:"sat", layout:{visibility:"none"}, paint:basePaint("base-sat")}]}});
    lock2d(true);
    map.on("load", async () => {
      await loadIcons();
      S.users.forEach(l => l.frame ? addIssue(l) : addLayer(l)); raiseFrames(); files();
      setBase(S.base);
      if (S.d3) set3d(true);
    });
    map.on("mousemove", ev => {
      const {lng, lat} = ev.lngLat, [x,y] = proj4("WGS84", "MSK77", [lng, lat]);
      $("gcoord").innerHTML = `МСК-77&nbsp; x ${x.toFixed(1)}&nbsp; y ${y.toFixed(1)}<br>WGS 84&nbsp; ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    });
    map.on("click", ev => {
      if (S.pick) return placeIssue(ev.lngLat);
      const ids = allLayers().flatMap(l => layerIds(l.id));
      const box = [[ev.point.x-4, ev.point.y-4], [ev.point.x+4, ev.point.y+4]];
      const hit = map.queryRenderedFeatures(box, {layers:ids})
        .sort((a,b) => "flcs".indexOf(b.layer.type[0]) - "flcs".indexOf(a.layer.type[0]))[0];
      if (!hit) return;
      const l = allLayers().find(q => q.id === hit.source); if (!l) return;
      const rows = Object.entries(hit.properties).filter(([,v]) => v !== null && v !== "" && v !== "null").map(([k,v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("");
      new maplibregl.Popup({maxWidth:"340px"}).setLngLat(ev.lngLat).setHTML(`<div class="gpop"><b>${esc(l.title)}</b><table>${rows}</table></div>`).addTo(map);
    });
    map.on("mousemove", ev => { if (map.isStyleLoaded()) map.getCanvas().style.cursor = S.pick ? "crosshair" : map.queryRenderedFeatures(ev.point, {layers:allLayers().flatMap(l => layerIds(l.id))}).length ? "pointer" : ""; });
  }
  function showBase(code, on){
    on ? S.hiddenBase.delete(code) : S.hiddenBase.add(code);
    S.users.flatMap(u => u.parts || []).filter(q => q.base === code).forEach(pp => layerIds(pp.id).forEach(x => map.setLayoutProperty(x, "visibility", partVisible(pp) ? "visible" : "none")));
  }
  // слои из всех выдач одним списком: слой, который принесла новая выдача, появляется в подвале сам
  const GROUP_ORDER = ["Транспорт","Земля и здания","Социальные объекты","Ограничения и природа"];
  function layersBlock(){
    const by = new Map();
    S.users.flatMap(u => u.parts || []).forEach(q => { const e = by.get(q.base) || {base:q.base, title:q.title, color:q.color, group:q.group, n:0}; e.n += q.features.length; by.set(q.base, e); });
    const names = [...new Set([...by.values()].map(e => e.group))].sort((a, b) => (GROUP_ORDER.indexOf(a) + 1 || 99) - (GROUP_ORDER.indexOf(b) + 1 || 99));
    const item = e => `<label><input type="checkbox" data-base="${e.base}"${S.hiddenBase.has(e.base) ? "" : " checked"}>${ICONS[e.base] ? `<img src="${ICONS[e.base].src}" alt="">` : `<i style="background:${e.color}"></i>`}<span>${esc(e.title)}</span><small>${e.n}</small></label>`;
    return names.map(g => { const l = [...by.values()].filter(e => e.group === g);
      return `<details${l.some(e => !S.hiddenBase.has(e.base)) ? " open" : ""}><summary><input type="checkbox" data-grp="${esc(g)}" title="Включить или выключить всю группу">${esc(g)} <small>${l.length}</small></summary>${l.map(item).join("")}</details>`; }).join("");
  }
  function syncGroups(){
    document.querySelectorAll("#gpanel details").forEach(d => {
      const items = [...d.querySelectorAll("[data-base]")], on = items.filter(c => c.checked).length, g = d.querySelector("[data-grp]"); if (!g) return;
      g.checked = on === items.length; g.indeterminate = on > 0 && on < items.length;
    });
  }
  function renderPanel(){
    const el = $("gpanel"); if (!el) return;
    const n = new Set(S.users.flatMap(u => (u.parts || []).map(q => q.base))).size;
    const mine = S.users.filter(u => !u.frame);
    const files = mine.length ? `<details open><summary>Ваши файлы <small>${mine.length}</small></summary>${mine.map(l => `<label><input type="checkbox" data-l="${l.id}"${S.hidden.has(l.id) ? "" : " checked"}><i style="background:${l.color}"></i><span>${esc(l.title)}</span><small>${l.features.length}</small></label>`).join("")}</details>` : "";
    el.innerHTML = `<h4>Слои на карте: ${n + mine.length}</h4>${layersBlock()}${files}`; syncGroups();
  }
  function list(){
    const item = l => `<label><input type="checkbox" data-l="${l.id}"${S.hidden.has(l.id) ? "" : " checked"}><i style="background:${l.color}"></i><span>${esc(l.title)}</span><small>${l.features.length}</small></label>`;
    const d3 = `<label><input type="checkbox" data-3d${S.d3 ? " checked" : ""}><i style="background:#e3f3fd;box-shadow:inset 0 0 0 1.5px #8fb4cc"></i><span>Объёмные здания (3D, по OpenStreetMap)</span></label>`;
    const light = `<h4>Подложка</h4><label><input type="checkbox" data-light${S.lightBy[S.base] ? " checked" : ""}${S.lightBy[S.base] === undefined ? " disabled" : ""}><i style="background:#fff;box-shadow:inset 0 0 0 1.5px #c3c8d2"></i><span>Высветлить спутник</span></label>${d3}<div class="attr">Подложки: © OpenStreetMap; Esri, Maxar, Earthstar Geographics</div>`;
    const mine = S.users.filter(u => !u.frame);
    $("gdockRow").innerHTML = `<div id="gdockIn"><div class="layers">${light}</div>`
      + `<div class="missing"><h4>Нет в присланных данных</h4>${D.missing.map(t => `<div class="miss">${esc(t)}</div>`).join("")}</div>`
      + `<div class="txt"><h4>Пример территории</h4><p>Первая выдача это пример: участок на 4-й Магистральной и буфер 800 м. Пунктир это граница выдачи.</p><p>Пересчёт в МСК-77 тот же, что в нашем чекере. Для официальных расчётов нужны параметры из выдачи ДГП.</p></div></div>`;
    $("gdock").hidden = false; dockFit(); renderPanel();
  }
  const boundsOf = l => { const b = new maplibregl.LngLatBounds(); l.features.forEach(f => eachPoint(f.geometry.coordinates, p => b.extend(p))); return b; };
  const zoomTo = l => map.fitBounds(l.frame ? [[l.frame[0], l.frame[1]], [l.frame[2], l.frame[3]]] : boundsOf(l), {padding:60, maxZoom:17});
  // плашки загруженных файлов: щелчок приближает, крестик убирает слой
  function files(){
    $("gfl").innerHTML = S.users.map(l => `<div class="gf${S.hidden.has(l.id) ? " off" : ""}" data-f="${l.id}" title="${esc(l.title)}${l.frame ? ", центр x " + Math.round(l.center[0]) + " y " + Math.round(l.center[1]) + " (МСК-77), " + l.features.length + " " + plural(l.features.length,"объект","объекта","объектов") : ""}. ${l.frame ? (l.server ? "Данные слоёв ДГП в квадрате выдачи с буфером 800 м вокруг выбранной точки." : "Квадрат выдачи с буфером 800 м вокруг выбранной точки.") : "Система координат файла: " + l.crs + "."} Щелчок приблизит к слою."><button type="button" class="eye" title="Скрыть или показать"><i style="--c:${l.color}"></i></button><b>${esc(l.title)}</b><span>${l.features.length} ${plural(l.features.length,"объект","объекта","объектов")}${l.frame ? "" : " · " + l.crs}</span>${l.frame ? `${l.gpkg ? `<button type="button" class="dlb dlg" title="Скачать выдачу пакетом GeoPackage, МСК-77">gpkg</button>` : ""}<button type="button" class="dlb" title="Скачать выдачу GeoJSON">↓</button>` : ""}<button type="button" class="del" title="Убрать слой" aria-label="Убрать слой">×</button></div>`).join("");
  }
  function removeFile(id){
    (S.users.find(l => l.id === id)?.parts || []).forEach(pp => { layerIds(pp.id).forEach(x => map.removeLayer(x)); if (map.getSource(pp.id)) map.removeSource(pp.id); });
    layerIds(id).forEach(x => map.removeLayer(x)); [id, id + "-bs"].forEach(x => { if (map.getSource(x)) map.removeSource(x); });
    S.users = S.users.filter(l => l.id !== id); S.hidden.delete(id); say(""); files(); list();
  }
  // сообщения живут 15 секунд и пропадают
  let sayTimer;
  function say(text, ms = 15000){
    const el = $("gmsg"); if (!el) return;
    el.textContent = text; clearTimeout(sayTimer);
    if (text) sayTimer = setTimeout(() => { el.textContent = ""; }, ms);
  }
  // новое место выдачи: квадрат того же размера, что у примера (участок плюс буфер 800 м); на карте только рамка, данные из загруженных слоёв внутри неё считаются и скачиваются кнопкой ↓ на плашке
  let issueNo = 0;
  // короткий уникальный код выдачи: 6 знаков без похожих (0/O, 1/I)
  const usedIds = new Set();
  function newId(){
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s;
    do { s = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => A[b % A.length]).join(""); } while (usedIds.has(s));
    usedIds.add(s); return s;
  }
  function pickIssue(on){
    S.pick = on; $("gpick").classList.toggle("on", on); map.getCanvas().style.cursor = on ? "crosshair" : "";
    say(on ? "Щёлкните по карте: вокруг точки построится выдача с буфером 800 м. Esc отменяет." : "");
  }
  // сервис выдачи на NAS: режет слои ДГП по любой точке; страница с GitHub Pages его не видит (https), локальная и со страницей с NAS видит
  const PUBLIC_API = "https://sto-vydacha.duckdns.org:8443";      // публичный адрес сервиса выдачи (https, сертификат Let's Encrypt)
  async function apiBase(){
    if (S.api !== undefined) return S.api;
    const cands = location.protocol === "https:" ? [PUBLIC_API] : [...new Set(["http://192.168.1.50:8797", location.origin, PUBLIC_API])];
    cands.splice(0, cands.length, ...cands.filter(Boolean));
    for (const c of cands){
      try { const r = await fetch(c + "/api/ping", {signal:AbortSignal.timeout(1500)}); if ((await r.json()).ok) return S.api = c; } catch (e) {}
    }
    return S.api = "";
  }
  const ORDER = ["szz","land","heritage","buildings","schools","clinics","road_graph","bus_routes","stops","metro_entr"];
  // границы выдач и участка всегда поверх слоёв и файлов
  function raiseFrames(){
    S.users.filter(u => u.frame).flatMap(u => [u.id + "-c", u.id + "-b"]).forEach(id => { if (map.getLayer(id)) map.moveLayer(id); });
  }
  const RED = "#d92d20";      // красные линии всегда красные
  const OFF = ["heritage","szz","bus_routes"];
  // одинаковые по смыслу группы из примера и из сервиса объединяем
  const GMAP = {"Архивные слои":"Архив", "Ограничения":"Ограничения и природа", "Окружение":"Социальные объекты"};
  // слои выдачи: выключены архивные, дополнительные и те, что выключены в примере по умолчанию
  function mkParts(num, layers){
    const parts = layers.filter(q => q.features.length).sort((a,b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id))
      .map(q => ({id:"user" + num + "_" + q.id, parent:"user" + num, base:q.id, group:GMAP[q.group] || q.group, title:q.title, color:/^красные линии/i.test(q.title) ? RED : q.color, crs:"WGS 84", features:q.features,
        off:q.extra || q.id.startsWith("a_") || OFF.includes(q.id)}));
    parts.forEach(q => { if (!S.seenBase.has(q.base)){ S.seenBase.add(q.base); if (q.off) S.hiddenBase.add(q.base); } });
    return parts;
  }
  // выдача по умолчанию устроена так же, как все остальные: это «Выдача 1» из данных примера
  function defaultIssue(){
    const [w,s,e,n] = G.box;
    return {id:"user0", title:newId(), color:FILE_COLORS[0], crs:"WGS 84", frame:G.box, center:proj4("WGS84", "MSK77", [(w + e) / 2, (s + n) / 2]), parts:mkParts(0, G.layers),
      features:G.layers.flatMap(q => q.features.map(f => ({...f, properties:{layer:q.id, ...f.properties}}))), gpkg:"пилот_МСК77.gpkg", server:true};
  }
  function addIssue(l){
    const [w,s,e,n] = l.frame, ring = [[w,s],[e,s],[e,n],[w,n],[w,s]];
    map.addSource(l.id + "-bs", {type:"geojson", data:fc([{type:"Feature", properties:{}, geometry:{type:"Polygon", coordinates:[ring]}}])});
    const lay = {"line-join":"round", visibility:visible(l.id) ? "visible" : "none"};
    map.addLayer({id:l.id + "-c", type:"line", source:l.id + "-bs", layout:lay, paint:{"line-color":"#fff", "line-width":7}});
    map.addLayer({id:l.id + "-b", type:"line", source:l.id + "-bs", layout:lay, paint:{"line-color":l.color, "line-width":3.2, "line-dasharray":[3,2]}});
    (l.parts || []).forEach(addLayer);
    raiseFrames();
  }
  async function placeIssue(ll){
    pickIssue(false);
    const api = await apiBase(), msg = {set textContent(v){ say(v); }}, k = ++issueNo, num = fileNo++, color = FILE_COLORS[num % FILE_COLORS.length];
    let l;
    if (api){
      msg.textContent = "Запрашиваю данные у сервера выдачи…";
      try {
        const r = await fetch(`${api}/api/cut?lng=${ll.lng}&lat=${ll.lat}`); const d = await r.json(); if (d.error) throw new Error(d.error);
        const parts = mkParts(num, d.layers);
        l = {id:"user" + num, title:newId(), color, crs:"WGS 84", frame:d.box, center:proj4("WGS84", "MSK77", [ll.lng, ll.lat]), parts,
          features:d.layers.flatMap(q => q.features.map(f => ({...f, properties:{layer:q.id, ...f.properties}}))),
          gpkg:`${api}/api/cut.gpkg?lng=${ll.lng}&lat=${ll.lat}`, server:true};
      } catch (e) { msg.textContent = "Сервер выдачи не ответил: " + e.message; issueNo--; fileNo--; return; }
    } else {
      const [w,s,e,n] = G.box, hy = (n - s) / 2, hx = (e - w) / 2;
      const frame = [ll.lng - hx, ll.lat - hy, ll.lng + hx, ll.lat + hy];
      const inFrame = f => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; eachPoint(f.geometry.coordinates, p => { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); });
        return a <= frame[2] && c >= frame[0] && b <= frame[3] && d >= frame[1]; };
      const cutL = G.layers.map(q => ({...q, features:q.features.filter(inFrame).map(f => ({...f, properties:{layer:q.id, ...f.properties}}))}));
      l = {id:"user" + num, title:newId(), color, crs:"WGS 84", features:cutL.flatMap(q => q.features), parts:mkParts(num, cutL), frame, center:proj4("WGS84", "MSK77", [ll.lng, ll.lat])};
    }
    S.users.push(l); addIssue(l); list(); files(); zoomTo(l);
    msg.textContent = l.features.length ? "" : "В этой области в загруженных слоях данных нет. Откройте городские слои кнопкой «Загрузить GeoJSON» и задайте место ещё раз.";
  }
  // «Выдача 1» открывается из пилотного фрагмента сразу, а когда отвечает сервис, заменяется полной: со всеми слоями ДГП
  async function upgradeDefault(){
    const api = await apiBase(); if (!api) return;
    const [w,s,e,n] = G.box, lng = (w + e) / 2, lat = (s + n) / 2;
    try {
      const r = await fetch(`${api}/api/cut?lng=${lng}&lat=${lat}`); const d = await r.json(); if (d.error) throw new Error(d.error);
      if (!map.loaded() && !map.isStyleLoaded()) await new Promise(ok => map.once("load", ok));
      const old = S.users.find(u => u.id === "user0"); if (!old) return;        // пользователь уже удалил
      const hid = S.hidden.has("user0");
      removeFile("user0");
      const l = {id:"user0", title:old.title, color:old.color, crs:"WGS 84", frame:d.box, center:old.center, parts:mkParts(0, d.layers),
        features:d.layers.flatMap(q => q.features.map(f => ({...f, properties:{layer:q.id, ...f.properties}}))),
        gpkg:`${api}/api/cut.gpkg?lng=${lng}&lat=${lat}`, server:true};
      S.users.unshift(l); if (hid) S.hidden.add("user0");
      addIssue(l); list(); files();
    } catch (e) { /* без сервиса остаётся пилотный фрагмент */ }
  }
  async function downloadGpkg(l){
    say("Готовлю пакет GeoPackage, это занимает до минуты…");
    try {
      const r = await fetch(l.gpkg); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
      const a = document.createElement("a"); a.href = URL.createObjectURL(await r.blob()); a.download = l.title.replace(/\s+/g, "_") + "_MSK77.gpkg";
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); say("");
    } catch (e) { say("Пакет не получен: " + e.message); }
  }
  function downloadIssue(l){
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(fc(l.features))], {type:"application/geo+json"}));
    a.download = l.title.replace(/\s+/g, "_") + "_WGS84.geojson"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  async function openFile(file){
    const msg = say;
    try {
      const j = JSON.parse(await file.text());
      const feats = (j.type === "FeatureCollection" ? j.features : [j]).filter(f => f && f.geometry && f.geometry.coordinates);
      if (!feats.length) throw new Error("в файле нет объектов с геометрией");
      let first; eachPoint(feats[0].geometry.coordinates, p => first ??= p);
      // градусы для Москвы лежат около 37 и 55, всё остальное считаем метрами МСК-77
      const deg = first[0] > 35 && first[0] < 40 && first[1] > 54 && first[1] < 57;
      const out = feats.map(f => ({type:"Feature", properties:f.properties || {}, geometry:{type:f.geometry.type,
        coordinates:mapCoords(f.geometry.coordinates, p => deg ? [p[0], p[1]] : proj4("MSK77", "WGS84", [p[0], p[1]]))}}));
      const n = fileNo++, l = {id:"user" + n, title:file.name, color:FILE_COLORS[n % FILE_COLORS.length], crs:deg ? "WGS 84" : "МСК-77", features:out};
      S.users.push(l); addLayer(l); raiseFrames(); list(); files(); msg("");
    } catch (e) { msg("Не открылось: " + e.message); }
  }
  function download(){
    const features = G.layers.flatMap(l => l.features.map(f => ({...f, properties:{layer:l.id, ...f.properties}})));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(fc([...G.border, ...features]))], {type:"application/geo+json"}));
    a.download = "пилот_WGS84.geojson"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  function mapTab(){
    if (!S.init){ S.init = true; S.users.unshift(defaultIssue()); fileNo = 1; issueNo = 1; }
    view.innerHTML = `<div id="gmapwrap"><div id="gmap"><div id="gmapc" style="position:absolute;inset:0"></div>
      <div id="gbar"><div id="ggrp"><div id="gl"><button type="button" aria-pressed="${!!S.panel}" title="Слои на карте">Слои</button></div>
          <div id="gbase"><button type="button" id="gbcur" aria-haspopup="true" title="Подложка карты"></button>
          <div id="gbm" hidden>${[["osm","Схема"],["sat","Спутник"],["none","Без подложки"]].map(([k,t]) => `<button type="button" data-b="${k}">${t}</button>`).join("")}</div></div>
          <div id="g3d"><button type="button" aria-pressed="${S.d3}" title="Объёмные здания, высоты из OpenStreetMap. В режиме 3D поворот и наклон правой кнопкой мыши; вернуться в плоский вид: кнопка 2D">${S.d3 ? "2D" : "3D"}</button></div></div>
        <div id="gfiles"><label class="btn" title="Загрузить свой слой GeoJSON: WGS 84 или МСК-77">↑ Загрузить GeoJSON<input type="file" id="gfile" accept=".geojson,.json" multiple hidden></label>
          <button type="button" class="btn" id="gpick" title="Задать место выдачи: щёлкните точку на карте, вокруг неё построится такая же территория с буфером 800 м">⌖ Указать место выдачи</button></div></div>
      <div id="gfl"></div>
      <div id="gpanel"${S.panel ? "" : " hidden"}></div>
      <div id="gbr"><div id="gmsg"></div></div><div id="gcoord">наведите на карту</div></div></div>`;
    list(); drawMap(); upgradeDefault();
    $("gbase").onclick = e => { const b = e.target.closest("button"); if (!b) return;
      if (b.id === "gbcur") $("gbm").hidden = !$("gbm").hidden; else { setBase(b.dataset.b); $("gbm").hidden = true; } };
    document.addEventListener("click", e => { const m = $("gbm"); if (m && !m.hidden && !e.target.closest("#gbase")) m.hidden = true; });
    $("gfile").onchange = async e => { const list = [...e.target.files]; e.target.value = ""; for (const f of list) await openFile(f); };
    $("gfl").onclick = e => { const c = e.target.closest(".gf"); if (!c) return; x = e.target.closest(".del"), eye = e.target.closest(".eye");
      const l = S.users.find(q => q.id === c.dataset.f);
      if (e.target.closest(".dlg")) return downloadGpkg(l);
      if (e.target.closest(".dlb")) return downloadIssue(l);
      if (x) removeFile(l.id); else if (eye) showLayer(l.id, S.hidden.has(l.id)); else zoomTo(l); };
    $("gpick").onclick = () => pickIssue(!S.pick);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && S.pick) pickIssue(false); });
    $("gl").onclick = () => { S.panel = !S.panel; $("gpanel").hidden = !S.panel; $("gl").firstElementChild.setAttribute("aria-pressed", S.panel); };
    $("gpanel").onchange = e => {
      if (e.target.dataset.grp){ e.target.closest("details").querySelectorAll("[data-base]").forEach(c => { c.checked = e.target.checked; showBase(c.dataset.base, c.checked); }); return syncGroups(); }
      if (e.target.dataset.base){ showBase(e.target.dataset.base, e.target.checked); syncGroups(); }
      if (e.target.dataset.l) showLayer(e.target.dataset.l, e.target.checked);
    };
    $("g3d").onclick = e => { if (e.target.closest("button") && map.getLayer("base-osm")) set3d(!S.d3); };
    $("gdockRow").onchange = e => {
      if (e.target.hasAttribute("data-3d")) return set3d(e.target.checked);
      if (e.target.hasAttribute("data-light")) return setLight(e.target.checked);
      const id = e.target.dataset.l; if (!id) return;
      if (id === "bus_routes") S.busBy3d = false;
      showLayer(id, e.target.checked);
    };
  }

  /* ---------- ветка PDF: комплект документов ---------- */
  const LANES = [["svc","Сервис по тексту и таблицам","#1d7f6c"], ["cv","Замер на схеме: эксперт, позже компьютерное зрение","#9a6412"], ["exp","Только эксперт","#c2334d"]];
  function pdfChecks(){
    const all = [[0,"Комплект: разделы СТО на месте","П-1…П-9, Г-1…Г-9","обязательные разделы и листы","","", "svc","по заголовкам находятся разделы и листы, номера страниц уходят эксперту"], ...D.catalog];
    view.innerHTML = `<div id="gchecks"><div id="gdoc"><div class="lanes" style="--n:3;--w:260px">${LANES.map(([k,name,color]) => { const l = all.filter(r => r[6] === k);
      return `<section class="lane" style="--c:${color}"><h2>${esc(name)}</h2><div class="lw">${l.length} ${plural(l.length,"проверка","проверки","проверок")}</div>${l.map(r =>
        `<div class="card f" style="--c:${color}"><div class="path">${r[0] ? "№" + r[0] + " · " : ""}${esc(r[2])}</div><div class="nm">${esc(r[1])}</div><div class="why">${esc(r[7])}</div></div>`).join("")}</section>`; }).join("")}</div>
      <p class="lead gnote">Черновик для обсуждения, ${D.meta.date}. Распределение по способам проверки предварительное. Числа и линии на листах сервис сейчас не распознаёт.</p></div></div>`;
  }
  const pdfSections = () => doc(`<h2>Из чего состоит схема транспортного обслуживания</h2><p class="lead">Разделы по десяти объектам. Статус предложен по практике восьми комплектов.</p>${secTable(true)}`);
  const pdfCriteria = () => doc(`<h2>Критерии экспертизы</h2><p class="lead">Где по комплекту документов данные есть только картинкой, критерий смотрит эксперт.</p>${critTable()}`);

  /* ---------- требования ---------- */
  const STATE = {new:"новый слой", changed:"уточняется", keep:"есть в проекте", src:"есть в проекте"};
  const card = l => `<div class="gcard"><b>${esc(l.title)}</b>
    <span class="t ${l.state}">${STATE[l.state]}</span><span class="t">${l.required}</span><span class="t">${D.geom[l.geom] || l.geom}</span>${l.checks.map(c => `<span class="t tr">${c}</span>`).join("")}
    ${l.carrier ? `<div class="kv"><span>на карте:</span> ${esc(l.carrier)}</div>` : ""}
    ${l.inside ? `<div class="kv"><span>внутри:</span> ${esc(l.inside)}</div>` : ""}
    <details><summary>Атрибуты (${l.fields.length}) и пояснение</summary><div class="kv">${esc(l.desc)}</div>
    <table><tr><th>поле</th><th>что это</th><th>обяз.</th></tr>${l.fields.map(([n,t,r,d]) => `<tr><td class="n"><code>${esc(n)}</code><br><code>${t}</code></td><td>${esc(d)}</td><td>${esc(r)}</td></tr>`).join("")}</table></details></div>`;
  const groups = ids => ids.map(id => { const g = D.groups.find(q => q.id === id), ls = D.layers.filter(l => l.group === id);
    return `<h3>${g.title} (${ls.length})</h3><p class="lead">${esc(g.desc)} Заполняет: ${esc(g.who)}.</p><div class="gcards">${ls.map(card).join("")}</div>`; }).join("");
  const DL = {src:["1. Требования к исходным данным для разработки раздела СТО.docx","Требования к исходным данным"],
    scheme:["2. Требования к подготовке раздела СТО.docx","Требования к подготовке раздела СТО"],
    checks:["3. Функциональные требования к проверкам раздела СТО.docx","Функциональные требования к проверкам"]};
  const draftLink = (k, label) => { const [f, n] = DL[k]; return `<a class="dl" href="${encodeURI("docs/" + f)}" download="${f}" title="Скачать Word: ${n}">${label}<span> · скачать Word (.docx)</span></a>`; };
  const doc = (html, k) => { view.innerHTML = `<div id="gdoc"><div class="wrap">${html}<p class="lead" style="margin-top:28px">${k ? draftLink(k, `Черновик для обсуждения, ${D.meta.date}`) : `Черновик для обсуждения, ${D.meta.date}`}. Не согласован и не является нормативным документом.</p></div></div>`; };
  const srcTab = () => doc(`<h2>Требования к исходным данным для разработки схемы транспортного обслуживания</h2>
    <p class="lead">Что ДГП выдаёт проектировщику по постановлению № 3360-ПП и с какими атрибутами. Без этого нечем проверить присланную схему.</p>
    <h3>Общие условия выдачи</h3><ol class="rq">${D.sourceReqs.map(r => `<li><b>${r.n}</b>${esc(r.text)}</li>`).join("")}</ol>
    ${groups(["meta","source"])}`, "src");
  // как материалы раздела лежат в заявке: геопакет и вложенный контейнер со ссылкой из реестра
  const packDiagram = () => `<h3>Как раздел лежит в заявке</h3>
    <p class="lead">Геопакет несёт всё, что можно записать слоями и таблицами. Пояснительная записка и другие документы, которые в геопакет не зашить или нерационально, лежат во вложенном контейнере, а в геопакете остаётся реестр со ссылками на них. Это направление для обсуждения, оно ещё не утверждено.</p>
    <svg viewBox="0 0 780 262" class="pack" role="img" aria-label="Контейнер заявки: геопакет СТО и вложенный контейнер с документами">
      <defs><marker id="pk" viewBox="0 -4 8 8" refX="8" markerWidth="9" markerHeight="9" orient="auto"><path d="M0,-4L8,0L0,4Z" fill="#9a6412"/></marker></defs>
      <rect x="4" y="4" width="772" height="254" rx="14" fill="#f7f8fb" stroke="#b9c0cf" stroke-width="1.5"/>
      <text x="22" y="28" font-size="13" font-weight="700" fill="#3b4a8f">Контейнер TRM заявки</text>
      <text x="22" y="46" font-size="11" fill="#6b7280">архив заявки с описью info.xml</text>
      <rect x="22" y="62" width="352" height="180" rx="10" fill="#fff" stroke="#12a57a" stroke-width="1.8"/>
      <text x="38" y="86" font-size="13" font-weight="700" fill="#0b6e52">Геопакет СТО</text>
      <text x="38" y="104" font-size="11" fill="#6b7280">слои и таблицы, одна система координат</text>
      <g font-size="11.5" fill="#1d2330">
        <rect x="38" y="116" width="158" height="26" rx="6" fill="#e8f6f1"/><text x="48" y="133">Проектная схема</text>
        <rect x="204" y="116" width="154" height="26" rx="6" fill="#e8f6f1"/><text x="214" y="133">Схемы нагрузки</text>
        <rect x="38" y="150" width="158" height="26" rx="6" fill="#e8f6f1"/><text x="48" y="167">Расчёты (таблицы)</text>
        <rect x="204" y="150" width="154" height="26" rx="6" fill="#e8f6f1"/><text x="214" y="167">Служебные слои</text>
        <rect x="38" y="190" width="320" height="38" rx="6" fill="#fdf3e1" stroke="#d99400" stroke-width="1.4"/>
        <text x="48" y="206" font-weight="700" fill="#8a5a00">Реестр материалов</text>
        <text x="48" y="221" font-size="10.5" fill="#6b7280">раздел СТО, вид, номер и дата, контейнер, путь, контрольная сумма</text></g>
      <rect x="430" y="62" width="330" height="180" rx="10" fill="#fff" stroke="#9a6412" stroke-width="1.8" stroke-dasharray="6 4"/>
      <text x="446" y="86" font-size="13" font-weight="700" fill="#8a5a00">Вложенный контейнер TRM</text>
      <text x="446" y="104" font-size="11" fill="#6b7280">сопутствующие документы, своя опись</text>
      <g font-size="11.5" fill="#1d2330">
        <rect x="446" y="116" width="298" height="24" rx="6" fill="#faf1de"/><text x="456" y="132">Пояснительная записка и её части (П-1…П-9)</text>
        <rect x="446" y="146" width="298" height="24" rx="6" fill="#faf1de"/><text x="456" y="162">ППТ, межевание, выписки программы, письма</text>
        <rect x="446" y="176" width="298" height="24" rx="6" fill="#faf1de"/><text x="456" y="192">Поперечные профили, фотофиксация</text>
        <rect x="446" y="206" width="298" height="24" rx="6" fill="#faf1de"/><text x="456" y="222">Приложения и согласования</text></g>
      <path d="M358 209 H430" stroke="#9a6412" stroke-width="2" stroke-dasharray="5 4" fill="none" marker-end="url(#pk)"/>
      <text x="394" y="201" font-size="10.5" fill="#8a5a00" text-anchor="middle">ссылки</text>
    </svg>`;
  const schemeTab = () => doc(`<h2>Требования к разделу «Схема транспортного обслуживания»</h2>
    <p class="lead">Что проектировщик возвращает в пакете: проектные объекты, схемы нагрузки, расчётные таблицы и реестр сопутствующих материалов.</p>${packDiagram()}${groups(["scheme","load","calc","docs"])}${secTable(false)}`, "scheme");
  /* ---------- проверки: карточки, граф, таблицы ---------- */
  // Оформление карточек и блоков графа то же, что у IFC-чекера (классы .lanes, .card, .node из index.html).
  const PILL = {PDF:["том СТО и буклет","#d08a12"], "ГЕО":["геоданные: пакет GeoPackage","#12a57a"], IFC:["модель ЦИМ","#5b5fd6"], XML:["ведомость ТЭП","#a855c8"]};
  const EK = {gate:["нет основы","без первой вторая не выполняется"], data:["данные","вторая берёт данные первой"], scope:["общее число","обе читают одно число, проверяет его первая"]};
  const REP = "REP", NW = 214;
  const plural = (n, a, b, c) => { const d = n%10, h = n%100; return d === 1 && h !== 11 ? a : d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c; };
  const nPts = n => n + " " + plural(n, "пункт", "пункта", "пунктов");
  const checkList = () => {
    const pkg = {id:"PKG", title:"Первичный контроль пакета", what:"Пакет открывается, слои на месте, система координат и атрибуты читаются. Без этого проверки по геоданным не запускаются.",
      stage:"set", files:["ГЕО"], ft:[], chips:D.acceptance.map(r => [r[0], r[1]]), points:D.acceptance.map(r => `${r[0]}: ${r[1]}`), code:"ПК"};
    return [pkg, ...D.checks.map(c => ({...c, files:c.files.filter(f => f !== "PDF"), ft:c.ft.filter(x => x !== "PDF")}))];
  };
  const stageOf = c => D.stages.find(s => s[0] === c.stage);
  const pills = (c, cls) => `<div class="${cls}" data-tip="${esc("Нужны: " + c.files.map(f => PILL[f][0]).join(", "))}">${c.files.map(f => `<i class="pill" style="--c:${PILL[f][1]}">${f}</i>`).join("")}</div>`;
  const chips = c => `<div class="chips">${c.chips.map(([s,full]) => `<span class="chip" data-tip="${esc(full)}">${esc(s)}</span>`).join("")}</div>`;
  const olds = c => `<div class="olds">${c.ft.length ? c.ft.map(x => `<span class="old" data-tip="Функциональные требования к проверке">ФТ: ${esc(x)}</span>`).join("") : `<span class="old none" data-tip="Функциональные требования к этой проверке ещё не написаны">ФТ нет</span>`}</div>`;
  const pointList = c => `<ul class="list">${c.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>`;
  const slots = c => D.layers.filter(l => l.checks.includes(c.id));
  const cardsView = list => `<div class="lanes" style="--n:${D.stages.length};--w:230px">${D.stages.map(([k,name,color]) => { const l = list.filter(c => c.stage === k);
    return `<section class="lane" style="--c:${color}"><h2>${esc(name)}</h2><div class="lw">${l.length} ${plural(l.length,"проверка","проверки","проверок")}</div>${l.map(c =>
      `<div class="card x f" role="button" tabindex="0" style="--c:${color};--n:${c.files.length}">${pills(c,"ft")}<div class="path">${esc(c.code || c.id)}</div><div class="nm">${esc(c.title)}</div>
       <div class="why">${esc(c.what)}</div><div class="meta">проверка · ${nPts(c.points.length)}</div>${chips(c)}${olds(c)}${pointList(c)}</div>`).join("")}</section>`; }).join("")}</div>`;
  const checkName = id => `${id} · ${D.checks.find(c => c.id === id).title}`;
  const CRM = {auto:["по данным","#c8102e"], exp:["эксперт","#d99400"], joint:["совместно","#8b929e"]};
  const critTable = () => `<h3>47 критериев эксперта: ${D.criteria.filter(c => c[2] === "auto").length} можно проверить по данным, остальные за экспертом</h3>
    <table><tr><th>Раздел</th><th>Критерий</th><th>Кто проверяет</th></tr>${D.criteria.map(([s,n,m]) => `<tr><td class="n">${esc(s)}</td><td>${esc(n)}</td><td style="white-space:nowrap;color:${CRM[m][1]}">${CRM[m][0]}</td></tr>`).join("")}</table>`;
  const secTable = pdf => `<h3>Разделы СТО</h3><table><tr><th>№</th><th>Раздел</th><th>Что в нём</th><th>Параметры</th><th>Статус</th>${pdf ? "" : "<th>Чем представлен в пакете</th>"}</tr>${D.sections.map(r => `<tr>${r.slice(0, pdf ? 5 : 6).map((c,i) => `<td${i ? "" : ' class="n"'}>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
  const tableView = () => `<div class="wrap"><h3>Первичный контроль: приёмка пакета до проверок по существу</h3>
    <table><tr><th>Код</th><th>Что проверяется</th><th>Сообщение при ошибке</th></tr>${D.acceptance.map(r => `<tr>${r.map((c,i) => `<td${i ? "" : ' class="n"'}>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>
    <h3>26 проверок каталога по геоданным</h3>
    <table><tr><th>№</th><th>Что проверяется</th><th>Раздел СТО</th><th>Как проверяется по геоданным</th><th>Проверка</th></tr>${D.catalog.map(r => `<tr><td class="n">${r[0]}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[5])}</td><td class="ck">${esc(checkName(r[4]))}</td></tr>`).join("")}</table>
    ${critTable()}</div>`;

  function legend(v){
    const col = (h, body, cls) => `<div${cls ? ` class="${cls}"` : ""}><h4>${h}</h4>${body}</div>`;
    $("gdockRow").innerHTML = `<div id="gdockIn">` + col("Стадии", D.stages.map(([,n,c]) => `<div class="li"><i class="sw" style="background:${c}"></i>${esc(n)}</div>`).join(""))
      + col("Какие данные нужны", Object.entries(PILL).filter(([k]) => k !== "PDF").map(([k,[n,c]]) => `<div class="li"><i class="pill" style="--c:${c}">${k}</i>${n}</div>`).join(""))
      + (v === "graph" ? col("Связи", Object.entries(EK).map(([k,[n,full]]) => `<div class="li"><i class="ln ${k}"></i>${n}: ${full}</div>`).join(""), "links") : "")
      + `<div class="txt"><h4>Проверки транспорта</h4><p>${draftLink("checks", `Черновик для обсуждения, ${D.meta.date}`)}. Итоговое решение по каждой проверке остаётся за экспертом.</p><p>${v === "graph" ? "Щелчок по блоку открывает пункты, основания и слои." : "Щелчок по карточке показывает пункты проверки."}</p></div></div>`;
    $("gdock").hidden = false; dockFit();
  }
  // облачко вокруг выбранного блока, как в графе IFC-чекера
  function cloud(n, k){
    const u = Math.max(1, Math.min(2.2, .8 / k)), pad = 5*u, x = n.offsetLeft - pad, y = n.offsetTop - pad, w = n.offsetWidth + 2*pad, h = n.offsetHeight + 2*pad, size = [15,26,11,21,31,13,18];
    let i = [...n.dataset.k].reduce((a,c) => a + c.charCodeAt(0), 0), d = `M${x},${y}`;
    for (const [ax,ay,bx,by] of [[x,y,x+w,y],[x+w,y,x+w,y+h],[x+w,y+h,x,y+h],[x,y+h,x,y]]){
      const len = Math.hypot(bx-ax, by-ay), parts = [];
      for (let s = 0; s < len; ){ const p = size[i++ % size.length]*u; parts.push(p); s += p; }
      const q = len / parts.reduce((a,p) => a+p, 0); let s = 0;
      parts.forEach(p => { const c = p*q; s += c; d += ` A${c*.62},${c*.62} 0 0 1 ${ax+(bx-ax)*s/len},${ay+(by-ay)*s/len}`; });
    }
    const e = document.createElementNS("http://www.w3.org/2000/svg", "path");
    e.setAttribute("class", "cloud"); e.setAttribute("d", d + "Z"); e.style.setProperty("--c", n.style.getPropertyValue("--c") || "#5f6b82");
    $("ggw").querySelector("svg").append(e);
  }

  function checksTab(){
    const list = checkList(), v = S.view;
    view.innerHTML = `<div id="gchecks">
      ${v === "graph" ? `<div id="gg"><div id="ggw"></div><aside id="ggp" hidden></aside></div>` : `<div id="gdoc">${v === "cards" ? cardsView(list) : tableView()}
        <p class="lead gnote">${draftLink("checks", `Черновик для обсуждения, ${D.meta.date}`)}. Итоговое решение по каждой проверке остаётся за экспертом.</p></div>`}
    </div>`;
    legend(v);
    if (v === "cards"){
      const open = e => { const c = e.target.closest(".card.x"); if (c) c.classList.toggle("open"); };
      view.querySelector(".lanes").onclick = open;
      view.querySelector(".lanes").onkeydown = e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); open(e); } };
    }
    if (v === "graph") graph(list);
  }

  function graph(list){
    const box = $("gg"), W = $("ggw"), byId = new Map(list.map(c => [c.id, c])), links = D.links;
    const cols = [["PKG","ТР-01","ТР-04","ТР-05","ТР-07"], ["ТР-02","ТР-06","ТР-08","ТР-09"], ["ТР-03"], [REP]];
    W.innerHTML = `<svg></svg>` + list.map(c => `<div class="node f" data-k="${c.id}" style="--c:${stageOf(c)[2]};--n:${c.files.length}">${pills(c,"ft")}
        <div class="nm">${esc(c.title)}</div><div class="meta">${esc(c.code || c.id)} · ${nPts(c.points.length)}</div></div>`).join("")
      + `<div class="node rep" data-k="${REP}"><div class="nm">Отчёт эксперту</div><div class="meta">итог всех проверок транспорта</div></div>`;
    const el = new Map([...W.querySelectorAll(".node")].map(e => [e.dataset.k, e])), GX = 190, GY = 26;
    const heights = cols.map(col => col.reduce((a,k) => a + el.get(k).offsetHeight + GY, -GY)), H = Math.max(...heights), P = new Map();
    cols.forEach((col,d) => { let y = (H - heights[d]) / 2 + 26; col.forEach(k => { const e = el.get(k); P.set(k, {x:d*(NW+GX), y, h:e.offsetHeight}); e.style.left = d*(NW+GX) + "px"; e.style.top = y + "px"; y += e.offsetHeight + GY; }); });
    const width = cols.length*(NW+GX) - GX, height = H + 26;
    const curve = (a, b) => { const p = P.get(a), q = P.get(b), x1 = p.x+NW, y1 = p.y+p.h/2, x2 = q.x, y2 = q.y+q.h/2, dx = Math.max(40, (x2-x1)*.45); return `M${x1},${y1}C${x1+dx},${y1} ${x2-dx},${y2} ${x2},${y2}`; };
    cols.forEach((col,d) => W.insertAdjacentHTML("beforeend", `<div class="ch" style="left:${d*(NW+GX)}px">${d === cols.length-1 ? "Отчёт" : "Слой " + (d+1)}</div>`));
    const svg = W.querySelector("svg"); svg.setAttribute("width", width); svg.setAttribute("height", height);
    svg.innerHTML = `<defs>${Object.keys(EK).map(k => `<marker id="gm-${k}" viewBox="0 -4 8 8" refX="8" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto"><path d="M0,-4L8,0L0,4Z" fill="var(--k-${k})"/></marker>`).join("")}</defs>`
      + links.map(([a,b,k,why],i) => `<path class="e ${k}" data-i="${i}" d="${curve(a,b)}" stroke="var(--k-${k})" marker-end="url(#gm-${k})"/><path class="hit" d="${curve(a,b)}" data-tip="${esc(`${byId.get(a).title} → ${byId.get(b).title}\n${why}`)}"/>`).join("")
      + list.map(c => `<path class="e torep" d="${curve(c.id, REP)}"/>`).join("");

    let T, drag = null;
    const apply = () => W.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.k})`;
    const b = box.getBoundingClientRect(), k0 = Math.min((b.width-48)/width, (b.height-48)/height, 1.15);
    T = {k:k0, x:(b.width-width*k0)/2, y:(b.height-height*k0)/2}; apply();
    // подсветка: всё, что выше и ниже выбранного блока по связям
    const focus = id => {
      W.classList.toggle("focus", !!id && id !== REP); W.classList.toggle("rfocus", id === REP);
      const hi = new Set(id ? [id, REP] : []), eh = new Set();
      if (id && id !== REP) for (const [from,to] of [[0,1],[1,0]]){ const q = [id]; while (q.length){ const v = q.pop(); links.forEach((l,i) => { if (l[from] !== v) return; eh.add(i); if (!hi.has(l[to])){ hi.add(l[to]); q.push(l[to]); } }); } }
      el.forEach((n,key) => n.classList.toggle("hi", hi.has(key)));
      W.querySelectorAll(".e").forEach(e => e.classList.toggle("hi", eh.has(+(e.dataset.i ?? -1))));
    };
    const select = id => {
      S.sel = id; focus(id);
      W.querySelectorAll(".cloud").forEach(e => e.remove());
      if (id) cloud(el.get(id), T.k);
      const A = $("ggp"); A.hidden = !id; if (!id) return;
      if (id === REP){ A.innerHTML = `<button class="x" aria-label="Закрыть">×</button><div class="meta">итоговый узел</div><h3>Отчёт эксперту</h3><div class="why">Сюда сходятся статус и комментарий по каждой проверке транспорта.</div>`; return; }
      const c = byId.get(id), ls = slots(c);
      const dep = (me, other) => links.filter(l => l[me] === id).map(l => `<div class="dep">${esc(byId.get(l[other]).title)}<small>${EK[l[2]][0]}: ${esc(l[3])}</small></div>`).join("") || `<div class="dep">нет</div>`;
      A.innerHTML = `<button class="x" aria-label="Закрыть">×</button><div class="meta">${esc(c.code || c.id)} · ${esc(stageOf(c)[1])}</div><h3>${esc(c.title)}</h3><div class="why">${esc(c.what)}</div>
        ${pills(c,"ftrow")}${olds(c)}<h4>Что проверяется: ${c.points.length}</h4>${pointList(c)}
        ${c.id === "PKG" ? "" : `<h4>Основание</h4><div class="dep">${esc(c.norm)}</div>`}
        ${ls.length ? `<h4>Слои геоданных: ${ls.length}</h4>${ls.map(l => `<div class="dep">${esc(l.title)}</div>`).join("")}` : ""}
        <h4>Опирается на</h4>${dep(1,0)}<h4>От неё зависят</h4>${dep(0,1)}`;
      A.scrollTop = 0;
    };
    box.onwheel = e => { if (e.target.closest("#ggp")) return; e.preventDefault(); const r = box.getBoundingClientRect(), k = Math.min(3, Math.max(.15, T.k*Math.exp(-e.deltaY*.0015))), f = k/T.k, cx = e.clientX-r.left, cy = e.clientY-r.top; T = {k, x:cx-(cx-T.x)*f, y:cy-(cy-T.y)*f}; apply(); };
    box.onpointerdown = e => { if (e.button || e.target.closest("#ggp")) return; drag = {x:e.clientX, y:e.clientY, tx:T.x, ty:T.y, moved:false, node:e.target.closest(".node")}; box.setPointerCapture(e.pointerId); };
    box.onpointermove = e => { if (!drag) return; const dx = e.clientX-drag.x, dy = e.clientY-drag.y; if (Math.hypot(dx,dy) > 4) drag.moved = true; if (drag.moved){ T.x = drag.tx+dx; T.y = drag.ty+dy; apply(); } };
    box.onpointerup = () => { if (!drag) return; if (!drag.moved) select(drag.node && drag.node.dataset.k !== S.sel ? drag.node.dataset.k : null); drag = null; };
    box.onpointercancel = () => drag = null;
    box.onmouseover = e => { if (S.sel || drag) return; const n = e.target.closest(".node"); focus(n ? n.dataset.k : null); };
    $("ggp").onclick = e => { if (e.target.closest(".x")) select(null); };
  }
  addEventListener("keydown", e => { if (S.on && e.key === "Escape" && S.sel && $("ggp")){ $("ggp").querySelector(".x")?.click(); } });
  function render(){
    const pdf = S.mode === "pdf", tab = pdf ? S.ptab : S.tab;
    $("gtitle").innerHTML = `<b>${HEAD[S.mode][0]}</b><div>${HEAD[S.mode][1]}</div>`;
    $("gtabs").innerHTML = (pdf ? TABS_PDF : TABS).map(([k,t]) => `<button type="button" data-t="${k}" class="${k === tab ? "on" : ""}">${t}</button>`).join("");
    history.replaceState(null, "", "#" + S.mode + "-" + tab + (!pdf && tab === "checks" ? "-" + S.view : ""));
    $("gseg").hidden = pdf || tab !== "checks"; $("gdock").hidden = true; document.documentElement.style.setProperty("--gdock", "0px");
    $("gseg").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === S.view));
    load().then(() => {
      if (!S.on) return;
      if (map){ map.remove(); map = null; }
      (pdf ? {sections:pdfSections, checks:pdfChecks, crit:pdfCriteria} : {map:mapTab, src:srcTab, scheme:schemeTab, checks:checksTab})[tab]();
    }).catch(e => { loading = null; view.innerHTML = `<div id="gdoc">Не получилось открыть раздел: ${esc(e.message)}</div>`; });
  }
  $("gseg").onclick = e => { const b = e.target.closest("button"); if (b && b.dataset.v !== S.view){ S.view = b.dataset.v; S.sel = null; render(); } };
  $("gtabs").onclick = e => { const b = e.target.closest("button"); const k = S.mode === "pdf" ? "ptab" : "tab"; if (b && b.dataset.t !== S[k]){ S[k] = b.dataset.t; render(); } };
  addEventListener("modulechange", e => {
    const on = e.detail === "m22g" || e.detail === "m22p", mode = e.detail === "m22p" ? "pdf" : e.detail === "m22g" ? "geo" : S.mode;
    if (on === S.on && mode === S.mode) return;
    S.mode = mode;
    S.on = on; body.classList.toggle("gmode", on);
    if (on){ document.title = HEAD[mode][0]; if (map){ map.remove(); map = null; } view.innerHTML = ""; $("gdock").hidden = true; render(); }
    else { if (map){ map.remove(); map = null; } view.innerHTML = ""; history.replaceState(null, "", location.pathname); }
  });
})();
