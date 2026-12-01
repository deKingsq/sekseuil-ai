/* Общие функции: переводы, паспорт участка, графики, кропы снимков. Работает и на ноутбуке, и на телефоне. */
(function () {
  const I18N = {
    ru: {
      brand_sub: "Спутниковый ИИ-контроль озеленения дна Арала",
      nav_aral: "Арал {f}–{y}", nav_map: "Карта ИИ", nav_ai: "Как работает ИИ",
      tl_title: "Море, которое мы потеряли", tl_water: "водная гладь в кадре, км²",
      tl_lost: "потеряно с {f} года", tl_play: "Смотреть", tl_pause: "Пауза",
      tl_caption: "Реальные снимки Landsat (NASA/USGS), летние безоблачные композиты. Рамка ≈ 300 × 270 км.",
      kpi_seabed: "га бывшего дна проанализировано", kpi_gain: "га зарастает / посадки прижились",
      kpi_loss: "га — растительность погибает", kpi_salt: "га солончаков — очаги солевых бурь",
      kpi_pot: "га ИИ рекомендует под посадку",
      layers: "Слои", l_rgb_last: "Снимок {y}", l_rgb_first: "Снимок {y}", l_ndvi: "Индекс растительности NDVI",
      l_classes: "Классы ИИ", l_pot: "Перспективность посадок (ИИ)", l_shore: "Берег моря 1977 г.", l_cells: "Сетка участков 5×5 км",
      year: "Год", legend: "Легенда", click_hint: "Нажмите на любой участок карты — откроется его паспорт.",
      nfc_cards: "Участки на NFC-карточках",
      pass_title: "Паспорт участка", pass_area: "Площадь бывшего дна", pass_coords: "Координаты центра",
      pass_before: "До", pass_after: "После", pass_ai: "Разметка ИИ", pass_ndvi: "Динамика растительности (NDVI)",
      pass_struct: "Структура участка", pass_reco: "Рекомендация ИИ", pass_pot: "Шанс приживаемости новых посадок",
      pass_avg: "среднее по дну", pass_this: "этот участок", ha: "га", close: "Закрыть",
      drag: "← потяните →", open_map: "Открыть всю карту",
      c2: "Зарастание / прижилось", c3: "Гибель растительности", c4: "Устойчивая растительность",
      c5: "Голый грунт", c6: "Солончак", c7: "Разреженная, без изменений", c1: "Вода",
      v_success: "Насаждения прижились", v_loss: "Гибель растительности", v_salt: "Солончак — очаг солевых бурь",
      v_potential: "Приоритет для посадки", v_partial: "Частичный успех", v_neutral: "Без значимых изменений",
      d_success: "Растительность устойчиво растёт с {y0} года. Участок — пример успешного озеленения: отсюда можно брать семена и опыт.",
      d_loss: "Зелень исчезает. Нужна выездная проверка: засоление, выпас скота или пересыхание грунта. Пересадку без проверки не планировать — это потеря денег.",
      d_salt: "Голая соль: растительность не держится, ветер поднимает солевую пыль на сёла. Саксаул здесь не выживет — нужны солеустойчивые виды (сарсазан, тамариск) и механическая защита.",
      d_potential: "ИИ оценивает высокие шансы, что посадки здесь приживутся. Рекомендуем включить участок в план посадок следующего сезона.",
      d_partial: "Зарастает часть участка. Выгоднее подсаживать рядом с уже прижившимися зонами.",
      d_neutral: "Значимой динамики нет. Низкий приоритет для работ.",
      ai_title: "Как работает ИИ", ai_lead: "Никаких выдуманных данных: только реальные спутниковые снимки и проверяемая модель.",
      ai_s1: "Спутники", ai_s1d: "Landsat 8/9 (NASA/USGS): снимок дна каждые 8 дней, 30 м, ряд {y0}–{y}. Архив Landsat с 1973 года — для таймлапса моря.",
      ai_s2: "Очистка", ai_s2d: "Убираем облака и тени, собираем медианный летний композит за каждый год.",
      ai_s3: "Индексы", ai_s3d: "NDVI — «зелёность», индекс засоления, яркость, неоднородность поверхности.",
      ai_s4: "Тренды", ai_s4d: "Для каждой точки 80×80 м — динамика за {n} лет: растёт, гибнет или стоит.",
      ai_s5: "Модель", ai_s5d: "Random Forest учится, где голое дно реально зазеленело, и предсказывает, где посадки приживутся.",
      ai_s6: "Решение", ai_s6d: "Паспорт каждого участка: статус, график, рекомендация — для акимата и лесхоза.",
      ai_quality: "Качество модели", ai_quality_d: "Проверка на участках, которые модель не видела при обучении (шахматка блоков 10×10 км).",
      ai_auc: "ROC AUC", ai_acc: "Точность", ai_imp: "Что важнее всего для модели",
      ai_limits: "Честно об ограничениях",
      ai_l1: "Спутник видит зелень, но не отличает посаженный саксаул от природного зарастания — для точного учёта нужны карты посадок лесхоза. Система готова их принять.",
      ai_l2: "Молодые саженцы в первые 1–2 года почти невидимы из космоса — эффект виден на 2–3-й год.",
      ai_l3: "Разрешение анализа ~80 м: это инструмент для контроля тысяч гектаров, а не отдельного куста.",
      tools: "Источники и инструменты",
      tools_d: "Данные: Landsat 1–9 (NASA/USGS), Collection 2, через Microsoft Planetary Computer. Код: Python, NumPy, scikit-learn, Rasterio, Leaflet. Код написан с помощью ИИ-ассистента Claude (Anthropic) — в соответствии с правилами INNOFEST раскрываем это открыто.",
    },
    kk: {
      brand_sub: "Арал түбін көгалдандыруды ЖИ арқылы ғарыштан бақылау",
      nav_aral: "Арал {f}–{y}", nav_map: "ЖИ картасы", nav_ai: "ЖИ қалай жұмыс істейді",
      tl_title: "Біз жоғалтқан теңіз", tl_water: "кадрдағы су беті, км²",
      tl_lost: "{f} жылдан бері жоғалды", tl_play: "Көру", tl_pause: "Тоқтату",
      tl_caption: "Landsat (NASA/USGS) нақты түсірілімдері, жазғы бұлтсыз композиттер. Кадр ≈ 300 × 270 км.",
      kpi_seabed: "га бұрынғы теңіз түбі талданды", kpi_gain: "га көгеруде / екпелер тамыр алды",
      kpi_loss: "га — өсімдік жойылуда", kpi_salt: "га сортаң — тұзды дауыл ошақтары",
      kpi_pot: "га ЖИ отырғызуға ұсынады",
      layers: "Қабаттар", l_rgb_last: "{y} жылғы сурет", l_rgb_first: "{y} жылғы сурет", l_ndvi: "NDVI өсімдік индексі",
      l_classes: "ЖИ кластары", l_pot: "Отырғызу перспективасы (ЖИ)", l_shore: "1977 ж. теңіз жағасы", l_cells: "5×5 км учаскелер торы",
      year: "Жыл", legend: "Шартты белгілер", click_hint: "Картадағы кез келген учаскені басыңыз — оның паспорты ашылады.",
      nfc_cards: "NFC-карточкалардағы учаскелер",
      pass_title: "Учаске паспорты", pass_area: "Бұрынғы түбінің ауданы", pass_coords: "Орталық координаттары",
      pass_before: "Дейін", pass_after: "Кейін", pass_ai: "ЖИ белгілеуі", pass_ndvi: "Өсімдік динамикасы (NDVI)",
      pass_struct: "Учаске құрылымы", pass_reco: "ЖИ ұсынысы", pass_pot: "Жаңа екпелердің тамыр алу мүмкіндігі",
      pass_avg: "түбі бойынша орташа", pass_this: "осы учаске", ha: "га", close: "Жабу",
      drag: "← тартыңыз →", open_map: "Толық картаны ашу",
      c2: "Көгеру / тамыр алды", c3: "Өсімдіктің жойылуы", c4: "Тұрақты өсімдік",
      c5: "Жалаңаш топырақ", c6: "Сортаң", c7: "Сирек, өзгеріссіз", c1: "Су",
      v_success: "Екпелер тамыр алды", v_loss: "Өсімдік жойылуда", v_salt: "Сортаң — тұзды дауыл ошағы",
      v_potential: "Отырғызуға басым", v_partial: "Ішінара табыс", v_neutral: "Елеулі өзгеріс жоқ",
      d_success: "{y0} жылдан бері өсімдік тұрақты өсуде. Бұл — сәтті көгалдандырудың үлгісі: тұқым мен тәжірибені осы жерден алуға болады.",
      d_loss: "Көк желек жоғалуда. Жерге барып тексеру керек: тұздану, мал жаю немесе топырақтың құрғауы. Тексерусіз қайта отырғызу — қаржыны босқа жұмсау.",
      d_salt: "Таза тұз: өсімдік тұрмайды, жел ауылдарға тұзды шаң көтереді. Сексеуіл мұнда өспейді — тұзға төзімді түрлер (сарсазан, жыңғыл) және механикалық қорғау қажет.",
      d_potential: "ЖИ мұнда екпелердің тамыр алу мүмкіндігін жоғары бағалайды. Келесі маусымның отырғызу жоспарына енгізуді ұсынамыз.",
      d_partial: "Учаскенің бір бөлігі көгеруде. Тамыр алған аймақтардың жанына қосымша отырғызу тиімдірек.",
      d_neutral: "Елеулі динамика жоқ. Жұмыс үшін басымдығы төмен.",
      ai_title: "ЖИ қалай жұмыс істейді", ai_lead: "Ойдан шығарылған дерек жоқ: тек нақты спутник түсірілімдері және тексерілетін модель.",
      ai_s1: "Спутниктер", ai_s1d: "Landsat 8/9 (NASA/USGS): түбінің суреті 8 күн сайын, 30 м, {y0}–{y} қатары. 1973 жылдан бергі Landsat мұрағаты — теңіз таймлапсы үшін.",
      ai_s2: "Тазарту", ai_s2d: "Бұлт пен көлеңкені алып тастап, әр жылға медианалық жазғы композит жинаймыз.",
      ai_s3: "Индекстер", ai_s3d: "NDVI — «жасылдық», тұздану индексі, жарықтық, беттің біркелкі еместігі.",
      ai_s4: "Трендтер", ai_s4d: "Әр 80×80 м нүкте үшін {n} жылдық динамика: өсуде, жойылуда немесе тұрақты.",
      ai_s5: "Модель", ai_s5d: "Random Forest жалаңаш түбінің қай жері шынымен көгергенін үйреніп, екпелер қай жерде тамыр алатынын болжайды.",
      ai_s6: "Шешім", ai_s6d: "Әр учаскенің паспорты: мәртебе, график, ұсыныс — әкімдік пен орман шаруашылығы үшін.",
      ai_quality: "Модель сапасы", ai_quality_d: "Модель оқу кезінде көрмеген учаскелерде тексерілді (10×10 км блоктардың шахматкасы).",
      ai_auc: "ROC AUC", ai_acc: "Дәлдік", ai_imp: "Модель үшін ең маңыздысы",
      ai_limits: "Шектеулер туралы ашығын айтсақ",
      ai_l1: "Спутник көк желекті көреді, бірақ отырғызылған сексеуілді табиғи көгеруден ажыратпайды — нақты есеп үшін орман шаруашылығының екпе карталары керек. Жүйе оларды қабылдауға дайын.",
      ai_l2: "Жас көшеттер алғашқы 1–2 жылда ғарыштан әрең көрінеді — әсері 2–3-жылы байқалады.",
      ai_l3: "Талдау ажыратымдылығы ~80 м: бұл мыңдаған гектарды бақылау құралы, жеке бұтаны емес.",
      tools: "Дереккөздер мен құралдар",
      tools_d: "Деректер: Landsat 1–9 (NASA/USGS), Collection 2, Microsoft Planetary Computer арқылы. Код: Python, NumPy, scikit-learn, Rasterio, Leaflet. Код Claude (Anthropic) ЖИ-көмекшісінің көмегімен жазылды — INNOFEST ережелеріне сәйкес мұны ашық көрсетеміз.",
    },
  };

  let lang = "kk";
  try { lang = localStorage.getItem("sx_lang") || "kk"; } catch (e) {}

  function t(key, vars) {
    let s = (I18N[lang] && I18N[lang][key]) || I18N.ru[key] || key;
    if (vars) for (const k in vars) s = s.replace("{" + k + "}", vars[k]);
    return s;
  }
  function setLang(l) {
    lang = l;
    try { localStorage.setItem("sx_lang", l); } catch (e) {}
    document.documentElement.lang = l === "kk" ? "kk" : "ru";
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n, window.SX_VARS); });
    document.querySelectorAll(".lang-btn").forEach(b => b.classList.toggle("on", b.dataset.lang === l));
  }
  const fmt = n => Math.round(n).toLocaleString("ru-RU").replace(/,/g, " ");

  const VCOLOR = { success: "#22c55e", loss: "#ef4444", salt: "#e5e7eb", potential: "#f59e0b", partial: "#84cc16", neutral: "#9ca3af" };

  // ---- кроп из полного снимка по границам участка (Меркатор)
  const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
  function cropRect(D, b, imgW, imgH, padFrac) {
    const [[s, w], [n, e]] = D.bounds;
    const x0 = (b[0][1] - w) / (e - w) * imgW, x1 = (b[1][1] - w) / (e - w) * imgW;
    const y0 = (merc(n) - merc(b[1][0])) / (merc(n) - merc(s)) * imgH;
    const y1 = (merc(n) - merc(b[0][0])) / (merc(n) - merc(s)) * imgH;
    const pw = (x1 - x0) * padFrac, ph = (y1 - y0) * padFrac;
    return { sx: x0 - pw, sy: y0 - ph, sw: x1 - x0 + 2 * pw, sh: y1 - y0 + 2 * ph, cell: { x: pw, y: ph, w: x1 - x0, h: y1 - y0 } };
  }
  const imgCache = {};
  function loadImg(src) {
    if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
    return imgCache[src];
  }
  async function drawCrop(canvas, D, cell, srcs) {
    const ims = await Promise.all(srcs.map(loadImg));
    const r = cropRect(D, cell.b, ims[0].naturalWidth, ims[0].naturalHeight, 0.35);
    const scale = canvas.width / r.sw;
    canvas.height = Math.round(r.sh * scale);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = srcs.length === 1;
    ims.forEach((im, i) => {
      ctx.globalAlpha = i === 0 ? 1 : 0.6;
      ctx.drawImage(im, r.sx, r.sy, r.sw, r.sh, 0, 0, canvas.width, canvas.height);
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 3; ctx.setLineDash([10, 6]);
    ctx.strokeRect(r.cell.x * scale, r.cell.y * scale, r.cell.w * scale, r.cell.h * scale);
  }

  // ---- график NDVI
  function ndviChart(years, vals, ref) {
    const W = 560, H = 210, L = 44, R = 12, T = 14, B = 30;
    const all = vals.concat(ref).filter(v => v != null && isFinite(v));
    let lo = Math.min(...all), hi = Math.max(...all);
    const padv = Math.max((hi - lo) * 0.15, 0.01); lo = Math.max(lo - padv, -0.05); hi = hi + padv;
    const x = i => L + i * (W - L - R) / (years.length - 1);
    const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const path = arr => arr.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    let g = "";
    for (let k = 0; k <= 4; k++) {
      const v = lo + (hi - lo) * k / 4;
      g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${v.toFixed(2)}</text>`;
    }
    years.forEach((yr, i) => { if (i % 2 === 0 || i === years.length - 1) g += `<text x="${x(i)}" y="${H - 8}" class="ax" text-anchor="middle">${yr}</text>`; });
    const area = path(vals) + ` L${x(vals.length - 1)} ${H - B} L${x(0)} ${H - B} Z`;
    const dots = vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" class="dot"><title>${years[i]}: ${v.toFixed(3)}</title></circle>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img">
      ${g}<path d="${area}" class="area"/><path d="${path(ref)}" class="ref"/><path d="${path(vals)}" class="line"/>${dots}
      <g class="lg"><line x1="${L + 8}" x2="${L + 30}" y1="${T + 6}" y2="${T + 6}" class="line"/><text x="${L + 36}" y="${T + 10}">${t("pass_this")}</text>
      <line x1="${L + 150}" x2="${L + 172}" y1="${T + 6}" y2="${T + 6}" class="ref"/><text x="${L + 178}" y="${T + 10}">${t("pass_avg")}</text></g></svg>`;
  }

  function structBar(c) {
    const parts = [["gain", 2, "#22c55e"], ["loss", 3, "#ef4444"], ["stable", 4, "#15803d"], ["bare", 5, "#d6c496"], ["salt", 6, "#f5f5f0"], ["sparse", 7, "#a8966e"]];
    const tot = parts.reduce((s, p) => s + (c[p[0]] || 0), 0) || 1;
    const bar = parts.map(p => `<span style="flex:${c[p[0]] || 0};background:${p[2]}" title="${t("c" + p[1])}: ${fmt(c[p[0]])} ${t("ha")}"></span>`).join("");
    const rows = parts.filter(p => c[p[0]] > 0).map(p => `<li><i style="background:${p[2]}"></i>${t("c" + p[1])}<b>${fmt(c[p[0]])} ${t("ha")} · ${Math.round(100 * c[p[0]] / tot)}%</b></li>`).join("");
    return `<div class="sbar">${bar}</div><ul class="slist">${rows}</ul>`;
  }

  function passportHTML(D, c) {
    const y0 = D.years[0], y1 = D.years[D.years.length - 1];
    const lat = ((c.b[0][0] + c.b[1][0]) / 2).toFixed(4), lon = ((c.b[0][1] + c.b[1][1]) / 2).toFixed(4);
    const pot = c.pot == null || ["success", "loss"].includes(c.v) ? null : Math.round(c.pot * 100);
    const feat = (D.featured || []).find(f => f.id === c.id);
    return `<div class="pp" data-id="${c.id}">
      <div class="pp-head">
        <div><div class="pp-kicker">${t("pass_title")}${feat ? " · NFC" : ""}</div><div class="pp-id">${c.id}</div></div>
        <div class="pp-verdict" style="--vc:${VCOLOR[c.v]}">${t("v_" + c.v)}</div>
      </div>
      <div class="pp-meta"><div><span>${t("pass_area")}</span><b>${fmt(c.area)} ${t("ha")}</b></div>
        <div><span>${t("pass_coords")}</span><b>${lat}° N, ${lon}° E</b></div></div>
      <div class="ba" style="--pos:50%">
        <canvas class="ba-a" width="720"></canvas><canvas class="ba-b" width="720"></canvas>
        <div class="ba-line"></div><span class="ba-l">${y0}</span><span class="ba-r">${y1}</span>
        <input type="range" min="0" max="100" value="50" aria-label="${t("drag")}">
        <div class="ba-hint">${t("drag")}</div>
      </div>
      <h4>${t("pass_ai")}</h4><canvas class="pp-ai" width="720"></canvas>
      <h4>${t("pass_ndvi")}</h4>${ndviChart(D.years, c.ndvi, D.ndvi_mean)}
      <h4>${t("pass_struct")}</h4>${structBar(c)}
      ${pot != null ? `<h4>${t("pass_pot")}</h4><div class="pot"><div class="pot-bar"><span style="width:${pot}%"></span></div><b>${pot}%</b></div>` : ""}
      <div class="reco" style="--vc:${VCOLOR[c.v]}"><h4>${t("pass_reco")}</h4><p>${t("d_" + c.v, { y0 })}</p></div>
    </div>`;
  }

  function mountPassport(root, D, c) {
    root.innerHTML = passportHTML(D, c);
    const y0 = D.years[0], y1 = D.years[D.years.length - 1];
    const a = root.querySelector(".ba-a"), b = root.querySelector(".ba-b"), ba = root.querySelector(".ba");
    drawCrop(a, D, c, [`data/rgb_${y0}.jpg`]).then(() => { ba.style.height = a.height / a.width * ba.clientWidth + "px"; });
    drawCrop(b, D, c, [`data/rgb_${y1}.jpg`]);
    drawCrop(root.querySelector(".pp-ai"), D, c, [`data/rgb_${y1}.jpg`, "data/classes.png"]);
    const rng = ba.querySelector("input");
    rng.addEventListener("input", () => ba.style.setProperty("--pos", rng.value + "%"));
    window.addEventListener("resize", () => { ba.style.height = a.height / a.width * ba.clientWidth + "px"; });
  }

  window.SX = { t, setLang, get lang() { return lang; }, fmt, mountPassport, ndviChart, VCOLOR, loadImg };
})();
