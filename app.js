(function () {
  const D = window.SEABED, TL = window.TIMELAPSE, { t, fmt } = window.SX;
  const Y0 = D.years[0], Y1 = D.years[D.years.length - 1];
  window.SX_VARS = { y: Y1, y0: Y0, n: D.years.length, f: TL.frames[0].year };

  // ================= таймлапс
  const frames = TL.frames;
  const view = document.getElementById("tlView");
  const imgs = frames.map((f, i) => {
    const im = document.createElement("img");
    im.src = f.file; im.alt = f.year; im.style.opacity = i === 0 ? 1 : 0; im.loading = "eager";
    view.insertBefore(im, view.firstChild);
    return im;
  });
  const rng = document.getElementById("tlRange");
  rng.max = frames.length - 1;
  document.getElementById("tlTicks").innerHTML = frames.map(f => `<span>${f.year}</span>`).join("");
  const maxW = Math.max(...frames.map(f => f.water_km2));
  document.getElementById("tlBars").innerHTML = frames.map((f, i) => `<div data-i="${i}" style="height:${(f.water_km2 / maxW * 100).toFixed(1)}%" title="${f.year}: ${fmt(f.water_km2)} км²"></div>`).join("");
  document.getElementById("tlBarsL").innerHTML = frames.map(f => `<span>${String(f.year).slice(2)}</span>`).join("");
  const sat = y => y < 1984 ? "Landsat 1–2 MSS" : y < 2013 ? "Landsat 5/7 TM" : "Landsat 8/9 OLI";

  function animNum(el, to) {
    const from = +(el.dataset.v || to), t0 = performance.now();
    el.dataset.v = to;
    (function step(now) {
      const k = Math.min((now - t0) / 500, 1), v = from + (to - from) * (1 - Math.pow(1 - k, 3));
      el.textContent = fmt(v);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  let cur = 0;
  function show(i) {
    cur = i; rng.value = i;
    imgs.forEach((im, k) => (im.style.opacity = k === i ? 1 : 0));
    document.getElementById("tlYear").textContent = frames[i].year;
    document.getElementById("tlSat").textContent = sat(frames[i].year);
    animNum(document.getElementById("tlWater"), frames[i].water_km2);
    const lost = document.getElementById("tlLost");
    animNum(lost, frames[0].water_km2 - frames[i].water_km2);
    document.querySelectorAll("#tlBars div").forEach((b, k) => b.classList.toggle("on", k <= i));
  }
  rng.addEventListener("input", () => { stop(); show(+rng.value); });
  document.getElementById("tlBars").addEventListener("click", e => { if (e.target.dataset.i) { stop(); show(+e.target.dataset.i); } });
  let timer = null;
  const playBtn = document.getElementById("tlPlay");
  function stop() { clearInterval(timer); timer = null; playBtn.dataset.i18n = "tl_play"; playBtn.textContent = t("tl_play"); }
  playBtn.addEventListener("click", () => {
    if (timer) return stop();
    if (cur >= frames.length - 1) show(0);
    playBtn.dataset.i18n = "tl_pause"; playBtn.textContent = t("tl_pause");
    timer = setInterval(() => { if (cur >= frames.length - 1) return stop(); show(cur + 1); }, 1100);
  });

  // ================= KPI
  const cls = Object.fromEntries(D.classes.map(c => [c.k, c]));
  const kpis = [
    ["kpi_seabed", D.seabed_ha, "#e3b866"], ["kpi_gain", cls[2].ha, "#22c55e"], ["kpi_loss", cls[3].ha, "#ef4444"],
    ["kpi_salt", cls[6].ha, "#f5f5f0"], ["kpi_pot", D.high_potential_ha, "#f59e0b"],
  ];
  document.getElementById("kpis").innerHTML = kpis.map(k => `<div class="kpi" style="--c:${k[2]}"><div class="n">${fmt(k[1])}</div><div class="l" data-i18n="${k[0]}"></div></div>`).join("");
  document.getElementById("yrRange").textContent = `${Y0}–${Y1}`;
  document.getElementById("legend").innerHTML = D.classes.filter(c => c.k !== 1).map(c => `<li><i style="background:${c.color}"></i><span data-i18n="c${c.k}"></span><b>${fmt(c.ha)} га</b></li>`).join("");

  // ================= карта
  const map = L.map("map", { preferCanvas: true, zoomSnap: 0.25, minZoom: 6, maxZoom: 14, attributionControl: false, zoomControl: true });
  const B = L.latLngBounds(D.bounds);
  map.fitBounds(B);
  const refit = () => { map.invalidateSize(); if (!selRect) map.fitBounds(B); };
  window.addEventListener("load", refit);
  setTimeout(refit, 250);
  new ResizeObserver(() => map.invalidateSize()).observe(document.getElementById("map"));
  L.imageOverlay(frames[frames.length - 1].file, TL.bounds, { opacity: 0.55 }).addTo(map);
  const layers = {
    rgbLast: L.imageOverlay(`data/rgb_${Y1}.jpg`, D.bounds),
    rgbFirst: L.imageOverlay(`data/rgb_${Y0}.jpg`, D.bounds),
    ndvi: L.imageOverlay(`data/ndvi/${Y1}.png`, D.bounds, { className: "pix" }),
    classes: L.imageOverlay("data/classes.png", D.bounds, { className: "pix", opacity: 0.9 }),
    pot: L.imageOverlay("data/potential.png", D.bounds, { className: "pix", opacity: 0.85 }),
    shore: L.imageOverlay("data/shore1977.png", D.bounds, { className: "pix" }),
    cells: L.layerGroup(),
  };
  const order = ["rgbLast", "rgbFirst", "ndvi", "classes", "pot", "shore", "cells"];
  function refresh() {
    order.forEach(k => {
      const on = document.querySelector(`[data-layer=${k}]`).checked;
      if (on && !map.hasLayer(layers[k])) layers[k].addTo(map);
      if (!on && map.hasLayer(layers[k])) map.removeLayer(layers[k]);
    });
    order.forEach(k => { if (map.hasLayer(layers[k]) && layers[k].bringToFront) layers[k].bringToFront(); });
    document.getElementById("ndviBox").hidden = !document.querySelector("[data-layer=ndvi]").checked;
  }
  document.querySelectorAll("[data-layer]").forEach(el => el.addEventListener("change", refresh));
  const ny = document.getElementById("ndviYear");
  ny.max = D.years.length - 1; ny.value = D.years.length - 1;
  const nyl = document.getElementById("ndviYearL");
  nyl.textContent = Y1;
  ny.addEventListener("input", () => { const y = D.years[+ny.value]; nyl.textContent = y; layers.ndvi.setUrl(`data/ndvi/${y}.png`); });

  const featIds = new Set(D.featured.map(f => f.id));
  const byId = Object.fromEntries(D.cells.map(c => [c.id, c]));
  const VC = window.SX.VCOLOR;
  let selRect = null;
  D.cells.forEach(c => {
    const r = L.rectangle(c.b, { color: featIds.has(c.id) ? "#ffd60a" : VC[c.v], weight: featIds.has(c.id) ? 2.5 : 0.6, opacity: featIds.has(c.id) ? 1 : 0.45, fillOpacity: 0.0, fill: true });
    r.on("click", () => openCell(c.id));
    r.bindTooltip(`${c.id} · ${t("v_" + c.v)}`, { sticky: true });
    layers.cells.addLayer(r);
    if (featIds.has(c.id)) {
      L.marker([c.b[1][0], c.b[0][1]], { icon: L.divIcon({ className: "", html: `<div class="cell-lbl">${c.id}</div>`, iconAnchor: [0, 22] }), interactive: true })
        .on("click", () => openCell(c.id)).addTo(layers.cells);
    }
  });
  document.getElementById("feat").innerHTML = D.featured.map(f => {
    const c = byId[f.id];
    return `<button data-id="${f.id}"><i>▣ ${f.id}</i> · ${f.title}<small>${t("v_" + c.v)}</small></button>`;
  }).join("");
  document.getElementById("feat").addEventListener("click", e => { const b = e.target.closest("button"); if (b) openCell(b.dataset.id); });

  function openCell(id) {
    const c = byId[id]; if (!c) return;
    document.getElementById("sideCtl").hidden = true;
    document.getElementById("sidePass").hidden = false;
    window.SX.mountPassport(document.getElementById("passRoot"), D, c);
    document.getElementById("side").scrollTop = 0;
    if (selRect) map.removeLayer(selRect);
    selRect = L.rectangle(c.b, { color: "#ffd60a", weight: 4, fill: false, dashArray: "8 6" }).addTo(map);
    map.flyToBounds(L.latLngBounds(c.b).pad(1.6), { duration: 0.9 });
    if (location.hash !== "#plot=" + id) history.replaceState(null, "", "#plot=" + id);
  }
  document.getElementById("backBtn").addEventListener("click", () => {
    document.getElementById("sideCtl").hidden = false;
    document.getElementById("sidePass").hidden = true;
    if (selRect) { map.removeLayer(selRect); selRect = null; }
    history.replaceState(null, "", "#map-sec");
  });

  // ================= блок ИИ
  document.getElementById("mAuc").textContent = D.model.auc.toFixed(2);
  document.getElementById("mAcc").textContent = Math.round(D.model.acc * 100) + "%";
  const mx = Math.max(...D.model.importance.map(i => i[1]));
  const FKK = { "яркость": "жарықтық", "индекс засоления": "тұздану индексі", "расстояние до растительности, км": "өсімдікке дейінгі қашықтық, км",
    "удалённость от берега 1977, км": "1977 ж. жағадан қашықтық, км", "неоднородность поверхности": "беттің біркелкі еместігі" };
  const renderImp = () => {
    document.getElementById("imp").innerHTML = D.model.importance.slice(0, 6).map(i => `<div>${window.SX.lang === "kk" ? (FKK[i[0]] || i[0]) : i[0]} · ${(i[1] * 100).toFixed(0)}%<span style="width:${(i[1] / mx * 100).toFixed(0)}%"></span></div>`).join("");
  };

  // ================= язык и старт
  function applyLang(l) {
    window.SX.setLang(l);
    renderImp();
    document.getElementById("lblRgbLast").textContent = t("l_rgb_last", { y: Y1 });
    document.getElementById("lblRgbFirst").textContent = t("l_rgb_first", { y: Y0 });
    const open = document.querySelector("#passRoot .pp");
    if (open && !document.getElementById("sidePass").hidden) window.SX.mountPassport(document.getElementById("passRoot"), D, byId[open.dataset.id]);
    document.getElementById("feat").querySelectorAll("button").forEach(b => { b.querySelector("small").textContent = t("v_" + byId[b.dataset.id].v); });
  }
  document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
  applyLang(window.SX.lang);
  refresh();
  show(0);

  function route() {
    const m = location.hash.match(/plot=([A-Z]\d+)/);
    if (m && byId[m[1]]) { document.getElementById("map-sec").scrollIntoView(); setTimeout(() => openCell(m[1]), 300); }
  }
  window.addEventListener("hashchange", route);
  route();

  // клавиши для защиты: пробел — таймлапс, 1–6 — паспорта NFC
  document.addEventListener("keydown", e => {
    if (e.target.tagName === "INPUT") return;
    if (e.code === "Space") { e.preventDefault(); document.getElementById("aral").scrollIntoView({ behavior: "smooth" }); playBtn.click(); }
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= D.featured.length) { document.getElementById("map-sec").scrollIntoView({ behavior: "smooth" }); openCell(D.featured[n - 1].id); }
  });
})();
