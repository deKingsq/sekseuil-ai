/* Общие функции: переводы, паспорт участка, графики, кропы снимков. Работает и на ноутбуке, и на телефоне. */
(function () {
  const I18N = {
    ru: {
      brand_sub: "Спутниковый ИИ-контроль озеленения дна Арала",
      nav_aral: "Арал {f}–{y}", nav_map: "Карта ИИ", nav_ai: "Как работает ИИ",
      tl_title: "Море, которое мы потеряли", tl_water: "Водная гладь в кадре, км²",
      tl_lost: "Потеряно с {f} года, км²", tl_play: "Смотреть", tl_pause: "Пауза",
      tl_caption: "Реальные снимки Landsat (NASA/USGS), летние безоблачные композиты. Рамка ≈ 300 × 270 км.",
      hero_lead: "<b>SEKSEUIL AI</b> — спутниковый ИИ-мониторинг озеленения высохшего дна Арала: где растительность приживается, где гибнет и где сажать саксаул дальше.",
      map_lead: "Классы ИИ для каждой точки 80 × 80 м бывшего дна по снимкам {y0}–{y}. Дно разбито на {cells} участков 5 × 5 км, у каждого есть паспорт.",
      kpi_seabed_k: "Бывшее дно", kpi_gain_k: "Зарастание", kpi_loss_k: "Гибель", kpi_salt_k: "Солончаки", kpi_pot_k: "Под посадку",
      kpi_seabed: "бывшего дна проанализировано", kpi_gain: "зарастает / посадки прижились",
      kpi_loss: "растительность погибает", kpi_salt: "солончаки — очаги солевых бурь",
      kpi_pot: "ИИ рекомендует под посадку",
      layers: "Слои", l_rgb_last: "Снимок {y}", l_rgb_first: "Снимок {y}", l_ndvi: "Индекс растительности NDVI",
      l_classes: "Классы ИИ", l_pot: "Перспективность посадок (ИИ)", l_shore: "Берег моря 1977 г.", l_cells: "Сетка участков 5×5 км",
      low: "низкий шанс", high: "высокий шанс",
      year: "Год", legend: "Легенда, га", click_hint: "Нажмите на любой участок карты — откроется его паспорт.",
      nfc_cards: "Участки на NFC-карточках", back: "Назад к слоям",
      ft_L04: "Лучший участок", ft_L03: "Второй по успеху", ft_G16: "Зона гибели", ft_U13: "Очаг солевых бурь", ft_S18: "Где сажать дальше", ft_A14: "Природная растительность",
      pass_title: "Паспорт участка", pass_area: "Площадь бывшего дна", pass_coords: "Координаты центра",
      pass_before: "До", pass_after: "После", pass_ai: "Разметка ИИ", pass_ndvi: "Динамика растительности (NDVI)",
      pass_struct: "Структура участка", pass_reco: "Рекомендация ИИ", pass_pot: "Шанс приживаемости новых посадок",
      pass_avg: "среднее по дну", pass_this: "этот участок", ha: "га", close: "Закрыть",
      drag: "← потяните →", open_map: "Открыть всю карту", pass_other: "Другие участки с карточек",
      p_intro: "Вы открыли паспорт реального участка на высохшем дне Аральского моря. Данные — <b>спутники Landsat</b>, анализ — <b>искусственный интеллект</b>.",
      c2: "Зарастание / прижилось", c3: "Гибель растительности", c4: "Устойчивая растительность",
      c5: "Голый грунт", c6: "Солончак", c7: "Разреженная, без изменений", c1: "Вода",
      v_success: "Зарастание / посадки прижились", v_loss: "Гибель растительности", v_salt: "Солончак — очаг солевых бурь",
      v_potential: "Приоритет для посадки", v_partial: "Частичный успех", v_neutral: "Без значимых изменений",
      d_success: "Растительность устойчиво растёт с 2017 года. Участок — пример успешного озеленения: отсюда можно брать семена и опыт.",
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
      ai_imp_d: "Вклад каждого из 8 признаков в решение модели.",
      scale_rand: "0.5 — угадывание", scale_ideal: "1.0 — идеал",
      ai_limits: "Честно об ограничениях",
      ai_l1: "Спутник видит зелень, но не отличает посаженный саксаул от природного зарастания — для точного учёта нужны карты посадок лесхоза. Система готова их принять.",
      ai_l2: "Молодые саженцы в первые 1–2 года почти невидимы из космоса — эффект виден на 2–3-й год.",
      ai_l3: "Разрешение анализа ~80 м: это инструмент для контроля тысяч гектаров, а не отдельного куста.",
      tools: "Источники и инструменты",
      tools_d: "Данные: Landsat 1–9 (NASA/USGS), Collection 2, через Microsoft Planetary Computer. Код: Python, NumPy, scikit-learn, Rasterio, Leaflet. Код написан с помощью ИИ-ассистента Claude (Anthropic) — в соответствии с правилами INNOFEST раскрываем это открыто.",
      key_space: "таймлапс", key_num: "паспорта участков NFC",
    },
    kk: {
      brand_sub: "Арал түбін көгалдандыруды ЖИ арқылы ғарыштан бақылау",
      nav_aral: "Арал {f}–{y}", nav_map: "ЖИ картасы", nav_ai: "ЖИ қалай жұмыс істейді",
      tl_title: "Біз жоғалтқан теңіз", tl_water: "Кадрдағы су беті, км²",
      tl_lost: "{f} жылдан бері жоғалды, км²", tl_play: "Көру", tl_pause: "Тоқтату",
      tl_caption: "Landsat (NASA/USGS) нақты түсірілімдері, жазғы бұлтсыз композиттер. Кадр ≈ 300 × 270 км.",
      hero_lead: "<b>SEKSEUIL AI</b> — Арал теңізінің құрғаған түбін көгалдандыруды спутник арқылы ЖИ-мониторинг: өсімдік қай жерде тамыр алып жатыр, қай жерде жойылып жатыр және сексеуілді әрі қарай қайда отырғызу керек.",
      map_lead: "{y0}–{y} жылдардағы түсірілімдер бойынша бұрынғы түбінің әр 80 × 80 м нүктесіне берілген ЖИ кластары. Түбі 5 × 5 км-лік {cells} учаскеге бөлінген, әрқайсысының паспорты бар.",
      kpi_seabed_k: "Бұрынғы түбі", kpi_gain_k: "Көгеру", kpi_loss_k: "Жойылу", kpi_salt_k: "Сортаңдар", kpi_pot_k: "Отырғызуға",
      kpi_seabed: "бұрынғы теңіз түбі талданды", kpi_gain: "көгеруде / екпелер тамыр алды",
      kpi_loss: "өсімдік жойылуда", kpi_salt: "сортаң — тұзды дауыл ошақтары",
      kpi_pot: "ЖИ отырғызуға ұсынады",
      layers: "Қабаттар", l_rgb_last: "{y} жылғы сурет", l_rgb_first: "{y} жылғы сурет", l_ndvi: "NDVI өсімдік индексі",
      l_classes: "ЖИ кластары", l_pot: "Отырғызу перспективасы (ЖИ)", l_shore: "1977 ж. теңіз жағасы", l_cells: "5×5 км учаскелер торы",
      low: "төмен мүмкіндік", high: "жоғары мүмкіндік",
      year: "Жыл", legend: "Шартты белгілер, га", click_hint: "Картадағы кез келген учаскені басыңыз — оның паспорты ашылады.",
      nfc_cards: "NFC-карточкалардағы учаскелер", back: "Қабаттарға оралу",
      ft_L04: "Ең үздік учаске", ft_L03: "Табысы бойынша екінші", ft_G16: "Өсімдік жойылу аймағы", ft_U13: "Тұзды дауыл ошағы", ft_S18: "Келесі отырғызу орны", ft_A14: "Табиғи өсімдік",
      pass_title: "Учаске паспорты", pass_area: "Бұрынғы түбінің ауданы", pass_coords: "Орталық координаттары",
      pass_before: "Дейін", pass_after: "Кейін", pass_ai: "ЖИ белгілеуі", pass_ndvi: "Өсімдік динамикасы (NDVI)",
      pass_struct: "Учаске құрылымы", pass_reco: "ЖИ ұсынысы", pass_pot: "Жаңа екпелердің тамыр алу мүмкіндігі",
      pass_avg: "түбі бойынша орташа", pass_this: "осы учаске", ha: "га", close: "Жабу",
      drag: "← тартыңыз →", open_map: "Толық картаны ашу", pass_other: "Карточкалардағы басқа учаскелер",
      p_intro: "Сіз Арал теңізінің құрғап қалған түбіндегі нақты учаскенің паспортын ашып тұрсыз. Деректер — <b>Landsat спутниктері</b>, талдау — <b>жасанды интеллект</b>.",
      c2: "Көгеру / тамыр алды", c3: "Өсімдіктің жойылуы", c4: "Тұрақты өсімдік",
      c5: "Жалаңаш топырақ", c6: "Сортаң", c7: "Сирек, өзгеріссіз", c1: "Су",
      v_success: "Көгеру / екпелер тамыр алды", v_loss: "Өсімдік жойылуда", v_salt: "Сортаң — тұзды дауыл ошағы",
      v_potential: "Отырғызуға басым", v_partial: "Ішінара табыс", v_neutral: "Елеулі өзгеріс жоқ",
      d_success: "2017 жылдан бері өсімдік тұрақты өсуде. Бұл — сәтті көгалдандырудың үлгісі: тұқым мен тәжірибені осы жерден алуға болады.",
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
      ai_imp_d: "8 белгінің әрқайсысының модель шешіміне қосқан үлесі.",
      scale_rand: "0.5 — кездейсоқ болжам", scale_ideal: "1.0 — мінсіз",
      ai_limits: "Шектеулер туралы ашығын айтсақ",
      ai_l1: "Спутник көк желекті көреді, бірақ отырғызылған сексеуілді табиғи көгеруден ажыратпайды — нақты есеп үшін орман шаруашылығының екпе карталары керек. Жүйе оларды қабылдауға дайын.",
      ai_l2: "Жас көшеттер алғашқы 1–2 жылда ғарыштан әрең көрінеді — әсері 2–3-жылы байқалады.",
      ai_l3: "Талдау ажыратымдылығы ~80 м: бұл мыңдаған гектарды бақылау құралы, жеке бұтаны емес.",
      tools: "Дереккөздер мен құралдар",
      tools_d: "Деректер: Landsat 1–9 (NASA/USGS), Collection 2, Microsoft Planetary Computer арқылы. Код: Python, NumPy, scikit-learn, Rasterio, Leaflet. Код Claude (Anthropic) ЖИ-көмекшісінің көмегімен жазылды — INNOFEST ережелеріне сәйкес мұны ашық көрсетеміз.",
      key_space: "таймлапс", key_num: "NFC учаскелерінің паспорттары",
    },
  };

  let lang = "kk";
  try { lang = localStorage.getItem("sx_lang") || "kk"; } catch (e) {}

  function t(key, vars) {
    let s = (I18N[lang] && I18N[lang][key]) || I18N.ru[key] || key;
    if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }
  function setLang(l) {
    lang = l;
    try { localStorage.setItem("sx_lang", l); } catch (e) {}
    document.documentElement.lang = l === "kk" ? "kk" : "ru";
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n, window.SX_VARS); });
    document.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml, window.SX_VARS); });
    document.querySelectorAll(".lang-btn").forEach(b => { b.classList.toggle("on", b.dataset.lang === l); b.setAttribute("aria-pressed", b.dataset.lang === l); });
  }
  const fmt = n => Math.round(n).toLocaleString("ru-RU").replace(/[,  \s]/g, " ");

  const VCOLOR = { success: "#22c55e", loss: "#ef4444", salt: "#e7e5df", potential: "#f5b83c", partial: "#84cc16", neutral: "#a39c8d" };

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
      ctx.globalAlpha = i === 0 ? 1 : 0.62;
      ctx.drawImage(im, r.sx, r.sy, r.sw, r.sh, 0, 0, canvas.width, canvas.height);
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.lineWidth = 5; ctx.setLineDash([]);
    ctx.strokeRect(r.cell.x * scale, r.cell.y * scale, r.cell.w * scale, r.cell.h * scale);
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.setLineDash([12, 8]);
    ctx.strokeRect(r.cell.x * scale, r.cell.y * scale, r.cell.w * scale, r.cell.h * scale);
    return canvas;
  }

  // ---- график NDVI
  function ndviChart(years, vals, ref) {
    const W = 560, H = 220, L = 42, R = 10, T = 34, B = 26;
    const all = vals.concat(ref).filter(v => v != null && isFinite(v));
    let lo = Math.min(...all), hi = Math.max(...all);
    const padv = Math.max((hi - lo) * 0.15, 0.01); lo = Math.max(lo - padv, -0.05); hi = hi + padv;
    const x = i => L + i * (W - L - R) / (years.length - 1);
    const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const path = arr => arr.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    let g = "";
    for (let k = 0; k <= 4; k++) {
      const v = lo + (hi - lo) * k / 4;
      g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 3.5}" class="ax" text-anchor="end">${v.toFixed(2)}</text>`;
    }
    years.forEach((yr, i) => { if (i % 2 === 0 || i === years.length - 1) g += `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="middle">${yr}</text>`; });
    const area = path(vals) + ` L${x(vals.length - 1)} ${H - B} L${x(0)} ${H - B} Z`;
    const dots = vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.25" class="dot"><title>${years[i]}: ${v.toFixed(3)}</title></circle>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="NDVI ${years[0]}–${years[years.length - 1]}">
      <g class="lg"><line x1="${L}" x2="${L + 22}" y1="8" y2="8" class="line"/><text x="${L + 30}" y="12">${t("pass_this")}</text>
      <line x1="${L + 160}" x2="${L + 182}" y1="8" y2="8" class="ref"/><text x="${L + 190}" y="12">${t("pass_avg")}</text></g>
      ${g}<path d="${area}" class="area"/><path d="${path(ref)}" class="ref"/><path d="${path(vals)}" class="line"/>${dots}</svg>`;
  }

  const PARTS = [["gain", 2, "#22c55e"], ["loss", 3, "#ef4444"], ["stable", 4, "#15803d"], ["bare", 5, "#d6c496"], ["salt", 6, "#f5f5f0"], ["sparse", 7, "#a8966e"]];
  function structBar(c) {
    const tot = PARTS.reduce((s, p) => s + (c[p[0]] || 0), 0) || 1;
    const bar = PARTS.filter(p => c[p[0]] > 0).map(p => `<span style="flex:${c[p[0]]};background:${p[2]}" title="${t("c" + p[1])}: ${fmt(c[p[0]])} ${t("ha")}"></span>`).join("");
    const rows = PARTS.filter(p => c[p[0]] > 0).sort((a, b) => c[b[0]] - c[a[0]])
      .map(p => `<li><i style="background:${p[2]}"></i><span>${t("c" + p[1])}</span><b>${fmt(c[p[0]])} ${t("ha")}</b><b>${Math.round(100 * c[p[0]] / tot)}%</b></li>`).join("");
    return `<div class="sbar">${bar}</div><ul class="slist">${rows}</ul>`;
  }

  function passportHTML(D, c) {
    const y0 = D.years[0], y1 = D.years[D.years.length - 1];
    const lat = ((c.b[0][0] + c.b[1][0]) / 2).toFixed(4), lon = ((c.b[0][1] + c.b[1][1]) / 2).toFixed(4);
    const pot = c.pot == null || ["success", "loss"].includes(c.v) ? null : Math.round(c.pot * 100);
    const feat = (D.featured || []).find(f => f.id === c.id);
    return `<article class="pp" data-id="${c.id}" style="--vc:${VCOLOR[c.v]}">
      <div class="pp-kicker"><span class="kicker">${t("pass_title")}</span>${feat ? `<span class="label">NFC · ${t("ft_" + c.id)}</span>` : ""}</div>
      <div class="pp-idrow"><h3 class="pp-id">${c.id}</h3><span class="pp-verdict"><i></i>${t("v_" + c.v)}</span></div>
      <dl class="pp-meta"><div><dt>${t("pass_area")}</dt><dd>${fmt(c.area)} ${t("ha")}</dd></div>
        <div><dt>${t("pass_coords")}</dt><dd>${lat}° N<br>${lon}° E</dd></div></dl>
      <div class="ba">
        <canvas class="ba-a" width="720"></canvas><canvas class="ba-b" width="720"></canvas>
        <div class="ba-line"></div><span class="ba-l">${y0}</span><span class="ba-r">${y1}</span>
        <input type="range" min="0" max="100" value="50" aria-label="${y0} / ${y1}">
        <div class="ba-hint">${t("drag")}</div>
      </div>
      <section class="pp-sec"><span class="label">${t("pass_ai")}</span><canvas class="pp-ai" width="720"></canvas></section>
      <section class="pp-sec"><span class="label">${t("pass_ndvi")}</span>${ndviChart(D.years, c.ndvi, D.ndvi_mean)}</section>
      <section class="pp-sec"><span class="label">${t("pass_struct")}</span>${structBar(c)}</section>
      ${pot != null ? `<section class="pp-sec"><span class="label">${t("pass_pot")}</span><div class="pot"><div class="pot-bar"><span style="left:${pot}%"></span></div><b>${pot}%</b></div></section>` : ""}
      <div class="reco"><span class="label">${t("pass_reco")}</span><p>${t("d_" + c.v, { y0 })}</p></div>
    </article>`;
  }

  function mountPassport(root, D, c) {
    root.innerHTML = passportHTML(D, c);
    const y0 = D.years[0], y1 = D.years[D.years.length - 1];
    const a = root.querySelector(".ba-a"), b = root.querySelector(".ba-b"), ba = root.querySelector(".ba");
    drawCrop(a, D, c, [`data/rgb_${y0}.jpg`]).then(cv => ba.style.setProperty("--ar", cv.width / cv.height)).catch(() => {});
    drawCrop(b, D, c, [`data/rgb_${y1}.jpg`]).catch(() => {});
    drawCrop(root.querySelector(".pp-ai"), D, c, [`data/rgb_${y1}.jpg`, "data/classes.png"]).catch(() => {});
    const rng = ba.querySelector("input");
    rng.addEventListener("input", () => { ba.style.setProperty("--pos", rng.value + "%"); ba.classList.add("touched"); });
  }

  window.SX = { t, setLang, get lang() { return lang; }, fmt, mountPassport, ndviChart, VCOLOR, loadImg };
})();
