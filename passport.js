/* Общие функции: переводы, паспорт участка, графики, кропы снимков. Работает и на ноутбуке, и на телефоне.
   Классический скрипт (без модулей и fetch) — открывается и через file://, и с GitHub Pages.
   Стили паспорта — passport.css (все правила внутри .pp). */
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
      pass_ai_note: "Цвета — классы ИИ, пунктир — граница участка 5×5 км.",
      pass_ndvi_note: "Чем выше линия, тем зеленее участок.",
      p_intro: "Вы открыли паспорт реального участка на высохшем дне Аральского моря. Данные — <b>спутники Landsat</b>, анализ — <b>искусственный интеллект</b>.",
      p_others: "Другие участки",
      ft_L04: "Лучший участок", ft_L03: "Второй по успеху", ft_G16: "Зона гибели",
      ft_U13: "Очаг солевых бурь", ft_S18: "Где сажать дальше", ft_A14: "Природная растительность",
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
      tl_lost: "{f} жылдан бері жоғалды", tl_play: "Көру", tl_pause: "Кідірту",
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
      pass_ai_note: "Түстер — ЖИ кластары, пунктир — 5×5 км учаске шекарасы.",
      pass_ndvi_note: "Сызық неғұрлым жоғары болса, учаске соғұрлым жасыл.",
      p_intro: "Сіз Арал теңізінің құрғап қалған түбіндегі нақты учаскенің паспортын ашып тұрсыз. Деректер — <b>Landsat спутниктері</b>, талдау — <b>жасанды интеллект</b>.",
      p_others: "Басқа учаскелер",
      ft_L04: "Ең үздік учаске", ft_L03: "Табысы бойынша екінші", ft_G16: "Өсімдік жойылу аймағы",
      ft_U13: "Тұзды дауыл ошағы", ft_S18: "Келесі отырғызу орны", ft_A14: "Табиғи өсімдік",
      c2: "Көгеру / тамыр алды", c3: "Өсімдіктің жойылуы", c4: "Тұрақты өсімдік",
      c5: "Жалаңаш топырақ", c6: "Сортаң", c7: "Сирек, өзгеріссіз", c1: "Су",
      v_success: "Көгеру / екпелер тамыр алды", v_loss: "Өсімдік жойылуда", v_salt: "Сортаң — тұзды дауыл ошағы",
      v_potential: "Отырғызудың басым аймағы", v_partial: "Ішінара табыс", v_neutral: "Елеулі өзгеріс жоқ",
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
      ai_quality: "Модель сапасы", ai_quality_d: "Модель оқу кезінде көрмеген учаскелерде тексерілді (10×10 км блоктар шахмат тәртібімен).",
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
  if (lang !== "ru" && lang !== "kk") lang = "kk";

  function t(key, vars) {
    let s = (I18N[lang] && I18N[lang][key]) || I18N.ru[key] || key;
    if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }
  function setLang(l) {
    lang = l === "ru" ? "ru" : "kk";
    try { localStorage.setItem("sx_lang", lang); } catch (e) {}
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n, window.SX_VARS); });
    document.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml, window.SX_VARS); });
    document.querySelectorAll(".lang-btn").forEach(b => {
      const on = b.dataset.lang === lang;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  // 2469 -> "2 469" (неразрывный пробел, чтобы число не переносилось)
  function fmt(n) {
    if (n == null || !isFinite(n)) return "—";
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

  const VCOLOR = { success: "#22c55e", loss: "#ef4444", salt: "#e5e7eb", potential: "#f59e0b", partial: "#84cc16", neutral: "#9ca3af" };
  const PLOT_LINE = "#d4ff3a"; // граница участка на кропах = акцент сайта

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
    if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => { delete imgCache[src]; rej(new Error("img " + src)); };
      im.src = src;
    });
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
    ctx.strokeStyle = PLOT_LINE; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
    ctx.strokeRect(r.cell.x * scale, r.cell.y * scale, r.cell.w * scale, r.cell.h * scale);
    canvas.classList.add("ready");
    return canvas;
  }

  // ---- график NDVI (SVG; узкий viewBox, чтобы подписи читались на телефоне)
  let chartUid = 0;
  function ndviChart(years, vals, ref) {
    const W = 360, H = 196, L = 34, R = 14, T = 22, B = 26;
    const gid = "sxg" + (++chartUid);
    const ok = v => v != null && isFinite(v);
    const all = vals.concat(ref).filter(ok);
    let lo = Math.min(...all), hi = Math.max(...all);
    const padv = Math.max((hi - lo) * 0.15, 0.01); lo = Math.max(lo - padv, -0.05); hi = hi + padv;
    const x = i => L + i * (W - L - R) / (years.length - 1);
    const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const path = arr => arr.map((v, i) => ok(v) ? (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1) : "").join(" ");
    let g = "";
    for (let k = 0; k <= 3; k++) {
      const v = lo + (hi - lo) * k / 3, yy = y(v).toFixed(1);
      g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="grid"/><text x="${L - 6}" y="${(+yy + 3.5).toFixed(1)}" class="ax" text-anchor="end">${v.toFixed(2)}</text>`;
    }
    years.forEach((yr, i) => { if (i % 3 === 0 || i === years.length - 1) g += `<text x="${x(i).toFixed(1)}" y="${H - 7}" class="ax" text-anchor="middle">${yr}</text>`; });
    const n = vals.length - 1;
    const area = path(vals) + ` L${x(n).toFixed(1)} ${H - B} L${x(0).toFixed(1)} ${H - B} Z`;
    const dots = vals.map((v, i) => ok(v) ? `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i === n ? 4.5 : 2.6}" class="dot${i === n ? " last" : ""}"><title>${years[i]}: ${v.toFixed(3)}</title></circle>` : "").join("");
    const lastLbl = ok(vals[n]) ? `<text x="${x(n).toFixed(1)}" y="${(y(vals[n]) - 10).toFixed(1)}" class="val" text-anchor="end">${vals[n].toFixed(2)}</text>` : "";
    return `<svg viewBox="0 0 ${W} ${H}" class="chart sx-chart" role="img" aria-label="NDVI ${years[0]}–${years[n]}">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PLOT_LINE}" stop-opacity=".28"/><stop offset="1" stop-color="${PLOT_LINE}" stop-opacity="0"/></linearGradient></defs>
      ${g}<path d="${area}" class="area" fill="url(#${gid})"/><path d="${path(ref)}" class="ref"/><path d="${path(vals)}" class="line" pathLength="1"/>${dots}${lastLbl}</svg>`;
  }

  const PARTS = [["gain", 2, "#22c55e"], ["loss", 3, "#ef4444"], ["stable", 4, "#15803d"], ["bare", 5, "#d6c496"], ["salt", 6, "#f5f5f0"], ["sparse", 7, "#a8966e"]];
  function structBar(c) {
    const tot = PARTS.reduce((s, p) => s + (c[p[0]] || 0), 0) || 1;
    const bar = PARTS.filter(p => c[p[0]] > 0).map(p => `<span style="flex:${c[p[0]]};background:${p[2]}" title="${esc(t("c" + p[1]))}: ${fmt(c[p[0]])} ${t("ha")}"></span>`).join("");
    const rows = PARTS.filter(p => c[p[0]] > 0).sort((a, b) => c[b[0]] - c[a[0]]).map(p => {
      const pc = 100 * c[p[0]] / tot;
      return `<li><i style="background:${p[2]}"></i><span class="pp-sl-n">${t("c" + p[1])}</span><span class="pp-sl-ha">${fmt(c[p[0]])} ${t("ha")}</span><b>${pc < 1 ? "&lt;1" : Math.round(pc)}%</b></li>`;
    }).join("");
    return `<div class="sbar">${bar}</div><ul class="slist">${rows}</ul>`;
  }

  const KNOB = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SPARK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.6 5.6 4.9 9.9 10.5 10.5-5.6.6-9.9 4.9-10.5 10.5C11.4 16.9 7.1 12.6 1.5 12 7.1 11.4 11.4 7.1 12 1.5z" fill="currentColor"/></svg>`;

  function passportHTML(D, c) {
    const y0 = D.years[0], y1 = D.years[D.years.length - 1];
    const lat = ((c.b[0][0] + c.b[1][0]) / 2).toFixed(4), lon = ((c.b[0][1] + c.b[1][1]) / 2).toFixed(4);
    const pot = c.pot == null || ["success", "loss"].includes(c.v) ? null : Math.round(c.pot * 100);
    const feat = (D.featured || []).find(f => f.id === c.id);
    const ftKey = "ft_" + c.id, ftitle = feat ? (t(ftKey) !== ftKey ? t(ftKey) : feat.title) : "";
    const vc = VCOLOR[c.v] || VCOLOR.neutral;
    let i = 0, sec = 0;
    const rv = () => `rv" style="--i:${i++}`;
    const h = (txt, extra) => `<h4 class="pp-h ${rv()}"><span class="pp-n">${String(++sec).padStart(2, "0")}</span><span>${txt}</span>${extra || ""}</h4>`;
    const idChars = c.id.split("").map((ch, k) => `<span style="--k:${k}">${esc(ch)}</span>`).join("");
    return `<article class="pp" data-id="${esc(c.id)}" style="--vc:${vc}">
      <header class="pp-head">
        <div class="pp-kicker ${rv()}"><i></i>${t("pass_title")}${feat ? " · NFC" : ""}</div>
        <h2 class="pp-id" aria-label="${esc(c.id)}">${idChars}</h2>
        ${ftitle ? `<div class="pp-ftitle ${rv()}">${esc(ftitle)}</div>` : ""}
        <div class="pp-verdict ${rv()}"><i></i>${t("v_" + c.v)}</div>
      </header>
      <dl class="pp-meta ${rv()}">
        <div><dt>${t("pass_area")}</dt><dd><b>${fmt(c.area)}</b> ${t("ha")}</dd></div>
        <div><dt>${t("pass_coords")}</dt><dd class="pp-coord">${lat}°&nbsp;N<br>${lon}°&nbsp;E</dd></div>
      </dl>
      ${h(`${t("pass_before")} / ${t("pass_after")}`, `<em>${y0} → ${y1}</em>`)}
      <div class="ba rv" style="--i:${i++};--pos:50%">
        <canvas class="ba-a" width="720" height="720"></canvas><canvas class="ba-b" width="720" height="720"></canvas>
        <span class="ba-tag ba-l">${y0}</span><span class="ba-tag ba-r">${y1}</span>
        <div class="ba-line"><span class="ba-knob">${KNOB}</span></div>
        <input class="ba-range" type="range" min="0" max="100" step="0.5" value="50" aria-label="${esc(t("drag"))}: ${y0} / ${y1}">
        <div class="ba-hint">${t("drag")}</div>
      </div>
      ${h(t("pass_ai"))}
      <figure class="pp-fig ${rv()}"><canvas class="pp-ai" width="720" height="720"></canvas><figcaption>${t("pass_ai_note")}</figcaption></figure>
      ${h(t("pass_struct"))}
      <div class="pp-struct ${rv()}">${structBar(c)}</div>
      ${h(t("pass_ndvi"))}
      <div class="pp-chart ${rv()}">
        <div class="pp-lg"><span class="this"><i></i>${t("pass_this")}</span><span class="avg"><i></i>${t("pass_avg")}</span></div>
        ${ndviChart(D.years, c.ndvi, D.ndvi_mean)}
        <p class="pp-note">${t("pass_ndvi_note")}</p>
      </div>
      ${pot != null ? `${h(t("pass_pot"))}<div class="pot ${rv()}"><b>${pot}<small>%</small></b><div class="pot-bar"><span style="--w:${pot}%"></span></div></div>` : ""}
      <section class="reco ${rv()}"><h4><span class="pp-spark">${SPARK}</span>${t("pass_reco")}</h4><p>${t("d_" + c.v, { y0 })}</p></section>
    </article>`;
  }

  const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  // Слайдер «до / после»: свои pointer-события (жест по вертикали остаётся прокруткой страницы)
  function wireSlider(ba, state) {
    const rng = ba.querySelector(".ba-range");
    const setPos = p => {
      p = Math.max(0, Math.min(100, p));
      ba.style.setProperty("--pos", p.toFixed(2) + "%");
      rng.value = p;
    };
    const used = () => {
      if (state.raf) { cancelAnimationFrame(state.raf); state.raf = 0; }
      ba.classList.add("ba--used");
    };
    const fromEvent = e => { const r = ba.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
    let drag = null;
    ba.addEventListener("pointerdown", e => {
      if (e.button > 0) return;
      drag = { id: e.pointerId, moved: false };
      if (e.pointerType === "mouse") { e.preventDefault(); try { ba.setPointerCapture(e.pointerId); } catch (_) {} used(); setPos(fromEvent(e)); }
    });
    ba.addEventListener("pointermove", e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.moved) { drag.moved = true; used(); try { ba.setPointerCapture(e.pointerId); } catch (_) {} }
      setPos(fromEvent(e));
    });
    const end = e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (e.type === "pointerup" && !drag.moved) { used(); setPos(fromEvent(e)); } // тап — прыжок
      drag = null;
    };
    ba.addEventListener("pointerup", end);
    ba.addEventListener("pointercancel", () => { drag = null; });
    rng.addEventListener("input", () => { used(); setPos(+rng.value); });
    return setPos;
  }

  // Короткая подсказка-«покачивание» шторки, когда слайдер впервые попал в кадр
  function nudge(ba, setPos, state) {
    if (reduceMotion() || ba.classList.contains("ba--used")) return;
    const run = () => {
      const t0 = performance.now(), dur = 1800;
      const step = now => {
        if (ba.classList.contains("ba--used")) return;
        const k = Math.min(1, (now - t0) / dur);
        setPos(50 + Math.sin(k * Math.PI * 2) * 14 * (1 - k * 0.35) * (k < 1 ? 1 : 0));
        state.raf = k < 1 ? requestAnimationFrame(step) : 0;
      };
      state.raf = requestAnimationFrame(step);
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => {
        if (es.some(x => x.isIntersecting)) { io.disconnect(); state.io = null; state.timer = setTimeout(run, 350); }
      }, { threshold: 0.6 });
      io.observe(ba); state.io = io;
    } else state.timer = setTimeout(run, 900);
  }

  function mountPassport(root, D, c) {
    // убрать хвосты прошлого монтирования (наблюдатель, анимация)
    const prev = root.__sxPP;
    if (prev) { if (prev.io) prev.io.disconnect(); if (prev.rio) prev.rio.disconnect(); if (prev.raf) cancelAnimationFrame(prev.raf); clearTimeout(prev.timer); clearTimeout(prev.safe); }
    const same = root.dataset.ppId === c.id; // повторный рендер того же участка (смена языка) — без входной анимации
    const state = root.__sxPP = { io: null, rio: null, raf: 0, timer: 0 };
    root.dataset.ppId = c.id;
    root.innerHTML = passportHTML(D, c);
    const pp = root.querySelector(".pp");
    if (same || reduceMotion()) pp.classList.add("pp--static");
    else if ("IntersectionObserver" in window) {
      // блоки проявляются, когда доходят до экрана; то, что видно сразу, — лесенкой
      pp.classList.add("pp--io");
      const rio = new IntersectionObserver(es => {
        let n = 0;
        es.forEach(e => {
          if (!e.isIntersecting) return;
          e.target.style.transitionDelay = (n++ * 70) + "ms";
          e.target.classList.add("in");
          rio.unobserve(e.target);
        });
      }, { rootMargin: "0px 0px -6% 0px" });
      pp.querySelectorAll(".rv").forEach(el => rio.observe(el));
      state.rio = rio;
      // страховка: что уже на экране, не должно остаться невидимым
      state.safe = setTimeout(() => {
        pp.querySelectorAll(".rv:not(.in)").forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add("in"); });
      }, 2500);
    }

    const y0 = D.years[0], y1 = D.years[D.years.length - 1];
    const ba = root.querySelector(".ba"), a = ba.querySelector(".ba-a"), b = ba.querySelector(".ba-b");
    const setPos = wireSlider(ba, state);
    const fail = e => { if (window.console) console.warn("SEKSEUIL passport:", e && e.message); };
    Promise.all([drawCrop(a, D, c, [`data/rgb_${y0}.jpg`]), drawCrop(b, D, c, [`data/rgb_${y1}.jpg`])])
      .then(() => {
        if (state !== root.__sxPP) return;
        ba.style.aspectRatio = a.width + " / " + a.height; // высота по пропорции кропа, без resize-слушателя
        ba.classList.add("ready");
        if (!same) nudge(ba, setPos, state);
      }).catch(fail);
    const ai = root.querySelector(".pp-ai");
    drawCrop(ai, D, c, [`data/rgb_${y1}.jpg`, "data/classes.png"])
      .then(() => { ai.style.aspectRatio = ai.width + " / " + ai.height; }).catch(fail);
    return pp;
  }

  // добавить строки перевода из других модулей: SX.addI18n({ ru: {...}, kk: {...} })
  function addI18n(d) { for (const l in d) I18N[l] = Object.assign(I18N[l] || {}, d[l]); }
  window.SX = { t, setLang, addI18n, get lang() { return lang; }, fmt, mountPassport, ndviChart, VCOLOR, loadImg };
})();
