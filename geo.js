// Модуль «Транспорт (СТО): GeoPackage»: карта с исходными слоями по пилотной территории и требования в трёх частях.
// Данные: data-sto.js (требования и проверки) и data-sto-geo.js (слои). Оба подгружаются при первом открытии модуля.
// Источник этих файлов: SOURCE/ТРАНСПОРТ (СТО)/разработка требований/страница/
(() => {
  window.REGROUP_GEO = true;
  const body = document.body, header = document.querySelector("header");
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const TABS = [["src","Исходные данные"],["scheme","Раздел СТО"],["checks","Проверки"],["map","Карта"]];
  const TABS_PDF = [["sections","Разделы СТО"],["checks","Проверки"],["crit","Критерии"]];
  const HEAD = {geo:["Транспорт (СТО): GeoPackage","исходные данные, схема и проверки"], pdf:["Транспорт (СТО): PDF","разделы, проверки и критерии"]};
  const hash = (window.FIRST_HASH || location.hash).match(/^#(geo|pdf)-(map|src|scheme|checks|sections|crit)(?:-(cards|graph|table))?$/);
  const S = {on:false, mode:hash && hash[1] === "pdf" ? "pdf" : "geo", tab:hash && hash[1] === "geo" ? hash[2] : "src", ptab:hash && hash[1] === "pdf" ? hash[2] : "sections", hidden:new Set(["heritage","szz","bus_routes","a_bus","a_lanes","a_metro_lines","a_metro_st","a_parks","a_tram_ring","a_tram_stop","a_mono","a_access"]), bases:{osm:true, sat:false}, users:[], src:true, srcOff:false, d3:false, view:(hash && hash[3]) || "cards", hiddenBase:new Set(), op:{}, open:{}, seenBase:new Set(), site:true, sel:null, env:{around:true, site:false}};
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
  #g3d,#gl{display:flex}
  #gfiles .up{position:relative;display:flex}
  #gbar:has(.up:hover),#gbar:has(#gpre:focus-within){z-index:6}      /* плашки примеров поверх строки загруженных файлов */
  #gfiles .up>label.btn{flex:1}
  #gpre{position:absolute;left:-14px;top:100%;width:250px;padding:12px 0 8px 14px;display:flex;flex-direction:column;align-items:flex-start;gap:12px;visibility:hidden;pointer-events:none}
  #gfiles .up.used #gpre{visibility:hidden!important;pointer-events:none!important}
  #gfiles .up:hover #gpre,#gpre:focus-within{visibility:visible;pointer-events:auto}
  #gpre button{display:block;width:auto;max-width:none;border:0;border-radius:9px;background:#fff;padding:8px 13px 9px;text-align:left;font:inherit;font-size:12px;line-height:1.3;color:var(--ink);cursor:pointer;
    box-shadow:0 8px 22px rgba(16,24,40,.22),0 1px 3px rgba(16,24,40,.14);opacity:0;transform:translateY(-10px) rotate(0deg);transition:transform .32s cubic-bezier(.2,1.5,.4,1),opacity .2s,box-shadow .2s}
  #gpre button small{display:block;white-space:nowrap;color:var(--muted);font-size:11px;margin-top:2px}
  #gpre .ext{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;color:#5b6475}
  #gpre button:nth-child(1){margin-left:6px;--r:-3.5deg}
  #gpre button:nth-child(2){margin-left:34px;--r:2.8deg;transition-delay:.05s}
  #gfiles .up:hover #gpre button,#gpre:focus-within button{opacity:1;transform:translateY(0) rotate(var(--r))}
  #gpre button:hover,#gpre button:focus-visible{transform:translateY(-2px) rotate(0deg)!important;box-shadow:0 12px 28px rgba(16,24,40,.28),0 1px 3px rgba(16,24,40,.14);outline:none}
  #g3d{border-left:1px solid #e3e5ea;padding-left:3px}
  #gl button[aria-pressed=true],#g3d button[aria-pressed=true]{background:#eceef2;color:var(--ink);font-weight:600}
  #g3d button,#gl button,#gfiles .btn{border:0;background:none;border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;line-height:normal;cursor:pointer;color:var(--muted);text-decoration:none;white-space:nowrap}
  #gfiles .btn{display:flex;align-items:center;gap:6px}
  #gfiles .ic{width:12px;height:12px;flex:none;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round}
  #gfiles label.btn{border-left:1px solid #e3e5ea;border-radius:0 6px 6px 0;margin-left:3px;padding-left:13px}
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
  #gpanel{position:absolute;right:10px;top:52px;z-index:4;width:336px;max-height:calc(100% - 130px - var(--gdock,0px));overflow-y:auto;background:#fff;border-radius:12px;padding:10px 14px 12px;box-shadow:0 4px 18px rgba(16,24,40,.24);font-size:12px;color:var(--muted)}
  #gpanel[hidden]{display:none}
  #gpanel h4{margin:0 0 6px;font-size:12px;color:var(--ink)}
  #gpanel .layers{margin-bottom:6px}
  #gpanel label{display:flex;gap:7px;align-items:flex-start;min-height:20px;margin-bottom:2px;cursor:pointer;line-height:1.35}
  #gpanel [type=checkbox]{appearance:none;-webkit-appearance:none;box-sizing:border-box;width:14px;height:14px;flex:none;margin:1px 0 0;border:1.3px solid #c3c8d1;border-radius:4px;background:#fff center/100% no-repeat;cursor:pointer}
  #gpanel [type=checkbox]:hover{border-color:#7d8696}
  #gpanel [type=checkbox]:focus-visible{outline:2px solid #9aa6bd;outline-offset:1px}
  #gpanel [type=checkbox]:checked{border-color:#5b6475;background-color:#5b6475;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath d='M3.2 7.4l2.5 2.5 5-5.6' fill='none' stroke='%23fff' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}
  #gpanel [type=checkbox]:indeterminate{border-color:#5b6475;background:linear-gradient(#5b6475,#5b6475) center/6px 2px no-repeat #fff}
  #gpanel .sw:checked{border-color:transparent;background:var(--c) border-box}
  #gpanel .sw.white:checked{border-color:#7d8696;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath d='M3.2 7.4l2.5 2.5 5-5.6' fill='none' stroke='%234b5363' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/100% no-repeat}
  #gpanel .sw.road:checked{border-color:#5f6774;background:linear-gradient(#c9cdd4 0 30%,#fff 30% 70%,#c9cdd4 70%)}
  #gpanel .sw.zebra:checked{border-color:#8a919c;background:repeating-linear-gradient(90deg,#8a919c 0 2px,#fff 2px 4px)}
  #gpanel .sw.icon:checked{border:0;background:var(--c) center/17px no-repeat}
  #gpanel .sw.num:checked{border-color:#0b6b2b;background:#fff;display:grid;place-items:center}
  #gpanel .sw.num:checked::before{content:"0,8";font:700 7.5px/1 system-ui,sans-serif;letter-spacing:-.3px;color:#0b6b2b}
  #gpanel label span{flex:1}
  #gpanel label small{color:#9aa1b0}
  #gpanel summary{display:flex;align-items:center;gap:7px;cursor:pointer;font-size:12px;font-weight:600;color:var(--ink);margin:0 0 3px;list-style:none}
  #gpanel summary::-webkit-details-marker{display:none}
  #gpanel summary::before{content:"▸";font-size:9px;color:#8a92a3;width:8px}
  #gpanel details[open]>summary::before{content:"▾"}
  #gpanel summary small{font-weight:400;color:#9aa1b0}
  #gpanel details>label{margin-left:23px}
  #gpanel details>details{margin-left:15px}
  #gpanel details details details>summary{font-weight:500}
  #gpanel .nopos{display:flex;gap:7px;align-items:center;margin:0 0 3px 30px;font-size:12px;color:#aeb4c0;cursor:default}
  #gpanel .nopos span{flex:1}
  #gpanel .nopos small{color:#c4c9d2;font-style:italic}
  #gpanel .nopos input{opacity:.45}
  #gpanel .top{border-top:1px solid #eceef2;padding-top:6px;margin-top:6px}
  #gpanel h4+.top{border-top:0;padding-top:0;margin-top:0}
  #gpanel .one{display:flex;align-items:center;gap:7px;margin-left:10px;font-weight:600;color:var(--ink)}
  #gpanel .one small{font-weight:400;color:#9aa1b0}
  #gpanel .top>summary span,#gpanel .one span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
  #gpanel [type=range]{width:74px;height:14px;flex:none;margin:0 0 0 auto;accent-color:#5b6475}
  #gpanel output{width:32px;flex:none;text-align:right;font-weight:400;color:#8a92a3;font-variant-numeric:tabular-nums}
  #gpanel .bases{position:sticky;bottom:-12px;margin-bottom:-12px;padding-bottom:10px;background:#fff}
  #gpanel .bases .row,#gpanel .env .row{display:flex;align-items:center;gap:7px;margin-left:23px}
  #gpanel .bases .row label,#gpanel .env .row label{flex:1;margin:0;align-items:center}
  #gpanel .bases .row.off,#gpanel .env .row.off{opacity:.45}
  #gpanel .env>summary small{margin-left:auto;font-style:italic}
  #gpanel .top.off>label,#gpanel .top.off>details,#gpanel .top.off>.row,#gpanel .top.off>summary span{opacity:.45}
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
  #gload{display:flex;flex-wrap:wrap;gap:3px 10px;align-items:center;background:#fff;border-radius:8px;padding:6px 10px;font-size:12px;color:var(--ink);box-shadow:0 1px 4px rgba(16,24,40,.18);max-width:340px}
  #gload[hidden]{display:none}
  #gload b{font-weight:600;flex-basis:100%}
  #gload i{display:inline-block;width:16px;height:4px;border-radius:2px;margin-right:5px;vertical-align:middle}
  #gload small{color:#8a92a3}
  #gcoord{position:absolute;left:10px;bottom:calc(10px + var(--gdock,0px));z-index:6;pointer-events:none;background:rgba(255,255,255,.93);border-radius:8px;padding:6px 10px;font:12px/1.5 ui-monospace,Consolas,monospace;color:var(--ink);box-shadow:0 1px 4px rgba(16,24,40,.18)}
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
  header.insertAdjacentHTML("beforeend", `<div id="gtitle"><b>Транспорт (СТО): GeoPackage</b><div>исходные данные, схема и проверки</div></div>
    <div id="gtabs">${TABS.map(([k,t]) => `<button type="button" data-t="${k}">${t}</button>`).join("")}</div>`);
  const view = document.createElement("div"); view.id = "gview"; $("dock").before(view);
  const VIEWS = [["graph","Граф"],["table","Таблицы"],["cards","Карточки"]];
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
    loading = Promise.all([add("data-sto.js?v=6d071d78"), add("data-sto-geo.js?v=60607cd9"),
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
    // светофор как на схемах организации движения: круг из трёх секторов (красный, жёлтый, зелёный)
    traffic_light:{size:[.34,.56], src:svg(`<circle cx="24" cy="24" r="22.5" fill="#fff" stroke="#374151" stroke-width="1.2"/><path fill="#dc2626" d="M24 24L6.68 34A20 20 0 0 1 24 4Z"/><path fill="#facc15" d="M24 24L24 4A20 20 0 0 1 41.32 34Z"/><path fill="#16a34a" d="M24 24L41.32 34A20 20 0 0 1 6.68 34Z"/><path stroke="#fff" stroke-width="2.6" d="M24 24V3M24 24L42.2 34.5M24 24L5.8 34.5"/>`)},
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
  const allLayers = () => S.users.filter(u => (S.op[u.frame ? "issues" : u.id] ?? 1) > 0).flatMap(u => [u, ...(u.parts || [])]).filter(l => !l.labels);
  const visible = id => !S.hidden.has(id);
  // слой выдачи виден, когда видна сама выдача и слой не выключен в подвале
  const partVisible = l => l.parent ? visible(l.parent) && !S.hiddenBase.has(l.base) : visible(l.id);
  const FILE_COLORS = ["#111827","#7c3aed","#ea580c","#0f766e","#be185d","#1d4ed8"];
  let fileNo = 0;
  const layerIds = id => [id+"-s1", id+"-s2", id+"-f", id+"-o", id+"-c", id+"-l", id+"-z0", id+"-z1", id+"-z2", id+"-z3", id+"-p", id+"-b"].filter(x => map.getLayer(x));
  // загрузка: запас, на пределе, исчерпание; границы те же, что в записках СТО
  const LOAD = [["до 0,8","#1a9641"],["0,8–0,95","#f59e0b"],["от 0,95","#d7191c"]];
  // пешеходный переход в данных это отрезок поперёк дороги; на карте рисуем условную зебру в масштабе: серая подложка и белые полосы
  // чем мельче масштаб, тем реже полосы, иначе они сливаются: [вид, с какого приближения, по какое, шаг полос в метрах]
  const ZEBRA = [["z1",16.4,17.5,1.7],["z2",17.5,18.6,1.3],["z3",18.6,24,1]], ZEBRA_WIDTH = 4;
  function zebra(features){
    const out = [];
    features.forEach(f => {
      if (!f.geometry.type.endsWith("LineString")) return;
      const wide = Number(f.properties.width_m) > 0 ? Number(f.properties.width_m) : ZEBRA_WIDTH;
      (f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(c => c.slice(1).forEach((b, i) => {
        const a = c[i], kx = 111320 * Math.cos(a[1] * Math.PI / 180), ky = 111320, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, len = Math.hypot(dx, dy); if (len < 1) return;
        const ux = dx / len, uy = dy / len;
        // прямоугольник от s до e вдоль перехода, шириной w поперёк
        const box = (s, e, w, part) => out.push({type:"Feature", properties:{...f.properties, _part:part}, geometry:{type:"Polygon", coordinates:[[[s,-w],[e,-w],[e,w],[s,w],[s,-w]].map(([t, q]) =>
          [a[0] + (ux * t - uy * q / 2) / kx, a[1] + (uy * t + ux * q / 2) / ky])]}});
        // полосы заполняют подложку целиком: первая и последняя лежат по её краям, ширина та же; полоса и просвет равны
        box(0, len, wide, "base");
        ZEBRA.forEach(([part,,, step]) => { const n = Math.max(2, Math.round((len / step) + .5)), st = len / (2 * n - 1); for (let k = 0; k < n; k++) box(st * 2 * k, st * (2 * k + 1), wide, part); });
      }));
    });
    return out;
  }
  // здания белые, с лёгкой тенью вниз и вправо; сети, тоннели и прочие сооружения без тени и бледнее, чтобы не путались с домами
  const isHouse = t => !/^\s*(\d|коммунальн|инженерн)|[cс]ооружени|транспорт|ограждени|площадк/i.test(t || "");
  function houses(l, vis){
    map.getSource(l.id).setData(fc(l.features.map(f => ({...f, properties:{...f.properties, _house:isHouse(f.properties["назначение"]) ? 1 : 0}}))));
    const house = ["==",["get","_house"],1], other = ["==",["get","_house"],0];
    const shift = (a, b, c) => ["interpolate",["exponential",1.6],["zoom"],14,["literal",[a,a]],17,["literal",[b,b]],20,["literal",[c,c]]];
    [["-s1",shift(2.4,8,30),.16],["-s2",shift(1.4,4.5,17),.2]].forEach(([x, move, o]) =>
      map.addLayer({id:l.id+x, type:"fill", source:l.id, filter:house, layout:vis, paint:{"fill-color":"#1f2937", "fill-opacity":o, "fill-translate":move, "fill-antialias":false}}));
    map.addLayer({id:l.id+"-f", type:"fill", source:l.id, layout:vis, paint:{"fill-color":["case",house,"#fff","#d5d9e0"], "fill-opacity":["case",house,1,.45]}});
    map.addLayer({id:l.id+"-o", type:"line", source:l.id, layout:vis, paint:{"line-color":["case",other,"#c3c8d1","#a3aab6"], "line-width":["interpolate",["linear"],["zoom"],13,.4,17,.9]}});
  }
  function addLayer(l){
    if (l.parts && !l.frame) return [...l.parts].sort((a, b) => !!a.labels - !!b.labels).forEach(addLayer);      // файл из нескольких слоёв
    map.addSource(l.id, {type:"geojson", data:fc(l.features)});
    const bid = l.kind || l.base || l.id, k = kinds(l), c = l.color, vis = {visibility:partVisible(l) ? "visible" : "none"};
    if (k.Polygon && bid !== "buildings"){
      const fill = {proposed_building:.6, parking:.5, project_boundary:0, issue_ref:0, land_parcel:.06, underground_structure:.08, land:.04, szz:.1, heritage:.3}[bid] ?? .2;
      if (fill) map.addLayer({id:l.id+"-f", type:"fill", source:l.id, filter:["==",["geometry-type"],"Polygon"], layout:vis, paint:{"fill-color":c, "fill-opacity":fill}});
      map.addLayer({id:l.id+"-o", type:"line", source:l.id, filter:["==",["geometry-type"],"Polygon"], layout:vis,
        paint:{"line-color":c, "line-width":bid === "land" ? .9 : bid === "project_boundary" ? 2.4 : l.kind ? 1.4 : .8, "line-opacity":bid === "land" ? .7 : 1, ...(["szz","underground_structure","issue_ref"].includes(bid) ? {"line-dasharray":[3,2]} : {})}});
    }
    if (bid === "buildings" && k.Polygon){ houses(l, vis); return; }
    if (bid === "pedestrian_crossing" && k.Line){
      map.getSource(l.id).setData(fc([...l.features, ...zebra(l.features)]));
      const part = v => ["==",["get","_part"],v], road = ["==",["geometry-type"],"LineString"];
      // издалека просто заметная метка, полос ещё не видно
      map.addLayer({id:l.id+"-c", type:"line", source:l.id, maxzoom:16.4, filter:road, layout:vis, paint:{"line-color":"#6b7280", "line-width":["interpolate",["linear"],["zoom"],13,3,16.4,6]}});
      map.addLayer({id:l.id+"-o", type:"line", source:l.id, maxzoom:16.4, filter:road, layout:vis, paint:{"line-color":"#fff", "line-width":["interpolate",["linear"],["zoom"],13,1.6,16.4,4], "line-dasharray":[.45,.35]}});
      map.addLayer({id:l.id+"-z0", type:"fill", source:l.id, minzoom:16.4, filter:part("base"), layout:vis, paint:{"fill-color":"#5f6774", "fill-opacity":.28, "fill-antialias":false}});
      ZEBRA.forEach(([v, from, to]) => map.addLayer({id:l.id+"-"+v, type:"fill", source:l.id, minzoom:from, maxzoom:to, filter:part(v), layout:vis, paint:{"fill-color":"#fff"}}));
      // прозрачная линия сверху, чтобы по зебре можно было щёлкнуть
      map.addLayer({id:l.id+"-l", type:"line", source:l.id, filter:road, layout:vis, paint:{"line-color":"#000", "line-opacity":0, "line-width":["interpolate",["exponential",2],["zoom"],16,6,20,48]}});
      return;
    }
    if (l.labels){
      const off = k => ["array","number",2,["get",k]];
      map.addLayer({id:l.id+"-p", type:"symbol", source:l.id, minzoom:13, layout:{...vis, "text-field":["get","text"], "text-font":["Noto Sans Bold"], "text-size":LABEL,
          "text-rotate":["get","turn"], "text-rotation-alignment":"map", "text-pitch-alignment":"map", "text-offset":["interpolate",["linear"],["zoom"],13,off("o13"),17,off("o17")],
          "text-padding":3, "symbol-sort-key":["-",0,["get","volume"]]},
        paint:{"text-color":["step",["get","load"],"#0b6b2b",.8,"#a85a00",.95,"#a50f15"], "text-halo-color":"#fff", "text-halo-width":1.8}});
      return;
    }
    if (l.flow){
      // цвет по загрузке, толщина по потоку; направление едет по своей, правой стороне ребра
      const vol = ["to-number",["get","volume"],0], side = ["match",["get","direction"],"forward",1,"backward",-1,0];
      const wide = (a, b) => ["+",a,["/",vol,b]], z = (a, b) => ["interpolate",["linear"],["zoom"],13,a,17,b];
      map.addLayer({id:l.id+"-l", type:"line", source:l.id, filter:["==",["geometry-type"],"LineString"], layout:{...vis, "line-join":"round"},
        paint:{"line-color":["case",["==",["get","load_ratio"],null],"#8a92a3",["step",["to-number",["get","load_ratio"]],LOAD[0][1],.8,LOAD[1][1],.95,LOAD[2][1]]],
          "line-width":z(wide(1.4,1100),wide(3,420)), "line-offset":z(["*",side,wide(1.3,2200)],["*",side,wide(2.5,840)])}});
      return;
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
  // вид подложек при 100% на ползунке: схема приглушена, спутник как есть
  const BASE_PAINT = {"base-osm":{"raster-saturation":-.8, "raster-opacity":.75}, "base-sat":{"raster-opacity":1}};
  const BASES = [["osm","Схема"],["sat","Спутник"]];      // порядок как на карте: спутник лежит поверх схемы
  const basePaint = id => ({...BASE_PAINT[id], "raster-opacity":BASE_PAINT[id]["raster-opacity"] * (S.op.bases ?? 1)});
  const paintBase = id => map.setPaintProperty(id, "raster-opacity", basePaint(id)["raster-opacity"]);
  function showBases(){
    BASES.forEach(([k]) => map.setLayoutProperty("base-" + k, "visibility", S.bases[k] && !S.basesOff ? "visible" : "none"));
    document.querySelector("#gpanel .bases")?.classList.toggle("off", !!S.basesOff);
    document.querySelectorAll("#gpanel [data-bm]").forEach(c => c.closest(".row").classList.toggle("off", !c.checked));
  }
  // появились данные: под ними остаётся бледная схема, дальше подложку можно менять руками
  function quietBase(){
    S.bases = {osm:true, sat:false}; S.basesOff = false; S.op.bases = .15;
    showBases(); fade("bases");
  }
  // объёмные здания: высоты из OpenStreetMap (векторные плитки OpenFreeMap), в присланных слоях этажности и высот нет
  // плоский вид: север сверху, поворот и наклон отключены; в режиме 3D они включаются
  function lock2d(lock){
    const f = lock ? "disable" : "enable";
    map.dragRotate[f](); map.touchPitch[f](); map.touchZoomRotate[lock ? "disableRotation" : "enableRotation"](); map.keyboard[lock ? "disableRotation" : "enableRotation"]();
    map.setMaxPitch(lock ? 0 : 70);
  }
  // участок проекта: кадастровый контур из загруженных файлов, без него граница проектирования
  function sitePolys(){
    const fs = S.users.filter(u => !u.frame).flatMap(u => u.features).filter(f => /Polygon/.test(f.geometry?.type));
    const of = k => fs.filter(f => f.src === k), l = of("land_parcel").length ? of("land_parcel") : of("project_boundary");
    return l.flatMap(f => f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates);
  }
  const inRing = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++){ const [a, b] = r[i], [d, e] = r[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
  const inPoly = (p, poly) => inRing(p, poly[0]) && !poly.slice(1).some(h => inRing(p, h));
  // объёмные здания делятся на окружение и здания в границах участка: здание относится к участку, если его центр внутри контура.
  // В плитках OpenFreeMap соседние здания одной высоты склеены в один объект, поэтому делим по отдельным контурам, а не по объектам.
  // Мельче 14-го масштаба здания рисуются прямо из плиток, без деления.
  const EXTR = {"fill-extrusion-color":"#fff", "fill-extrusion-opacity":1, "fill-extrusion-height":["coalesce",["get","render_height"],6], "fill-extrusion-base":["coalesce",["get","render_min_height"],0]};
  // рёбра зданий: тонкие линии в объёме, свой слой WebGL поверх зданий с общим буфером глубины
  const EDGES = (() => {
    let gl, prog, buf, n = 0, origin = null, pending = [];
    const VS = "attribute vec3 p; uniform mat4 u; void main(){ gl_Position = u * vec4(p, 1.0); gl_Position.z -= 0.00004 * gl_Position.w; }";
    const FS = "precision mediump float; void main(){ gl_FragColor = vec4(0.42, 0.45, 0.5, 1.0) * 0.38; }";
    // отрезки в метрах относительно начала, чтобы не терять точность float32
    function upload(list){
      if (!gl){ pending = list; return; }
      const o = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter(), 0), k = o.meterInMercatorCoordinateUnits(), out = new Float32Array(list.length * 6); let i = 0;
      list.forEach(([x, y, z, u, v, w]) => [[x, y, z], [u, v, w]].forEach(([a, b, c]) => { const m = maplibregl.MercatorCoordinate.fromLngLat([a, b], 0); out[i++] = (m.x - o.x) / k; out[i++] = (m.y - o.y) / k; out[i++] = c; }));
      origin = [o.x, o.y, k]; n = list.length * 2;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW);
      map.triggerRepaint();
    }
    const layer = () => ({id:"osm3d-e", type:"custom", renderingMode:"3d",
      onAdd(m, g){
        gl = g; const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x; };
        prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
        buf = gl.createBuffer(); n = 0; upload(pending);
      },
      onRemove(){ gl = null; n = 0; },
      render(g, args){
        if (!n || !S.d3 || map.getZoom() < 14) return;
        // матрица карты, сдвинутая в начало отрезков; размеры в метрах переводятся в единицы меркатора
        const M = args.defaultProjectionData?.mainMatrix || args.modelViewProjectionMatrix || args, [ox, oy, k] = origin, U = new Float32Array(16);
        for (let r = 0; r < 4; r++){ U[r] = M[r] * k; U[4 + r] = M[4 + r] * k; U[8 + r] = M[8 + r] * k; U[12 + r] = M[r] * ox + M[4 + r] * oy + M[12 + r]; }
        g.useProgram(prog); g.uniformMatrix4fv(g.getUniformLocation(prog, "u"), false, U);
        const loc = g.getAttribLocation(prog, "p"); g.bindBuffer(g.ARRAY_BUFFER, buf); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 3, g.FLOAT, false, 0, 0);
        g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(false);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
        g.drawArrays(g.LINES, 0, n);
      }});
    return {layer, set:upload};
  })();
  // плитки 14-го масштаба режут здания по линии в 64 единицах за краем плитки (4096 единиц); такие отрезки не рёбра
  const TILE = 2 ** 14 * 4096, onCut = t => { const r = ((t % 4096) + 4096) % 4096; return Math.abs(r - 64) < .6 || Math.abs(r - 4032) < .6; };
  function clipSeg(p, q){
    const a = maplibregl.MercatorCoordinate.fromLngLat(p), b = maplibregl.MercatorCoordinate.fromLngLat(q);
    return Math.abs(a.x - b.x) * TILE < .01 && onCut(a.x * TILE) || Math.abs(a.y - b.y) * TILE < .01 && onCut(a.y * TILE);
  }
  function buildEnv(){
    const src = map.getSource("env-around"); if (!src) return;
    const none = fc([]);
    if (!S.d3 || map.getZoom() < 14){ ["env-around","env-site","osm3d-sh"].forEach(x => map.getSource(x).setData(none)); EDGES.set([]); return; }
    const polys = sitePolys(), out = {around:[], site:[]}, sh = [], ed = [], seen = new Set();
    const b = map.getBounds(), pad = .002, kx = 1 / (111320 * Math.cos(b.getCenter().lat * Math.PI / 180)), ky = 1 / 111320;
    map.querySourceFeatures("ofm", {sourceLayer:"building"}).forEach(f => {
      const pr = {render_height:f.properties.render_height, render_min_height:f.properties.render_min_height};
      (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : f.geometry.type === "Polygon" ? [f.geometry.coordinates] : []).forEach(poly => {
        const ring = poly[0], n = ring.length - 1; if (n < 3) return;
        const c = ring.slice(0, n).reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n], [0, 0]);
        const k = polys.some(p => inPoly(c, p)) ? "site" : "around";
        out[k].push({type:"Feature", properties:pr, geometry:{type:"Polygon", coordinates:poly}});
        // тень: контур сдвигается от солнца на длину по высоте, стороны контура заметают промежуток
        if (!S.env[k] || c[0] < b.getWest() - pad || c[0] > b.getEast() + pad || c[1] < b.getSouth() - pad || c[1] > b.getNorth() + pad) return;
        const len = Math.min((+pr.render_height || 6) * .65, 60) * Math.SQRT1_2, dx = len * kx, dy = -len * ky;
        const parts = [poly.map(q => q.map(([x, y]) => [x + dx, y + dy]))];
        poly.forEach(q => { for (let i = 1; i < q.length; i++){ const [x, y] = q[i-1], [u, v] = q[i]; parts.push([[[x,y],[u,v],[u+dx,v+dy],[x+dx,y+dy],[x,y]]]); } });
        sh.push({type:"Feature", properties:{}, geometry:{type:"MultiPolygon", coordinates:parts}});
        // рёбра линиями: контур крыши и углы, чтобы соседние крыши не сливались
        const top = (+pr.render_height || 6) + .05, low = +pr.render_min_height || 0;
        poly.forEach(q => {
          const cut = q.map((_, i) => i && clipSeg(q[i-1], q[i]));
          for (let i = 1; i < q.length; i++){
            if (cut[i]) continue;
            const [x, y] = q[i-1], [u, v] = q[i], key = [x, y, u, v].map(z => z.toFixed(7)).join();
            if (seen.has(key)) continue; seen.add(key);
            ed.push([x, y, top, u, v, top]);
            if (!cut[i > 1 ? i - 1 : q.length - 1]) ed.push([x, y, low, x, y, top]);
          }
        });
      });
    });
    map.getSource("env-around").setData(fc(out.around)); map.getSource("env-site").setData(fc(out.site)); map.getSource("osm3d-sh").setData(fc(sh)); EDGES.set(ed);
  }
  function showEnv(){
    if (!map.getLayer("osm3d")) return;
    const vis = on => on ? "visible" : "none";
    ["osm3d-far","osm3d"].forEach(x => map.setLayoutProperty(x, "visibility", vis(S.d3 && S.env.around)));
    map.setLayoutProperty("osm3d-site", "visibility", vis(S.d3 && S.env.site));
    ["osm3d-sh","ofm-load"].forEach(x => map.setLayoutProperty(x, "visibility", vis(S.d3)));
    buildEnv();
  }
  function set3d(on, move = true){
    // вместе с объёмом включаются маршруты автобусов; при выключении гаснут, только если их включил объём
    const bus = "bus_routes", off = S.hiddenBase.has(bus) || !S.seenBase.has(bus);      // слой может прийти и позже, с новым местом выдачи
    if (on && off){ S.seenBase.add(bus); S.busBy3d = true; showBase(bus, true); }
    else if (!on && S.busBy3d){ S.busBy3d = false; showBase(bus, false); }
    S.d3 = on;
    if (on && !map.getLayer("osm3d")){
      const under = map.getLayer("stops-p") ? "stops-p" : undefined;
      map.addSource("ofm", {type:"vector", url:"https://tiles.openfreemap.org/planet"});
      ["env-around","env-site"].forEach(x => map.addSource(x, {type:"geojson", data:fc([])}));
      // невидимый слой держит плитки зданий загруженными на крупном масштабе, где рисуют разделённые слои
      map.addLayer({id:"ofm-load", type:"fill", source:"ofm", "source-layer":"building", minzoom:14, paint:{"fill-opacity":0}}, under);
      map.addLayer({id:"osm3d-far", type:"fill-extrusion", source:"ofm", "source-layer":"building", minzoom:13, maxzoom:14, paint:EXTR}, under);
      map.addLayer({id:"osm3d", type:"fill-extrusion", source:"env-around", minzoom:14, paint:EXTR}, under);
      map.addLayer({id:"osm3d-site", type:"fill-extrusion", source:"env-site", minzoom:14, paint:EXTR}, under);
      map.addLayer(EDGES.layer(), under);
      map.setLight({anchor:"map", position:[1.5,315,40], intensity:.28});      // солнце с северо-запада, тени на юго-восток
      // тень рисуется после зданий: то, что под крышами и за стенами, отсекается глубиной, а наложения не темнеют
      map.addSource("osm3d-sh", {type:"geojson", data:fc([])});
      map.addLayer({id:"osm3d-sh", type:"fill-extrusion", source:"osm3d-sh", minzoom:14, paint:{"fill-extrusion-color":"#111827", "fill-extrusion-opacity":.24, "fill-extrusion-height":.15, "fill-extrusion-vertical-gradient":false}});
      raiseFrames();
      const m = map; let wait = 0;
      const later = () => { clearTimeout(wait); wait = setTimeout(() => { if (S.d3 && m === map) showEnv(); }, 150); };
      map.on("moveend", later); map.on("sourcedata", e => { if (e.sourceId === "ofm" && e.tile) later(); });
    }
    showEnv();
    if (on) lock2d(false);
    if (move) map.easeTo({pitch:on ? 55 : 0, bearing:on ? map.getBearing() : 0, zoom:on ? Math.max(map.getZoom(), 15) : map.getZoom(), duration:700});
    if (!on){ if (move) setTimeout(() => lock2d(true), 760); else lock2d(true); }
    $("g3d").firstElementChild.setAttribute("aria-pressed", on);
    $("g3d").firstElementChild.textContent = on ? "2D" : "3D";
    renderPanel();
  }
  function showLayer(id, on){
    on ? S.hidden.delete(id) : S.hidden.add(id);
    layerIds(id).forEach(x => map.setLayoutProperty(x, "visibility", visible(id) ? "visible" : "none"));
    const u = S.users.find(l => l.id === id);
    (u?.parts || []).forEach(pp => layerIds(pp.id).forEach(x => map.setLayoutProperty(x, "visibility", partVisible(pp) ? "visible" : "none")));
    const box = $("gdockRow").querySelector(`[data-l="${id}"]`); if (box) box.checked = on;
    if (u) files();
    loadLegend(); syncGroups();
  }
  function drawMap(){
    baseOp.clear();
    // пустая карта открывается на Москве в пределах МКАД, с данными на последнем загруженном
    const last = S.users[S.users.length - 1], box = !last ? [[37.35,55.56],[37.86,55.92]] : last.frame ? [[last.frame[0], last.frame[1]], [last.frame[2], last.frame[3]]] : boundsOf(last);
    map = new maplibregl.Map({container:"gmapc", bounds:box, fitBoundsOptions:{padding:last ? 60 : 0, maxZoom:17}, attributionControl:false, canvasContextAttributes:{antialias:true},
      style:{version:8, glyphs:"https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf", sources:Object.fromEntries(["osm","sat"].map(k => [k, {type:"raster", tiles:[TILES[k][0]], tileSize:256, maxzoom:19, attribution:TILES[k][1]}])),
        layers:[{id:"bg", type:"background", paint:{"background-color":"#f2f2f3"}},
          {id:"base-osm", type:"raster", source:"osm", paint:basePaint("base-osm")},
          {id:"base-sat", type:"raster", source:"sat", layout:{visibility:"none"}, paint:basePaint("base-sat")}]}});
    lock2d(true);
    let drawn; S.ready = new Promise(ok => { drawn = ok; });      // файл, выбранный до отрисовки карты, подождёт
    map.once("style.load", async () => {      // не ждём плитки подложки, сервер карт бывает медленным
     
      await loadIcons();
      S.users.forEach(l => l.frame ? addIssue(l) : addLayer(l)); raiseFrames(); files();
      S.users.filter(u => !u.frame).forEach(u => fade(u.id));
      showBases();
      if (S.d3) set3d(true);
      drawn();
    });
    map.on("mousemove", ev => {
      const {lng, lat} = ev.lngLat, [x,y] = proj4("WGS84", "MSK77", [lng, lat]);
      $("gcoord").innerHTML = `МСК-77&nbsp; x ${x.toFixed(1)}&nbsp; y ${y.toFixed(1)}<br>WGS 84&nbsp; ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    });
    map.on("click", ev => {
      if (S.pick) return placeIssue(ev.lngLat);
      const ids = allLayers().flatMap(l => layerIds(l.id)).filter(x => !/-s\d$/.test(x));
      const box = [[ev.point.x-4, ev.point.y-4], [ev.point.x+4, ev.point.y+4]];
      const hit = map.queryRenderedFeatures(box, {layers:ids})
        .sort((a,b) => "flcs".indexOf(b.layer.type[0]) - "flcs".indexOf(a.layer.type[0]))[0];
      if (!hit) return;
      const l = allLayers().find(q => q.id === hit.source); if (!l) return;
      const rows = Object.entries(hit.properties).filter(([k,v]) => k[0] !== "_" && v !== null && v !== "" && v !== "null").map(([k,v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("");
      new maplibregl.Popup({maxWidth:"340px"}).setLngLat(ev.lngLat).setHTML(`<div class="gpop"><b>${esc(l.title)}</b><table>${rows}</table></div>`).addTo(map);
    });
    map.on("mousemove", ev => { if (map.isStyleLoaded()) map.getCanvas().style.cursor = S.pick ? "crosshair" : map.queryRenderedFeatures(ev.point, {layers:allLayers().flatMap(l => layerIds(l.id)).filter(x => !/-s\d$/.test(x))}).length ? "pointer" : ""; });
  }
  function showBase(code, on){
    on ? S.hiddenBase.delete(code) : S.hiddenBase.add(code);
    S.users.flatMap(u => u.parts || []).filter(q => q.base === code).forEach(pp => layerIds(pp.id).forEach(x => map.setLayoutProperty(x, "visibility", partVisible(pp) ? "visible" : "none")));
    const box = document.querySelector(`#gpanel [data-base="${code}"]`); if (box) box.checked = on;
    loadLegend(); syncGroups();
  }
  // слои из всех выдач одним списком: слой, который принесла новая выдача, появляется в подвале сам
  const GROUP_ORDER = ["Транспорт","Земля и здания","Социальные объекты","Ограничения и природа"];
  function layersBlock(){
    const by = new Map();
    S.users.flatMap(u => u.parts || []).forEach(q => { const e = by.get(q.base) || {base:q.base, title:q.title, color:q.color, group:q.group, pos:q.pos, kind:q.kind || q.base, flow:q.flow, labels:q.labels, owner:q.kind ? q.parent : "", n:0}; e.n += q.features.length; by.set(q.base, e); });
    const all = [...by.values()], mine = all.filter(e => e.owner), city = all.filter(e => !e.owner);
    const given = city.filter(e => e.pos), rest = city.filter(e => !e.pos);
    const names = [...new Set(rest.map(e => e.group))].sort((a, b) => (GROUP_ORDER.indexOf(a) + 1 || 99) - (GROUP_ORDER.indexOf(b) + 1 || 99));
    // галочка слоя и есть его цвет: включён — закрашена, выключен — пустая
    const swatch = e => ICONS[e.kind] ? ["icon", `url('${ICONS[e.kind].src}')`] : e.labels ? ["num"] : e.kind === "pedestrian_crossing" ? ["zebra"] : e.kind === "buildings" ? ["white"]
      : e.flow ? ["", `linear-gradient(90deg,${LOAD.map((q, i) => `${q[1]} ${i * 33}% ${i * 33 + 33}%`).join(",")})`] : /^#f{3,6}$/i.test(e.color) ? ["road"] : ["", e.color];
    const item = e => { const [cls, c] = swatch(e);
      return `<label><input type="checkbox" class="sw ${cls}"${c ? ` style="--c:${c.replace(/"/g, "&quot;")}"` : ""} data-base="${e.base}"${S.hiddenBase.has(e.base) ? "" : " checked"}><span>${esc(e.title)}</span><small>${e.n}</small></label>`; };
    const open = (key, def) => (S.open[key] ?? def) ? " open" : "";
    const files = S.users.filter(u => !u.frame).map(u => { const l = mine.filter(e => e.owner === u.id), h = head(u.id, u.title, l.length || u.features.length);
      return l.length ? `<details class="top"${open(u.id, false)}><summary data-key="${u.id}">${h}</summary>${l.map(item).join("")}</details>` : `<div class="top one">${h}</div>`; }).join("");
    const inner = names.map(g => { const l = rest.filter(e => e.group === g);
      return `<details${open("g:" + g, false)}><summary data-key="g:${esc(g)}"><input type="checkbox" data-grp="${esc(g)}" title="Включить или выключить всю группу">${esc(g)} <small>${l.length}</small></summary>${l.map(item).join("")}</details>`; }).join("");
    // исходные данные по десяти позициям; позиция без данных остаётся в списке серой строкой
    const posRows = POS3360.map((t, i) => { const p = i + 1, l = given.filter(e => e.pos === p);
      return l.length ? `<details${open("p:" + p, false)}><summary data-key="p:${p}"><input type="checkbox" data-grp="p${p}" title="Включить или выключить позицию">${p}. ${esc(t)} <small>${l.length}</small></summary>${l.map(item).join("")}</details>`
        : `<div class="nopos" title="В данных ДГП этой позиции нет"><input type="checkbox" disabled><span>${p}. ${esc(t)}</span><small>нет данных</small></div>`; }).join("");
    const have = new Set(given.map(e => e.pos)).size;
    const sec = (key, grp, title, n, body, def) => `<details${open(key, def)}><summary data-key="${key}"><input type="checkbox" data-grp="${grp}" title="Включить или выключить весь раздел">${title} <small>${n}</small></summary>${body}</details>`;
    // слои ДГП общие для всех мест выдачи; пока проект не загружен, список раскрыт, рядом с проектом свёрнут
    return files + (city.length ? `<details class="top"${open("issues", !files)}><summary data-key="issues">${head("issues", "Слои мест выдачи", city.length)}</summary>`
      + sec("s:given", "given", "Исходные данные для СТО (3360-ПП)", `${have} из ${POS3360.length}`, posRows, true)
      + (rest.length ? sec("s:rest", "rest", "Остальные слои города", rest.length, inner, false) : "") + `</details>` : "");
  }
  // строка списка: галочка прячет всё сразу и не сбивает выбор слоёв внутри, ползунок приглушает
  const owners = key => key === "issues" ? S.users.filter(u => u.frame) : S.users.filter(u => u.id === key);
  const percent = key => Math.round((S.op[key] ?? 1) * 100);
  const slider = (key, title) => `<input type="range" data-op="${key}" min="0" max="100" step="5" value="${percent(key)}" title="Непрозрачность" aria-label="Непрозрачность: ${esc(title)}"><output>${percent(key)}%</output>`;
  const head = (key, title, n) => `<input type="checkbox" data-own="${key}" title="Показать или скрыть"><span title="${esc(title)}">${esc(title)}</span><small>${n}</small>`
    + slider(key, title);
  // непрозрачность: у каждого слоя карты своя исходная, ползунок её умножает
  const baseOp = new Map(), OP = {fill:["fill-opacity"], line:["line-opacity"], circle:["circle-opacity","circle-stroke-opacity"], symbol:["icon-opacity","text-opacity"]};
  const mapIds = u => [u.id, ...(u.parts || []).map(q => q.id)].flatMap(layerIds);
  function fade(key){
    if (key === "bases") return Object.keys(BASE_PAINT).forEach(paintBase);
    const k = S.op[key] ?? 1;
    owners(key).flatMap(mapIds).forEach(id => {
      if (!baseOp.has(id)){ if (k === 1) return; baseOp.set(id, OP[map.getLayer(id).type].map(q => [q, map.getPaintProperty(id, q) ?? 1])); }
      baseOp.get(id).forEach(([q, v]) => map.setPaintProperty(id, q, typeof v === "number" ? v * k : ["*", v, k]));
    });
  }
  function syncGroups(){
    document.querySelectorAll("#gpanel details").forEach(d => {
      const items = [...d.querySelectorAll("[data-base]")], on = items.filter(c => c.checked).length, g = d.querySelector(":scope>summary>[data-grp]"); if (!g) return;
      g.checked = on === items.length; g.indeterminate = on > 0 && on < items.length;
    });
    document.querySelectorAll("#gpanel [data-own]").forEach(c => {
      const l = owners(c.dataset.own), on = l.filter(u => visible(u.id)).length;
      c.checked = on > 0; c.indeterminate = on > 0 && on < l.length; c.closest(".top").classList.toggle("off", !on);
    });
  }
  // подсказка к цветам потоков видна, пока на карте есть хотя бы один слой потоков
  function loadLegend(){
    const el = $("gload"); if (!el) return;
    const on = S.users.flatMap(u => u.parts || []).filter(q => q.flow && partVisible(q));
    el.hidden = !on.length;
    el.innerHTML = `<b>${on.length === 1 ? esc(on[0].title) : "Потоки и загрузка"}</b>${LOAD.map(([t,c]) => `<span><i style="background:${c}"></i>${t}</span>`).join("")}<small>толщина линии: поток</small>`;
  }
  function basesBlock(){
    const row = ([k, t]) => `<div class="row${S.bases[k] ? "" : " off"}"><label><input type="checkbox" data-bm="${k}"${S.bases[k] ? " checked" : ""}><span>${t}</span></label></div>`;
    return `<details class="top bases${S.basesOff ? " off" : ""}"${S.open.bases ? " open" : ""}><summary data-key="bases"><input type="checkbox" data-bases title="Показать или скрыть"${S.basesOff ? "" : " checked"}><span>Подложка</span>${slider("bases", "Подложка")}</summary>${BASES.map(row).join("")}</details>`;
  }
  // окружение: объёмные здания по OpenStreetMap; в границах участка проекта по умолчанию скрыты
  function envBlock(){
    const has = sitePolys().length, all = S.env.around || (has && S.env.site);
    const row = (k, t, tip, dis) => `<div class="row${S.env[k] && !dis ? "" : " off"}"><label title="${tip}"><input type="checkbox" data-env="${k}"${S.env[k] ? " checked" : ""}${dis ? " disabled" : ""}><span>${t}</span></label></div>`;
    return `<details class="top env${all ? "" : " off"}"${S.open.env ? " open" : ""}><summary data-key="env"><input type="checkbox" data-envall title="Показать или скрыть"${all ? " checked" : ""}><span>Окружение</span>${S.d3 ? "" : "<small>видно в 3D</small>"}</summary>`
      + row("around", "3D-здания окружения", "Объёмные здания по OpenStreetMap вокруг участка")
      + row("site", "3D-здания в границах участка", has ? "Существующие здания внутри кадастрового контура участка, по умолчанию скрыты" : "Загрузите геопакет с границей участка", !has) + `</details>`;
  }
  function renderPanel(){
    loadLegend();
    const el = $("gpanel"); if (!el) return;
    const n = new Set(S.users.flatMap(u => (u.parts || []).map(q => q.base))).size;
    const mine = S.users.filter(u => !u.frame && !u.parts);
    el.innerHTML = `<h4>${n + mine.length ? "Слои на карте: " + (n + mine.length) : "Слоёв пока нет"}</h4>${layersBlock()}${envBlock()}${basesBlock()}`; syncGroups();
  }
  function list(){
    const item = l => `<label><input type="checkbox" data-l="${l.id}"${S.hidden.has(l.id) ? "" : " checked"}><i style="background:${l.color}"></i><span>${esc(l.title)}</span><small>${l.features.length}</small></label>`;
    const light = `<h4>Вид карты</h4><div class="attr">Подложки: © OpenStreetMap; Esri, Maxar, Earthstar Geographics</div>`;
    const mine = S.users.filter(u => !u.frame);
    $("gdockRow").innerHTML = `<div id="gdockIn"><div class="layers">${light}</div>`
      + `<div class="missing"><h4>Нет в присланных данных</h4>${D.missing.map(t => `<div class="miss">${esc(t)}</div>`).join("")}</div>`
      + `<div class="txt"><h4>Координаты</h4><p>Пересчёт в МСК-77 тот же, что в нашем чекере. Для официальных расчётов нужны параметры из выдачи ДГП.</p></div></div>`;
    $("gdock").hidden = false; dockFit(); renderPanel();
  }
  const boundsOf = l => { const b = new maplibregl.LngLatBounds(); l.features.forEach(f => eachPoint(f.geometry.coordinates, p => b.extend(p))); return b; };
  const zoomTo = l => map.fitBounds(l.frame ? [[l.frame[0], l.frame[1]], [l.frame[2], l.frame[3]]] : boundsOf(l), {padding:60, maxZoom:17});
  // плашки загруженных файлов: щелчок приближает, крестик убирает слой
  function files(){
    $("gfl").innerHTML = S.users.map(l => `<div class="gf${S.hidden.has(l.id) ? " off" : ""}" data-f="${l.id}" title="${esc(l.title)}${l.frame ? ", центр x " + Math.round(l.center[0]) + " y " + Math.round(l.center[1]) + " (МСК-77), " + l.features.length + " " + plural(l.features.length,"объект","объекта","объектов") : ""}. ${l.frame ? (l.server ? "Данные слоёв ДГП в квадрате выдачи с буфером 800 м вокруг выбранной точки." : "Квадрат выдачи с буфером 800 м вокруг выбранной точки.") : "Система координат файла: " + l.crs + "."} Щелчок приблизит к слою."><button type="button" class="eye" title="Скрыть или показать"><i style="--c:${l.color}"></i></button><b>${esc(l.title)}</b><span>${l.features.length} ${plural(l.features.length,"объект","объекта","объектов")}${l.frame ? "" : " · " + l.crs}</span>${l.frame ? `${l.gpkg ? `<button type="button" class="dlb dlg" title="Скачать выдачу пакетом GeoPackage, МСК-77">gpkg</button>` : ""}<button type="button" class="dlb" title="Скачать выдачу GeoJSON">↓</button>` : ""}<button type="button" class="del" title="Убрать слой" aria-label="Убрать слой">×</button></div>`).join("");
  }
  function removeFile(id){
    const gone = S.users.find(l => l.id === id); if (gone) mapIds(gone).forEach(x => baseOp.delete(x));
    (S.users.find(l => l.id === id)?.parts || []).forEach(pp => { layerIds(pp.id).forEach(x => map.removeLayer(x)); if (map.getSource(pp.id)) map.removeSource(pp.id); });
    layerIds(id).forEach(x => map.removeLayer(x)); [id, id + "-bs"].forEach(x => { if (map.getSource(x)) map.removeSource(x); });
    S.users = S.users.filter(l => l.id !== id); S.hidden.delete(id); say("");
    delete S.op[id]; if (!S.users.length){ S.op = {}; fade("bases"); }      // карта опустела: все ползунки снова на 100%
    files(); list(); showEnv();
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
    ["ofm-load","osm3d-far","osm3d","osm3d-site","osm3d-e","osm3d-sh"].forEach(x => { if (map.getLayer(x)) map.moveLayer(x); });      // данные, добавленные в 3D, ложатся под объём, как и загруженные раньше
    S.users.filter(u => u.frame).flatMap(u => [u.id + "-c", u.id + "-b"]).forEach(id => { if (map.getLayer(id)) map.moveLayer(id); });
    // точечные значки и подписи поверх всего, в том числе объёмных зданий; порядок между ними сохраняется
    map.getStyle().layers.filter(q => /^user\d+.*-p$/.test(q.id)).forEach(q => map.moveLayer(q.id));
  }
  const RED = "#d92d20";      // красные линии всегда красные
  const OFF = ["heritage","szz","bus_routes"];      // выключены по умолчанию
  // одинаковые по смыслу группы из примера и из сервиса объединяем
  const GMAP = {"Архивные слои":"Архив", "Ограничения":"Ограничения и природа", "Окружение":"Социальные объекты"};
  // состав исходных данных для разработки СТО: приложение к Порядку (3360-ПП, прил. 1, п. 8), позиции 1–10
  const POS3360 = ["Ортофотоплан", "Схема структуры улично-дорожной сети", "Зоны размещения ОКС по утверждённым ППТ", "Планировочное решение УДС по утверждённым ППТ",
    "Разрабатываемая документация по планировке территории", "Проекты межевания территории", "Объекты адресной инвестиционной программы", "Загрузка улично-дорожной сети",
    "Доступность от остановок и станций НГПТ", "ГПЗУ, выданные за три года"];
  // у дополнительных слоёв сервер номер позиции не передаёт: относим по названию, архивные не берём
  const POS_RX = [[3, /границы (кластеров )?ппт/i], [4, /^красные линии|улично-дорожная сеть \((перспективная|планируемая|строящиеся)/i],
    [9, /^выходы метро|остановочные пункты \(существующие|железнодорожные станции/i]];
  const posOf = q => q.n3360 || (/архив/i.test(q.title) ? 0 : (POS_RX.find(([, rx]) => rx.test(q.title)) || [0])[0]);
  // слои выдачи: включены только исходные данные по 3360-ПП, остальные слои города загружаются выключенными
  function mkParts(num, layers){
    const parts = layers.filter(q => q.features.length).sort((a,b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id))
      .map(q => ({id:"user" + num + "_" + q.id, parent:"user" + num, base:q.id, group:GMAP[q.group] || q.group, title:q.title, color:/^красные линии/i.test(q.title) ? RED : q.color, crs:"WGS 84", features:q.features,
        pos:posOf(q), off:!posOf(q)}));
    parts.forEach(q => { if (!S.seenBase.has(q.base)){ S.seenBase.add(q.base); if (q.off) S.hiddenBase.add(q.base); } });
    return parts;
  }
  function addIssue(l){
    const [w,s,e,n] = l.frame, ring = [[w,s],[e,s],[e,n],[w,n],[w,s]];
    map.addSource(l.id + "-bs", {type:"geojson", data:fc([{type:"Feature", properties:{}, geometry:{type:"Polygon", coordinates:[ring]}}])});
    const lay = {"line-join":"round", visibility:visible(l.id) ? "visible" : "none"};
    map.addLayer({id:l.id + "-c", type:"line", source:l.id + "-bs", layout:lay, paint:{"line-color":"#fff", "line-width":7}});
    map.addLayer({id:l.id + "-b", type:"line", source:l.id + "-bs", layout:lay, paint:{"line-color":l.color, "line-width":3.2, "line-dasharray":[3,2]}});
    (l.parts || []).forEach(addLayer);
    // проект из загруженных файлов всегда над исходными слоями
    const own = new Set(S.users.filter(u => !u.frame).flatMap(mapIds));
    if (own.size) map.getStyle().layers.filter(q => own.has(q.id)).forEach(q => map.moveLayer(q.id));
    raiseFrames(); fade("issues");
  }
  async function placeIssue(ll){
    pickIssue(false);
    const api = await apiBase(), msg = {set textContent(v){ say(v); }}, k = ++issueNo, num = fileNo++, color = FILE_COLORS[num % FILE_COLORS.length];
    let l;
    if (api){
      say("Запрашиваю данные у сервера выдачи, первый раз это до 20 секунд…", 180000);      // висит до ответа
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
    S.users.push(l); addIssue(l); quietBase(); list(); files(); zoomTo(l);
    msg.textContent = l.features.length ? "" : "В этой области в загруженных слоях данных нет. Откройте городские слои кнопкой «Загрузить GEO» и задайте место ещё раз.";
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
  /* ---------- чтение GeoPackage в браузере (SQLite) ---------- */
  const SQLJS = "https://unpkg.com/sql.js@1.17.0/dist/";
  let sqlLib;
  function sqlite(){
    sqlLib ??= (window.initSqlJs ? Promise.resolve() : add(SQLJS + "sql-wasm.js")).then(() => initSqlJs({locateFile:f => SQLJS + f}));
    sqlLib.catch(() => { sqlLib = null; });      // при обрыве сети следующая попытка загрузит заново
    return sqlLib;
  }
  // геометрия GeoPackage: заголовок GP, охват и WKB; высота и мера отбрасываются
  function gpkgGeom(u8){
    if (!u8 || u8[0] !== 0x47 || u8[1] !== 0x50 || u8[3] & 16) return null;
    const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let o = 8 + [0,32,48,48,64][u8[3] >> 1 & 7];
    const NAMES = [, "Point","LineString","Polygon","MultiPoint","MultiLineString","MultiPolygon","GeometryCollection"];
    const read = () => {
      const le = v.getUint8(o) === 1, raw = v.getUint32(o + 1, le), code = raw & 0x0fffffff, t = code % 1000, zm = Math.floor(code / 1000); o += 5;
      const dim = 2 + (zm === 3 ? 2 : zm ? 1 : 0) + (raw & 0x80000000 ? 1 : 0) + (raw & 0x40000000 ? 1 : 0);
      const num = () => { const n = v.getUint32(o, le); o += 4; return n; };
      const pt = () => { const p = [v.getFloat64(o, le), v.getFloat64(o + 8, le)]; o += 8 * dim; return p; };
      const many = f => Array.from({length:num()}, f);
      if (!NAMES[t]) throw new Error("вид геометрии не поддерживается");
      if (t === 7) return {type:NAMES[t], geometries:many(read)};
      return {type:NAMES[t], coordinates:t === 1 ? pt() : t === 2 ? many(pt) : t === 3 ? many(() => many(pt)) : many(() => read().coordinates)};
    };
    return read();
  }
  const inMoscow = p => p[0] > 35 && p[0] < 40 && p[1] > 54 && p[1] < 57;
  async function readGpkg(buf){
    const SQL = await sqlite(), u8 = new Uint8Array(buf);
    if (u8[18] === 2) u8[18] = u8[19] = 1;       // файл с журналом WAL: в памяти открываем как обычный
    const db = new SQL.Database(u8), out = [], crs = new Set(), titles = {};
    const q = n => '"' + n.replace(/"/g, '""') + '"';
    const rows = function*(sql){
      const st = db.prepare(sql);
      try { const names = st.getColumnNames(); while (st.step()){ const r = st.get(null, {useBigInt:true}); yield Object.fromEntries(names.map((n, i) => [n, r[i]])); } } finally { st.free(); }
    };
    // длинные номера (edge_id из 17 цифр) оставляем строкой, иначе округлятся
    const plain = v => typeof v === "bigint" ? (Number.isSafeInteger(Number(v)) ? Number(v) : String(v)) : v;
    try {
      let tables;
      try { tables = [...rows("select g.table_name t, g.column_name c, g.srs_id s, k.identifier i from gpkg_geometry_columns g join gpkg_contents k on k.table_name = g.table_name")]; }
      catch (e) { throw new Error("это не GeoPackage: нет служебных таблиц"); }
      for (const {t, c, s, i} of tables){
        if (i && i !== t) titles[t] = i;
        let conv = null;
        for (const r of rows(`select * from ${q(t)}`)){
          const g0 = gpkgGeom(r[c]); if (!g0) continue;
          const props = {layer:t};
          for (const [k, v] of Object.entries(r)) if (k !== c && !(v instanceof Uint8Array)) props[k] = plain(v);
          const parts = g => g.type === "GeometryCollection" ? g.geometries.flatMap(parts) : [g];
          for (const g of parts(g0)){
            let first; eachPoint(g.coordinates.length ? g.coordinates : [0, 0], p => first ??= p);
            if (!g.coordinates.length || !first || isNaN(first[0])) continue;
            if (!conv){
              const web = Number(s) === 3857, deg = inMoscow(first);
              conv = deg ? p => p : p => proj4(web ? "EPSG:3857" : "MSK77", "WGS84", p);
              if (!inMoscow(conv(first))) throw new Error(`слой ${t}: система координат не подходит, нужна WGS 84 или МСК-77`);
              crs.add(deg ? "WGS 84" : web ? "Web Mercator" : "МСК-77");
            }
            out.push({type:"Feature", src:t, properties:props, geometry:{type:g.type, coordinates:mapCoords(g.coordinates, conv)}});
          }
        }
      }
    } finally { db.close(); }
    if (!out.length) throw new Error("в файле нет объектов с геометрией");
    return {features:out, crs:[...crs].join(", "), titles};
  }
  // слои схемы по требованиям: порядок рисования снизу вверх и цвет
  const SCHEME = {issue_ref:"#6b7280", land_parcel:"#a16207", underground_structure:"#475569", demolished_building:"#78716c", proposed_building:"#c2410c", parking:"#2563eb", fire_turnaround:"#e11d48",
    project_boundary:RED, road_graph:"#ffffff", traffic_flow:LOAD[0][1], road_proposal:"#0891b2", internal_driveway:"#0e7490", fire_route:"#e11d48", vehicle_route:"#1d4ed8", pedestrian_route:"#7c3aed", pedestrian_crossing:"#111827",
    building_entrance:"#111827", vehicle_entrance:"#c026d3", public_transport_stop:"#0a7fc2", traffic_light:"#ca8a04"};
  const EXTRA_COLORS = ["#0f766e","#7c3aed","#ea580c","#be185d","#1d4ed8","#4d7c0f"];
  const LABEL = 12;      // размер подписи, пикселей
  // подписи загрузки: соседние рёбра с одним значением склеиваются в цепочку, на цепочке подпись примерно каждые 220 м, с той же стороны, что и линия
  function loadLabels(features){
    const key = c => c[0].toFixed(6) + "," + c[1].toFixed(6), groups = new Map(), out = [];
    features.forEach(f => {
      const q = f.properties, load = Number(q.load_ratio); if (q.load_ratio === null || q.load_ratio === "" || isNaN(load)) return;
      const back = q.direction === "backward", g = [load, q.volume, q.model_link ?? q.street_name ?? "", back || q.direction === "forward"].join("|");
      if (!groups.has(g)) groups.set(g, {load, volume:Number(q.volume) || 0, sided:back || q.direction === "forward", lines:[]});
      (f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(c => groups.get(g).lines.push(back ? [...c].reverse() : c));      // по ходу движения
    });
    for (const {load, volume, sided, lines} of groups.values()){
      const rest = new Set(lines), starts = new Map(lines.map(c => [key(c[0]), c])), ends = new Set(lines.map(c => key(c.at(-1))));
      const chain = c => { const path = [...c]; rest.delete(c); for (let n; (n = starts.get(key(path.at(-1)))) && rest.has(n);){ rest.delete(n); path.push(...n.slice(1)); } return path; };
      const chains = lines.filter(c => !ends.has(key(c[0]))).map(c => rest.has(c) ? chain(c) : null).filter(Boolean);
      while (rest.size) chains.push(chain(rest.values().next().value));
      for (const path of chains){
        const kx = 111320 * Math.cos(path[0][1] * Math.PI / 180), m = path.map(c => [c[0] * kx, c[1] * 111320]);
        const len = m.slice(1).map((c, i) => Math.hypot(c[0] - m[i][0], c[1] - m[i][1])), all = len.reduce((a, b) => a + b, 0); if (all < 12) continue;
        const n = Math.max(1, Math.round(all / 220));
        for (let k = 0; k < n; k++){
          let d = all * (k + .5) / n, i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++];
          const t = len[i] ? d / len[i] : 0, dx = m[i+1][0] - m[i][0], dy = m[i+1][1] - m[i][1];
          let turn = -Math.atan2(dy, dx) * 180 / Math.PI, side = sided ? 1 : 0;
          if (turn > 90 || turn <= -90){ turn += turn > 0 ? -180 : 180; side = -side; }      // текст не вверх ногами
          const o = px => [0, side * (px + LABEL * .62) / LABEL];
          out.push({type:"Feature", properties:{text:String(load).replace(".", ","), load, volume, turn, o13:o(2 + volume / 1100), o17:o(4 + volume / 420)},
            geometry:{type:"Point", coordinates:[path[i][0] + (path[i+1][0] - path[i][0]) * t, path[i][1] + (path[i+1][1] - path[i][1]) * t]}});
        }
      }
    }
    return out;
  }
  // файл раскладывается по слоям, потоки ещё и по сценариям; включён первый сценарий, остальные выключены, иначе они лягут друг на друга
  function fileParts(id, group, features, titles){
    const by = new Map();
    features.forEach(f => {
      const kind = f.src || "", line = f.geometry.type.endsWith("LineString"), flow = line && f.properties.load_ratio !== undefined;
      const sc = flow ? String(f.properties.scenario_id ?? "") : "", key = kind + "|" + sc + (flow ? "|f" : "");
      if (!by.has(key)) by.set(key, {kind:kind || "other", sc, flow, features:[]});
      by.get(key).features.push(f);
    });
    if (by.size < 2 && ![...by.values()].some(q => q.flow || q.kind === "pedestrian_crossing")) return null;
    const keys = Object.keys(SCHEME).concat(ORDER), rank = q => { const i = keys.indexOf(q.kind); return i < 0 ? keys.indexOf("issue_ref") + .5 : i; };
    const list = [...by.values()].sort((a, b) => rank(a) - rank(b) || a.sc.localeCompare(b.sc)), first = list.find(q => q.flow);
    return list.flatMap((q, i) => {
      const known = G.layers.find(g => g.id === q.kind), year = (q.sc.match(/(?:19|20)\d\d/) || [q.sc])[0];
      const name = titles[q.kind] || D.layers.find(d => d.id === q.kind)?.title || known?.title || (q.kind === "other" ? "Без слоя" : q.kind);
      const p = {id:id + "_" + i, parent:id, base:id + ":" + i, kind:q.kind, flow:q.flow, group, title:q.flow ? "Потоки и загрузка" + (year ? ", " + year : "") : name,
        color:SCHEME[q.kind] || known?.color || EXTRA_COLORS[i % EXTRA_COLORS.length], features:q.features};
      if (q.flow ? q !== first : OFF.includes(q.kind) || q.kind.startsWith("a_")) S.hiddenBase.add(p.base);
      if (!q.flow) return p;
      const t = {...p, id:p.id + "t", base:p.base + "t", flow:false, labels:true, title:"Подписи загрузки" + (year ? ", " + year : ""), features:loadLabels(q.features)};
      if (q !== first) S.hiddenBase.add(t.base);
      return t.features.length ? [p, t] : p;
    });
  }
  function addFile(title, features, crs, titles = {}){
    const n = fileNo++, l = {id:"user" + n, title, color:FILE_COLORS[n % FILE_COLORS.length], crs, features};
    let group = title; for (let i = 2; S.users.some(u => u.parts?.[0]?.group === group); i++) group = `${title} (${i})`;
    l.parts = fileParts(l.id, group, features, titles) || undefined;
    S.users.push(l); addLayer(l); raiseFrames(); quietBase(); list(); files(); showEnv(); say("");
  }
  // готовые геопакеты для проверки страницы, без PDF контейнера
  const PRESETS = [
    ["KAPELSKY_СТО.gpkg", "Пример: Капельский пер., 7А", "жилой дом"],
    ["KASHIRKA_СТО.gpkg", "Пример: Каширское ш., 3", "жилая застройка"]];
  async function openFile(file){
    const msg = say;
    try {
      // формат определяем по содержимому, а не по расширению
      if (await file.slice(0, 15).text() === "SQLite format 3"){
        msg("Читаю GeoPackage…"); await S.ready;
        const g = await readGpkg(await file.arrayBuffer());
        return void addFile(file.name, g.features, g.crs, g.titles);
      }
      await S.ready;
      let j; try { j = JSON.parse(await file.text()); } catch (e) { throw new Error("это не GeoPackage и не GeoJSON"); }
      const feats = (j.type === "FeatureCollection" ? j.features : [j]).filter(f => f && f.geometry && f.geometry.coordinates);
      if (!feats.length) throw new Error("в файле нет объектов с геометрией");
      let first; eachPoint(feats[0].geometry.coordinates, p => first ??= p);
      // градусы для Москвы лежат около 37 и 55, всё остальное считаем метрами МСК-77
      const deg = first[0] > 35 && first[0] < 40 && first[1] > 54 && first[1] < 57;
      const name = D.layers.some(d => d.id === j.name) ? j.name : "";
      const out = feats.map(f => ({type:"Feature", src:f.properties?.layer || name, properties:f.properties || {}, geometry:{type:f.geometry.type,
        coordinates:mapCoords(f.geometry.coordinates, p => deg ? [p[0], p[1]] : proj4("MSK77", "WGS84", [p[0], p[1]]))}}));
      addFile(file.name, out, deg ? "WGS 84" : "МСК-77");
    } catch (e) { msg("Не открылось: " + e.message); }
  }
  function download(){
    const features = G.layers.flatMap(l => l.features.map(f => ({...f, properties:{layer:l.id, ...f.properties}})));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(fc([...G.border, ...features]))], {type:"application/geo+json"}));
    a.download = "пилот_WGS84.geojson"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  function mapTab(){
    view.innerHTML = `<div id="gmapwrap"><div id="gmap"><div id="gmapc" style="position:absolute;inset:0"></div>
      <div id="gbar"><div id="ggrp"><div id="gl"><button type="button" aria-pressed="${!!S.panel}" title="Слои и подложка карты">Слои</button></div>
          <div id="g3d"><button type="button" aria-pressed="${S.d3}" title="Объёмные здания, высоты из OpenStreetMap. В режиме 3D поворот и наклон правой кнопкой мыши; вернуться в плоский вид: кнопка 2D">${S.d3 ? "2D" : "3D"}</button></div></div>
        <div id="gfiles"><button type="button" class="btn" id="gpick" title="Щёлкните точку на карте, вокруг неё построится территория выдачи с буфером 800 м"><svg class="ic" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1v10M1 6h10"/></svg>Указать место выдачи</button>
          <div class="up"><label class="btn" title="Загрузить свой файл GeoPackage или GeoJSON: WGS 84 или МСК-77"><svg class="ic" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 11V1M2.5 4.5 6 1l3.5 3.5"/></svg>Загрузить GEO<input type="file" id="gfile" accept=".geojson,.json,.gpkg" multiple hidden></label>${PRESETS.length ? `<div id="gpre">${PRESETS.map(([f, t, d], i) => `<button type="button" data-pre="${i}" title="Открыть готовый пример: ${esc(f)}">${esc(t)}<small>${esc(d)} · <span class="ext">${esc(f)}</span></small></button>`).join("")}</div>` : ""}</div></div></div>
      <div id="gfl"></div>
      <div id="gpanel"${S.panel ? "" : " hidden"}></div>
      <div id="gbr"><div id="gmsg"></div><div id="gload" hidden></div></div><div id="gcoord">наведите на карту</div></div></div>`;
    list(); drawMap();
    $("gpre")?.addEventListener("click", async e => { const b = e.target.closest("[data-pre]"); if (!b) return; const [f] = PRESETS[+b.dataset.pre];
      const up = b.closest(".up"); up.classList.add("used"); up.addEventListener("mouseleave", () => up.classList.remove("used"), {once:true}); b.blur(); say("Открываю пример…");
      try { const r = await fetch("presets/" + f); if (!r.ok) throw new Error(r.status); await openFile(new File([await r.blob()], f)); }
      catch (err) { say("Пример не открылся: " + err.message); } });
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
      if (e.target.dataset.base === "bus_routes" || e.target.dataset.grp === "Транспорт") S.busBy3d = false;      // включили или выключили руками: 3D больше не трогает
      if (e.target.dataset.grp){ const on = e.target.checked; return e.target.closest("details").querySelectorAll("[data-base]").forEach(c => showBase(c.dataset.base, on)); }
      if (e.target.dataset.base){ showBase(e.target.dataset.base, e.target.checked); syncGroups(); }
      if (e.target.hasAttribute("data-bases")){ S.basesOff = !e.target.checked; return showBases(); }
      if (e.target.dataset.bm){ S.bases[e.target.dataset.bm] = e.target.checked; return showBases(); }
      if (e.target.dataset.env || e.target.hasAttribute("data-envall")){
        const on = e.target.checked; if (e.target.dataset.env) S.env[e.target.dataset.env] = on; else S.env = {around:on, site:on && !!sitePolys().length};
        if (on && !S.d3 && map.getLayer("base-osm")) return set3d(true);      // включили здания в плоском виде: переходим в 3D
        showEnv(); return renderPanel();
      }
      if (e.target.dataset.own){ const on = e.target.checked; owners(e.target.dataset.own).forEach(u => showLayer(u.id, on)); }
    };
    let fading = 0;
    $("gpanel").oninput = e => {
      const key = e.target.dataset.op; if (!key) return;
      S.op[key] = e.target.value / 100; e.target.nextElementSibling.textContent = e.target.value + "%";
      cancelAnimationFrame(fading); fading = requestAnimationFrame(() => fade(key));
    };
    // запоминаем, что свёрнуто: список перерисовывается при каждой загрузке
    $("gpanel").onclick = e => { const h = e.target.closest("summary"); if (h && !e.target.closest("input")) S.open[h.dataset.key] = !h.parentElement.open; };
    $("g3d").onclick = e => { if (e.target.closest("button") && map.getLayer("base-osm")) set3d(!S.d3); };
    $("gdockRow").onchange = e => {
      const id = e.target.dataset.l; if (!id) return;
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
      + links.map(([a,b,k,why],i) => `<path class="e ${k}" data-i="${i}" d="${curve(a,b)}" stroke="var(--k-${k})" marker-end="url(#gm-${k})"/><path class="hit" data-i="${i}" d="${curve(a,b)}" data-tip="${esc(`${byId.get(a).title} → ${byId.get(b).title}\n${why}`)}"/>`).join("")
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
      W.querySelectorAll(".e,.hit").forEach(e => e.classList.toggle("hi", eh.has(+(e.dataset.i ?? -1))));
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
