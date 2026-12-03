/* SEKSEUIL AI — главная: прокрутка-сцены, таймлапс, 3D, цифры, карта ИИ, блок ИИ.
   Работает и офлайн (file://), и онлайн (GitHub Pages): без fetch и модулей. */
(function () {
  const D = window.SEABED, TL = window.TIMELAPSE, SX = window.SX, { t, fmt } = SX;
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const Y0 = D.years[0], Y1 = D.years[D.years.length - 1];
  const frames = TL.frames, N = frames.length;
  window.SX_VARS = { y: Y1, y0: Y0, n: D.years.length, f: frames[0].year, cells: D.cells.length };
  const reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ================= тексты главной (ru + kk)
  SX.addI18n({
    ru: {
      nav_sea: "Море", nav_3d: "3D-дно",
      hero_lead: "<b>SEKSEUIL AI</b> — спутниковый ИИ, который показывает, где на высохшем дне Арала растительность приживается, где гибнет и где сажать саксаул дальше.",
      scroll_cue: "Листайте вниз",
      tl_kicker: "Реальные снимки Landsat · NASA / USGS",
      tl_water: "водная гладь в кадре, км²", tl_lost: "потеряно с 1977 года, км²",
      tl_hint: "Листайте — море высыхает. Или нажмите Пробел.",
      pr_kicker: "Проблема",
      pr_text: "Государство засаживает дно Арала саксаулом. Это [сотни тысяч гектаров]. Но никто не знает, [где саксаул прижился], а где засох через год.",
      pr_sub: "Объехать солончаки на машине невозможно. Спутник видит всё дно каждые 8 дней — нужен ИИ, который прочитает эти снимки.",
      d3_kicker: "Бывшее дно в 3D · Landsat 2025", d3_title: "Где на дно возвращается жизнь",
      d3_rgb: "Снимок", d3_classes: "Классы ИИ", d3_pot: "Где сажать",
      nums_title: "ИИ проверил каждый гектар бывшего дна",
      n_seabed_k: "Бывшее дно", n_gain_k: "Зарастание", n_loss_k: "Гибель", n_salt_k: "Солончаки", n_pot_k: "Под посадку",
      n_seabed: "бывшего дна проанализировано по снимкам 2014–2025", n_gain: "зарастает / посадки прижились", n_loss: "растительность погибает",
      n_salt: "солончаки — очаги солевых бурь", n_pot: "ИИ рекомендует под следующие посадки",
      mq_seabed: "га бывшего дна проанализировано", mq_gain: "га зарастает", mq_loss: "га — растительность гибнет",
      mq_salt: "га солончаков", mq_pot: "га ИИ советует засадить",
      map_lead: "Классы ИИ для каждой точки 80 × 80 м. Нажмите на участок — откроется его паспорт. Клавиши 1–6 — участки с NFC-карточек.",
      low: "низкий шанс", high: "высокий шанс", back: "Назад к слоям",
      key_space: "таймлапс", key_num: "паспорта NFC",
    },
    kk: {
      nav_sea: "Теңіз", nav_3d: "3D түбі",
      hero_lead: "<b>SEKSEUIL AI</b> — Арал теңізінің құрғаған түбінде өсімдік қай жерде тамыр алып жатқанын, қай жерде жойылып жатқанын және сексеуілді әрі қарай қайда отырғызу керегін көрсететін спутниктік ЖИ.",
      scroll_cue: "Төмен айналдырыңыз",
      tl_kicker: "Landsat нақты түсірілімдері · NASA / USGS",
      tl_water: "кадрдағы су беті, км²", tl_lost: "1977 жылдан бері жоғалды, км²",
      tl_hint: "Айналдырыңыз — теңіз құрғайды. Немесе Бос орын пернесін басыңыз.",
      pr_kicker: "Мәселе",
      pr_text: "Мемлекет Арал түбіне сексеуіл отырғызып жатыр. Бұл — [жүз мыңдаған гектар]. Бірақ сексеуілдің [қай жерде тамыр алғанын], ал қай жерде бір жылдан соң қурап қалғанын ешкім білмейді.",
      pr_sub: "Сортаңды көлікпен аралап шығу мүмкін емес. Спутник бүкіл түбін 8 күн сайын көреді — тек осы суреттерді оқитын ЖИ керек.",
      d3_kicker: "Бұрынғы түбі 3D-де · Landsat 2025", d3_title: "Түбіне өмір қай жерде қайтып келеді",
      d3_rgb: "Сурет", d3_classes: "ЖИ кластары", d3_pot: "Қайда отырғызу",
      nums_title: "ЖИ бұрынғы түбінің әр гектарын тексерді",
      n_seabed_k: "Бұрынғы түбі", n_gain_k: "Көгеру", n_loss_k: "Жойылу", n_salt_k: "Сортаңдар", n_pot_k: "Отырғызуға",
      n_seabed: "бұрынғы теңіз түбі 2014–2025 жж. суреттері бойынша талданды", n_gain: "көгеруде / екпелер тамыр алды", n_loss: "өсімдік жойылуда",
      n_salt: "сортаң — тұзды дауыл ошақтары", n_pot: "ЖИ келесі отырғызуға ұсынады",
      mq_seabed: "га бұрынғы түбі талданды", mq_gain: "га көгеруде", mq_loss: "га — өсімдік жойылуда",
      mq_salt: "га сортаң", mq_pot: "га ЖИ отырғызуға ұсынады",
      map_lead: "Әр 80 × 80 м нүктеге берілген ЖИ кластары. Учаскені басыңыз — оның паспорты ашылады. 1–6 пернелері — NFC-карточкалардағы учаскелер.",
      low: "төмен мүмкіндік", high: "жоғары мүмкіндік", back: "Қабаттарға оралу",
      key_space: "таймлапс", key_num: "NFC паспорттары",
    },
  });

  const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>';
  const BURST = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3v26M3 16h26M6.8 6.8l18.4 18.4M25.2 6.8L6.8 25.2" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
  const cls = Object.fromEntries(D.classes.map(c => [c.k, c]));
  document.querySelectorAll(".yrs").forEach(el => (el.textContent = `${Y0}–${Y1}`));

  // ================= 1 · 3D-модель Арала + таймлапс по прокрутке
  // первые INTRO доли прокрутки — заставка (заголовок), дальше кадры 1977→2025
  const INTRO = 0.07;
  const tl = $("aral"), media = $("tlMedia"), intro = $("intro"), tlText = $("tlText");
  let aral = null;   // 3D-модель Арала: монтируется, когда догрузятся скрипты (см. load3D ниже)
  const imgs = frames.map((f, k) => {
    const im = document.createElement("img");
    im.src = f.file; im.alt = "Landsat " + f.year; im.style.zIndex = k;
    media.appendChild(im);
    if (im.decode) im.decode().catch(() => {});   // декодировать заранее — без мигания при прокрутке
    return im;
  });
  imgs[0].addEventListener("load", () => media.style.setProperty("--ar", imgs[0].naturalWidth / imgs[0].naturalHeight));
  {
    const [[s, w], [n, e]] = TL.bounds;
    const kmW = (e - w) * 111.32 * Math.cos(((s + n) / 2) * Math.PI / 180);
    $("tlScale").style.width = (100 / kmW * 100).toFixed(2) + "%";
  }
  $("tlTrack").innerHTML = frames.slice(1).map(() => "<span><i></i></span>").join("");
  const segs = [...$("tlTrack").querySelectorAll("i")];
  const sat = y => y < 1984 ? "Landsat 1–2 MSS" : y < 2013 ? "Landsat 5/7 TM" : "Landsat 8/9 OLI";
  let lastYear = null;
  function renderTL(raw) {
    // заставка уходит, год и счётчики появляются
    const io = clamp(raw / INTRO, 0, 1);
    intro.style.opacity = String(1 - io);
    intro.style.translate = `0 ${-60 * io}px`;
    intro.style.pointerEvents = io > 0.5 ? "none" : "";
    tlText.style.opacity = String(clamp((raw - INTRO * 0.6) / (INTRO * 0.5), 0, 1));
    const p = clamp((raw - INTRO) / (1 - INTRO), 0, 1);
    if (aral) aral.setProgress(p);
    const f = p * (N - 1), i = Math.min(Math.floor(f), N - 2), k = clamp(f - i, 0, 1);
    if (!tl.classList.contains("has3d")) imgs.forEach((im, j) => { im.style.opacity = j < i ? 0 : j === i ? 1 : j === i + 1 ? k : 0; });
    const yr = frames[Math.round(f)].year;
    if (yr !== lastYear) { $("tlYear").textContent = yr; $("tlSat").textContent = sat(yr); lastYear = yr; }
    const w = lerp(frames[i].water_km2, frames[i + 1].water_km2, k);
    $("tlWater").textContent = fmt(w);
    const lost = frames[0].water_km2 - w;
    $("tlLost").textContent = (Math.round(lost) > 0 ? "−" : "") + fmt(lost);
    segs.forEach((s, j) => (s.style.transform = `scaleX(${clamp(f - j, 0, 1)})`));
  }

  // автопроигрывание (Пробел / кнопка): плавно прокручиваем секцию таймлапса
  const playBtn = $("tlPlay");
  let auto = null;
  const setPlay = on => { playBtn.innerHTML = on ? ICON_PAUSE : ICON_PLAY; playBtn.setAttribute("aria-label", t(on ? "tl_pause" : "tl_play")); };
  const secRange = el => { const top = el.getBoundingClientRect().top + scrollY; return [top, top + el.offsetHeight - innerHeight]; };
  function stopAuto() { if (auto) { cancelAnimationFrame(auto.raf); auto = null; setPlay(false); } }
  function playTL() {
    const [a, b] = secRange(tl);
    let from = scrollY;
    if (from < a - 5 || from >= b - 5) { from = a; window.scrollTo(0, a); }
    const dur = 12000 * (b - from) / (b - a), t0 = performance.now();
    auto = { raf: 0 };
    setPlay(true);
    const step = now => {
      if (!auto) return;
      const k = clamp((now - t0) / dur, 0, 1);
      window.scrollTo(0, lerp(from, b, k));
      if (k < 1) auto.raf = requestAnimationFrame(step); else stopAuto();
    };
    auto.raf = requestAnimationFrame(step);
  }
  playBtn.addEventListener("click", () => (auto ? stopAuto() : playTL()));
  ["wheel", "touchstart", "mousedown"].forEach(ev => window.addEventListener(ev, e => { if (auto && !(ev === "mousedown" && e.target.closest && e.target.closest("#tlPlay"))) stopAuto(); }, { passive: true }));

  // ================= бегущая строка
  {
    const items = [[D.seabed_ha, "mq_seabed"], [cls[2].ha, "mq_gain"], [cls[3].ha, "mq_loss"], [cls[6].ha, "mq_salt"], [D.high_potential_ha, "mq_pot"]];
    const one = () => items.map(([v, k]) => `<span>${fmt(v)} <em data-i18n="${k}" style="font-style:normal"></em>${BURST}</span>`).join("")
      + `<span>ROC AUC ${D.model.auc.toFixed(2)}${BURST}</span>`;
    $("mqTrack").innerHTML = one() + one();
  }

  // ================= 2 · проблема: слова загораются по прокрутке
  let words = [];
  function buildProblem() {
    const raw = t("pr_text");
    const out = [];
    raw.split(/(\[[^\]]+\])/).forEach(part => {
      const hl = part.startsWith("[");
      part.replace(/[\[\]]/g, "").split(/\s+/).filter(Boolean).forEach(w => {
        // знак препинания приклеиваем к предыдущему слову (без пробела перед ним)
        if (/^[.,!?:;]+$/.test(w) && out.length) out[out.length - 1].w += w;
        else out.push({ w, hl });
      });
    });
    $("problemText").innerHTML = out.map(o => `<span${o.hl ? ' class="hl"' : ""}>${o.w}</span>`).join(" ");
    words = [...$("problemText").querySelectorAll("span")];
  }
  function renderProblem() {
    const r = $("problemText").getBoundingClientRect();
    const p = clamp((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35), 0, 1);
    const n = Math.round(p * words.length);
    words.forEach((w, j) => w.classList.toggle("on", j < n));
  }

  // ================= 3 · 3D-дно
  const d3sec = $("d3"), d3head = d3sec.querySelector(".d3-head");
  let scene = null;  // 3D-дно: тоже монтируется после догрузки
  $("d3Modes").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || !scene) return;
    $("d3Modes").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    scene.setMode(b.dataset.mode);
  });

  // ================= 4 · цифры
  const nums = [
    ["n_seabed", D.seabed_ha, "#e2b866", "wide"], ["n_gain", cls[2].ha, cls[2].color, "wide"],
    ["n_loss", cls[3].ha, cls[3].color, ""], ["n_salt", cls[6].ha, cls[6].color, ""], ["n_pot", D.high_potential_ha, "#d4ff3a", "accent"],
  ];
  $("numGrid").innerHTML = nums.map(n => `<div class="num ${n[3]}" style="--c:${n[2]}"><div class="k"><i></i><span data-i18n="${n[0]}_k"></span></div>
    <div class="v"><span data-to="${n[1]}">0</span><small data-i18n="ha"></small></div><div class="l" data-i18n="${n[0]}"></div></div>`).join("");
  function countUp(el) {
    const to = +el.dataset.to, t0 = performance.now(), dur = reduced ? 1 : 1600;
    (function step(now) {
      const k = clamp((now - t0) / dur, 0, 1);
      el.textContent = fmt(to * (1 - Math.pow(1 - k, 4)));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    e.target.querySelectorAll("[data-to]").forEach(countUp);
    io.unobserve(e.target);
  }), { threshold: 0.25 });
  document.querySelectorAll(".num, .step, .imp").forEach(el => io.observe(el));

  // ================= 5 · карта ИИ
  $("legend").innerHTML = D.classes.filter(c => c.k !== 1).map(c => `<li><i style="background:${c.color}"></i><span data-i18n="c${c.k}"></span><b>${fmt(c.ha)} ${"га"}</b></li>`).join("");
  const map = L.map("map", { preferCanvas: true, zoomSnap: 0.25, minZoom: 6, maxZoom: 14, attributionControl: false, zoomControl: true, scrollWheelZoom: false });
  // колесо мыши зумит карту только после клика по ней (чтобы не мешать прокрутке страницы)
  map.on("click focus", () => map.scrollWheelZoom.enable());
  map.getContainer().addEventListener("mouseleave", () => map.scrollWheelZoom.disable());
  const B = L.latLngBounds(D.bounds);
  let selRect = null;
  map.fitBounds(B);
  L.control.scale({ imperial: false, position: "bottomright" }).addTo(map);
  map.createPane("cellsPane").style.zIndex = 450;
  const cellRenderer = L.canvas({ pane: "cellsPane" });
  let lastMapW = 0;
  const refit = () => { map.invalidateSize(); if (!selRect) map.fitBounds(B, { animate: false }); };
  window.addEventListener("load", refit);
  new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== lastMapW) { lastMapW = w; refit(); } }).observe($("map"));
  L.imageOverlay(frames[N - 1].file, TL.bounds, { opacity: 0.5 }).addTo(map);
  const layers = {
    rgbLast: L.imageOverlay(`data/rgb_${Y1}.jpg`, D.bounds),
    rgbFirst: L.imageOverlay(`data/rgb_${Y0}.jpg`, D.bounds),
    ndvi: L.imageOverlay(`data/ndvi/${Y1}.png`, D.bounds, { className: "pix" }),
    classes: L.imageOverlay("data/classes.png", D.bounds, { className: "pix", opacity: 0.9 }),
    pot: L.imageOverlay("data/potential.png", D.bounds, { className: "pix", opacity: 0.9 }),
    shore: L.imageOverlay("data/shore1977.png", D.bounds, { className: "pix" }),
    cells: L.layerGroup(),
  };
  const order = ["rgbLast", "rgbFirst", "ndvi", "classes", "pot", "shore", "cells"];
  const isOn = k => document.querySelector(`[data-layer=${k}]`).checked;
  function refresh() {
    order.forEach(k => {
      const on = isOn(k);
      if (on && !map.hasLayer(layers[k])) layers[k].addTo(map);
      if (!on && map.hasLayer(layers[k])) map.removeLayer(layers[k]);
    });
    order.forEach(k => { if (map.hasLayer(layers[k]) && layers[k].bringToFront) layers[k].bringToFront(); });
    $("ndviBox").hidden = !isOn("ndvi");
    $("potRamp").hidden = !isOn("pot");
  }
  document.querySelectorAll("[data-layer]").forEach(el => el.addEventListener("change", refresh));
  const ny = $("ndviYear");
  ny.max = D.years.length - 1; ny.value = D.years.length - 1;
  $("ndviYearL").textContent = Y1;
  ny.addEventListener("input", () => { const y = D.years[+ny.value]; $("ndviYearL").textContent = y; layers.ndvi.setUrl(`data/ndvi/${y}.png`); });

  const featIds = new Set(D.featured.map(f => f.id));
  const byId = Object.fromEntries(D.cells.map(c => [c.id, c]));
  const VC = SX.VCOLOR;
  const rects = [];
  D.cells.forEach(c => {
    const fe = featIds.has(c.id);
    const base = { color: fe ? "#d4ff3a" : VC[c.v], weight: fe ? 2.2 : 0.6, opacity: fe ? 1 : 0.4 };
    const r = L.rectangle(c.b, Object.assign({ pane: "cellsPane", renderer: cellRenderer, fillOpacity: 0, fill: true }, base));
    r.on("click", () => openCell(c.id));
    r.on("mouseover", () => r.setStyle({ weight: 2.4, opacity: 1 }));
    r.on("mouseout", () => r.setStyle(base));
    rects.push([r, c]);
    layers.cells.addLayer(r);
    if (fe) L.marker([c.b[1][0], c.b[0][1]], { icon: L.divIcon({ className: "", html: `<div class="cell-lbl">${c.id}</div>`, iconAnchor: [0, 22] }) })
      .on("click", () => openCell(c.id)).addTo(layers.cells);
  });
  const bindTips = () => rects.forEach(([r, c]) => { r.unbindTooltip(); r.bindTooltip(`<b>${c.id}</b>${t("v_" + c.v)}`, { sticky: true, direction: "top", offset: [0, -8] }); });
  const featTitle = f => { const k = "ft_" + f.id, s = t(k); return s === k ? f.title : s; };
  function renderFeat() {
    $("feat").innerHTML = D.featured.map((f, i) => `<button type="button" data-id="${f.id}"><span class="id">${f.id}</span><span class="tt">${featTitle(f)}</span>
      <i class="vv" style="background:${VC[byId[f.id].v]}"></i><kbd>${i + 1}</kbd></button>`).join("");
  }
  $("feat").addEventListener("click", e => { const b = e.target.closest("button"); if (b) openCell(b.dataset.id); });
  function scrollToMap(smooth) {
    const g = $("mapgrid");
    window.scrollTo({ top: g.getBoundingClientRect().top + scrollY - $("top").offsetHeight - 20, behavior: smooth && !reduced ? "smooth" : "auto" });
  }
  function openCell(id) {
    const c = byId[id]; if (!c) return;
    $("sideCtl").hidden = true; $("sidePass").hidden = false;
    SX.mountPassport($("passRoot"), D, c);
    $("side").scrollTop = 0;
    if (selRect) map.removeLayer(selRect);
    selRect = L.rectangle(c.b, { pane: "cellsPane", renderer: cellRenderer, color: "#fff", weight: 2.5, fill: false, dashArray: "6 5", interactive: false }).addTo(map);
    map.flyToBounds(L.latLngBounds(c.b).pad(2.2), { duration: 0.9 });
    if (location.hash !== "#plot=" + id) history.replaceState(null, "", "#plot=" + id);
  }
  $("backBtn").addEventListener("click", () => {
    $("sideCtl").hidden = false; $("sidePass").hidden = true;
    if (selRect) { map.removeLayer(selRect); selRect = null; }
    map.flyToBounds(B, { duration: 0.7 });
    history.replaceState(null, "", "#map-sec");
  });

  // ================= 6 · блок ИИ
  $("mAuc").textContent = D.model.auc.toFixed(2);
  $("mAcc").textContent = Math.round(D.model.acc * 100) + "%";
  const mx = Math.max(...D.model.importance.map(i => i[1]));
  const FKK = { "яркость": "жарықтық", "индекс засоления": "тұздану индексі", "расстояние до растительности, км": "өсімдікке дейінгі қашықтық, км",
    "удалённость от берега 1977, км": "1977 ж. жағадан қашықтық, км", "неоднородность поверхности": "беттің біркелкі еместігі" };
  const renderImp = () => {
    $("imp").innerHTML = D.model.importance.map(i => `<div><span>${SX.lang === "kk" ? (FKK[i[0]] || i[0]) : i[0]}</span><b>${(i[1] * 100).toFixed(0)}%</b>
      <span class="bar"><i style="width:${(i[1] / mx * 100).toFixed(1)}%"></i></span></div>`).join("");
  };

  // ================= прокрутка: один rAF на все сцены
  const top = $("top"), prog = $("progress");
  const secP = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, el.offsetHeight - innerHeight), 0, 1); };
  let ticking = false;
  function onScroll() {
    ticking = false;
    const docH = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${clamp(scrollY / Math.max(1, docH), 0, 1)})`;
    top.classList.toggle("solid", scrollY > 40);
    renderTL(secP(tl));
    if (words.length) renderProblem();
    if (scene && !d3sec.hidden) {
      const dp = secP(d3sec);
      scene.setProgress(dp);
      d3head.style.opacity = String(1 - clamp((dp - 0.45) / 0.3, 0, 1));   // заголовок уходит, чтобы не закрывать метки
    }
  }
  const requestTick = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", requestTick);

  // меню: подсветка текущего раздела
  const navLinks = [...document.querySelectorAll("#nav a")];
  const nio = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["aral", "d3", "map-sec", "ai"].forEach(id => nio.observe($(id)));

  // ================= язык и старт
  function applyLang(l) {
    SX.setLang(l);
    buildProblem();
    renderImp();
    renderFeat();
    bindTips();
    setPlay(!!auto);
    $("lblRgbLast").textContent = t("l_rgb_last", { y: Y1 });
    $("lblRgbFirst").textContent = t("l_rgb_first", { y: Y0 });
    if (scene && scene.relabel) scene.relabel();
    if (aral && aral.relabel) aral.relabel();
    const open = document.querySelector("#passRoot .pp");
    if (open && !$("sidePass").hidden) SX.mountPassport($("passRoot"), D, byId[open.dataset.id]);
    document.querySelectorAll(".imp").forEach(el => { if (el.classList.contains("in")) el.classList.add("in"); });
    requestTick();
  }
  document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
  applyLang(SX.lang);
  refresh();
  onScroll();

  function route() {
    const m = location.hash.match(/plot=([a-z]\d+)/i), id = m && m[1].toUpperCase();
    if (id && byId[id]) {
      scrollToMap(false);
      setTimeout(() => { scrollToMap(false); openCell(id); }, 300);
      // шрифты/картинки меняют высоту блоков выше карты — выровнять ещё раз после загрузки
      const realign = () => setTimeout(() => scrollToMap(false), 50);
      if (document.readyState === "complete") realign(); else window.addEventListener("load", realign, { once: true });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(realign);
    }
  }
  window.addEventListener("hashchange", route);
  route();

  // ================= 3D: догружаем в фоне (three.js + текстуры ~6 МБ), страница уже работает
  // Пока грузится — виден 2D-таймлапс; если 3D не поднялось — 2D остаётся, блок 3D-дна скрывается.
  const VER = (((document.currentScript || {}).src || "").match(/\?v=[^&#]+/) || [""])[0];
  function loadScripts(list, done) {
    let i = 0;
    (function next() {
      if (i >= list.length) return done(true);
      const s = document.createElement("script");
      s.src = list[i++] + VER;
      s.onload = next;
      s.onerror = () => done(false);
      document.body.appendChild(s);
    })();
  }
  function mount3D(ok) {
    if (ok) {
      try {
        if (window.SXAral && window.SX_TLTEX) aral = window.SXAral.mount($("aral3d"), { TL });
      } catch (e) { console.warn("3D Арала недоступно, остаётся 2D:", e); aral = null; }
      if (aral && !aral.isStatic) { tl.classList.add("has3d"); if (aral.relabel) aral.relabel(); }
      try {
        if (window.SX3D) scene = window.SX3D.mount($("scene3d"), { D, onPick: id => { scrollToMap(true); openCell(id); } });
      } catch (e) { console.warn("3D-дно недоступно:", e); scene = null; }
      if (scene && scene.relabel) scene.relabel();
    }
    if (!scene) {
      // убрать пустой блок, не сдвигая то, что пользователь сейчас видит
      const before = d3sec.getBoundingClientRect().top < 0 ? d3sec.offsetHeight : 0;
      d3sec.hidden = true;
      if (before) window.scrollBy(0, -before);
    }
    requestTick();
  }
  loadScripts(["vendor/three.min.js", "data/tl-tex.js", "aral3d.js", "data/tex.js", "scene3d.js"], mount3D);

  // ================= клавиши для защиты
  // Пробел — таймлапс (старт/пауза), ←/→ — кадр таймлапса, 1–6 — паспорта NFC, Esc — закрыть паспорт
  document.addEventListener("keydown", e => {
    const tg = e.target;
    if ((tg.tagName === "INPUT" && !/^(range|checkbox)$/.test(tg.type)) || tg.tagName === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const demoKey = e.code === "Space" || /^[1-9]$/.test(e.key) || e.key === "Escape";
    if (demoKey && tg !== document.body && tg.blur) tg.blur();
    if (e.code === "Space") { e.preventDefault(); auto ? stopAuto() : playTL(); return; }
    const [a, b] = secRange(tl);
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && scrollY >= a - 2 && scrollY <= b + 2) {
      e.preventDefault(); stopAuto();
      const p = clamp((secP(tl) - INTRO) / (1 - INTRO), 0, 1);
      const f = clamp(Math.round(p * (N - 1)) + (e.key === "ArrowRight" ? 1 : -1), 0, N - 1);
      window.scrollTo(0, lerp(a, b, INTRO + f / (N - 1) * (1 - INTRO)));
      return;
    }
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= D.featured.length) { stopAuto(); scrollToMap(true); openCell(D.featured[n - 1].id); }
    if (e.key === "Escape" && !$("sidePass").hidden) $("backBtn").click();
  });
})();
