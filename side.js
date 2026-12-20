// Левая панель: компактная схема модулей проверки АГР. Клик по модулю меняет содержимое справа.
// Тексты и связи повторяют граф модулей (SOURCE/ОБЩЕЕ/Схема блоков платформы/модули.js), раскладка своя, узкая.
(() => {
  // [id, x, y, w, h, строки названия, цвет, описание, текст пустого экрана]
  const N = [
    // стоит над «Заявкой»: в схеме отрицательный y, чтобы не сдвигать остальные блоки
    ["trm",118,-76,92,44,["TRM","контейнер"],"#5f6b82","Сборка и разбор контейнера TRM: модели, чертежи «Якоря», ведомость и ТЭП в один архив для заявки.",
      "Сборка и разбор контейнера TRM открываются в локальной копии страницы."],
    ["app",118,0,92,40,["Заявка АГР"],"#5f6b82","Заявление и комплект файлов заявителя."],
    ["m11",118,72,92,44,["ФЛК и","комплектность"],"#4f5bd5","Проверяет анкету, наличие и открытие файлов, базовые ТЭП. Раздаёт файлы остальным модулям."],
    ["m241",0,170,92,44,["IFC-чекер"],"#0e8fb8","Техническая проверка информационной модели в формате IFC."],
    ["m12",118,170,92,44,["Буклет АГР"],"#c77700","Полнота буклета в PDF: разделы, листы, рендеры, ТЭП."],
    ["m242",236,170,92,44,["НПМ / ВПМ"],"#a2459f","Техническая проверка низко- и высокополигональной моделей (FBX). Внешний вид смотрит «Облик здания»."],
    ["m21",0,300,92,44,["Град. анализ"],"#3f8f2b","Градостроительный анализ: участок и показатели объекта против документации и решений ГЗК."],
    ["ext",118,300,92,44,["Внешние","данные"],"#0f8a6a","Запрос внешних данных (Мосдата, data.mos.ru). Проверок не выполняет.",
      "Служебный модуль: по кадастровому номеру, контуру участка и адресу запрашивает данные из городских и федеральных систем и отдаёт их остальным модулям в одном виде. Своих проверок у него нет.<br><br>Росреестр (НСПД): контур, площадь, вид разрешённого использования.<br>ГлавАПУ: расчётные ТЭП по контуру.<br>ИАС УГД: решения ГЗК, ГПЗУ, ППТ, ПЗЗ, инфраструктурные договоры.<br>ГИС ОГД: исходные данные для схемы транспортного обслуживания, зоны с особыми условиями.<br>Наборы города: объекты культурного наследия, реновация, адресная инвестиционная программа."],
    ["m23",236,300,92,44,["Облик здания"],"#8a63d2","Сравнивает картинки из буклета с моделями НПМ и ВПМ: фасады, пятый фасад, архитектурная подсветка."],
    ["m22",56,430,216,44,["Транспорт (СТО)"],"#d6455d","Схема транспортного обслуживания и парковки. Общие входы для обоих вариантов."],
    ["rep",118,530,92,44,["Отчёт","эксперту"],"#5f6b82","Статусы и комментарии всех модулей.",
      "Здесь появятся примеры отчётов.<br>Отчёт собирает по каждой проверке статус и комментарий из всех модулей. Решение принимает эксперт."],
  ];
  // варианты транспорта: боковые части одного блока [id, x внутри блока, подпись, описание]
  const PARTS = [
    ["m22g",0,"GPKG","Вариант по GeoPackage: схема читается из данных, буклет не нужен."],
    ["m22p",164,"PDF","Вариант по PDF: схема берётся из листов буклета АГР и тома СТО."],
  ];
  const PW = 52;
  const MOD = new Set(["trm","m11","m241","m12","m242","m21","m23","ext","rep"]);   // у транспорта кликаются только варианты GeoPackage и PDF
  if (window.REGROUP_FORM) MOD.add("app");        // узел нажимается, когда подключены бланки заявки (data-form.js)
  // [откуда, куда, точки; в каждой линия идёт вертикально (или горизонтально, если третьим 1), пунктир]
  const E = [
    ["trm","app",[[164,-32],[164,0]]],
    ["app","m11",[[164,40],[164,72]]],
    ["m11","m241",[[128,116],[46,170]]],
    ["m11","m12",[[164,116],[164,170]]],
    ["m11","m242",[[200,116],[282,170]]],
    ["m11","m21",[[137,116],[103,170],[103,250],[70,300]]],
    ["m11","m22g",[[147,116],[111,175],[111,360],[82,430]]],
    ["m11","m22",[[190,116],[219,180],[219,360],[196,430]]],
    ["m241","m21",[[32,214],[32,300]]],
    ["m241","m22",[[68,214],[96,262],[96,370],[132,430]]],
    ["m21","m22",[[58,344],[118,430]]],
    ["ext","m21",[[118,322,1],[92,322,1]],"6 4"],
    ["ext","m22",[[164,344],[164,430]],"6 4"],
    ["m12","m22p",[[182,214],[230,272],[230,350],[246,430]]],
    ["m12","m23",[[198,214],[264,300]]],
    ["m242","m23",[[282,214],[282,300]]],
    ...["m11","m241","m12","m242","m21","m22","m23"].map((id,i) => {
      const n = N.find(q => q[0] === id), x = id === "m11" ? n[1]+78 : id === "m12" ? n[1]+26 : n[1]+n[3]/2;
      return [id,"rep",[[x, n[2]+n[4]],[134+i*10, 530]],"2 4"];
    }),
  ];
  // подсказка на связи: что по ней происходит (кто кому, видно по подсветке)
  const NOTE = {
    "trm>app":"Заявитель собирает контейнер TRM и загружает его вместе с заявкой.",
    "app>m11":"Проверяем анкету и что все файлы на месте и открываются. Без полного комплекта дальше не идём.",
    "m11>m241":"ЦИМ проверяется на состав файлов, атрибуты, геометрию и коллизии.",
    "m11>m12":"Ищем обязательные разделы и листы. Их набор зависит от вида материалов.",
    "m11>m242":"НПМ и ВПМ проверяются отдельно от IFC, по требованиям цифрового двойника.",
    "m11>m21":"По кадастровым номерам находим участок. Заявленные ТЭП берём для сверки с ГЗК и ППТ.",
    "m11>m22g":"Схему транспорта читаем прямо из слоёв GeoPackage.",
    "m11>m22":"Из ТЭП берём площади и число квартир для расчёта машиномест, высоту для пожарных проездов.",
    "m241>m21":"Площади квартир и озеленения и объём считаем по модели, а не со слов заявителя.",
    "m241>m22":"Ширину и расположение пожарных проездов и число машиномест берём из модели.",
    "m21>m22":"Машиноместа считаем от уже проверенных границы участка и ТЭП.",
    "ext>m21":"Сверяем показатели заявки с решениями ГЗК, ГПЗУ и ППТ, участок с зонами ограничений.",
    "ext>m22":"Проверяем, что схема построена на актуальных данных: улицы, загрузка, красные линии, остановки.",
    "m12>m22p":"Схему транспорта читаем с листов. Чего по листу не измерить, смотрит эксперт.",
    "m12>m23":"Рендеры из буклета сравниваем с 3D-моделью, по вечерним видам ищем подсветку.",
    "m242>m23":"Фасады и кровлю берём из моделей, уже прошедших техпроверку.",
  };
  const note = (a,b) => b === "rep" ? "По каждой проверке уходит статус и комментарий. Решение принимает эксперт." : NOTE[a+">"+b];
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
    return `<path class="se${b === "rep" ? " res" : ""}" data-a="${a}" data-b="${b}" d="${path(p)}" stroke="${c}"${dash?` stroke-dasharray="${dash}"`:""} marker-end="url(#s-${a})"/><path class="shit" d="${path(p)}" data-a="${a}" data-b="${b}" data-tip="${note(a,b)}"/>`;
  }).join("");
  const nodes = N.map(([id,x,y,w,h,t,c,what]) => {
    const tr = id !== "m22" ? "" : PARTS.map(([pid,px,label,tip]) => `<g class="part" data-part="${pid}" data-tip="${tip}" tabindex="0" role="button" aria-label="Транспорт (СТО): ${label}">
        <rect x="${px}" width="${PW}" height="${h}" rx="8"/><text class="sub" x="${px+PW/2}" y="26">${label}</text></g>`).join("")
      + `<line x1="${PW}" y1="8" x2="${PW}" y2="36"/><line x1="${w-PW}" y1="8" x2="${w-PW}" y2="36"/>`;
    const ty = h/2 + 4 - (t.length-1)*6.5;
    return `<g class="sn${MOD.has(id)?" go":""}" data-id="${id}" data-tip="${what}" style="--c:${c}" transform="translate(${x},${y})"${MOD.has(id)?` tabindex="0" role="button" aria-label="${t.join(" ").replace("- ","")}"`:""}>
      <rect width="${w}" height="${h}" rx="8"/>${t.map((s,i)=>`<text x="${w/2}" y="${ty+i*13}">${s}</text>`).join("")}${tr}</g>`;
  }).join("");
  svg.innerHTML = `<defs>${marks}</defs>${edges}${nodes}`;

  const body = document.body, btn = document.getElementById("sideBtn"), stub = document.getElementById("stub");
  const stubText = stub.querySelector("div"), stubDefault = stubText.innerHTML;
  const first = window.FIRST_HASH || "";
  let current = window.REGROUP_FORM && first.startsWith("#app-") ? "app" : window.REGROUP_TRM && first.startsWith("#trm-") ? "trm" : window.REGROUP_GEO && first.startsWith("#geo-") ? "m22g" : window.REGROUP_GEO && first.startsWith("#pdf-") ? "m22p" : window.REGROUP_MODULE;
  function choose(id){
    current = id;
    svg.querySelectorAll(".sn").forEach(g => g.classList.toggle("on", g.dataset.id === id));
    svg.querySelectorAll(".part").forEach(g => g.classList.toggle("on", g.dataset.part === id));
    const part = PARTS.find(q => q[0] === id);
    const form = id === "app" && !!window.REGROUP_FORM, trm = id === "trm" && !!window.REGROUP_TRM, geo = (id === "m22g" || id === "m22p") && !!window.REGROUP_GEO, off = !window.MODS[id] && !form && !trm && !geo;
    body.dataset.mod = form || trm || geo ? "form" : off ? "other" : "ready";
    if (!form) body.classList.remove("fmode");   // экран заявки уходит до отрисовки: в скрытой области граф не разложить
    if (!trm) body.classList.remove("tmode");
    stub.hidden = !off;
    if (off){
      const n = N.find(q => q[0] === id);
      stub.querySelector("h2").textContent = part ? `Транспорт (СТО): ${part[2]}` : n[5].join(" ");
      stubText.innerHTML = (!part && n[8]) || stubDefault;
    }
    // шапка окрашивается в цвет выбранного модуля
    document.documentElement.style.setProperty("--mc", N.find(n => n[0] === (part ? "m22" : id))[6]);
    dispatchEvent(new CustomEvent("modulechange", {detail:id}));
  }
  // середина транспорта подсвечивает все его связи, боковая часть только свои и общие
  const hover = ids => svg.querySelectorAll(".se").forEach(p => {
    const on = ids && (ids.includes(p.dataset.a) || ids.includes(p.dataset.b));
    p.classList.toggle("lit", !!on); p.classList.toggle("dim", !!ids && !on);
  });
  svg.addEventListener("mouseover", e => {
    const g = e.target.closest(".sn"), part = e.target.closest("[data-part]");
    const line = e.target.closest(".shit");
    svg.querySelectorAll(".se").forEach(p => p.classList.remove("lit","dim"));
    if (line) return svg.querySelectorAll(".se").forEach(p => {
      const on = p.nextElementSibling === line;
      p.classList.toggle("lit", on); p.classList.toggle("dim", !on);
    });
    if (!g) return hover(null);
    const id = g.dataset.id;
    hover(part ? [part.dataset.part, "m22"] : id === "m22" ? ["m22","m22g","m22p"] : [id]);
  });
  svg.addEventListener("mouseleave", () => hover(null));
  const pick = e => { const part = e.target.closest("[data-part]"), g = e.target.closest(".sn.go"); if (part) choose(part.dataset.part); else if (g) choose(g.dataset.id); };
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
