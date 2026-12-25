// Модуль «TRM контейнер»: сборка и разбор контейнера TRM для заявки на САГР.
// Повторяет логику сервиса «Состав материалов» (СтроимПросто, /lk/sagr-zip, сборка от 14.12.2026): шесть позиций комплекта,
// чертежи TRM к моделям АР, info.xml того же вида, разбор чужого архива по info.xml, импорт архива ведомости ЦИМ.
// Наше дополнение одно: «Положить всё разом», файлы раскладываются по позициям сами. Всё считается в браузере, файлы никуда не уходят.
// Разбор сервиса: SOURCE/TRM КОНТЕЙНЕР/Сервис «Состав материалов» — разбор.md
(() => {
  window.REGROUP_TRM = true;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const body = document.body, header = document.querySelector("header");

  /* ---------- zip: чтение и запись без сторонних библиотек ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
  const utf8 = new TextDecoder("utf-8", {fatal:true}), dos866 = new TextDecoder("ibm866");
  // имена без флага UTF-8 в русских архивах обычно в кодировке DOS (866)
  const zipName = (bytes, flag) => { if (flag & 0x800) return new TextDecoder().decode(bytes); try { return utf8.decode(bytes); } catch (e) { return dos866.decode(bytes); } };
  async function readZip(blob){
    const tailLen = Math.min(blob.size, 66000), tail = new DataView(await blob.slice(blob.size - tailLen).arrayBuffer());
    let eo = -1;
    for (let i = tailLen - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50){ eo = i; break; }
    if (eo < 0) throw new Error("Архив не открывается. Возможно, файл повреждён или это не ZIP.");
    const count = tail.getUint16(eo + 10, true), cdSize = tail.getUint32(eo + 12, true), cdOff = tail.getUint32(eo + 16, true);
    if (cdOff === 0xFFFFFFFF || count === 0xFFFF) throw new Error("Архив в формате ZIP64 (больше 4 ГБ) здесь не разбирается.");
    const cd = new DataView(await blob.slice(cdOff, cdOff + cdSize).arrayBuffer()), out = [];
    for (let p = 0, i = 0; i < count && p + 46 <= cd.byteLength; i++){
      if (cd.getUint32(p, true) !== 0x02014b50) break;
      const flag = cd.getUint16(p + 8, true), method = cd.getUint16(p + 10, true), csize = cd.getUint32(p + 20, true), size = cd.getUint32(p + 24, true);
      const nl = cd.getUint16(p + 28, true), xl = cd.getUint16(p + 30, true), cl = cd.getUint16(p + 32, true), lo = cd.getUint32(p + 42, true);
      const name = zipName(new Uint8Array(cd.buffer, p + 46, nl), flag).replace(/\\/g, "/");
      out.push({name, method, csize, size, lo, dir: name.endsWith("/")});
      p += 46 + nl + xl + cl;
    }
    const get = async e => {
      const h = new DataView(await blob.slice(e.lo, e.lo + 30).arrayBuffer());
      const start = e.lo + 30 + h.getUint16(26, true) + h.getUint16(28, true), raw = blob.slice(start, start + e.csize);
      if (e.method === 0) return raw;
      if (e.method !== 8) throw new Error(`Файл «${e.name}» сжат неизвестным способом.`);
      return new Blob([await pipe(new Uint8Array(await raw.arrayBuffer()), new DecompressionStream("deflate-raw"))]);
    };
    return {entries: out.filter(e => !e.dir), get};
  }
  async function writeZip(items){   // items: [{name, blob, store}]
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const it of items){
      const name = enc.encode(it.name), data = new Uint8Array(await it.blob.arrayBuffer()), crc = crc32(data);
      const packed = it.store ? data : await pipe(data, new CompressionStream("deflate-raw")), method = it.store ? 0 : 8;
      if (off + packed.length > 0xFFFFFFFF) throw new Error("Комплект больше 4 ГБ: такой архив в браузере не собрать.");
      const lh = new DataView(new ArrayBuffer(30));
      [[0,0x04034b50,4],[4,20,2],[6,0x800,2],[8,method,2],[10,time,2],[12,date,2],[14,crc,4],[18,packed.length,4],[22,data.length,4],[26,name.length,2],[28,0,2]]
        .forEach(([o,v,n]) => n === 4 ? lh.setUint32(o, v, true) : lh.setUint16(o, v, true));
      const ch = new DataView(new ArrayBuffer(46));
      [[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x800,2],[10,method,2],[12,time,2],[14,date,2],[16,crc,4],[20,packed.length,4],[24,data.length,4],[28,name.length,2],[30,0,2],[32,0,2],[34,0,2],[36,0,2],[38,0,4],[42,off,4]]
        .forEach(([o,v,n]) => n === 4 ? ch.setUint32(o, v, true) : ch.setUint16(o, v, true));
      parts.push(lh, name, packed); central.push(ch, name);
      off += 30 + name.length + packed.length;
    }
    const cdSize = central.reduce((s, p) => s + p.byteLength, 0), end = new DataView(new ArrayBuffer(22));
    [[0,0x06054b50,4],[8,items.length,2],[10,items.length,2],[12,cdSize,4],[16,off,4]].forEach(([o,v,n]) => n === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true));
    return new Blob([...parts, ...central, end], {type:"application/zip"});
  }
  const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); };
  const kb = n => n == null ? "размер неизвестен" : n < 1024 ? n + " Б" : n < 1048576 ? (n/1024).toFixed(1) + " КБ" : (n/1048576).toFixed(1) + " МБ";

  /* ---------- позиции комплекта, как в сервисе ---------- */
  const IFCX = ["ifc","ifczip"];
  const SLOTS = [
    {id:"ved", order:1, label:"Ведомость ЦИМ АГР", file:"Ведомость ЦИМ АГР.xml", ext:["xml"], req:true, multi:false, folder:"Ведомость ЦИМ АГР",
      toggle:"Ведомость не сформирована", help:"Сформировать ведомость ЦИМ АГР и назвать модели по требованиям: отдельный сервис «Ведомость ЦИМ АГР»."},
    {id:"ps", order:2, label:"ЦИМ Проектная ситуация планировки земельного участка", ext:IFCX, req:true, multi:true, code:"ПС"},
    {id:"bio", order:3, label:"ЦИМ Благоустройство и озеленение планировки земельного участка", ext:IFCX, req:false, multi:true, code:"БиО",
      note:"По разъяснению от 14.12 больше не требуется: благоустройство входит в ЦИМ ПС. В сервисе позиция осталась."},
    {id:"ar", order:4, label:"ЦИМ Архитектурные решения", ext:IFCX, req:true, multi:true, code:"АР", trm:true},
    {id:"bf", order:5, label:"ЦИМ Базовый файл", ext:IFCX, req:false, multi:true, code:"БФ", note:"Делается на усмотрение исполнителя."},
    {id:"tep", order:6, label:"ТЭП", file:"ТЭП.xml", ext:["xml"], req:true, multi:false, folder:"ТЭП",
      toggle:"ТЭП не сформирован", help:"Сформировать ТЭП в сервисе «Формирование ТЭП XML». В файл попадает ID проверки, поэтому ТЭП делают после создания проверки ЦИМ."},
  ];
  const slot = id => SLOTS.find(s => s.id === id);
  const ext = n => { const i = n.lastIndexOf("."); return i <= 0 || i === n.length - 1 ? "" : n.slice(i + 1).toLowerCase(); };
  const base = n => { const i = n.lastIndexOf("."); return i <= 0 ? n : n.slice(0, i); };
  const parts5 = n => base(n).replace(/\s+/g, "_").split("_").filter(Boolean).length;
  const codeOf = s => { const a = s.toLocaleUpperCase("ru").replace(/[^А-ЯA-Z]/g, ""); return a === "АР" || a === "AR" ? "ar" : a === "ПС" || a === "PS" ? "ps" : a === "БИО" || a === "BIO" ? "bio" : a === "БФ" || a === "BF" ? "bf" : null; };
  const slotByName = n => codeOf(base(n).split("_").slice(-2, -1)[0] || "");

  const S = {on:false, view:"build", files:{}, att:[], meta:{uin:"", project:"", org:"", pack:"Комплект САГР"}, tog:{}, msg:"", err:"", busy:false, parsed:null, parseErr:"", open:{}};
  SLOTS.forEach(s => S.files[s.id] = []);

  function errors(){
    const e = {};
    for (const s of SLOTS){
      const f = S.files[s.id];
      if (f.some(x => !s.ext.includes(ext(x.name)))){ e[s.id] = `Нужен файл ${s.ext.map(x => "." + x).join(" или ")}`; continue; }
      if (s.ext.includes("ifc")) for (const x of f) if (parts5(x.name) !== 5){ e[s.id] = "В имени IFC/IFCZIP должно быть 5 частей через «_»"; break; }
    }
    if (!e.ar && S.files.ar.length){
      const all = S.att.flat();
      if (all.some(z => ext(z.name) !== "zip")) e.ar = "Для TRM нужен файл .zip";
      else if (!all.length) e.ar = "Загрузите минимум один TRM (.zip)";
    }
    const m = {};
    if (S.meta.uin.trim() && S.meta.uin.trim().length < 8) m.uin = "Укажите корректный УИН.";
    if (!S.meta.pack.trim()) m.pack = "Укажите комплект или папку.";
    return {e, m, ok: SLOTS.every(s => !s.req || S.files[s.id].length) && !Object.keys(e).length && !Object.keys(m).length};
  }
  function stats(err){
    const req = SLOTS.filter(s => s.req), good = req.filter(s => S.files[s.id].length && !err.e[s.id]).length + (S.meta.pack.trim() ? 1 : 0);
    return {filled: SLOTS.filter(s => S.files[s.id].length).length, total: SLOTS.reduce((n, s) => n + S.files[s.id].length, 0), pct: Math.round(good / (req.length + 1) * 100)};
  }

  /* ---------- сборка TRM: та же раскладка папок и тот же info.xml ---------- */
  const tz = d => { const p = Object.fromEntries(new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Moscow",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).formatToParts(d).map(x => [x.type, x.value])); return p; };
  const iso = d => { const p = tz(d); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}+03:00`; };
  const fileStamp = d => { const p = tz(d); return `${p.year}-${p.month}-${p.day}T${p.hour}-${p.minute}-${p.second}+03_00`; };
  const xa = s => String(s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const nul = s => String(s || "").trim() || "Null";
  const safe = s => String(s).replace(/[<>:"/\\|?*\u0000-\u001f\s]+/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "");
  const flat = s => String(s).replace(/[/\\]+/g, "_").trim();
  const key = s => s.normalize("NFC").toLocaleLowerCase("ru").replace(/[.\s]+$/g, "");
  function uniq(used, name){   // повтор имени получает _1, _2 перед расширением
    const c = String(name).replace(/[/\\]/g, "_").replace(/\.\./g, "_").trim() || "file", dot = c.lastIndexOf(".");
    const seen = new Set([...used].map(key)); let f = c, i = 1;
    while (seen.has(key(f))){ f = dot > 0 ? `${c.slice(0, dot)}_${i}${c.slice(dot)}` : `${c}_${i}`; i++; }
    used.add(f); return f;
  }
  const uuid = () => crypto.randomUUID();
  const doc = (file, name, parent, now) => { const id = uuid(), t = iso(file.lastModified > 0 ? new Date(file.lastModified) : now); return {id, file, name, parent, created:t, modified:t, path:""}; };
  function setName(){   // «Комплект САГР», если есть ведомость или модель с именем на _АГР, иначе «Комплект ПД»
    if (S.files.ved.length) return "Комплект САГР";
    for (const s of SLOTS) for (const f of S.files[s.id]) if (IFCX.includes(ext(f.name))) return /(?:^|[_\s-])АГР$/i.test(base(f.name)) ? "Комплект САГР" : "Комплект ПД";
    return "Комплект САГР";
  }
  function tree(now){
    const map = new Map(), folder = (k, title, order) => { if (!map.has(k)) map.set(k, {id:uuid(), title, order, dirs:[], docs:[], used:new Set}); return map.get(k); };
    for (const s of SLOTS){
      const list = S.files[s.id]; if (!list.length) continue;
      if (s.multi){
        const names = new Set();
        list.forEach((f, i) => {
          const t = uniq(names, flat(base(f.name)) || "Документы"), F = folder(`${s.id}:${t}`, t, s.order);
          F.docs.push(doc(f, uniq(F.used, f.name), F.id, now));
          const att = s.trm ? S.att[i] || [] : [];
          if (att.length){
            const sub = {id:uuid(), title: uniq(new Set(F.dirs.map(d => d.title)), flat(`${base(f.name)}_TRM`)), dirs:[], docs:[]}, u = new Set();
            att.forEach(z => sub.docs.push(doc(z, uniq(u, z.name), sub.id, now)));
            F.dirs.push(sub);
          }
        });
      } else {
        const F = folder(s.id, flat(s.folder || s.label) || "Документы", s.order);
        list.forEach(f => F.docs.push(doc(f, uniq(F.used, f.name), F.id, now)));
      }
    }
    const top = [...map.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, "ru"));
    const u = new Set(); top.forEach(f => f.title = uniq(u, f.title));
    const set = {id:uuid(), title:setName(), dirs:top, docs:[]};
    const paths = (f, pre) => { const p = [...pre, f.title]; f.docs.forEach(d => d.path = [...p, d.name].join("/")); f.dirs.forEach(c => paths(c, p)); };
    paths(set, []);
    return set;
  }
  const attrs = (lv, list) => { const s = "  ".repeat(lv); return [`${s}<Attributes>`, ...list.filter(a => a[1]).map(([n, v]) => `${s}  <Attribute Name="${xa(n)}" Value="${xa(v)}" />`), `${s}</Attributes>`]; };
  function folderXml(f, lv, parent, type){
    const s = "  ".repeat(lv), out = [`${s}<Folder TypeName="${type}" Id="${f.id}" ParentId="${parent}">`, ...attrs(lv + 1, [["Code","Null"],["Title",f.title]])];
    if (f.dirs.length || f.docs.length){
      out.push(`${s}  <Children>`);
      f.dirs.forEach(c => out.push(...folderXml(c, lv + 2, f.id, "Dir")));
      f.docs.forEach(d => out.push(`${"  ".repeat(lv + 2)}<Document TypeName="Document" Id="${d.id}" ParentId="${d.parent}" Created="${d.created}" Modified="${d.modified}" FileName="${xa(d.path)}" FileVersion="1">`,
        ...attrs(lv + 3, [["Code","Null"],["DocumentName",d.name],["Sheet","Null"]]), `${"  ".repeat(lv + 2)}</Document>`));
      out.push(`${s}  </Children>`);
    }
    out.push(`${s}</Folder>`); return out;
  }
  function infoXml(set, now){
    const pid = uuid(), m = S.meta;
    return ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      `<Package Created="${iso(now)}" Organization="${xa(nul(m.uin.trim() ? m.org : ""))}" ContainerType="TRM">`,
      `  <Project TypeName="Project" Id="${pid}">`, ...attrs(2, [["Code", nul(m.uin)], ["ProjectName", nul(m.project)]]),
      "    <Children>", ...folderXml(set, 3, pid, "Set"), "    </Children>", "  </Project>", "</Package>"].join("\n");
  }
  async function build(){
    const now = new Date(), set = tree(now), all = [];
    const walk = f => { f.docs.forEach(d => all.push(d)); f.dirs.forEach(walk); };
    walk(set);
    if (!all.length) throw new Error("Для формирования TRM не загружены исходные файлы.");
    const items = all.map(d => ({name:d.id, blob:d.file, store:["ifczip","zip"].includes(ext(d.file.name))}));
    items.push({name:"info.xml", blob:new Blob([infoXml(set, now)])});
    const zip = await writeZip(items);
    const name = [fileStamp(now), "TRM", safe(S.meta.project) || safe(S.meta.uin) || "Проект", safe(set.title) || "Комплект_САГР"].join("_") + ".zip";
    return {zip, name, count: all.length};
  }

  /* ---------- разбор TRM по info.xml ---------- */
  const norm = p => p.replace(/\\/g, "/").split("/").filter(x => x && x !== ".").join("/");
  const attr = (el, names) => { const a = [...el.querySelectorAll(":scope > Attributes > Attribute")]; for (const n of names){ const v = a.find(x => x.getAttribute("Name")?.trim() === n)?.getAttribute("Value")?.trim(); if (v) return v; } return null; };
  async function parse(blob, label, depth = 0){
    const z = await readZip(blob);
    const infos = z.entries.filter(e => e.name.split("/").pop().toLowerCase() === "info.xml").sort((a, b) => a.name.split("/").length - b.name.split("/").length);
    if (!infos.length) throw new Error("Не нашёл info.xml в архиве. Без него нельзя понять исходные имена файлов.");
    if (infos[1] && infos[0].name.split("/").length === infos[1].name.split("/").length) throw new Error("В архиве несколько комплектов с info.xml. Загрузите отдельный TRM-контейнер.");
    const info = infos[0]; if (info.size > 5 * 1048576) throw new Error("info.xml слишком большой: похоже, это не штатный архив комплекта.");
    const xml = new DOMParser().parseFromString(await (await z.get(info)).text(), "application/xml");
    if (xml.querySelector("parsererror")) throw new Error("info.xml есть, но не читается.");
    const pkg = xml.documentElement, dir = info.name.slice(0, info.name.lastIndexOf("/") + 1);
    const byPath = new Map(z.entries.map(e => [norm(e.name), e])), docs = [];
    for (const d of xml.querySelectorAll("Document")){
      const id = d.getAttribute("Id")?.trim(), fn = d.getAttribute("FileName")?.trim();
      if (!id || !fn) throw new Error("В info.xml у документа не заполнен Id или FileName.");
      const name = attr(d, ["DocumentName","Title"]) || fn.split("/").pop();
      const cand = [dir + id, dir + norm(fn), id, norm(fn)], top = dir.split("/").filter(Boolean).pop();
      if (top && norm(fn).startsWith(top + "/")) cand.push(dir + norm(fn).slice(top.length + 1));
      let F = null; for (let p = d.parentElement; p; p = p.parentElement) if (p.tagName === "Folder") F = p;
      const ft = F && attr(F, ["Title"]); if (ft) cand.push(`${dir}${ft}/${id}`);
      const e = cand.map(c => byPath.get(norm(c))).find(Boolean);
      const extra = [...d.querySelectorAll(":scope > Attributes > Attribute")].map(a => [a.getAttribute("Name"), a.getAttribute("Value")]).filter(([n]) => !["Title","DocumentName","Code","Sheet"].includes(n));
      docs.push({id, name, path: norm(fn), entry: e || null, size: e ? e.size : null, extra});
    }
    if (!docs.length) throw new Error("info.xml прочитан, но файлов в нём нет.");
    const listed = new Set(docs.filter(d => d.entry).map(d => d.entry.name));
    const loose = z.entries.filter(e => !listed.has(e.name) && e !== info && !e.name.startsWith("__MACOSX/") && !e.name.split("/").pop().startsWith("."));
    return {label, depth, z, docs, loose, created: pkg.getAttribute("Created"), org: pkg.getAttribute("Organization"), type: pkg.getAttribute("ContainerType"),
      project: attr(pkg.querySelector("Project") || pkg, ["ProjectName"]), code: attr(pkg.querySelector("Project") || pkg, ["Code"]),
      sets: [...xml.querySelectorAll('Folder[TypeName="Set"], Folder[TypeName="Section"]')].map(f => attr(f, ["Title"])).filter(Boolean), children:{}};
  }
  const isZipDoc = d => /\.(zip|trm)$/i.test(d.name);

  /* ---------- импорт архива ведомости ЦИМ (как в сервисе) ---------- */
  async function importStatement(file){
    if (!/\.zip$/i.test(file.name)) throw new Error("Для импорта нужен ZIP-архив из сервиса ведомости ЦИМ.");
    const z = await readZip(file);
    let list = z.entries.map(e => ({name: e.name, get: () => z.get(e)}));
    if (z.entries.some(e => e.name.split("/").pop().toLowerCase() === "info.xml")){
      const p = await parse(file, file.name);
      list = p.docs.filter(d => d.entry).map(d => ({name: d.path, get: () => z.get(d.entry)}));
    }
    const rowsOf = t => { const x = new DOMParser().parseFromString(t, "application/xml"); if (x.querySelector("parsererror")) return [];
      return [...x.querySelectorAll("NameAGR")].map(n => n.parentElement).map(r => { const g = t => [...r.children].find(c => c.tagName === t)?.textContent?.trim() || "";
        const nm = g("NameAGR"); return {model: nm, trm: g("NameTRM"), slot: codeOf(g("Identifier") || (base(nm.split("/").pop()).split("_").slice(-2, -1)[0] || ""))}; }); };
    const found = [];
    for (const it of list.filter(x => /\.xml$/i.test(x.name))){ const rows = rowsOf(await (await it.get()).text()); if (rows.length) found.push({it, rows}); }
    if (found.length !== 1) throw new Error(found.length ? "В архиве несколько XML-ведомостей, не понять, какая главная." : "В архиве не найдена XML-ведомость.");
    const low = s => s.split("/").pop().trim().normalize("NFC").toLocaleLowerCase("ru");
    const pick = n => { let c = list.filter(x => norm(x.name).toLocaleLowerCase("ru") === norm(n).toLocaleLowerCase("ru")); if (!c.length) c = list.filter(x => low(x.name) === low(n));
      if (!c.length && !/\.(ifc|ifczip|zip)$/i.test(n)) c = list.filter(x => ["ifc","ifczip"].some(e => low(x.name) === low(n) + "." + e)); return c; };
    const asFile = async x => Object.assign(new File([await x.get()], x.name.split("/").pop(), {lastModified: Date.now()}), {_way: 2});
    const files = {}; SLOTS.forEach(s => files[s.id] = []); const att = [], warn = [], seen = new Set(); let nAtt = 0;
    files.ved = [await asFile(found[0].it)];
    for (const r of found[0].rows){
      if (!r.model){ warn.push("В ведомости есть строка без NameAGR."); continue; }
      if (!r.slot){ warn.push(`Неизвестный Identifier у «${r.model}».`); continue; }
      const c = pick(r.model);
      if (c.length !== 1){ warn.push(c.length ? `Несколько файлов «${r.model}» в разных папках, модель не взята.` : `«${r.model}» есть в ведомости, но нет в архиве.`); continue; }
      if (seen.has(c[0].name)){ warn.push(`«${r.model}» повторяется в ведомости, взят один раз.`); continue; }
      seen.add(c[0].name); files[r.slot].push(await asFile(c[0]));
      if (r.slot !== "ar") continue;
      const a = [];
      if (r.trm){ const t = pick(r.trm); if (t.length === 1){ a.push(await asFile(t[0])); nAtt++; } else warn.push(`TRM «${r.trm}» ${t.length ? "лежит в нескольких папках" : "есть в ведомости, но нет в архиве"}.`); }
      att.push(a);
    }
    const n = files.ps.length + files.bio.length + files.ar.length + files.bf.length;
    if (!n) throw new Error(["Ведомость прочитана, но ни одну модель из архива не удалось разложить.", ...warn].join(" "));
    S.files = {...files, tep: S.files.tep}; S.att = att;
    return `Взято моделей: ${n}, чертежей TRM: ${nAtt}.` + (warn.length ? " " + warn.join(" ") : "");
  }

  /* ---------- наше дополнение: положить всё разом ---------- */
  async function dropAll(list){
    const out = [], left = [];
    list.forEach(f => f._way = 1);
    const zips = list.filter(f => ext(f.name) === "zip"), rest = list.filter(f => ext(f.name) !== "zip");
    for (const f of rest){
      const e = ext(f.name);
      if (e === "xml"){
        const t = await f.slice(0, 200000).text();
        if (/<NameAGR\b/.test(t)){ S.files.ved = [f]; out.push(`${f.name} → ведомость ЦИМ`); }
        else if (/<\w/.test(t)){ S.files.tep = [f]; out.push(`${f.name} → ТЭП`); }
        else left.push(f.name);
      } else if (IFCX.includes(e)){
        const s = slotByName(f.name);
        if (!s){ left.push(`${f.name} (не понять раздел по имени)`); continue; }
        if (S.files[s].some(x => x.name === f.name)) continue;
        S.files[s].push(f); if (s === "ar") S.att.push([]);
        out.push(`${f.name} → ${slot(s).code}`);
      } else left.push(f.name);
    }
    for (const z of zips){   // чертежи «Якоря» называются так же, как модель АР
      const i = S.files.ar.findIndex(m => key(base(m.name)) === key(base(z.name)) || key(base(z.name)) === key(base(m.name)) + "_trm");
      if (i >= 0){ (S.att[i] = S.att[i] || []).push(z); out.push(`${z.name} → чертежи к ${S.files.ar[i].name}`); }
      else left.push(`${z.name} (нет модели АР с тем же именем)`);
    }
    return {out, left};
  }

  /* ---------- экран ---------- */
  const css = document.createElement("style");
  css.textContent = `
  body.tmode>header #hbar,body.tmode #lv,body.tmode #blob,body.tmode #mode,body.tmode #tables,body.tmode #graph,body.tmode #stub,body.tmode #dock,body.tmode #find{display:none!important}
  body:not(.tmode) #tview,body:not(.tmode) #ttitle,body:not(.tmode) #tsw{display:none}
  #ttitle{text-align:center;line-height:1.2;white-space:nowrap}#ttitle b{font-size:16px}#ttitle div{font-size:12px;color:var(--muted)}
  #tsw{position:absolute;right:16px;top:50%;transform:translateY(-50%);z-index:2}
  #tsw button[aria-pressed=true]{background:var(--mc);color:#fff}
  #tview{flex:1;min-height:0;overflow:auto;padding:18px 16px 60px;container:tv/inline-size}
  .tw{max-width:1060px;margin:0 auto}
  .tw h2{font-size:22px;margin:0 0 12px}.tw h3{font-size:16px;margin:22px 0 8px}
  .tstat{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
  .tstat div{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 14px}
  .tstat small{display:block;color:var(--muted);font-size:12px}.tstat b{font-size:26px;line-height:1.2}
  .tstat .good b{color:#1b8a4b}
  .tmeta{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
  .tmeta label{font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:3px}
  .tmeta input{font:inherit;color:var(--ink);border:1px solid var(--line);border-radius:7px;padding:6px 8px}
  .tmeta input[aria-invalid=true]{border-color:#d33}
  .tmeta .hint{grid-column:1/-1;font-size:12px;color:var(--muted)}
  .tbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0 10px}
  .tbtn{border:1px solid color-mix(in srgb,var(--mc) 35%,#fff);background:color-mix(in srgb,var(--mc) 9%,#fff);color:var(--mc);border-radius:8px;padding:6px 12px;cursor:pointer;font-weight:600;font-size:13px}
  .tbtn:hover{background:color-mix(in srgb,var(--mc) 16%,#fff)}
  .tbtn.main{background:var(--mc);color:#fff;border-color:var(--mc);padding:9px 18px;font-size:14px}
  .tbtn:disabled{opacity:.45;cursor:not-allowed}
  .tdrop{border:2px dashed color-mix(in srgb,var(--mc) 40%,#fff);border-radius:10px;padding:14px;text-align:center;color:var(--muted);background:var(--panel);cursor:pointer}
  .tdrop.over{background:color-mix(in srgb,var(--mc) 8%,#fff)}
  .tdrop b{color:var(--mc)}.tdrop .our{display:inline-block;font-size:10.5px;font-weight:700;background:#fff1d6;color:#8a5a00;border-radius:4px;padding:0 5px;margin-left:6px}
  .tgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}
  .tcard{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
  .tcard.err{border-color:#e08a8a}
  .tcard h4{margin:0 0 6px;font-size:14px;display:flex;gap:6px}.tcard h4 i{font-style:normal;color:var(--mc);width:16px}
  .tcard h4 .rq{color:#d33}
  .tcard .nt{font-size:12px;color:var(--muted);margin:0 0 6px}
  .tf{display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);padding:6px 0;font-size:13px}
  .tf .nm{flex:1;min-width:0;overflow-wrap:anywhere}.tf small{display:block;color:var(--muted);font-size:11.5px}
  .tf .x{border:1px solid var(--line);background:none;border-radius:6px;width:24px;height:24px;cursor:pointer;flex:none}
  .tatt{margin:0 0 4px 14px;padding:6px 10px;background:var(--bg);border-radius:8px;font-size:12.5px}
  .tatt .tf{border-top:0;padding:3px 0}
  .tatt .row{display:flex;align-items:center;gap:8px;justify-content:space-between}
  .terr{color:#c62828;font-size:12.5px;margin:6px 0}
  .tok{color:#1b8a4b;font-size:13px;margin:6px 0}
  .tmsg{background:#fff8e6;border:1px solid #f1d9a2;border-radius:8px;padding:8px 12px;font-size:13px;margin:8px 0;white-space:pre-line}
  .ttog{font-size:12.5px;display:flex;gap:6px;align-items:center;margin-bottom:4px;color:var(--muted)}
  .thelp{font-size:12px;background:var(--bg);border-radius:6px;padding:6px 8px;margin-bottom:6px}
  .tfoot{display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:16px}
  .tlist{background:var(--panel);border:1px solid var(--line);border-radius:10px;overflow:hidden}
  .tlist .tf{padding:8px 12px}
  .tlist .tf:first-child{border-top:0}
  .tsub{margin-left:22px;border-left:3px solid color-mix(in srgb,var(--mc) 35%,#fff)}
  .tkv{display:grid;grid-template-columns:max-content 1fr;gap:3px 14px;font-size:13px;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin-bottom:10px}
  .tkv span{color:var(--muted)}
  .tw pre{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;font-size:12.5px;line-height:1.5;overflow:auto}
  .tw ol li,.tw ul li{margin:3px 0}
  .tw table{border-collapse:collapse;background:var(--panel);font-size:13px;width:100%}
  .tw td,.tw th{border:1px solid var(--line);padding:5px 8px;text-align:left;vertical-align:top}
  .tw th{background:var(--bg)}
  .tag{font-size:10.5px;font-weight:700;border-radius:4px;padding:0 5px;background:#eef0f4;color:var(--muted);white-space:nowrap}
  #tview.build{padding-bottom:calc(60px + var(--tdock,0px))}
  .tways{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:stretch;margin-top:6px}
  .tway{background:var(--panel);border:1px solid var(--line);border-top:4px solid var(--wc);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
  .tway h4{margin:0;font-size:15px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .tway h4 .n{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--wc);color:#fff;font-size:12.5px;flex:none}
  .tway .src{font-size:10.5px;font-weight:700;border-radius:4px;padding:1px 6px;background:#eef0f4;color:var(--muted);white-space:nowrap}
  .tway .src.our{background:#fff1d6;color:#8a5a00}
  .tway dl{margin:0;font-size:12.5px}
  .tway dt{color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.03em;margin-top:6px}.tway dd{margin:1px 0 0}
  .tway .act{margin-top:auto}
  .tway .tdrop{border-color:color-mix(in srgb,var(--wc) 45%,#fff);padding:12px;font-size:12.5px}
  .tway .tdrop b{color:var(--wc)}.tway .tdrop.over{background:color-mix(in srgb,var(--wc) 8%,#fff)}
  .tway .down{font-size:12.5px;color:var(--wc);font-weight:600;text-align:center;padding:10px;border:2px dashed color-mix(in srgb,var(--wc) 45%,#fff);border-radius:10px}
  .ws{display:inline-grid;place-items:center;width:17px;height:17px;border-radius:50%;background:var(--wc);color:#fff;font-size:10.5px;font-weight:700;flex:none}
  .tway dl{display:flex;flex-direction:column;gap:4px}
  .tway dl .r{display:grid;grid-template-columns:76px minmax(0,1fr);gap:10px}
  .tway dl.spread{flex:1;gap:0;font-size:13px;line-height:1.45;margin-bottom:10px}
  .tway dl.spread .r{flex:1;align-content:center;padding:8px 0;border-top:1px solid var(--line)}.tway dl.spread .r:first-child{border-top:0}
  .tway dl.spread dt{margin-top:3px}
  .tway dt{margin:1px 0 0;font-size:10.5px}.tway dd{margin:0}
  .tpos{border:1px solid var(--line);border-radius:9px;overflow:hidden;font-size:12.5px}
  .tp{border-top:1px solid var(--line);padding:6px 8px}.tp:first-child{border-top:0}
  .tp.err{background:#fff5f5}
  .tp .ph{display:flex;align-items:center;gap:7px}
  .tp .ph i{font-style:normal;color:var(--wc);font-weight:700;width:12px;flex:none}
  .tp .pn{flex:1;min-width:0;line-height:1.25}.tp .pn .rq{color:#d33}.tp .pn small{color:var(--muted);margin-left:4px}
  .tp .st{flex:none;font-size:11px;color:var(--muted)}.tp.ok .st{color:#1b8a4b}
  .pa{flex:none;border:1px solid color-mix(in srgb,var(--wc) 40%,#fff);background:color-mix(in srgb,var(--wc) 8%,#fff);color:var(--wc);border-radius:6px;font-weight:700;font-size:12px;padding:1px 7px;cursor:pointer;white-space:nowrap}
  .pa:hover{background:color-mix(in srgb,var(--wc) 16%,#fff)}
  .tp .fl{display:flex;align-items:center;gap:6px;margin:4px 0 0 19px;font-size:12px}
  .tp .fl .nm{flex:1;min-width:0;overflow-wrap:anywhere}.tp .fl .nm small{color:var(--muted);margin-left:4px}
  .tp .fl.att{margin-left:42px;color:var(--muted)}
  .tp .x{border:0;background:none;color:var(--muted);cursor:pointer;font-size:14px;line-height:1;padding:0 2px;flex:none}.tp .x:hover{color:#c62828}
  .tp .pe{color:#c62828;font-size:11.5px;margin:3px 0 0 19px}
  .tp .pt{margin:3px 0 0 19px;font-size:11.5px;color:var(--muted);display:flex;gap:5px;align-items:center}
  .tp .ph2{margin:3px 0 0 19px;font-size:11.5px;background:var(--bg);border-radius:6px;padding:4px 7px}
  .tway .go{display:flex}
  .tclr{text-align:right;margin:2px 0 8px}
  .tmake{width:100%;border:2px solid color-mix(in srgb,var(--wc) 45%,#fff);border-radius:10px;padding:12px;text-align:center;color:var(--muted);background:var(--panel);cursor:pointer;font:inherit;font-size:12.5px}
  .tmake b{color:var(--wc)}
  .tmake:hover:not(:disabled){background:color-mix(in srgb,var(--wc) 8%,#fff)}
  .tmake:disabled{cursor:not-allowed;opacity:.5}
  .tclear{border:0;background:none;color:var(--muted);font:inherit;font-size:11.5px;cursor:pointer;text-decoration:underline;text-underline-offset:2px;padding:2px 6px}
  .tclear:hover{color:var(--ink)}
  #tdock{position:fixed;left:var(--side,0);right:0;bottom:0;z-index:8}
  body:not(.tmode) #tdock,#tdock[hidden]{display:none}
  #tdockBtn{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);width:48px;height:21px;padding:0;display:flex;align-items:center;justify-content:center;background:var(--panel);color:var(--muted);border:1px solid var(--line);border-bottom:0;border-radius:8px 8px 0 0;box-shadow:0 -3px 10px rgba(16,24,40,.12);clip-path:inset(-14px -14px 0 -14px);cursor:pointer}
  #tdockBtn:hover{color:var(--ink)}
  #tdockBtn[aria-expanded=true]{bottom:calc(100% - 1px)}#tdockBtn[aria-expanded=true] svg{transform:rotate(180deg)}
  #tdockRow{display:flex;justify-content:center;overflow-x:clip;padding:12px 16px 14px;background:var(--panel);border-top:1px solid var(--line);font-size:12px;color:var(--muted)}
  #tdockRow[hidden]{display:none}
  #tdockIn{display:flex;flex-wrap:nowrap;align-items:flex-start;gap:26px;max-width:none}
  #tdockIn>div{flex:none}
  #tdockRow h4{margin:0 0 3px;font-size:12px;color:var(--ink);white-space:nowrap}
  #tdockRow .big{font-size:28px;line-height:1.1;font-weight:700;color:var(--ink)}#tdockRow .good .big{color:#1b8a4b}
  #tdockRow .txt{width:230px}#tdockRow .txt p{margin:0 0 5px}
  #tdockRow .lg{display:flex;align-items:center;gap:7px;min-height:20px;white-space:nowrap}
  #tdockRow .src{font-size:10.5px;font-weight:700;border-radius:4px;padding:0 6px;background:#eef0f4;color:var(--muted)}#tdockRow .src.our{background:#fff1d6;color:#8a5a00}
  @media (max-width:900px){#tdock{left:46px}}
  @media (max-width:1150px){body.tmode>header{justify-content:space-between;align-items:center;padding-top:0}#tsw{position:static;transform:none}#ttitle{text-align:left}}
  @container tv (max-width:760px){.tways,.tgrid{grid-template-columns:minmax(0,1fr)}.tmeta{grid-template-columns:1fr 1fr}}
  @media (max-width:800px){.tgrid,.tmeta,.tstat,.tways{grid-template-columns:1fr}#ttitle div{display:none}}
  `;
  document.head.append(css);
  header.insertAdjacentHTML("beforeend", `<div id="ttitle"><b>TRM контейнер</b><div>сборка и разбор комплекта для заявки на САГР</div></div>
    <div class="seg" id="tsw"><button type="button" data-v="build">Сборка</button><button type="button" data-v="parse">Разбор архива</button><button type="button" data-v="about">Как устроено</button></div>`);
  const view = document.createElement("div"); view.id = "tview"; $("dock").before(view);
  const hidden = document.createElement("div"); hidden.hidden = true;
  hidden.innerHTML = `<input type="file" id="tin"><input type="file" id="tinAll" multiple><input type="file" id="tinVed" accept=".zip"><input type="file" id="tinParse" accept=".zip,.trm">`;
  body.append(hidden);

  const WAYS = {1: "#d07a1f", 2: "#7b57c9", 3: "#1f8a8a"};   // цвет способа загрузки
  const way = n => n ? `<span class="ws" style="--wc:${WAYS[n]}" title="загружен способом ${n}">${n}</span>` : "";
  const fl = (f, rm, cls) => `<div class="fl${cls ? " " + cls : ""}">${way(f._way)}<span class="nm">${esc(f.name)}<small>${kb(f.size)}</small></span><button class="x" type="button" data-rm="${rm}" aria-label="Убрать файл" title="Убрать">×</button></div>`;
  function posRow(s, err){
    const f = S.files[s.id], e = err.e[s.id], fmt = s.multi ? ".ifc/.ifczip" : ".xml";
    const st = e ? "" : f.length ? (s.multi ? `${f.length} шт.` : "есть") : s.req ? "нет" : "не обяз.";
    let h = `<div class="tp${e ? " err" : f.length ? " ok" : ""}"><div class="ph"><i>${s.order}</i>
      <span class="pn"${s.note ? ` title="${esc(s.note)}"` : ""}>${esc(s.label)}${s.req ? '<span class="rq">*</span>' : ""}<small>${fmt}</small></span>
      <span class="st">${st}</span><button class="pa" type="button" data-pick="${s.id}" title="${f.length && !s.multi ? "Заменить файл" : "Загрузить"}">${f.length && !s.multi ? "↻" : "+"}</button></div>`;
    f.forEach((x, i) => {
      h += fl(x, `${s.id}:${i}`);
      if (s.trm){
        (S.att[i] || []).forEach((z, j) => { h += fl(z, `att:${i}:${j}`, "att"); });
        h += `<div class="fl att"><span class="nm">чертежи «Якоря» к этой модели</span><button class="pa" type="button" data-att="${i}" title="Загрузить ZIP чертежей">+ ZIP</button></div>`;
      }
    });
    if (e) h += `<div class="pe">${esc(e)}</div>`;
    if (s.toggle && !f.length){
      h += `<label class="pt"><input type="checkbox" data-tog="${s.id}"${S.tog[s.id] ? " checked" : ""}>${esc(s.toggle.toLowerCase())}</label>`;
      if (S.tog[s.id]) h += `<div class="ph2">${esc(s.help)}</div>`;
    }
    return h + `</div>`;
  }
  const MAKE_OK = "архив собирается в браузере, файлы никуда не уходят", MAKE_NO = "загрузите обязательные позиции";
  function buildView(){
    const err = errors(), m = S.meta;
    const w = (n, title, src, dl, act) => `<div class="tway" style="--wc:${WAYS[n]}"><h4><span class="n">${n}</span>${title}</h4>
      <dl class="${n < 3 ? "spread" : ""}">${dl.map(([k, v]) => `<div class="r"><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl><div class="act">${act}</div></div>`;
    return `<div class="tw"><h2>Состав материалов</h2>
      <div class="tmeta">
        <label>УИН<input data-m="uin" value="${esc(m.uin)}" placeholder="УИН объекта" aria-invalid="${!!err.m.uin}"></label>
        <label>Объект<input data-m="project" value="${esc(m.project)}" placeholder="название объекта"></label>
        <label>Организация<input data-m="org" value="${esc(m.org)}" placeholder="проектная организация"></label>
        <label>Комплект<input data-m="pack" value="${esc(m.pack)}" aria-invalid="${!!err.m.pack}"></label>
        <div class="hint">В сервисе объект и организация подтягиваются по УИН из реестра строек. Здесь вводятся руками: реестр открыт только для их сайта. ${err.m.uin ? `<span class="terr">${err.m.uin}</span>` : ""}</div>
      </div>
      <h3>Три способа загрузить файлы</h3>
      <div class="nt" style="font-size:12.5px;color:var(--muted)">Все три заполняют одни и те же шесть позиций, они в третьей колонке. Способы можно сочетать: например, разложить архив ведомости, а ТЭП добавить вручную. Цифра в кружке у файла показывает, каким способом он загружен.</div>
      <div class="tways">
        ${w(1, "Всё разом", "наше дополнение", [
          ["Вход", "отдельные файлы пачкой: модели, ZIP чертежей «Якоря», ведомость, ТЭП"],
          ["Куда", "по имени файла: раздел модели (АР, ПС, БиО, БФ) из имени; XML с <code>NameAGR</code> → ведомость, другой XML → ТЭП; ZIP → к модели АР с тем же именем"],
          ["Ведомость", "не читает"],
          ["Загруженное", "добавляет к нему"]],
          `<div class="tdrop" data-act="all"><b>Перетащите файлы</b><br>или нажмите, чтобы выбрать</div>`)}
        ${w(2, "Из архива ведомости ЦИМ", "как в сервисе", [
          ["Вход", "один ZIP из сервиса ведомости ЦИМ (может быть и TRM): ведомость, модели, чертежи"],
          ["Куда", "по строкам ведомости: <code>Identifier</code> → позиция, <code>NameTRM</code> → чертежи к модели АР"],
          ["Ведомость", "главная: берёт только модели из неё, лишние файлы пропускает, о недостающих предупреждает"],
          ["Загруженное", "заменяет, кроме ТЭП; ТЭП из архива не берёт"]],
          `<div class="tdrop" data-act="ved"><b>Перетащите ZIP</b><br>или нажмите, чтобы выбрать</div>`)}
        ${w(3, "Вручную по позициям", "как в сервисе", [
          ["Вход", "файлы по одному: «+» у позиции"],
          ["Проверка", "расширение и имя IFC (5 частей через «_»); * обязательные"]],
          `<div class="tpos">${SLOTS.map(s => posRow(s, err)).join("")}</div>
          <div class="tclr"><button class="tclear" type="button" data-act="clear" title="Убрать все загруженные файлы из шести позиций, поля сверху остаются">очистить позиции</button></div>
          <div class="go"><button class="tmake" type="button" data-act="build"${err.ok && !S.busy ? "" : " disabled"}><b>${S.busy ? "Формирование…" : "Сформировать TRM контейнер"}</b><br><span class="sub">${err.ok ? MAKE_OK : MAKE_NO}</span></button></div>`)}
      </div>
      ${S.msg ? `<div class="tmsg">${esc(S.msg)}</div>` : ""}
      ${S.err ? `<div class="terr">${esc(S.err)}</div>` : ""}
      </div>`;
  }
  function dockView(){
    const err = errors(), st = stats(err);
    return `<div id="tdockIn">
      <div><h4>Позиций в комплекте</h4><div class="big">${SLOTS.length}</div>по перечню для САГР</div>
      <div><h4>Заполнено позиций</h4><div class="big">${st.filled}</div>файлов выбрано: ${st.total}</div>
      <div class="pct${st.pct === 100 ? " good" : ""}"><h4>Готовность к выгрузке</h4><div class="big">${st.pct}%</div>обязательные файлы и форматы</div>
      <div class="txt"><h4>Как считается готовность</h4><p>Четыре обязательные позиции (ведомость, ЦИМ ПС, ЦИМ АР с чертежами, ТЭП) и поле «Комплект», каждая по 20%. Позиция засчитывается, если файл есть и формат и имя верные.</p></div>
      <div><h4>Способ загрузки</h4>${[1, 2, 3].map(n => `<div class="lg">${way(n)} ${["всё разом", "архив ведомости", "вручную"][n - 1]} <span class="src${n === 1 ? " our" : ""}">${n === 1 ? "наше дополнение" : "как в сервисе"}</span></div>`).join("")}</div>
    </div>`;
  }
  const dock = document.createElement("div"); dock.id = "tdock";
  dock.innerHTML = `<button id="tdockBtn" type="button" aria-label="Сводка по комплекту" title="Сводка по комплекту" aria-expanded="false" aria-controls="tdockRow"><svg width="14" height="8" viewBox="0 0 14 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 7l6-6 6 6"/></svg></button><div id="tdockRow" hidden></div>`;
  document.body.append(dock);
  function dockFit(){   // как подвал остальных модулей: в узком окне строка уменьшается до 60%, дальше края обрезаются
    const row = dock.querySelector("#tdockRow"), inn = dock.querySelector("#tdockIn");
    if (inn && !row.hidden){ inn.style.zoom = 1; const k = (row.clientWidth - 32) / inn.scrollWidth; inn.style.zoom = k < 1 ? Math.max(0.6, k) : 1; }
    document.documentElement.style.setProperty("--tdock", row.offsetHeight + "px");
  }
  function dockRender(){ dock.hidden = S.view !== "build"; dock.querySelector("#tdockRow").innerHTML = dockView(); dockFit(); }
  dock.querySelector("#tdockBtn").onclick = () => { const r = dock.querySelector("#tdockRow"); r.hidden = !r.hidden; dock.querySelector("#tdockBtn").setAttribute("aria-expanded", !r.hidden); dockFit(); };
  addEventListener("resize", dockFit);
  function docRows(p, path){
    return p.docs.map((d, i) => {
      const k = `${path}.${i}`, child = p.children[i];
      const extra = d.extra.length ? `<br>${d.extra.map(([n, v]) => `<span class="tag">${esc(n)}: ${esc(v)}</span>`).join(" ")}` : "";
      let h = `<div class="tf"><div class="nm"><b>${esc(d.name)}</b><small>${esc(d.path)}${d.entry ? "" : " · <span style='color:#c62828'>файла в архиве нет</span>"}${extra}</small></div>
        <span class="nt" style="font-size:12px;color:var(--muted);white-space:nowrap">${kb(d.size)}</span>
        ${d.entry && isZipDoc(d) ? `<button class="tbtn" type="button" data-open="${k}">${child ? "Свернуть" : "Разобрать"}</button>` : ""}
        ${d.entry ? `<button class="tbtn" type="button" data-dl="${k}">Скачать</button>` : ""}</div>`;
      if (child) h += child.error ? `<div class="tsub"><div class="terr" style="padding:6px 12px">${esc(child.error)}</div></div>` : `<div class="tsub">${head(child)}${docRows(child, k)}</div>`;
      return h;
    }).join("");
  }
  const head = p => `<div class="tf" style="background:var(--bg)"><div class="nm"><b>${esc(p.label)}</b><small>${[p.type && "контейнер " + p.type, p.org && "организация: " + p.org, p.project && "проект: " + p.project, p.created && "создан " + p.created, p.sets.length && "папки: " + p.sets.join(", ")].filter(Boolean).map(esc).join(" · ")}</small></div><span class="nt" style="font-size:12px;color:var(--muted)">${p.docs.length} файлов</span></div>`;
  function parseView(){
    const p = S.parsed;
    return `<div class="tw"><h2>Анализ архива</h2>
      <p class="nt" style="color:var(--muted)">Загрузите TRM, чтобы увидеть файлы из info.xml и скачать их с исходными именами. Внутри TRM файлы лежат под номерами без расширения, настоящие имена записаны только в info.xml.</p>
      <div class="tdrop" data-act="parse"><b>Выберите ZIP-архив</b><br>файл должен содержать info.xml<span class="our">наше дополнение: вложенные TRM тоже раскрываются</span></div>
      ${S.parseErr ? `<div class="terr">${esc(S.parseErr)}</div>` : ""}
      ${p ? `<h3>${esc(p.label)}</h3><div class="tlist">${head(p)}${docRows(p, "r")}</div>
        ${p.loose.length ? `<div class="tmsg">Не описаны в info.xml (${p.loose.length}): ${p.loose.slice(0, 20).map(e => esc(e.name)).join(", ")}</div>` : ""}` : ""}</div>`;
  }
  function aboutView(){
    return `<div class="tw"><h2>Как устроен TRM-контейнер</h2>
      <p>TRM это обычный ZIP. Файлы внутри лежат под номерами (UUID) без расширения, а опись <b>info.xml</b> говорит, как каждый файл называется на самом деле и в какой он папке. Контейнеров два вида, один вложен в другой.</p>
<pre>Большой TRM, комплект на подачу (собирает сервис «Состав материалов»)
├── info.xml                       опись: Package → Project → Folder «Комплект САГР» (Set) → папки (Dir)
├── Ведомость ЦИМ АГР/vedomost.xml список моделей: NameAGR, NameTRM, Identifier (АР, ПС, БиО, БФ)
├── ТЭП/&lt;ID&gt;.xml                    технико-экономические показатели, имя файла выдаёт сервис ТЭП
├── НН_ОБ00_П01-П02_ПС_АГР/…ifc     модель участка, чертежей к ней нет
└── НН_ОБ00_П01_АР_АГР/
    ├── НН_ОБ00_П01_АР_АГР.ifc     модель здания (на корпус или часть)
    └── НН_ОБ00_П01_АР_АГР_TRM/
        └── НН_ОБ00_П01_АР_АГР.zip малый TRM: чертежи к этой модели

Малый TRM (делает плагин «Якорь IFC» прямо в САПР: Revit, Archicad, Renga, Civil 3D, nanoCAD BIM)
├── info.xml                       Folder «Чертежи», у PDF бывает атрибут IFCHash
├── &lt;UUID&gt;   → …_виды.pdf           оформленные виды и листы
└── &lt;UUID&gt;   → …_виды.enc           зашифрован (AES+RSA, читает сервер), предпол. привязка чертежей к модели</pre>
      <h3>Путь заявителя в «СтроимПросто» сейчас</h3>
      <ol><li>В САПР выгрузить IFC и «Якорем» сделать малые TRM с чертежами.</li>
        <li>Создать проект проверки ЦИМ: УИН, название, адрес, округ, район, тип застройки, назначение; загрузить IFC и малые TRM.</li>
        <li>Скопировать ID проверки из адресной строки.</li>
        <li>В сервисе ТЭП вписать этот ID в «ID группы» и «ID объекта», скачать XML.</li>
        <li>В сервисе ведомости ЦИМ сделать ведомость моделей.</li>
        <li>Догрузить ТЭП и ведомость в проект, запустить проверки «АГР 2.0».</li>
        <li>В «Составе материалов» ввести УИН, разложить файлы по шести позициям, к каждой модели АР приложить её малый TRM, нажать «Сформировать ZIP». Получается большой TRM.</li></ol>
      <h3>Что проверяет «Состав материалов» перед сборкой</h3>
      <table><tr><th>Позиция</th><th>Обязательна</th><th>Формат</th><th>Проверка</th></tr>
        <tr><td>1 Ведомость ЦИМ АГР</td><td>да</td><td>.xml, один</td><td>файл загружен и его расширение .xml</td></tr>
        <tr><td>2 ЦИМ ПС</td><td>да</td><td>.ifc / .ifczip, несколько</td><td>загружена хотя бы одна модель; расширение .ifc или .ifczip; имя без расширения делится знаком «_» ровно на 5 частей (пробелы считаются за «_»)</td></tr>
        <tr><td>3 ЦИМ БиО</td><td>нет</td><td>.ifc / .ifczip</td><td>если модель загружена: расширение .ifc или .ifczip, в имени ровно 5 частей через «_»</td></tr>
        <tr><td>4 ЦИМ АР</td><td>да</td><td>.ifc / .ifczip + .zip чертежей</td><td>загружена хотя бы одна модель; расширение и 5 частей в имени, как у ПС; у чертежей расширение .zip; на все модели АР вместе приложен хотя бы один .zip (у каждой модели свой не требуется)</td></tr>
        <tr><td>5 ЦИМ БФ</td><td>нет</td><td>.ifc / .ifczip</td><td>если модель загружена: расширение .ifc или .ifczip, в имени ровно 5 частей через «_»</td></tr>
        <tr><td>6 ТЭП</td><td>да</td><td>.xml, один</td><td>файл загружен и его расширение .xml</td></tr></table>
      <p>Ещё: УИН не короче 8 знаков, если введён; поле «Комплект» не пустое. Содержимое файлов сервис не читает: ни ведомость, ни ТЭП, ни IFC не сверяются друг с другом и с УИН. Имя архива: дата и время по Москве, «TRM», название объекта, название комплекта. Папка верхнего уровня «Комплект САГР», если есть ведомость или имя модели кончается на «_АГР», иначе «Комплект ПД». Модели и чертежи кладутся без сжатия, XML сжимается.</p>
      <h3>Что повторено здесь, а что нет</h3>
      <ul><li>Повторено: шесть позиций и их правила, привязка чертежей к моделям АР, раскладка папок и info.xml того же вида, имя архива, разбор архива по info.xml, импорт архива ведомости ЦИМ.</li>
        <li>Не повторено: поиск объекта по УИН (реестр отвечает только их сайту), создание проверки ЦИМ и ID для ТЭП, сервисы ведомости и ТЭП.</li>
        <li>Добавлено: «Положить всё разом» на сборке и раскрытие вложенных TRM при разборе.</li></ul>
      <h3>Открытые вопросы</h3>
      <ul><li><code>.enc</code>: шифрование разобрано — конвертная схема (данные закрыты случайным AES-ключом, сам ключ завёрнут RSA открытым ключом плагина), читает только сервер вендора, локально не расшифровать. Что внутри — предположение: привязка видов к модели (координаты, размеры, поворот листов); сам файл мы не вскрывали, точный состав не подтверждён. Открыто: обязателен ли <code>.enc</code> при подаче.</li>
        <li>Что значит <code>IFCHash</code> у PDF в малом TRM: с MD5 модели-соседа на наших примерах не совпал.</li>
        <li>Почему ТЭП нельзя сделать без ID проверки и что ДГП делает с этим ID.</li>
        <li>Аннотации BCF по требованиям в52 (п. 4.1.6, 6.1.2) должны идти в TRM, но «Якорь» и сервис кладут только PDF и .enc.</li>
        <li>Привязку к модели не обязательно брать из .enc: те же данные видов плагин «Якорь» держит открытым текстом у себя локально — в логе выгрузки (export.log) и в своей базе app.db. На практике это привязка PDF-видов (листов) к модели — их оттуда и берём без расшифровки. BCF-аннотаций в TRM по факту нет, кладут PDF; если BCF-точки обзора понадобятся по в52, их данные (камера, координаты, привязанные элементы) логично искать там же.</li></ul></div>`;
  }
  function render(keep){
    const top = view.scrollTop;
    view.classList.toggle("build", S.view === "build");
    view.innerHTML = S.view === "parse" ? parseView() : S.view === "about" ? aboutView() : buildView();
    $("tsw").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === S.view));
    dockRender();
    if (keep) view.scrollTop = top; else view.scrollTop = 0;
    history.replaceState(null, "", `#trm-${S.view}`);
  }
  function turn(on){
    S.on = on; body.classList.toggle("tmode", on);
    if (on){ document.title = "TRM контейнер: сборка и разбор"; render(); }
  }

  let pickFor = null;
  const pickFile = (input, multi, accept, target) => { pickFor = target; const i = $(input); i.value = ""; i.multiple = multi; if (accept != null) i.accept = accept; i.click(); };
  function addTo(id, list){
    const s = slot(id);
    if (!s.multi){ S.files[id] = [list[0]]; return; }
    S.files[id].push(...list); if (s.trm) list.forEach(() => S.att.push([]));
  }
  $("tin").onchange = e => {
    const list = [...e.target.files]; if (!list.length) return;
    list.forEach(f => f._way = 3);
    S.msg = ""; S.err = "";
    if (pickFor.att != null) (S.att[pickFor.att] = S.att[pickFor.att] || []).push(...list); else addTo(pickFor.slot, list);
    render(true);
  };
  const runAll = async list => { const r = await dropAll(list); S.msg = [r.out.length ? "Разложено:\n" + r.out.join("\n") : "", r.left.length ? "Не разложено:\n" + r.left.join("\n") : ""].filter(Boolean).join("\n\n"); S.err = ""; render(true); };
  $("tinAll").onchange = e => { const l = [...e.target.files]; if (l.length) runAll(l); };
  $("tinVed").onchange = e => { const f = e.target.files[0]; if (f) importVed(f); };
  async function importVed(f){
    S.err = ""; S.msg = "Импортируем…"; render(true);
    try { S.msg = await importStatement(f); } catch (x){ S.msg = ""; S.err = x.message || "Не удалось импортировать архив ведомости ЦИМ."; }
    render(true);
  };
  async function openParse(f){
    S.parseErr = ""; S.parsed = null; S.view = "parse"; render();
    if (!/\.(zip|trm)$/i.test(f.name)){ S.parseErr = "Нужен ZIP-архив. Этот файл разобрать не получится."; render(); return; }
    try { S.parsed = await parse(f, f.name); } catch (x){ S.parseErr = x.message || "Не удалось разобрать TRM-архив."; }
    render();
  }
  $("tinParse").onchange = e => { const f = e.target.files[0]; if (f) openParse(f); };
  const nodeAt = k => { let p = S.parsed; const ix = k.split(".").slice(1).map(Number), last = ix.pop(); for (const i of ix) p = p.children[i]; return {p, i: last}; };

  $("tsw").onclick = e => { const b = e.target.closest("button"); if (b && b.dataset.v !== S.view){ S.view = b.dataset.v; render(); } };
  view.addEventListener("click", async e => {
    const t = e.target.closest("[data-pick],[data-att],[data-rm],[data-act],[data-dl],[data-open]"); if (!t) return;
    const d = t.dataset;
    if (d.pick){ const s = slot(d.pick); pickFile("tin", s.multi, s.ext.map(x => "." + x).join(","), {slot: d.pick}); }
    else if (d.att != null) pickFile("tin", true, ".zip", {att: +d.att});
    else if (d.rm){
      const [a, b, c] = d.rm.split(":");
      if (a === "att") S.att[+b].splice(+c, 1);
      else { S.files[a].splice(+b, 1); if (slot(a).trm) S.att.splice(+b, 1); }
      S.err = ""; render(true);
    }
    else if (d.act === "all") pickFile("tinAll", true, "", null);
    else if (d.act === "ved") pickFile("tinVed", false, ".zip", null);
    else if (d.act === "parse") pickFile("tinParse", false, ".zip,.trm", null);
    else if (d.act === "toparse"){ S.view = "parse"; render(); }
    else if (d.act === "clear"){ SLOTS.forEach(s => S.files[s.id] = []); S.att = []; S.msg = S.err = ""; render(); }
    else if (d.act === "build"){
      S.busy = true; S.err = ""; render(true);
      try { const r = await build(); save(r.zip, r.name); S.msg = `Архив сформирован: ${r.name}, файлов ${r.count}, ${kb(r.zip.size)}. Он загрузился на ваше устройство, проверьте папку «Загрузки».`; }
      catch (x){ S.err = /allocation|out of memory|array buffer/i.test(x.message) ? "Файлы слишком большие для обработки в браузере. Разделите материалы на несколько архивов." : x.message; }
      S.busy = false; render(true);
    }
    else if (d.dl){
      const {p, i} = nodeAt(d.dl), doc = p.docs[i];
      try { save(await p.z.get(doc.entry), doc.name.split("/").pop()); } catch (x){ S.parseErr = "Не удалось достать файл из архива: " + x.message; render(true); }
    }
    else if (d.open){
      const {p, i} = nodeAt(d.open);
      if (p.children[i]) delete p.children[i];
      else { const doc = p.docs[i]; try { p.children[i] = await parse(await p.z.get(doc.entry), doc.name, p.depth + 1); } catch (x){ p.children[i] = {error: x.message}; } }
      render(true);
    }
  });
  view.addEventListener("change", e => { if (e.target.dataset.tog){ S.tog[e.target.dataset.tog] = e.target.checked; render(true); } });
  view.addEventListener("input", e => {   // поле ввода не перерисовываем, чтобы не терять курсор; меняется только состояние кнопки и процент
    const k = e.target.dataset.m; if (!k) return;
    S.meta[k] = e.target.value;
    const err = errors(), st = stats(err), btn = view.querySelector('[data-act="build"]');
    if (btn) btn.disabled = !err.ok || S.busy;
    const sub = btn && btn.querySelector(".sub"); if (sub) sub.textContent = err.ok ? MAKE_OK : MAKE_NO;
    dockRender(); void st;
    e.target.setAttribute("aria-invalid", !!err.m[k]);
  });
  view.addEventListener("dragover", e => { const z = e.target.closest(".tdrop"); if (z){ e.preventDefault(); z.classList.add("over"); } });
  view.addEventListener("dragleave", e => { const z = e.target.closest(".tdrop"); if (z) z.classList.remove("over"); });
  view.addEventListener("drop", e => {
    const z = e.target.closest(".tdrop"); if (!z) return;
    e.preventDefault(); z.classList.remove("over");
    const l = [...e.dataTransfer.files]; if (!l.length) return;
    if (z.dataset.act === "parse") openParse(l[0]); else if (z.dataset.act === "ved") importVed(l[0]); else runAll(l);
  });

  addEventListener("modulechange", e => { const on = e.detail === "trm"; if (on !== S.on) turn(on); });
  const h = (window.FIRST_HASH || location.hash).match(/^#trm-(build|parse|about)$/);
  if (h) S.view = h[1];
})();
