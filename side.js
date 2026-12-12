// Левая панель: компактная схема модулей проверки АГР. Клик по модулю меняет содержимое справа.
// Тексты и связи повторяют граф модулей (SOURCE/ОБЩЕЕ/Схема блоков платформы/модули.js), раскладка своя, узкая.
(() => {
  // [id, x, y, w, h, строки названия, цвет, описание]
  const N = [
    ["app",134,0,104,40,["Заявка АГР"],"#5f6b82","Заявление и комплект файлов заявителя."],
    ["m11",134,72,104,44,["ФЛК и","комплектность"],"#4f5bd5","Проверяет анкету, наличие и открытие файлов, базовые ТЭП. Раздаёт файлы остальным модулям."],
    ["m241",0,170,104,44,["IFC-чекер"],"#0e8fb8","Техническая проверка информационной модели в формате IFC."],
    ["m12",134,170,104,44,["Буклет АГР"],"#c77700","Полнота буклета в PDF: разделы, листы, рендеры, ТЭП."],
    ["m242",268,170,104,44,["НПМ / ВПМ"],"#a2459f","Проверка низко- и высокополигональной моделей (FBX)."],
    ["m21",0,300,104,44,["Градострои-","тельный анализ"],"#3f8f2b","Участок и показатели объекта против градостроительной документации и решений ГЗК."],
    ["ext",134,300,104,44,["Внешние","данные"],"#0f8a6a","Запрос внешних данных (Мосдата, data.mos.ru). Проверок не выполняет."],
    ["m23",268,300,104,44,["Облик здания"],"#8a63d2","Соответствие модели буклету, пятый фасад, архитектурная подсветка."],
    ["m22",67,430,238,44,["Транспорт (СТО)"],"#d6455d","Схема транспортного обслуживания и парковки. Слева вход по GeoJSON, справа по листам буклета в PDF."],
    ["rep",134,530,104,40,["Отчёт эксперту"],"#5f6b82","Статусы и комментарии всех модулей."],
  ];
  const MOD = new Set(["m11","m241","m12","m242","m21","m23","m22"]);
  // [откуда, куда, точки; в каждой линия идёт вертикально (или горизонтально, если третьим 1), пунктир]
  const E = [
    ["app","m11",[[186,40],[186,72]]],
    ["m11","m241",[[148,116],[52,170]]],
    ["m11","m12",[[186,116],[186,170]]],
    ["m11","m242",[[226,116],[320,170]]],
    ["m11","m21",[[158,116],[119,170],[119,250],[80,300]]],
    ["m11","m22",[[168,116],[128,175],[128,360],[95,430]]],
    ["m11","m22",[[214,116],[247,180],[247,360],[222,430]]],
    ["m241","m21",[[36,214],[36,300]]],
    ["m241","m22",[[76,214],[110,262],[110,370],[152,430]]],
    ["m21","m22",[[64,344],[138,430]]],
    ["ext","m21",[[134,322,1],[104,322,1]],"6 4"],
    ["ext","m22",[[186,344],[186,430]],"6 4"],
    ["m12","m22",[[206,214],[261,272],[261,350],[277,430]]],
    ["m12","m23",[[224,214],[300,300]]],
    ["m242","m23",[[320,214],[320,300]]],
    ...["m11","m241","m12","m242","m21","m22","m23"].map((id,i) => {
      const n = N.find(q => q[0] === id), x = id === "m11" ? n[1]+88 : id === "m12" ? n[1]+30 : n[1]+n[3]/2;
      return [id,"rep",[[x, n[2]+n[4]],[156+i*10, 530]],"2 4"];
    }),
  ];
  const path = p => p.slice(1).reduce((d,[bx,by,bh],i) => {
    const [ax,ay,ah] = p[i];
    const c1 = ah ? [ax+(bx-ax)/2, ay] : [ax, ay+(by-ay)/2], c2 = bh ? [bx-(bx-ax)/2, by] : [bx, by-(by-ay)/2];
    return `${d} C${c1} ${c2} ${bx},${by}`;
  }, `M${p[0][0]},${p[0][1]}`);
  const col = id => N.find(n => n[0] === id)[6];
  const svg = document.getElementById("scheme");
  const marks = N.map(n => `<marker id="s-${n[0]}" viewBox="0 0 10 10" refX="10" refY="5" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0L10,5L0,10Z" fill="${n[6]}"/></marker>`).join("");
  const edges = E.map(([a,b,p,dash]) => {
    const c = a === "ext" ? col("ext") : col(a);
    return `<path class="se${b === "rep" ? " res" : ""}" data-a="${a}" data-b="${b}" d="${path(p)}" stroke="${c}"${dash?` stroke-dasharray="${dash}"`:""} marker-end="url(#s-${a})"/>`;
  }).join("");
  const nodes = N.map(([id,x,y,w,h,t,c,what]) => {
    const tr = id === "m22"
      ? `<line x1="56" y1="8" x2="56" y2="36"/><line x1="182" y1="8" x2="182" y2="36"/><text class="sub" x="28" y="26">GeoJSON</text><text class="sub" x="210" y="26">PDF</text>` : "";
    const ty = h/2 + 4 - (t.length-1)*6.5;
    return `<g class="sn${MOD.has(id)?" go":""}" data-id="${id}" data-tip="${what}" style="--c:${c}" transform="translate(${x},${y})"${MOD.has(id)?` tabindex="0" role="button" aria-label="${t.join(" ").replace("- ","")}"`:""}>
      <rect width="${w}" height="${h}" rx="8"/>${t.map((s,i)=>`<text x="${w/2}" y="${ty+i*13}">${s}</text>`).join("")}${tr}</g>`;
  }).join("");
  svg.innerHTML = `<defs>${marks}</defs>${edges}${nodes}`;

  const body = document.body, btn = document.getElementById("sideBtn"), stub = document.getElementById("stub");
  let current = "m241";
  function choose(id){
    current = id;
    svg.querySelectorAll(".sn").forEach(g => g.classList.toggle("on", g.dataset.id === id));
    const off = id !== "m241";
    body.dataset.mod = off ? "other" : "ifc";
    stub.hidden = !off;
    if (off) stub.querySelector("h2").textContent = N.find(n => n[0] === id)[5].join(" ").replace("- ","");
    dispatchEvent(new Event("modulechange"));
  }
  const hover = id => svg.querySelectorAll(".se").forEach(p => {
    const on = id && (p.dataset.a === id || p.dataset.b === id);
    p.classList.toggle("lit", !!on); p.classList.toggle("dim", !!id && !on);
  });
  svg.addEventListener("mouseover", e => { const g = e.target.closest(".sn"); hover(g && g.dataset.id); });
  svg.addEventListener("mouseleave", () => hover(null));
  const pick = e => { const g = e.target.closest(".sn.go"); if (g) choose(g.dataset.id); };
  svg.addEventListener("click", pick);
  svg.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); e.stopPropagation(); pick(e); } });

  const narrow = matchMedia("(max-width:900px)");
  let saved = null; try { saved = localStorage.getItem("regroup-side"); } catch (e) {}
  const set = open => {
    body.classList.toggle("side-closed", !open);
    btn.setAttribute("aria-expanded", open);
    btn.title = open ? "Свернуть панель" : "Модули проверки";
  };
  set(saved ? saved === "1" : !narrow.matches);
  btn.onclick = () => {
    const open = body.classList.contains("side-closed");
    set(open);
    try { localStorage.setItem("regroup-side", open ? "1" : "0"); } catch (e) {}
    dispatchEvent(new Event("resize"));
  };
  choose(current);
})();
