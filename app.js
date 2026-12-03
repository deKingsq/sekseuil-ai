(function () {
  const D = window.SEABED, TL = window.TIMELAPSE, { t, fmt } = window.SX;
  const $ = id => document.getElementById(id);
  const Y0 = D.years[0], Y1 = D.years[D.years.length - 1];
  window.SX_VARS = { y: Y1, y0: Y0, n: D.years.length, f: TL.frames[0].year, cells: D.cells.length };

  const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>';
  const setRangeFill = el => el.style.setProperty("--p", (el.value - el.min) / ((el.max - el.min) || 1) * 100 + "%");

  // ================= 01 · таймлапс
  const frames = TL.frames;
  const view = $("tlView");
  const imgs = frames.map((f, i) => {
    const im = document.createElement("img");
    im.src = f.file; im.alt = "Landsat " + f.year; im.style.opacity = i === 0 ? 1 : 0; im.decoding = "async";
    view.insertBefore(im, view.firstChild);
    return im;
  });
  imgs[0].addEventListener("load", () => view.style.setProperty("--ar", imgs[0].naturalWidth / imgs[0].naturalHeight));
  // масштабная линейка 100 км: ширина кадра на местности по средней широте
  {
    const [[s, w], [n, e]] = TL.bounds;
    const kmW = (e - w) * 111.32 * Math.cos(((s + n) / 2) * Math.PI / 180);
    $("tlScale").style.width = (100 / kmW * 100).toFixed(2) + "%";
  }
  const rng = $("tlRange");
  rng.max = frames.length - 1;
  $("tlTicks").innerHTML = frames.map((f, i) => `<span data-i="${i}" style="left:calc(8px + (100% - 16px) * ${i / (frames.length - 1)})">${f.year}</span>`).join("");
  const sat = y => y < 1984 ? "Landsat 1–2 MSS · 60 m" : y < 2013 ? "Landsat 5/7 TM · 30 m" : "Landsat 8/9 OLI · 30 m";

  // график площади воды
  const maxW = Math.max(...frames.map(f => f.water_km2));
  const yrMin = frames[0].year, yrMax = frames[frames.length - 1].year;
  const CW = 600, CH = 190, CL = 46, CR = 12, CT = 18, CB = 24;
  const cx = y => CL + (y - yrMin) / (yrMax - yrMin) * (CW - CL - CR);
  const cy = v => CT + (1 - v / (maxW * 1.08)) * (CH - CT - CB);
  function waterChart(i) {
    let g = "";
    for (let v = 0; v <= 40000; v += 10000) {
      g += `<line class="g" x1="${CL}" x2="${CW - CR}" y1="${cy(v)}" y2="${cy(v)}"/><text class="ax" x="${CL - 8}" y="${cy(v) + 3.5}" text-anchor="end">${v ? v / 1000 + "k" : "0"}</text>`;
    }
    for (let y = 1980; y <= 2020; y += 10) g += `<text class="ax" x="${cx(y)}" y="${CH - 6}" text-anchor="middle">${y}</text>`;
    const pts = frames.map(f => [cx(f.year), cy(f.water_km2)]);
    const line = pts.map((p, k) => (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const area = line + ` L${pts[pts.length - 1][0]} ${cy(0)} L${pts[0][0]} ${cy(0)} Z`;
    const f0 = frames[0], fi = frames[i], p = pts[i];
    const base = `<line class="base" x1="${CL}" x2="${CW - CR}" y1="${cy(f0.water_km2)}" y2="${cy(f0.water_km2)}"/>`;
    const dots = pts.map((q, k) => `<circle class="d${k <= i ? " past" : ""}" data-i="${k}" cx="${q[0]}" cy="${q[1]}" r="3.5"><title>${frames[k].year}: ${fmt(frames[k].water_km2)} km²</title></circle>`).join("");
    const anchor = p[0] > CW - 90 ? "end" : "start", dx = anchor === "end" ? -10 : 10;
    return `<defs><linearGradient id="wgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#62b4e8" stop-opacity=".28"/><stop offset="1" stop-color="#62b4e8" stop-opacity="0"/></linearGradient></defs>
      ${g}${base}<path class="area" d="${area}"/><path class="ln" d="${line}"/>
      <line class="cur" x1="${p[0]}" x2="${p[0]}" y1="${CT - 6}" y2="${cy(0)}"/>${dots}
      <circle class="curd" cx="${p[0]}" cy="${p[1]}" r="6"/>
      <text class="curt" x="${p[0] + dx}" y="${Math.max(p[1] - 10, CT + 4)}" text-anchor="${anchor}">${fi.year} · ${fmt(fi.water_km2)}</text>`;
  }
  $("wchart").addEventListener("click", e => { const k = e.target.dataset && e.target.dataset.i; if (k != null) { stop(); show(+k); } });

  function animNum(el, to, sign) {
    const from = +(el.dataset.v ?? to), t0 = performance.now();
    el.dataset.v = to;
    (function step(now) {
      const k = Math.min((now - t0) / 550, 1), v = from + (to - from) * (1 - Math.pow(1 - k, 3));
      el.textContent = (sign && Math.round(v) > 0 ? "−" : "") + fmt(v);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  let cur = 0, fadeT = null;
  function show(i) {
    // новый кадр проявляется поверх предыдущего — без провала в темноту
    const prev = cur;
    cur = i; rng.value = i; setRangeFill(rng);
    clearTimeout(fadeT);
    imgs.forEach((im, k) => {
      if (k === i) { im.style.zIndex = 1; im.style.opacity = 1; }
      else if (k === prev) { im.style.zIndex = 0; }
      else { im.style.zIndex = 0; im.style.opacity = 0; }
    });
    if (prev !== i) fadeT = setTimeout(() => { imgs[prev].style.opacity = 0; }, 560);
    $("tlYear").textContent = frames[i].year;
    $("tlSat").textContent = sat(frames[i].year);
    animNum($("tlWater"), frames[i].water_km2);
    animNum($("tlLost"), frames[0].water_km2 - frames[i].water_km2, true);
    $("tlTicks").querySelectorAll("span").forEach((s, k) => s.classList.toggle("on", k === i));
    $("wchart").innerHTML = waterChart(i);
  }
  rng.addEventListener("input", () => { stop(); show(+rng.value); });
  $("tlTicks").addEventListener("click", e => { if (e.target.dataset.i) { stop(); show(+e.target.dataset.i); } });
  let timer = null;
  const playBtn = $("tlPlay");
  function setPlayBtn(playing) {
    playBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    playBtn.setAttribute("aria-label", t(playing ? "tl_pause" : "tl_play"));
    playBtn.title = t(playing ? "tl_pause" : "tl_play");
  }
  function stop() { clearInterval(timer); timer = null; setPlayBtn(false); }
  function play() {
    if (cur >= frames.length - 1) show(0);
    setPlayBtn(true);
    timer = setInterval(() => { if (cur >= frames.length - 1) return stop(); show(cur + 1); }, 1150);
  }
  playBtn.addEventListener("click", () => (timer ? stop() : play()));

  // ================= 02 · KPI
  const cls = Object.fromEntries(D.classes.map(c => [c.k, c]));
  const kpis = [
    ["kpi_seabed", D.seabed_ha, "#d9a845"], ["kpi_gain", cls[2].ha, cls[2].color], ["kpi_loss", cls[3].ha, cls[3].color],
    ["kpi_salt", cls[6].ha, cls[6].color], ["kpi_pot", D.high_potential_ha, "#f5b83c"],
  ];
  $("kpis").innerHTML = kpis.map(k => `<div><div class="k"><i style="background:${k[2]}"></i><span class="label" data-i18n="${k[0]}_k"></span></div>
    <div class="n">${fmt(k[1])}<small data-i18n="ha"></small></div><div class="l" data-i18n="${k[0]}"></div></div>`).join("");
  $("yrRange").textContent = `${Y0}–${Y1}`;
  $("legend").innerHTML = D.classes.filter(c => c.k !== 1).map(c => `<li><i style="background:${c.color}"></i><span data-i18n="c${c.k}"></span><b>${fmt(c.ha)}</b></li>`).join("");

  // ================= 02 · карта
  const map = L.map("map", { preferCanvas: true, zoomSnap: 0.25, minZoom: 6, maxZoom: 14, attributionControl: false, zoomControl: true });
  const B = L.latLngBounds(D.bounds);
  let selRect = null;
  map.fitBounds(B);
  L.control.scale({ imperial: false, position: "bottomright" }).addTo(map);
  // сетка участков и выделение — в отдельной панели над снимками, чтобы снимки их не перекрывали
  map.createPane("cellsPane").style.zIndex = 450;
  const cellRenderer = L.canvas({ pane: "cellsPane" });
  const refit = () => { map.invalidateSize(); if (!selRect) map.fitBounds(B, { animate: false }); };
  window.addEventListener("load", refit);
  setTimeout(refit, 250);
  let lastW = 0;
  new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== lastW) { lastW = w; refit(); } }).observe($("map"));
  L.imageOverlay(frames[frames.length - 1].file, TL.bounds, { opacity: 0.5 }).addTo(map);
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
    $("ndviBox").hidden = $("ndviRamp").hidden = !isOn("ndvi");
    $("potRamp").hidden = !isOn("pot");
  }
  document.querySelectorAll("[data-layer]").forEach(el => el.addEventListener("change", refresh));
  const ny = $("ndviYear");
  ny.max = D.years.length - 1; ny.value = D.years.length - 1; setRangeFill(ny);
  $("ndviYearL").textContent = Y1;
  ny.addEventListener("input", () => { const y = D.years[+ny.value]; $("ndviYearL").textContent = y; layers.ndvi.setUrl(`data/ndvi/${y}.png`); setRangeFill(ny); });

  const featIds = new Set(D.featured.map(f => f.id));
  const byId = Object.fromEntries(D.cells.map(c => [c.id, c]));
  const VC = window.SX.VCOLOR;
  const cellRects = [];
  D.cells.forEach(c => {
    const fe = featIds.has(c.id);
    const r = L.rectangle(c.b, { pane: "cellsPane", renderer: cellRenderer, color: fe ? "#d9a845" : VC[c.v], weight: fe ? 2 : 0.6, opacity: fe ? 1 : 0.4, fillOpacity: 0, fill: true });
    r.on("click", () => openCell(c.id));
    r.on("mouseover", () => r.setStyle({ weight: 2, opacity: 1 }));
    r.on("mouseout", () => r.setStyle({ weight: fe ? 2 : 0.6, opacity: fe ? 1 : 0.4 }));
    cellRects.push([r, c]);
    layers.cells.addLayer(r);
    if (fe) {
      L.marker([c.b[1][0], c.b[0][1]], { icon: L.divIcon({ className: "", html: `<div class="cell-lbl">${c.id}</div>`, iconAnchor: [0, 21] }), interactive: true })
        .on("click", () => openCell(c.id)).addTo(layers.cells);
    }
  });
  const bindTips = () => cellRects.forEach(([r, c]) => { r.unbindTooltip(); r.bindTooltip(`<b>${c.id}</b>${t("v_" + c.v)}`, { sticky: true, direction: "top", offset: [0, -8] }); });
  function renderFeat() {
    $("feat").innerHTML = D.featured.map((f, i) => {
      const c = byId[f.id];
      return `<button type="button" data-id="${f.id}"><span class="id">${f.id}</span><span class="tt">${t("ft_" + f.id) || f.title}</span>
        <span class="vv"><i style="background:${VC[c.v]}"></i>${t("v_" + c.v)}</span><kbd>${i + 1}</kbd></button>`;
    }).join("");
  }
  $("feat").addEventListener("click", e => { const b = e.target.closest("button"); if (b) openCell(b.dataset.id); });

  // прокрутить так, чтобы карта с панелью заняла весь экран (важно для проектора)
  function scrollToMap(smooth) {
    const g = document.querySelector(".mapgrid"), hh = document.querySelector(".top").offsetHeight;
    window.scrollTo({ top: g.getBoundingClientRect().top + window.scrollY - hh - 24, behavior: smooth ? "smooth" : "auto" });
  }
  function openCell(id) {
    const c = byId[id]; if (!c) return;
    $("sideCtl").hidden = true;
    $("sidePass").hidden = false;
    window.SX.mountPassport($("passRoot"), D, c);
    $("side").scrollTop = 0;
    if (selRect) map.removeLayer(selRect);
    selRect = L.rectangle(c.b, { pane: "cellsPane", renderer: cellRenderer, color: "#fff", weight: 2.5, fill: false, dashArray: "6 5", interactive: false }).addTo(map);
    map.flyToBounds(L.latLngBounds(c.b).pad(2.2), { duration: 0.9 });
    if (location.hash !== "#plot=" + id) history.replaceState(null, "", "#plot=" + id);
  }
  $("backBtn").addEventListener("click", () => {
    $("sideCtl").hidden = false;
    $("sidePass").hidden = true;
    if (selRect) { map.removeLayer(selRect); selRect = null; }
    map.flyToBounds(B, { duration: 0.7 });
    history.replaceState(null, "", "#map-sec");
  });

  // ================= 03 · блок ИИ
  $("mAuc").textContent = D.model.auc.toFixed(2);
  $("mAcc").textContent = Math.round(D.model.acc * 100) + "%";
  const aucPos = (D.model.auc - 0.5) / 0.5 * 100;
  const mx = Math.max(...D.model.importance.map(i => i[1]));
  const FKK = { "яркость": "жарықтық", "индекс засоления": "тұздану индексі", "расстояние до растительности, км": "өсімдікке дейінгі қашықтық, км",
    "удалённость от берега 1977, км": "1977 ж. жағадан қашықтық, км", "неоднородность поверхности": "беттің біркелкі еместігі" };
  function renderAI() {
    $("imp").innerHTML = D.model.importance.map(i => `<div><span class="nm">${window.SX.lang === "kk" ? (FKK[i[0]] || i[0]) : i[0]}</span><b>${(i[1] * 100).toFixed(0)}%</b>
      <span class="bar"><i style="width:${(i[1] / mx * 100).toFixed(1)}%"></i></span></div>`).join("");
    $("aucScale").innerHTML = `<i></i><b style="left:${aucPos}%"></b><span style="left:0;transform:none">${t("scale_rand")}</span><span style="left:100%;transform:translateX(-100%)">${t("scale_ideal")}</span>`;
  }

  // ================= язык и старт
  function applyLang(l) {
    window.SX.setLang(l);
    renderAI();
    renderFeat();
    bindTips();
    setPlayBtn(!!timer);
    $("lblRgbLast").textContent = t("l_rgb_last", { y: Y1 });
    $("lblRgbFirst").textContent = t("l_rgb_first", { y: Y0 });
    const open = document.querySelector("#passRoot .pp");
    if (open && !$("sidePass").hidden) window.SX.mountPassport($("passRoot"), D, byId[open.dataset.id]);
  }
  document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
  applyLang(window.SX.lang);
  refresh();
  show(0);

  // подсветка пункта меню по текущему разделу
  const navLinks = [...document.querySelectorAll("#nav a")];
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["aral", "map-sec", "ai"].forEach(id => io.observe($(id)));

  function route() {
    const m = location.hash.match(/plot=([a-z]\d+)/i), id = m && m[1].toUpperCase();
    if (id && byId[id]) { scrollToMap(false); setTimeout(() => { scrollToMap(false); openCell(id); }, 300); }
  }
  window.addEventListener("hashchange", route);
  route();

  // клавиши для защиты: пробел — таймлапс, ←/→ — кадры, 1–6 — паспорта NFC
  document.addEventListener("keydown", e => {
    // ползунки и галочки не должны «съедать» клавиши демо после клика по ним
    const tg = e.target;
    if ((tg.tagName === "INPUT" && !/^(range|checkbox)$/.test(tg.type)) || tg.tagName === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const demoKey = e.code === "Space" || /^[1-9]$/.test(e.key) || e.key === "Escape";
    if (demoKey && tg !== document.body && tg.blur) tg.blur();
    if (e.code === "Space") { e.preventDefault(); $("aral").scrollIntoView({ behavior: "smooth" }); timer ? stop() : play(); return; }
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && window.scrollY < $("map-sec").offsetTop - 200) {
      e.preventDefault(); stop(); show(Math.max(0, Math.min(frames.length - 1, cur + (e.key === "ArrowRight" ? 1 : -1)))); return;
    }
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= D.featured.length) { scrollToMap(true); openCell(D.featured[n - 1].id); }
    if (e.key === "Escape" && !$("sidePass").hidden) $("backBtn").click();
  });
})();
