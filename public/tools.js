/* Jarvis v2 — görevler, notlar, hatırlatmalar, pomodoro, hesap makinesi, çevirici, hava durumu */
(function () {
  "use strict";
  const J = window.J;
  const { $, save, uid } = J;

  /* ================= GÖREVLER ================= */
  J.renderTodos = function () {
    const list = $("#todoList");
    if (!list) return;
    const open = J.todos.filter((t) => !t.done).length;
    $("#todoCount").textContent = J.todos.length ? open + " açık / " + J.todos.length + " görev" : "";
    const badge = $("#todoBadge");
    badge.hidden = !open;
    badge.textContent = open > 99 ? "99+" : String(open);

    list.textContent = "";
    if (!J.todos.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = "Henüz görev yok. Yukarıdan ekle ya da sohbete “ekle süt al” yaz.";
      list.appendChild(li);
      return;
    }
    for (const t of J.todos) {
      const li = document.createElement("li");
      li.className = "item" + (t.done ? " done" : "");
      li.dataset.id = t.id;

      const label = document.createElement("label");
      label.className = "check";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!t.done;
      cb.setAttribute("aria-label", "Tamamlandı işaretle: " + t.text);
      const box = document.createElement("span");
      box.className = "box";
      label.append(cb, box);

      const span = document.createElement("span");
      span.className = "item-text";
      span.textContent = t.text;

      const del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.dataset.act = "del";
      del.title = "Sil";
      del.setAttribute("aria-label", "Görevi sil: " + t.text);
      del.textContent = "×";

      li.append(label, span, del);
      list.appendChild(li);
    }
  };

  J.addTodo = function (text) {
    const clean = String(text || "").trim();
    if (!clean) return null;
    if (J.todos.some((t) => t.text.toLocaleLowerCase("tr-TR") === clean.toLocaleLowerCase("tr-TR"))) return null;
    const t = { id: uid(), text: clean, done: false, at: Date.now() };
    J.todos.push(t);
    save(J.LS.todos, J.todos);
    J.renderTodos();
    return t;
  };

  J.todoSummary = function () {
    if (!J.todos.length) return "Yapılacaklar listen şu an boş. “ekle süt al” diyerek yeni görev ekleyebilirsin.";
    const open = J.todos.filter((t) => !t.done).length;
    const lines = J.todos.map((t, i) => i + 1 + ". " + (t.done ? "✓" : "○") + " " + t.text);
    return "Yapılacaklar (" + open + " açık / " + J.todos.length + " görev):\n" + lines.join("\n");
  };

  /* ================= NOTLAR ================= */
  J.renderNotes = function () {
    const list = $("#noteList");
    if (!list) return;
    $("#noteCount").textContent = J.notes.length ? J.notes.length + " not" : "";
    const badge = $("#noteBadge");
    badge.hidden = !J.notes.length;
    badge.textContent = J.notes.length > 99 ? "99+" : String(J.notes.length);

    list.textContent = "";
    if (!J.notes.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = "Henüz not yok. Yukarıdan ekle ya da sohbete “not al …” yaz. Çevrimdışıyken de kaydedilir.";
      list.appendChild(li);
      return;
    }
    const sorted = J.notes.slice().sort((a, b) => b.at - a.at);
    for (const n of sorted) {
      const li = document.createElement("li");
      li.className = "item";
      li.dataset.id = n.id;

      const main = document.createElement("div");
      main.className = "rem-main";
      const txt = document.createElement("span");
      txt.className = "item-text note-text";
      txt.textContent = n.text;
      const meta = document.createElement("span");
      meta.className = "note-meta";
      meta.textContent = J.fmtFull(n.at);
      main.append(txt, meta);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.dataset.act = "del";
      del.title = "Sil";
      del.setAttribute("aria-label", "Notu sil");
      del.textContent = "×";

      li.append(main, del);
      list.appendChild(li);
    }
  };

  J.addNote = function (text) {
    const clean = String(text || "").trim();
    if (!clean) return null;
    const n = { id: uid(), text: clean, at: Date.now() };
    J.notes.push(n);
    save(J.LS.notes, J.notes);
    J.renderNotes();
    return n;
  };

  J.notesSummary = function () {
    if (!J.notes.length) return "Not listen boş. “not al …” diyerek hızlı not ekleyebilirsin.";
    const sorted = J.notes.slice().sort((a, b) => b.at - a.at);
    const lines = sorted.slice(0, 10).map((n, i) => i + 1 + ". " + n.text + "  (" + J.fmtDay(n.at) + " " + J.fmtTime(n.at) + ")");
    return "Notların (" + J.notes.length + "):\n" + lines.join("\n") + (J.notes.length > 10 ? "\n… ve " + (J.notes.length - 10) + " not daha." : "");
  };

  /* ================= HATIRLATMALAR ================= */
  J.renderReminders = function () {
    const list = $("#remList");
    if (!list) return;
    const now = Date.now();
    const active = J.reminders.filter((r) => !r.done).length;
    const badge = $("#remBadge");
    badge.hidden = !active;
    badge.textContent = active > 99 ? "99+" : String(active);

    list.textContent = "";
    if (!J.reminders.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = "Henüz hatırlatma yok. Tarih ve saat seçip ekle ya da sohbete “hatırlat yarın 09:00 toplantı” yaz.";
      list.appendChild(li);
      return;
    }
    const sorted = J.reminders.slice().sort((a, b) => a.at - b.at);
    for (const r of sorted) {
      const li = document.createElement("li");
      const overdue = !r.done && r.at <= now;
      li.className = "item" + (r.done ? " rem-done" : "") + (overdue ? " rem-overdue" : "");
      li.dataset.id = r.id;

      const main = document.createElement("div");
      main.className = "rem-main";
      const when = document.createElement("span");
      when.className = "rem-when";
      when.textContent = J.fmtFull(r.at);
      const txt = document.createElement("span");
      txt.className = "item-text";
      txt.textContent = r.text;
      const status = document.createElement("span");
      status.className = "rem-time";
      status.textContent = r.done ? "Bildirildi" + (r.notifiedAt ? " · " + J.fmtTime(r.notifiedAt) : "") : overdue ? "Zamanı geldi" : "Bekliyor";
      main.append(when, txt, status);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.dataset.act = "del";
      del.title = "Sil";
      del.setAttribute("aria-label", "Hatırlatmayı sil");
      del.textContent = "×";

      li.append(main, del);
      list.appendChild(li);
    }
  };

  J.addReminder = function (text, atMs) {
    const r = { id: uid(), text: String(text || "").trim() || "Hatırlatma", at: atMs, done: false };
    J.reminders.push(r);
    save(J.LS.reminders, J.reminders);
    J.renderReminders();
    return r;
  };

  J.remindersSummary = function () {
    const upcoming = J.reminders.filter((r) => !r.done).sort((a, b) => a.at - b.at);
    if (!upcoming.length) return "Bekleyen hatırlatman yok. “hatırlat 20:30 ilaç iç” gibi bir şey yazabilirsin.";
    const lines = upcoming.map((r, i) => i + 1 + ". " + J.fmtFull(r.at) + " — " + r.text);
    return "Bekleyen hatırlatmalar (" + upcoming.length + "):\n" + lines.join("\n");
  };

  /* ---------- Tarayıcı bildirimi ---------- */
  function notifyStatusText() {
    if (!("Notification" in window)) return "Tarayıcı bildirimi: bu tarayıcı desteklemiyor (sayfa içi bildirim çalışır).";
    if (Notification.permission === "granted") return "Tarayıcı bildirimi: açık ✓";
    if (Notification.permission === "denied") return "Tarayıcı bildirimi: tarayıcı ayarlarından engellenmiş.";
    return "Tarayıcı bildirimi: henüz izin verilmedi.";
  }

  function updateNotifyUI() {
    const el = $("#notifyStatus");
    if (el) el.textContent = notifyStatusText();
    const btn = $("#notifyBtn");
    if (btn) btn.hidden = !("Notification" in window) || Notification.permission === "granted";
  }

  J.ensureNotifyPermission = function () {
    try {
      if (!("Notification" in window)) return;
      if (Notification.permission === "default") {
        const p = Notification.requestPermission();
        if (p && typeof p.then === "function") p.then(updateNotifyUI).catch(() => {});
      }
      updateNotifyUI();
    } catch { /* yok say */ }
  };

  function browserNotify(title, body, tag) {
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        const n = new Notification(title, { body: body, tag: tag || "jarvis" });
        n.onclick = () => {
          try { window.focus(); } catch { /* yok */ }
          n.close();
        };
      }
    } catch { /* bildirim açılamadı */ }
  }

  function fireReminder(r) {
    J.toast("⏰ Hatırlatma: " + r.text, "reminder", 15000);
    if (J.addMsg) J.addMsg("assistant", "⏰ Hatırlatma: " + r.text + "\n(" + J.fmtFull(r.at) + ")");
    if (J.speak) J.speak("Hatırlatma: " + r.text, true);
    browserNotify("Jarvis hatırlatması", r.text, r.id);
  }

  function checkReminders() {
    const now = Date.now();
    let changed = false;
    for (const r of J.reminders) {
      if (!r.done && r.at <= now) {
        r.done = true;
        r.notifiedAt = now;
        changed = true;
        fireReminder(r);
      }
    }
    if (changed) {
      save(J.LS.reminders, J.reminders);
      J.renderReminders();
    }
  }

  /* ================= POMODORO ================= */
  const FOCUS = 25 * 60;
  const BREAK = 5 * 60;
  const pomo = { mode: "focus", remaining: FOCUS, running: false, endAt: 0 };

  function pomoRender() {
    const timeEl = $("#pomoTime");
    if (!timeEl) return;
    const m = Math.floor(pomo.remaining / 60);
    const s = pomo.remaining % 60;
    timeEl.textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    timeEl.classList.toggle("break", pomo.mode === "break");
    const modeEl = $("#pomoMode");
    if (modeEl) {
      modeEl.textContent =
        (pomo.mode === "focus" ? "Odak · 25 dakika" : "Mola · 5 dakika") +
        (pomo.running ? " · çalışıyor" : pomo.remaining < (pomo.mode === "focus" ? FOCUS : BREAK) ? " · duraklatıldı" : " · hazır");
    }
    const start = $("#pomoStart");
    if (start) start.textContent = pomo.running ? "Duraklat" : "Başlat";
    const title = document.title;
    document.title = pomo.running
      ? timeEl.textContent + " · " + (pomo.mode === "focus" ? "Odak" : "Mola") + " — Jarvis"
      : "Jarvis — Kişisel Asistan";
    void title;
  }

  function pomoSwitchMode() {
    pomo.running = false;
    pomo.mode = pomo.mode === "focus" ? "break" : "focus";
    pomo.remaining = pomo.mode === "focus" ? FOCUS : BREAK;
  }

  function pomoFinish() {
    const wasFocus = pomo.mode === "focus";
    const msg = wasFocus ? "Odak süresi bitti! 5 dakikalık mola zamanı." : "Mola bitti! Yeni bir odak turuna hazır ol.";
    pomoSwitchMode();
    pomoRender();
    J.toast("🍅 " + msg, "reminder", 9000);
    if (J.speak) J.speak(msg, true);
    browserNotify("Jarvis Pomodoro", msg, "pomodoro");
  }

  function pomoTick() {
    if (!pomo.running) return;
    const left = Math.max(0, Math.round((pomo.endAt - Date.now()) / 1000));
    pomo.remaining = left;
    if (left <= 0) {
      pomoFinish();
      return;
    }
    pomoRender();
  }

  const pomoApi = {
    start() {
      if (pomo.running) return;
      if (pomo.remaining <= 0) pomo.remaining = pomo.mode === "focus" ? FOCUS : BREAK;
      pomo.running = true;
      pomo.endAt = Date.now() + pomo.remaining * 1000;
      pomoRender();
    },
    pause() {
      if (!pomo.running) return;
      pomo.remaining = Math.max(0, Math.round((pomo.endAt - Date.now()) / 1000));
      pomo.running = false;
      pomoRender();
    },
    reset() {
      pomo.running = false;
      pomo.remaining = pomo.mode === "focus" ? FOCUS : BREAK;
      pomoRender();
    },
    skip() {
      pomoSwitchMode();
      pomoRender();
    },
    status() {
      const m = Math.floor(pomo.remaining / 60);
      const s = String(pomo.remaining % 60).padStart(2, "0");
      return (
        (pomo.mode === "focus" ? "Odak" : "Mola") +
        (pomo.running ? " çalışıyor" : " bekliyor") +
        ": " + m + ":" + s
      );
    },
  };
  J.pomo = pomoApi;

  /* ================= HESAP MAKİNESİ ================= */
  function calcEval(input) {
    let expr = String(input || "").trim().toLocaleLowerCase("tr-TR");
    if (!expr) return { error: "Bir ifade yaz, ör. 18*7+4." };
    expr = expr
      .replace(/,/g, ".")
      .replace(/[x×]/g, "*")
      .replace(/÷/g, "/")
      .replace(/\^\^|\^/g, "**");
    // "yüzde 20" → 0.2 ; "%" işareti /100
    expr = expr.replace(/(\d+(?:\.\d+)?)\s*%/g, "($1/100)");
    if (!/^[0-9+\-*/().%\s**]+$/.test(expr) || !/[0-9]/.test(expr)) {
      return { error: "Sadece sayı ve + - * / ( ) kullan. Örnek: (18*7+4)/2" };
    }
    if (/\*\*\s*[0-9]{4,}/.test(expr)) return { error: "Bu üs çok büyük. Daha küçük bir sayı dene." };
    try {
      // eslint-disable-next-line no-new-func
      const val = Function('"use strict"; return (' + expr + ")")();
      if (typeof val !== "number" || !isFinite(val)) return { error: "Sonuç hesaplanamadı. İfadeyi kontrol et." };
      const out = Math.abs(val) >= 1e12 || (Math.abs(val) < 1e-6 && val !== 0) ? val.toExponential(6) : Number(val.toPrecision(12)).toLocaleString("tr-TR", { maximumFractionDigits: 10 });
      return { value: out };
    } catch {
      return { error: "İfadeyi anlayamadım. Örnek: (18*7+4)/2" };
    }
  }
  J.calcEval = calcEval;

  /* ================= BİRİM ÇEVİRİCİ ================= */
  const UNITS = {
    len: { label: "Uzunluk", units: { m: ["metre", 1], km: ["kilometre", 1000], cm: ["santimetre", 0.01], mm: ["milimetre", 0.001], mil: ["mil", 1609.344], in: ["inç", 0.0254] } },
    mass: { label: "Ağırlık", units: { kg: ["kilogram", 1], g: ["gram", 0.001], mg: ["miligram", 0.000001], lb: ["pound", 0.45359237], ton: ["ton", 1000] } },
    temp: { label: "Sıcaklık", units: { C: ["°C", 1], F: ["°F", 1], K: ["Kelvin", 1] } },
    data: { label: "Veri", units: { B: ["bayt", 1], KB: ["KB", 1024], MB: ["MB", 1024 * 1024], GB: ["GB", 1024 ** 3], TB: ["TB", 1024 ** 4] } },
    speed: { label: "Hız", units: { "km/sa": ["km/sa", 1 / 3.6], "m/s": ["m/s", 1], "mil/sa": ["mil/sa", 0.44704], knot: ["knot", 0.514444] } },
  };

  function convert(cat, from, to, val) {
    if (!UNITS[cat] || !UNITS[cat].units[from] || !UNITS[cat].units[to]) return null;
    if (cat === "temp") {
      let c;
      if (from === "C") c = val;
      else if (from === "F") c = (val - 32) * (5 / 9);
      else c = val - 273.15;
      if (to === "C") return c;
      if (to === "F") return c * (9 / 5) + 32;
      return c + 273.15;
    }
    return (val * UNITS[cat].units[from][1]) / UNITS[cat].units[to][1];
  }

  function fmtNum(v) {
    if (!isFinite(v)) return "—";
    const abs = Math.abs(v);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-6)) return v.toExponential(5).replace(".", ",");
    return Number(v.toPrecision(9)).toLocaleString("tr-TR", { maximumFractionDigits: 6 });
  }

  function fillConvUnits() {
    const catEl = $("#convCat");
    const fromEl = $("#convFrom");
    const toEl = $("#convTo");
    if (!catEl || !fromEl || !toEl) return;
    const def = UNITS[catEl.value];
    fromEl.textContent = "";
    toEl.textContent = "";
    for (const key of Object.keys(def.units)) {
      const o1 = document.createElement("option");
      o1.value = key;
      o1.textContent = def.units[key][0];
      fromEl.appendChild(o1);
      const o2 = o1.cloneNode(true);
      toEl.appendChild(o2);
    }
    const keys = Object.keys(def.units);
    fromEl.value = keys[0];
    toEl.value = keys[1] || keys[0];
    convRender();
  }

  function convRender() {
    const catEl = $("#convCat");
    const fromEl = $("#convFrom");
    const toEl = $("#convTo");
    const valEl = $("#convVal");
    const out = $("#convResult");
    if (!catEl || !out) return;
    const raw = (valEl.value || "").trim().replace(",", ".");
    if (raw === "" || isNaN(Number(raw)) && catEl.value !== "temp") {
      out.textContent = "Bir sayı gir.";
      return;
    }
    const val = Number(raw);
    if (!isFinite(val)) {
      out.textContent = "Geçerli bir sayı gir.";
      return;
    }
    const res = convert(catEl.value, fromEl.value, toEl.value, val);
    if (res === null || isNaN(res)) {
      out.textContent = "Bu çeviri yapılamadı.";
      return;
    }
    const def = UNITS[catEl.value];
    out.textContent = fmtNum(val) + " " + def.units[fromEl.value][0] + " = " + fmtNum(res) + " " + def.units[toEl.value][0];
  }

  /* ================= HAVA DURUMU ================= */
  const WMO = [
    [[0], "Açık"], [[1], "Az bulutlu"], [[2], "Parçalı bulutlu"], [[3], "Kapalı"],
    [[45, 48], "Sisli"], [[51, 53, 55, 56, 57], "Çisenti"], [[61, 63, 65, 66, 67], "Yağmurlu"],
    [[71, 73, 75, 77], "Karlı"], [[80, 81, 82], "Sağanak yağış"], [[85, 86], "Kar sağanağı"],
    [[95, 96, 99], "Gök gürültülü fırtına"],
  ];
  function wmoDesc(code) {
    for (const [codes, label] of WMO) if (codes.includes(code)) return label;
    return "Bilinmeyen hava";
  }
  const weatherCache = {};

  async function fetchWeather(city) {
    const key = String(city || "").trim().slice(0, 60) || "Çorlu";
    const cached = weatherCache[key];
    if (cached && Date.now() - cached.t < 10 * 60 * 1000) return cached.data;
    if (!navigator.onLine) throw new Error("offline");

    const gCtrl = new AbortController();
    const gTimer = setTimeout(() => gCtrl.abort(), 9000);
    const gRes = await fetch(
      "https://geocoding-api.open-meteo.com/v1/search?count=1&language=tr&format=json&name=" + encodeURIComponent(key),
      { signal: gCtrl.signal }
    ).finally(() => clearTimeout(gTimer));
    if (!gRes.ok) throw new Error("geocode");
    const gData = await gRes.json();
    const place = gData && gData.results && gData.results[0];
    if (!place) throw new Error("notfound");

    const fCtrl = new AbortController();
    const fTimer = setTimeout(() => fCtrl.abort(), 9000);
    const url =
      "https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude + "&longitude=" + place.longitude +
      "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3";
    const fRes = await fetch(url, { signal: fCtrl.signal }).finally(() => clearTimeout(fTimer));
    if (!fRes.ok) throw new Error("forecast");
    const f = await fRes.json();
    if (!f || !f.current) throw new Error("empty");
    const days = [];
    const daily = f.daily || {};
    for (let i = 0; i < (daily.time || []).length; i++) {
      days.push({
        label: i === 0 ? "Bugün" : i === 1 ? "Yarın" : new Date(daily.time[i] + "T12:00:00").toLocaleDateString("tr-TR", { weekday: "short" }),
        min: Math.round(daily.temperature_2m_min[i]),
        max: Math.round(daily.temperature_2m_max[i]),
        desc: wmoDesc(daily.weather_code[i]),
      });
    }
    const data = {
      place: place.name + (place.admin1 && place.admin1 !== place.name ? ", " + place.admin1 : ""),
      temp: Math.round(f.current.temperature_2m),
      feels: Math.round(f.current.apparent_temperature),
      humidity: f.current.relative_humidity_2m,
      wind: Math.round(f.current.wind_speed_10m),
      desc: wmoDesc(f.current.weather_code),
      days: days,
    };
    weatherCache[key] = { t: Date.now(), data: data };
    return data;
  }

  function weatherErrorText(err) {
    const m = err && err.message;
    if (m === "offline") return "Çevrimdışısın; hava durumu için internet gerekli.";
    if (m === "notfound") return "Bu şehir adını bulamadım. Farklı yazmayı dene, ör. “Çorlu” ya da “İstanbul”.";
    return "Hava durumu şu an alınamadı. İnternet bağlantını kontrol et ya da biraz sonra tekrar dene.";
  }

  async function loadWeather(city) {
    const box = $("#weatherBox");
    if (!box) return;
    const q = String(city || J.city || "Çorlu").trim() || "Çorlu";
    box.textContent = "Hava durumu yükleniyor… (" + q + ")";
    try {
      const d = await fetchWeather(q);
      box.textContent = "";
      const now = document.createElement("div");
      now.className = "weather-now";
      const temp = document.createElement("span");
      temp.className = "weather-temp";
      temp.textContent = d.temp + "°C";
      const place = document.createElement("strong");
      place.textContent = d.place;
      now.append(temp, place);
      const desc = document.createElement("div");
      desc.textContent = d.desc + " · Hissedilen " + d.feels + "°C · Nem %" + d.humidity + " · Rüzgâr " + d.wind + " km/sa";
      box.append(now, desc);
      if (d.days.length) {
        const grid = document.createElement("div");
        grid.className = "weather-days";
        for (const day of d.days) {
          const el = document.createElement("div");
          el.className = "weather-day";
          const b = document.createElement("strong");
          b.textContent = day.label;
          const t = document.createElement("div");
          t.textContent = day.min + "° / " + day.max + "°";
          const s = document.createElement("div");
          s.className = "sub";
          s.textContent = day.desc;
          el.append(b, t, s);
          grid.appendChild(el);
        }
        box.appendChild(grid);
      }
    } catch (err) {
      box.textContent = weatherErrorText(err);
    }
  }

  /* ================= EK KOMUTLAR (sohbet) ================= */
  J.extraCommands.push(async function (t, low) {
    // Hesap makinesi
    let m = low.match(/^(?:hesapla|hesap|kaç eder|kaç yapar)[:\s]+(.+?)(?:\s+kaç(?:tır|eder)?)?[\s?.!]*$/);
    if (!m) m = low.match(/^(.+?)\s+kaç eder[\s?.!]*$/);
    if (m) {
      const expr = t.slice(t.length - m[1].length).replace(/\s+kaç(?:tır|eder)?[\s?.!]*$/i, "").trim();
      const r = calcEval(expr);
      if (r.error) return { text: r.error };
      J.switchTab("tools");
      return { text: expr + " = " + r.value };
    }

    // Hava durumu
    m = low.match(/^(?:hava durumu|hava nasıl|hava|hava tahmini)(?:[:\s]+(.+?))?[\s?.!]*$/);
    if (m) {
      const city = m[1] ? t.slice(t.length - m[1].length).replace(/[\s?.!]+$/, "").trim() : J.city || "Çorlu";
      try {
        const d = await fetchWeather(city);
        const dayLine = d.days.slice(0, 2).map((x) => x.label + " " + x.min + "°/" + x.max + "° " + x.desc).join(" · ");
        return { text: d.place + ": " + d.desc + ", " + d.temp + "°C (hissedilen " + d.feels + "°C). Nem %" + d.humidity + ", rüzgâr " + d.wind + " km/sa." + (dayLine ? "\n" + dayLine : "") };
      } catch (err) {
        return { text: weatherErrorText(err) };
      }
    }

    // Pomodoro
    if (/^(pomodoro|odak)(?:\s|$)/.test(low)) {
      const start = /başlat|başla|çalış|aç/.test(low);
      const stop = /durdur|dur|duraklat|kapat|mola/.test(low);
      const reset = /sıfırla/.test(low);
      const skip = /atla|geç/.test(low);
      if (start && !stop) {
        pomoApi.start();
        return { text: "Pomodoro başladı. " + pomoApi.status() + ". Süre bitince haber vereceğim." };
      }
      if (reset) {
        pomoApi.reset();
        return { text: "Pomodoro sıfırlandı. " + pomoApi.status() + "." };
      }
      if (skip) {
        pomoApi.skip();
        return { text: "Pomodoro geçildi. " + pomoApi.status() + "." };
      }
      if (stop) {
        pomoApi.pause();
        return { text: "Pomodoro duraklatıldı. " + pomoApi.status() + "." };
      }
      return { text: "Pomodoro: " + pomoApi.status() + ". “pomodoro başlat”, “pomodoro durdur” ya da “pomodoro sıfırla” diyebilirsin." };
    }

    return null;
  });

  /* ================= BAĞLAMA ================= */
  function bind() {
    // Görevler
    const todoForm = $("#todoForm");
    if (todoForm) {
      todoForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = $("#todoInput");
        const text = input.value.trim();
        if (!text) return;
        const t = J.addTodo(text);
        if (!t) {
          J.toast("Bu görev listede zaten var.");
          return;
        }
        input.value = "";
        input.focus();
      });
    }
    const todoList = $("#todoList");
    if (todoList) {
      todoList.addEventListener("change", (e) => {
        const cb = e.target.closest('input[type="checkbox"]');
        if (!cb) return;
        const li = cb.closest(".item");
        const t = J.todos.find((x) => x.id === li.dataset.id);
        if (!t) return;
        t.done = cb.checked;
        save(J.LS.todos, J.todos);
        J.renderTodos();
      });
      todoList.addEventListener("click", (e) => {
        const btn = e.target.closest('button[data-act="del"]');
        if (!btn) return;
        const li = btn.closest(".item");
        J.todos = J.todos.filter((x) => x.id !== li.dataset.id);
        save(J.LS.todos, J.todos);
        J.renderTodos();
      });
    }

    // Notlar
    const noteForm = $("#noteForm");
    if (noteForm) {
      noteForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = $("#noteInput");
        const text = input.value.trim();
        if (!text) return;
        J.addNote(text);
        input.value = "";
        input.focus();
        J.toast("Not kaydedildi.", "", 1600);
      });
    }
    const noteList = $("#noteList");
    if (noteList) {
      noteList.addEventListener("click", (e) => {
        const btn = e.target.closest('button[data-act="del"]');
        if (!btn) return;
        const li = btn.closest(".item");
        J.notes = J.notes.filter((x) => x.id !== li.dataset.id);
        save(J.LS.notes, J.notes);
        J.renderNotes();
      });
    }

    // Hatırlatmalar
    const remForm = $("#remForm");
    if (remForm) {
      remForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const textEl = $("#remText");
        const whenEl = $("#remWhen");
        const text = textEl.value.trim();
        const whenVal = whenEl.value;
        if (!whenVal) {
          J.toast("Bir tarih ve saat seç.");
          whenEl.focus();
          return;
        }
        const at = new Date(whenVal).getTime();
        if (isNaN(at)) {
          J.toast("Tarih ya da saat geçersiz.");
          return;
        }
        if (at <= Date.now()) {
          J.toast("Geçmiş bir zaman seçtin. İleri bir zaman seç.");
          return;
        }
        const r = J.addReminder(text, at);
        textEl.value = "";
        whenEl.value = "";
        J.ensureNotifyPermission();
        J.switchTab("reminders");
        J.toast("Hatırlatma eklendi: " + J.fmtFull(r.at), "", 2800);
      });
    }
    const remList = $("#remList");
    if (remList) {
      remList.addEventListener("click", (e) => {
        const btn = e.target.closest('button[data-act="del"]');
        if (!btn) return;
        const li = btn.closest(".item");
        J.reminders = J.reminders.filter((x) => x.id !== li.dataset.id);
        save(J.LS.reminders, J.reminders);
        J.renderReminders();
      });
    }
    const notifyBtn = $("#notifyBtn");
    if (notifyBtn) {
      notifyBtn.addEventListener("click", () => {
        if (!("Notification" in window)) {
          J.toast("Bu tarayıcı bildirimleri desteklemiyor.");
          return;
        }
        try {
          const p = Notification.requestPermission();
          if (p && typeof p.then === "function") {
            p.then(() => {
              updateNotifyUI();
              J.toast(Notification.permission === "granted" ? "Tarayıcı bildirimleri açıldı." : "Bildirim izni verilmedi.");
            });
          }
        } catch {
          updateNotifyUI();
        }
      });
    }

    // Pomodoro
    const pStart = $("#pomoStart");
    if (pStart) pStart.addEventListener("click", () => (pomo.running ? pomoApi.pause() : pomoApi.start()));
    const pReset = $("#pomoReset");
    if (pReset) pReset.addEventListener("click", () => pomoApi.reset());
    const pSkip = $("#pomoSkip");
    if (pSkip) pSkip.addEventListener("click", () => pomoApi.skip());
    setInterval(pomoTick, 500);
    pomoRender();

    // Hesap makinesi
    const calcForm = $("#calcForm");
    if (calcForm) {
      calcForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const r = calcEval($("#calcInput").value);
        $("#calcResult").textContent = r.error ? r.error : "= " + r.value;
      });
    }

    // Çevirici
    const convCat = $("#convCat");
    if (convCat) {
      convCat.addEventListener("change", fillConvUnits);
      for (const id of ["#convFrom", "#convTo", "#convVal"]) {
        const el = $(id);
        if (el) el.addEventListener("input", convRender);
        if (el && el.tagName === "SELECT") el.addEventListener("change", convRender);
      }
      const swap = $("#convSwap");
      if (swap) {
        swap.addEventListener("click", () => {
          const a = $("#convFrom").value;
          $("#convFrom").value = $("#convTo").value;
          $("#convTo").value = a;
          convRender();
        });
      }
      fillConvUnits();
    }

    // Hava durumu
    const cityInput = $("#weatherCity");
    if (cityInput) cityInput.value = J.city || "Çorlu";
    const wForm = $("#weatherForm");
    if (wForm) {
      wForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const c = (cityInput.value || "").trim() || "Çorlu";
        J.city = c;
        save(J.LS.city, c);
        loadWeather(c);
      });
    }
    J.onTabShow("football", () => {
      const box = $("#weatherBox");
      if (box && !box.dataset.loaded) {
        box.dataset.loaded = "1";
        loadWeather(J.city || "Çorlu");
      }
    });
  }

  J.initTools = function () {
    bind();
    J.renderTodos();
    J.renderNotes();
    J.renderReminders();
    updateNotifyUI();
    setTimeout(checkReminders, 600);
    setInterval(checkReminders, 5000);
  };

  J.loadWeather = loadWeather;
  J.fetchWeather = fetchWeather;
})();
