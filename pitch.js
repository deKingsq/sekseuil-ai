/* SEKSEUIL AI — презентация. Листать: → / ← / Пробел / PageDown (кликер). F — полный экран, L — язык, M — режим 3D-карты. */
(function () {
  const SX = window.SX, D = window.SEABED, TL = window.TIMELAPSE, { t, fmt } = SX;
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  window.SX_VARS = { y: 2025, y0: 2014, n: 12, f: 1977 };

  SX.addI18n({
    ru: {
      cv_sub: "Спутниковый ИИ-мониторинг озеленения высохшего дна Аральского моря", cv_hint: "чтобы начать",
      tl_kicker: "Реальные снимки Landsat · NASA / USGS", tl_water: "водная гладь в кадре, км²", tl_lost: "потеряно с 1977 года, км²",
      pr_k: "Проблема", pr_l1: "Государство засаживает дно Арала саксаулом.", pr_l2: "Сотни тысяч гектаров.", pr_l3: "Но никто не знает, где он прижился.",
      pr_f1: "Объехать солончаки на машине невозможно", pr_f2: "Солевые бури несут соль на Аральск, Казалы и Кызылорду", pr_f3: "Приживаемость посадок никто не контролирует",
      sol_k: "Решение · SEKSEUIL AI", sol_t: "ИИ смотрит на каждые 80 × 80 м бывшего дна",
      sol1_t: "12 лет снимков", sol1_d: "Landsat 8/9, 2014–2025 — бесплатный архив NASA/USGS",
      sol2_t: "Динамика каждой точки", sol2_d: "Растёт, гибнет или голый солончак",
      sol3_t: "Решение для лесхоза", sol3_d: "369 паспортов участков и карта, где сажать дальше",
      n_seabed: "бывшего дна Арала проанализировано", n_gain: "зарастает / посадки прижились", n_loss: "растительность погибает", n_salt: "солончаки — очаги солевых бурь",
      m3_k: "Карта ИИ · 3D", m3_t: "Зелёное — зарастает. Красное — гибнет. Белое — солончаки.", m3_rgb: "Снимок 2025", m3_cls: "Классы ИИ", m3_pot: "Где сажать",
      nfc_k: "Паспорт участка · NFC", nfc_t: "Приложите карточку к телефону",
      nfc_d: "У вас в руках реальный участок дна Арала. Паспорт откроется прямо на вашем телефоне — на казахском или русском.",
      ai_k: "Искусственный интеллект", ai_t: "Random Forest: 200 деревьев, 8 признаков",
      ai_d: "Модель учится на том, где голое дно реально зазеленело, и предсказывает, где новые посадки приживутся.",
      ck_k: "Проверка модели", ck_t: "Экзамен на территории, которую модель не видела",
      ck_d: "Дно разбито на блоки 10 × 10 км шахматкой: на одних модель учится, на других проверяется. Так нельзя «подсмотреть» ответ у соседнего пикселя.",
      ai_acc2: "точность", ai_pot: "га ИИ рекомендует под следующие посадки", ai_train: "обучение", ai_test: "проверка — модель их не видела",
      val_k: "Ценность", val_t: "Для акимата и лесхоза", val_1: "Сажать там, где саксаул выживет", val_2: "Проверять работу подрядчиков из космоса", val_3: "Не тратить деньги на солончаки",
      val_f1: "Данные бесплатные", val_f2: "Новые снимки каждые 8 дней", val_f3: "Работает на обычном ноутбуке",
      nx_k: "Что дальше", nx_t: "План развития", nx_1: "Подключить карты посадок лесхоза", nx_2: "Снимки 10 м для детальной проверки участков",
      nx_3: "Telegram-уведомления, когда участок начинает гибнуть", nx_4: "Охватить всё дно Арала",
      end_d: "SEKSEUIL AI — чтобы саксаул на дне Арала приживался, а не засыхал.", end_qr: "Сканируйте — паспорт участка L04 откроется на телефоне",
      end_tools: "Данные: Landsat 1–9 (NASA/USGS) через Microsoft Planetary Computer. Код: Python, scikit-learn, three.js. Написано с помощью ИИ-ассистента Claude (Anthropic) — по правилам INNOFEST раскрываем это открыто.",
    },
    kk: {
      cv_sub: "Арал теңізінің құрғаған түбін көгалдандыруды спутник пен ЖИ арқылы бақылау", cv_hint: "бастау үшін",
      tl_kicker: "Landsat нақты түсірілімдері · NASA / USGS", tl_water: "кадрдағы су беті, км²", tl_lost: "1977 жылдан бері жоғалды, км²",
      pr_k: "Мәселе", pr_l1: "Мемлекет Арал түбіне сексеуіл отырғызып жатыр.", pr_l2: "Жүз мыңдаған гектар.", pr_l3: "Бірақ оның қай жерде тамыр алғанын ешкім білмейді.",
      pr_f1: "Сортаңды көлікпен аралап шығу мүмкін емес", pr_f2: "Тұзды дауылдар Арал, Қазалы және Қызылорда қалаларына тұз әкеледі", pr_f3: "Екпелердің тамыр алуын ешкім бақыламайды",
      sol_k: "Шешім · SEKSEUIL AI", sol_t: "ЖИ бұрынғы түбінің әр 80 × 80 м шаршысын қарайды",
      sol1_t: "12 жылдық суреттер", sol1_d: "Landsat 8/9, 2014–2025 — NASA/USGS тегін мұрағаты",
      sol2_t: "Әр нүктенің динамикасы", sol2_d: "Өсуде, жойылуда немесе жалаңаш сортаң",
      sol3_t: "Орман шаруашылығына шешім", sol3_d: "369 учаске паспорты және әрі қарай қайда отырғызу картасы",
      n_seabed: "Аралдың бұрынғы түбі талданды", n_gain: "көгеруде / екпелер тамыр алды", n_loss: "өсімдік жойылуда", n_salt: "сортаң — тұзды дауыл ошақтары",
      m3_k: "ЖИ картасы · 3D", m3_t: "Жасыл — көгеруде. Қызыл — жойылуда. Ақ — сортаң.", m3_rgb: "2025 жылғы сурет", m3_cls: "ЖИ кластары", m3_pot: "Қайда отырғызу",
      nfc_k: "Учаске паспорты · NFC", nfc_t: "Карточканы телефонға жақындатыңыз",
      nfc_d: "Қолыңызда — Арал түбінің нақты учаскесі. Паспорт тікелей телефоныңызда ашылады — қазақша немесе орысша.",
      ai_k: "Жасанды интеллект", ai_t: "Random Forest: 200 ағаш, 8 белгі",
      ai_d: "Модель жалаңаш түбінің қай жері шынымен көгергенін үйреніп, жаңа екпелер қай жерде тамыр алатынын болжайды.",
      ck_k: "Модельді тексеру", ck_t: "Модель көрмеген аумақта емтихан",
      ck_d: "Түбі 10 × 10 км блоктарға шахмат тәртібімен бөлінген: бір бөлігінде модель үйренеді, қалғанында тексеріледі. Осылайша көрші пиксельден жауапты «көшіріп алу» мүмкін емес.",
      ai_acc2: "дәлдік", ai_pot: "га ЖИ келесі отырғызуға ұсынады", ai_train: "оқыту", ai_test: "тексеру — модель оларды көрмеген",
      val_k: "Құндылығы", val_t: "Әкімдік пен орман шаруашылығы үшін", val_1: "Сексеуіл тірі қалатын жерге отырғызу", val_2: "Мердігерлердің жұмысын ғарыштан тексеру", val_3: "Сортаңға қаржы жұмсамау",
      val_f1: "Деректер тегін", val_f2: "Жаңа суреттер 8 күн сайын", val_f3: "Қарапайым ноутбукта жұмыс істейді",
      nx_k: "Әрі қарай", nx_t: "Даму жоспары", nx_1: "Орман шаруашылығының екпе карталарын қосу", nx_2: "Учаскелерді егжей-тегжейлі тексеру үшін 10 м суреттер",
      nx_3: "Учаскеде өсімдік жойыла бастағанда Telegram-хабарлама", nx_4: "Арал түбін толық қамту",
      end_d: "SEKSEUIL AI — Арал түбіндегі сексеуіл қурап қалмай, тамыр алуы үшін.", end_qr: "Сканерлеңіз — L04 учаскесінің паспорты телефонда ашылады",
      end_tools: "Деректер: Landsat 1–9 (NASA/USGS), Microsoft Planetary Computer арқылы. Код: Python, scikit-learn, three.js. Claude (Anthropic) ЖИ-көмекшісінің көмегімен жазылды — INNOFEST ережелеріне сәйкес мұны ашық көрсетеміз.",
    },
  });

  const slides = [...document.querySelectorAll(".slide")], N = slides.length;
  slides.forEach(s => s.querySelectorAll(".a").forEach((el, i) => el.style.setProperty("--i", i)));

  // ---------- 3D-сцены: у каждого слайда своя (data-scene="имя[:вариант]"), монтируются при первом показе
  let aral = null, sea = null;
  const SC = {};
  const scEl = name => $("sc-" + name) || document.querySelector(`[data-sc="${name}"]`);
  const NFC_SLIDE = slides.findIndex(s => s.classList.contains("s-nfc"));
  function getScene(name) {
    if (name in SC) return SC[name];
    let ctl = null;
    try {
      if (name === "aral") ctl = window.SXAral ? window.SXAral.mount($("bgAral"), { TL }) : null;
      else if (name === "sea") ctl = window.SX3D ? window.SX3D.mount($("bgSea"), { D, onPick: id => { showPassport(id); go(NFC_SLIDE); } }) : null;
      else if (window.SXP && window.SXP[name]) ctl = window.SXP[name].mount(scEl(name), { D, TL });
    } catch (e) { console.warn("3D-сцена не запустилась:", name, e); ctl = null; }
    SC[name] = ctl;
    if (name === "aral") { aral = ctl; if (!ctl) $("bgAral").style.background = `url(${TL.frames[0].file}) 70% 50% / contain no-repeat`; }
    if (name === "sea") sea = ctl;
    if (name === "storm" && ctl) document.querySelector(".s-problem").classList.add("no-photo");
    if (ctl && ctl.relabel) ctl.relabel();
    return ctl;
  }
  let curScene = "";
  function flash() { const f = $("flash"); f.classList.remove("go"); void f.offsetWidth; f.classList.add("go"); }
  function switchScene(name, variant) {
    if (name !== curScene) {
      const old = curScene;
      if (old) {
        const oel = scEl(old); if (oel) oel.classList.remove("show");
        const oc = SC[old];
        if (oc && oc.pause) setTimeout(() => { if (curScene !== old) oc.pause(); }, 1300);   // остановить после растворения
      }
      curScene = name;
      if (name) {
        const ctl = getScene(name), el = scEl(name);
        if (el && (ctl || name === "aral")) el.classList.add("show");
        if (ctl && ctl.resize) ctl.resize();
        if (ctl) flash();
      }
    }
    const ctl = name ? SC[name] : null;
    if (ctl && ctl.play && name !== "aral" && name !== "sea") ctl.play(variant);
    document.body.classList.toggle("has-scene", !!(name && (ctl || name === "aral")));
  }

  // ---------- таймлапс (слайд 2)
  const fr = TL.frames, F = fr.length;
  $("tTrack").innerHTML = fr.slice(1).map(() => "<span><i></i></span>").join("");
  const segs = [...$("tTrack").querySelectorAll("i")];
  function renderTL(p) {
    if (aral) aral.setProgress(p);
    if (!aral) $("bgAral").style.backgroundImage = `url(${fr[Math.round(p * (F - 1))].file})`;
    const f = p * (F - 1), i = Math.min(Math.floor(f), F - 2), k = f - i;
    const w = fr[i].water_km2 + (fr[i + 1].water_km2 - fr[i].water_km2) * k;
    $("tYear").textContent = fr[Math.round(f)].year;
    $("tWater").textContent = fmt(w);
    const lost = fr[0].water_km2 - w;
    $("tLost").textContent = (Math.round(lost) > 0 ? "−" : "") + fmt(lost);
    segs.forEach((s, j) => (s.style.transform = `scaleX(${clamp(f - j, 0, 1)})`));
  }
  let tlAnim = 0, tlP = 0;
  function animTL(to, dur) {
    cancelAnimationFrame(tlAnim);
    const from = tlP, t0 = performance.now();
    (function step(now) {
      const k = clamp((now - t0) / dur, 0, 1);
      tlP = from + (to - from) * ease(k); renderTL(tlP);
      if (k < 1) tlAnim = requestAnimationFrame(step);
    })(t0);
  }

  // ---------- счётчики
  function countUp(root) {
    root.querySelectorAll(".cnt").forEach(el => {
      const to = +el.dataset.to, t0 = performance.now() + 300;
      (function step(now) {
        const k = clamp((now - t0) / 1800, 0, 1);
        el.textContent = fmt(to * (1 - Math.pow(1 - k, 4)));
        if (k < 1) requestAnimationFrame(step);
      })(performance.now());
    });
  }

  // ---------- 3D-карта: режимы
  const modes = ["rgb", "classes", "pot"];
  let mode = "rgb", modeTimer = 0;
  function setMode(m) { mode = m; if (sea) sea.setMode(m); $("modeChips").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.mode === m)); }
  $("modeChips").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { clearTimeout(modeTimer); setMode(b.dataset.mode); } });
  let seaAnim = 0;
  function animSea() {
    cancelAnimationFrame(seaAnim);
    const t0 = performance.now();
    (function step(now) { const k = clamp((now - t0) / 5200, 0, 1); if (sea) sea.setProgress(ease(k)); if (k < 1) seaAnim = requestAnimationFrame(step); })(t0);
    setMode("rgb");
    clearTimeout(modeTimer); modeTimer = setTimeout(() => setMode("classes"), 4600);
  }

  // ---------- паспорт в телефоне
  const byId = Object.fromEntries(D.cells.map(c => [c.id, c]));
  let pId = "L04", scrollAnim = 0;
  function showPassport(id) {
    pId = byId[id] ? id : "L04";
    SX.mountPassport($("pRoot"), D, byId[pId]);
    $("nfcId").textContent = pId;
    $("nfcV").textContent = t("v_" + byId[pId].v);
  }
  function autoScrollPhone() {
    cancelAnimationFrame(scrollAnim);
    const sc = $("phoneScreen"); sc.scrollTop = 0;
    const t0 = performance.now() + 2600;
    (function step(now) {
      const k = clamp((now - t0) / 14000, 0, 1), max = sc.scrollHeight - sc.clientHeight;
      if (now > t0) sc.scrollTop = max * ease(k);
      if (k < 1 && cur === 6) scrollAnim = requestAnimationFrame(step);
    })(performance.now());
    const s = slides[6]; s.classList.remove("tapped"); setTimeout(() => s.classList.add("tapped"), 900);
  }
  $("phoneScreen").addEventListener("wheel", () => cancelAnimationFrame(scrollAnim), { passive: true });

  // ---------- шахматка проверки + важность признаков
  {
    let h = "";
    for (let r = 0; r < 8; r++) for (let c = 0; c < 14; c++) h += `<i class="${(Math.floor(r / 2) + Math.floor(c / 2)) % 2 ? "te" : "tr"}" style="--d:${r * 14 + c}"></i>`;
    $("checker").innerHTML = h;
  }
  const FKK = { "яркость": "жарықтық", "индекс засоления": "тұздану индексі", "расстояние до растительности, км": "өсімдікке дейінгі қашықтық, км",
    "удалённость от берега 1977, км": "1977 ж. жағадан қашықтық, км", "неоднородность поверхности": "беттің біркелкі еместігі" };
  const mx = Math.max(...D.model.importance.map(i => i[1]));
  const renderImp = () => { $("imp").innerHTML = D.model.importance.slice(0, 5).map((i, k) => `<div><span>${SX.lang === "kk" ? (FKK[i[0]] || i[0]) : i[0]}</span><b>${Math.round(i[1] * 100)}%</b><span class="bar"><i style="width:${(i[1] / mx * 100).toFixed(1)}%;--k:${k}"></i></span></div>`).join(""); };

  // ---------- навигация
  let cur = -1;
  function go(n) {
    n = clamp(n, 0, N - 1);
    if (n === cur) return;
    const prev = slides[cur];
    if (prev) { prev.classList.remove("on"); }
    cur = n;
    const s = slides[n];
    // перезапуск анимаций появления
    s.classList.remove("on"); void s.offsetWidth; s.classList.add("on");
    const [scName, scVar] = (s.dataset.scene || "").split(":");
    switchScene(scName || "", scVar);
    document.body.dataset.slide = n;
    $("count").textContent = String(n + 1).padStart(2, "0") + " / " + String(N).padStart(2, "0");
    $("bar").style.width = ((n + 1) / N * 100) + "%";
    if (s.classList.contains("s-tl")) { tlP = 0; renderTL(0); setTimeout(() => cur === n && animTL(1, 10000), 900); }
    if (s.classList.contains("s-nums") || s.classList.contains("s-ai")) countUp(s);
    if (s.classList.contains("s-map3d")) animSea();
    if (s.classList.contains("s-nfc")) autoScrollPhone();
    try { history.replaceState(null, "", "#" + (n + 1)); } catch (e) {}
  }
  const next = () => go(cur + 1), prev = () => go(cur - 1);
  $("nextBtn").addEventListener("click", next);
  $("prevBtn").addEventListener("click", prev);
  document.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(k)) { e.preventDefault(); next(); }
    else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) { e.preventDefault(); prev(); }
    else if (k === "Home") go(0); else if (k === "End") go(N - 1);
    else if (k === "f" || k === "F" || k === "а" || k === "А") { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }
    else if (k === "l" || k === "L" || k === "д" || k === "Д") applyLang(SX.lang === "kk" ? "ru" : "kk");
    else if ((k === "m" || k === "M" || k === "ь" || k === "Ь") && cur === 5) { clearTimeout(modeTimer); setMode(modes[(modes.indexOf(mode) + 1) % 3]); }
  });
  let tx = null;
  document.addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); tx = null; });
  // мышь не двигается 3 с — прячем кнопки
  let idleT = 0;
  const wake = () => { document.body.classList.remove("idle"); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add("idle"), 3000); };
  document.addEventListener("mousemove", wake); wake();

  function applyLang(l) {
    SX.setLang(l);
    renderImp();
    Object.values(SC).forEach(c => { if (c && c.relabel) c.relabel(); });
    showPassport(pId);
  }
  document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));
  applyLang(SX.lang);
  renderTL(0);
  const start = parseInt((location.hash || "").slice(1), 10);
  go(start >= 1 && start <= N ? start - 1 : 0);
})();
