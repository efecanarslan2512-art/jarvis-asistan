/* Jarvis v2 — çekirdek: yardımcılar, durum, tema, PWA, sekmeler, ayarlar, yedek, genel arama, kısayollar */
(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const LS = {
    todos: "jarvis.todos.v1",
    notes: "jarvis.notes.v1",
    reminders: "jarvis.reminders.v1",
    chatOld: "jarvis.chat.v1",
    chats: "jarvis.chats.v2",
    activeChat: "jarvis.activeChat.v2",
    settings: "jarvis.settings.v1",
    tts: "jarvis.tts.v1",
    tab: "jarvis.tab.v1",
    theme: "jarvis.theme.v1",
    city: "jarvis.city.v1",
    install: "jarvis.installHint.v1",
  };

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const load = (k, def) => {
    try {
      const raw = localStorage.getItem(k);
      return raw == null ? def : JSON.parse(raw);
    } catch {
      return def;
    }
  };
  const save = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  };

  const fmtTime = (ts) => new Date(ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const fmtDay = (ts) => new Date(ts).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
  const fmtFull = (ts) =>
    new Date(ts).toLocaleString("tr-TR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const todayStr = (d) => {
    const dt = d || new Date();
    return dt.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  };

  /* ---------- Durum ---------- */
  const J = {
    $, $$, LS, uid, load, save, fmtTime, fmtDay, fmtFull, todayStr,
    todos: [],
    notes: [],
    reminders: [],
    chats: [],
    activeChatId: null,
    settings: {},
    ttsOn: true,
    activeTab: "overview",
    hooks: {},
  };
  window.J = J;
  J.DEFAULT_AI_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";
  // IDs returned by NVIDIA's live OpenAI-compatible /v1/models catalog (2026-12-25).
  J.AI_MODELS = [
    "nvidia/nemotron-3.5-lightning-30b-a3b",
    "nvidia/nemotron-3.5-bolt-e4b",
    "nvidia/nemotron-3-ultra-550b-a55b",
  ];

  J.toast = function (text, kind, ms) {
    const box = $("#toasts");
    if (!box) return;
    const d = document.createElement("div");
    d.className = "toast" + (kind ? " " + kind : "");
    d.textContent = text;
    box.appendChild(d);
    setTimeout(() => {
      d.classList.add("out");
      setTimeout(() => d.remove(), 300);
    }, ms || 4500);
  };

  J.onTabShow = function (name, fn) {
    (J.hooks[name] = J.hooks[name] || []).push(fn);
  };

  /* ---------- Yükleme ---------- */
  function migrate() {
    let todos = load(LS.todos, []);
    let notes = load(LS.notes, []);
    let reminders = load(LS.reminders, []);
    J.todos = Array.isArray(todos) ? todos : [];
    J.notes = Array.isArray(notes) ? notes : [];
    J.reminders = Array.isArray(reminders) ? reminders : [];

    let chats = load(LS.chats, null);
    if (!Array.isArray(chats) || !chats.length) {
      const old = load(LS.chatOld, []);
      const msgs = Array.isArray(old) ? old : [];
      chats = [{ id: uid(), title: "İlk sohbet", at: Date.now(), msgs: msgs }];
      save(LS.chats, chats);
    }
    J.chats = chats.filter((c) => c && typeof c === "object").map((c) => ({
      id: c.id || uid(),
      title: String(c.title || "Sohbet"),
      at: Number(c.at) || Date.now(),
      msgs: Array.isArray(c.msgs) ? c.msgs : [],
    }));
    J.activeChatId = load(LS.activeChat, null);
    if (!J.chats.some((c) => c.id === J.activeChatId)) J.activeChatId = J.chats[0].id;

    J.settings = Object.assign(
      { apiKey: "", model: J.DEFAULT_AI_MODEL, retiredModels: [], pendingModelNotice: "", baseUrl: "https://integrate.api.nvidia.com/v1", googleClientId: "", githubUser: "", githubToken: "" },
      load(LS.settings, {})
    );
    J.settings.retiredModels = Array.isArray(J.settings.retiredModels) ? J.settings.retiredModels : [];
    const storedModel = String(J.settings.model || "").trim();
    if (!J.AI_MODELS.includes(storedModel)) {
      if (storedModel) J.settings.retiredModels = Array.from(new Set(J.settings.retiredModels.concat(storedModel)));
      const closest = storedModel && J.AI_MODELS
        .map((model) => ({ model, distance: modelDistance(storedModel.toLocaleLowerCase(), model.toLocaleLowerCase()) }))
        .sort((a, b) => a.distance - b.distance)[0];
      J.settings.model = J.DEFAULT_AI_MODEL;
      J.settings.pendingModelNotice = !storedModel ? ""
        : closest && closest.distance <= 12
          ? "Model adını düzelttim; " + closest.model + " ile devam ediyorum."
          : "Eski model kalkmış; " + J.DEFAULT_AI_MODEL + " ile devam ediyorum.";
      save(LS.settings, J.settings);
    }
    J.ttsOn = load(LS.tts, true) !== false;
    J.activeTab = load(LS.tab, "overview");
    J.city = load(LS.city, "Çorlu");
  }

  J.activeChat = function () {
    let c = J.chats.find((x) => x.id === J.activeChatId);
    if (!c) {
      c = J.chats[0];
      if (c) J.activeChatId = c.id;
    }
    return c;
  };

  J.saveChats = function () {
    save(LS.chats, J.chats);
    save(LS.activeChat, J.activeChatId);
  };

  /* ---------- Tema ---------- */
  const THEMES = ["gece", "terminal", "yilbasi"];
  const THEME_COLOR = { gece: "#07120e", terminal: "#040807", yilbasi: "#140a0d" };
  const THEME_LABEL = { gece: "Gece Maçı", terminal: "Terminal", yilbasi: "Yılbaşı" };

  J.resolveTheme = function (choice) {
    if (THEMES.includes(choice)) return choice;
    const now = new Date();
    if (now.getMonth() === 11) return "yilbasi";
    const h = now.getHours();
    return h >= 8 && h < 19 ? "terminal" : "gece";
  };

  J.applyTheme = function (choice) {
    const c = THEMES.includes(choice) ? choice : "auto";
    const real = J.resolveTheme(c);
    document.documentElement.setAttribute("data-theme", real);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_COLOR[real]);
    const sel = $("#themeSelect");
    if (sel) sel.value = c;
    save(LS.theme, c);
  };

  J.setTheme = function (choice) {
    J.applyTheme(choice);
  };

  J.themeLabel = (c) => (THEMES.includes(c) ? THEME_LABEL[c] : "Otomatik");

  /* ---------- Sekmeler ---------- */
  const TAB_NAMES = ["overview", "todos", "notes", "reminders", "gmail", "calendar", "github", "tools", "football", "settings"];

  J.switchTab = function (name) {
    if (!TAB_NAMES.includes(name)) name = "overview";
    J.activeTab = name;
    save(LS.tab, name);
    for (const b of $$(".tab")) {
      const on = b.dataset.tab === name;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      if (on && b.scrollIntoView) {
        try { b.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch { /* yok */ }
      }
    }
    for (const p of $$(".tabpane")) p.classList.toggle("active", p.id === "tab-" + name);
    const navMap = { todos: "todos", notes: "notes", gmail: "gmail", tools: "tools" };
    for (const n of $$(".bnav")) n.classList.toggle("active", n.dataset.nav === (navMap[name] || "chat"));
    for (const fn of J.hooks[name] || []) {
      try { fn(); } catch { /* yok */ }
    }
  };

  /* ---------- Açılış animasyonu ---------- */
  function runBoot() {
    const boot = $("#boot");
    if (!boot) return;
    let already = false;
    try { already = sessionStorage.getItem("jarvis.booted") === "1"; } catch { /* yok */ }
    if (already || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      boot.classList.add("hide");
      boot.setAttribute("aria-hidden", "true");
      return;
    }
    const line = $("#bootLine");
    const steps = [
      [0, "saha çizgileri çiziliyor…"],
      [260, "terminal bağlantısı kuruluyor…"],
      [520, "bellek yükleniyor…"],
      [800, "hazır."],
    ];
    for (const [t, text] of steps) {
      setTimeout(() => { if (line) line.textContent = text; }, t);
    }
    setTimeout(() => {
      boot.classList.add("hide");
      boot.setAttribute("aria-hidden", "true");
      try { sessionStorage.setItem("jarvis.booted", "1"); } catch { /* yok */ }
    }, 1050);
  }

  /* ---------- PWA: service worker + kurulum ipucu ---------- */
  function isStandalone() {
    return (
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true
    );
  }
  let deferredPrompt = null;

  function setupPWA() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          /* çevrimdışı önbellek açılamadı; site yine çalışır */
        });
      });
    }

    const hint = $("#installHint");
    const text = $("#installHintText");
    const btn = $("#installBtn");
    const dismiss = $("#installDismiss");
    if (!hint) return;

    const ua = navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const dismissed = load(LS.install, false) === true;

    function showHint() {
      if (isStandalone() || dismissed) {
        hint.hidden = true;
        return;
      }
      if (isIOS && text) {
        text.innerHTML =
          "Jarvis'i ana ekranına ekle: Safari'de <strong>Paylaş → Ana Ekrana Ekle</strong>'ye dokun. Tam ekran açılır, çevrimdışıyken de kabuk görünür.";
      } else if (text) {
        text.innerHTML =
          "Jarvis'i ana ekranına ekle: tarayıcı menüsünden <strong>Uygulamayı yükle</strong> ya da <strong>Ana ekrana ekle</strong>'yi seç. Tam ekran açılır, çevrimdışıyken de kabuk görünür.";
      }
      btn.hidden = !deferredPrompt;
      hint.hidden = false;
    }

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      btn.hidden = false;
    });
    window.addEventListener("appinstalled", () => {
      hint.hidden = true;
      deferredPrompt = null;
    });

    btn.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      try {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
      } catch { /* yok */ }
      deferredPrompt = null;
      btn.hidden = true;
    });
    dismiss.addEventListener("click", () => {
      save(LS.install, true);
      hint.hidden = true;
    });

    showHint();
  }

  /* ---------- Ayarlar formları ---------- */
  function fillSettings() {
    const s = J.settings;
    const set = (id, v) => { const el = $(id); if (el) el.value = v || ""; };
    set("#apiKey", s.apiKey);
    set("#modelName", s.model || J.DEFAULT_AI_MODEL);
    set("#baseUrl", "https://integrate.api.nvidia.com/v1");
    set("#googleClientId", s.googleClientId);
    set("#githubUser", s.githubUser);
    set("#githubToken", s.githubToken);
  }

  J.updateBrainBadge = function () {
    const badge = $("#brainBadge");
    if (!badge) return;
    const own = (J.settings.apiKey || "").trim();
    if (own) {
      badge.textContent = "Beyin: " + ((J.settings.model || "").trim() || J.DEFAULT_AI_MODEL) + " (NVIDIA)";
      badge.title = "NVIDIA sohbetin aynı kaynaklı proxy üzerinden çalışıyor; anahtar tarayıcıda tutuluyor.";
    } else {
      badge.textContent = "Beyin: Pollinations (ücretsiz, anahtarsız)";
      badge.title = "Sohbet ücretsiz ve anahtarsız servisle çalışıyor. Ayarlar'dan kendi anahtarını girebilirsin.";
    }
  };

  function bindSettings() {
    const sf = $("#settingsForm");
    if (sf) {
      sf.addEventListener("submit", (e) => {
        e.preventDefault();
        const chosen = $("#modelName").value.trim();
        if (chosen && !J.AI_MODELS.includes(chosen)) {
          const closest = J.AI_MODELS
            .map((model) => ({ model, distance: modelDistance(chosen.toLocaleLowerCase(), model.toLocaleLowerCase()) }))
            .sort((a, b) => a.distance - b.distance)[0];
          $("#settingsMsg").textContent = closest && closest.distance <= 12
            ? "Bu model adı tanınmadı. Şunu mu demek istedin: " + closest.model + "?"
            : "Bu model NVIDIA'nın güncel sohbet listesinde yok. Önerilen modellerden birini seç.";
          $("#modelName").focus();
          return;
        }
        J.settings.apiKey = $("#apiKey").value.trim();
        J.settings.model = chosen || J.DEFAULT_AI_MODEL;
        J.settings.retiredModels = (J.settings.retiredModels || []).filter((model) => model !== J.settings.model);
        J.settings.pendingModelNotice = "";
        J.settings.baseUrl = "https://integrate.api.nvidia.com/v1";
        save(LS.settings, J.settings);
        J.updateBrainBadge();
        $("#settingsMsg").textContent = J.settings.apiKey
          ? 'Tamam, ' + J.settings.model + ' modelini kullanıyorum.'
          : "Kaydedildi. Anahtar boş; ücretsiz Pollinations (anahtarsız) kullanılacak.";
        J.toast("Ayarlar kaydedildi.", "", 2600);
      });
    }

    const gf = $("#googleForm");
    if (gf) {
      gf.addEventListener("submit", (e) => {
        e.preventDefault();
        J.settings.googleClientId = $("#googleClientId").value.trim();
        save(LS.settings, J.settings);
        const ok = /\.apps\.googleusercontent\.com$/.test(J.settings.googleClientId);
        $("#googleMsg").textContent = !J.settings.googleClientId
          ? "Google istemci kimliği temizlendi."
          : ok
            ? "Kaydedildi. Gmail ve Takvim sekmelerinde “Google ile giriş yap”a basabilirsin."
            : "Kaydedildi, ama bu bir Google istemci kimliğine benzemiyor (sonu .apps.googleusercontent.com olmalı).";
        J.toast("Google ayarı kaydedildi.", "", 2600);
        if (J.cloudRefresh) J.cloudRefresh();
      });
    }

    const hf = $("#githubForm");
    if (hf) {
      hf.addEventListener("submit", (e) => {
        e.preventDefault();
        J.settings.githubUser = $("#githubUser").value.trim().replace(/^@/, "");
        J.settings.githubToken = $("#githubToken").value.trim();
        save(LS.settings, J.settings);
        $("#githubMsg").textContent = J.settings.githubUser
          ? "Kaydedildi. GitHub sekmesinde repolar ve son commit'ler yüklenir."
          : "Kaydedildi. GitHub kullanıcı adı boş; GitHub sekmesi bağlantı gösterir.";
        J.toast("GitHub ayarı kaydedildi.", "", 2600);
        if (J.cloudRefresh) J.cloudRefresh();
      });
    }
  }

  function modelDistance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0]; row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const old = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = old;
      }
    }
    return row[b.length];
  }

  /* ---------- Yedekleme: dışa / içe aktar ---------- */
  const SECRET_KEYS = ["apiKey", "githubToken"];

  J.exportData = function () {
    const safeSettings = {};
    for (const k of Object.keys(J.settings)) {
      if (!SECRET_KEYS.includes(k)) safeSettings[k] = J.settings[k];
    }
    return {
      app: "Jarvis",
      version: 2,
      exportedAt: new Date().toISOString(),
      todos: J.todos,
      notes: J.notes,
      reminders: J.reminders,
      chats: J.chats,
      activeChatId: J.activeChatId,
      settings: safeSettings,
      theme: load(LS.theme, "auto"),
      city: J.city,
    };
  };

  function bindBackup() {
    const exp = $("#exportBtn");
    if (exp) {
      exp.addEventListener("click", () => {
        try {
          const data = JSON.stringify(J.exportData(), null, 2);
          const blob = new Blob([data], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          const d = new Date();
          const stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
          a.href = url;
          a.download = "jarvis-yedek-" + stamp + ".json";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
          $("#backupMsg").textContent = "Yedek indirildi: " + a.download + " (API anahtarları güvenlik için dahil edilmez).";
          J.toast("JSON yedek indirildi.", "", 2800);
        } catch {
          $("#backupMsg").textContent = "Yedek oluşturulamadı. Tarayıcı indirmeye izin vermemiş olabilir.";
        }
      });
    }

    const imp = $("#importFile");
    if (imp) {
      imp.addEventListener("change", () => {
        const file = imp.files && imp.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onerror = () => {
          $("#backupMsg").textContent = "Dosya okunamadı. Geçerli bir Jarvis JSON yedeği seç.";
          imp.value = "";
        };
        reader.onload = () => {
          try {
            const data = JSON.parse(String(reader.result || ""));
            if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("bad");
            let n = 0;
            if (Array.isArray(data.todos)) { J.todos = data.todos.filter((t) => t && t.text); save(LS.todos, J.todos); n += J.todos.length; }
            if (Array.isArray(data.notes)) { J.notes = data.notes.filter((t) => t && t.text); save(LS.notes, J.notes); n += J.notes.length; }
            if (Array.isArray(data.reminders)) { J.reminders = data.reminders.filter((t) => t && t.text && typeof t.at === "number"); save(LS.reminders, J.reminders); n += J.reminders.length; }
            if (Array.isArray(data.chats) && data.chats.length) {
              J.chats = data.chats.filter((c) => c && Array.isArray(c.msgs)).map((c) => ({
                id: c.id || uid(), title: String(c.title || "Sohbet"), at: Number(c.at) || Date.now(), msgs: c.msgs,
              }));
              J.activeChatId = J.chats.some((c) => c.id === data.activeChatId) ? data.activeChatId : J.chats[0].id;
              J.saveChats();
              n += J.chats.length;
            }
            if (data.settings && typeof data.settings === "object") {
              for (const k of ["googleClientId", "githubUser", "model", "baseUrl"]) {
                if (!SECRET_KEYS.includes(k) && typeof data.settings[k] === "string") J.settings[k] = data.settings[k];
              }
              save(LS.settings, J.settings);
            }
            if (typeof data.city === "string" && data.city.trim()) { J.city = data.city.trim(); save(LS.city, J.city); }
            if (typeof data.theme === "string") J.applyTheme(data.theme);
            $("#backupMsg").textContent = "İçe aktarıldı (" + n + " kayıt). Sayfa yenileniyor…";
            J.toast("Yedek içe aktarıldı.", "", 2500);
            setTimeout(() => location.reload(), 700);
          } catch {
            $("#backupMsg").textContent = "Bu dosya geçerli bir Jarvis JSON yedeği değil. Veriler değiştirilmedi.";
            J.toast("İçe aktarma başarısız.", "", 3200);
          }
          imp.value = "";
        };
        reader.readAsText(file);
      });
    }
  }

  /* ---------- Sistem / cihaz bilgi kartı ---------- */
  function sysRows() {
    const ua = navigator.userAgent || "";
    let browser = "Bilinmeyen tarayıcı";
    if (/Edg\//.test(ua)) browser = "Microsoft Edge";
    else if (/OPR\//.test(ua)) browser = "Opera";
    else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) browser = "Chrome";
    else if (/Firefox\//.test(ua)) browser = "Firefox";
    else if (/Safari\//.test(ua)) browser = "Safari";
    const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS / iPadOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Bilinmeyen";
    let storage = "—";
    try {
      if (navigator.storage && navigator.storage.estimate) storage = "hesaplanıyor…";
      else {
        let bytes = 0;
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          bytes += (k.length + (localStorage.getItem(k) || "").length) * 2;
        }
        storage = (bytes / 1024).toFixed(1) + " KB (localStorage)";
      }
    } catch { storage = "kullanılamıyor"; }
    const swState = "serviceWorker" in navigator ? (navigator.serviceWorker.controller ? "etkin (çevrimdışı hazır)" : "kayıtlı") : "desteklenmiyor";
    const rows = [
      ["Tarayıcı", browser],
      ["İşletim sistemi", os],
      ["Ekran", window.screen.width + "×" + window.screen.height + " px"],
      ["Pencere", window.innerWidth + "×" + window.innerHeight + " px"],
      ["Dokunmatik", navigator.maxTouchPoints > 0 ? "evet" : "hayır"],
      ["Dil", navigator.language || "—"],
      ["Çevrimiçi", navigator.onLine ? "evet" : "hayır (çevrimdışı)"],
      ["Görünüm", isStandalone() ? "kurulu uygulama (tam ekran)" : "tarayıcı sekmesi"],
      ["Tema", J.themeLabel(load(LS.theme, "auto")) + " → " + THEME_LABEL[J.resolveTheme(load(LS.theme, "auto"))]],
      ["Service worker", swState],
      ["Depolama", storage],
      ["Veri", J.todos.length + " görev · " + J.notes.length + " not · " + J.reminders.length + " hatırlatma · " + J.chats.length + " sohbet"],
    ];
    return rows;
  }

  function renderSysInfo() {
    const dl = $("#sysInfo");
    if (!dl) return;
    dl.textContent = "";
    for (const [k, v] of sysRows()) {
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      dl.append(dt, dd);
    }
    try {
      if (navigator.storage && navigator.storage.estimate) {
        navigator.storage.estimate().then((est) => {
          const used = est && typeof est.usage === "number" ? (est.usage / 1024).toFixed(1) + " KB" : "—";
          const dds = dl.querySelectorAll("dd");
          if (dds[10]) dds[10].textContent = used + " (tarayıcı tahmini)";
        }).catch(() => {});
      }
    } catch { /* yok */ }
  }

  /* ---------- Ağ durumu ---------- */
  function updateNet() {
    const txt = $("#netText");
    const dot = $("#netDot");
    if (txt) txt.textContent = navigator.onLine ? "çevrimiçi" : "çevrimdışı — notlar yine kaydedilir";
    if (dot) dot.style.background = navigator.onLine ? "var(--ok)" : "var(--warn)";
  }

  /* ---------- Genel arama ---------- */
  const overlay = $("#searchOverlay");
  const gInput = $("#globalSearchInput");
  const gResults = $("#globalSearchResults");
  let lastFocus = null;

  function collectResults(q) {
    const low = q.toLocaleLowerCase("tr-TR");
    const hit = (s) => String(s || "").toLocaleLowerCase("tr-TR").includes(low);
    const out = [];
    for (const t of J.todos) if (hit(t.text)) out.push({ kind: "Görev", title: t.text, tab: "todos" });
    for (const n of J.notes) if (hit(n.text)) out.push({ kind: "Not", title: n.text.length > 120 ? n.text.slice(0, 120) + "…" : n.text, tab: "notes" });
    for (const r of J.reminders) if (hit(r.text)) out.push({ kind: "Hatırlatma", title: r.text + " · " + J.fmtFull(r.at), tab: "reminders" });
    for (const c of J.chats) {
      const m = (c.msgs || []).find((x) => x && hit(x.text));
      if (m) out.push({ kind: "Sohbet", title: (c.title || "Sohbet") + " — " + String(m.text).slice(0, 90), chatId: c.id, tab: "chat" });
    }
    return out.slice(0, 40);
  }

  function renderGlobalSearch() {
    if (!gResults || !gInput) return;
    const q = gInput.value.trim();
    gResults.textContent = "";
    if (!q) {
      const p = document.createElement("p");
      p.className = "search-empty";
      p.textContent = "Görev, not, hatırlatma ve sohbetlerde ara. En az bir harf yaz.";
      gResults.appendChild(p);
      return;
    }
    const res = collectResults(q);
    if (!res.length) {
      const p = document.createElement("p");
      p.className = "search-empty";
      p.textContent = "“" + q + "” için sonuç yok.";
      gResults.appendChild(p);
      return;
    }
    let lastKind = "";
    for (const r of res) {
      if (r.kind !== lastKind) {
        const h = document.createElement("p");
        h.className = "search-group-title";
        h.textContent = r.kind;
        gResults.appendChild(h);
        lastKind = r.kind;
      }
      const b = document.createElement("button");
      b.type = "button";
      b.className = "search-hit";
      const k = document.createElement("span");
      k.className = "search-kind";
      k.textContent = r.kind;
      const t = document.createElement("span");
      t.className = "search-title";
      t.textContent = r.title;
      b.append(k, t);
      b.addEventListener("click", () => {
        closeSearch();
        if (r.chatId && J.selectChat) {
          J.selectChat(r.chatId);
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          J.switchTab(r.tab);
          const side = $(".side");
          if (side && window.innerWidth <= 900) side.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
      gResults.appendChild(b);
    }
  }

  function openSearch() {
    if (!overlay) return;
    lastFocus = document.activeElement;
    overlay.hidden = false;
    if (gInput) {
      gInput.value = "";
      renderGlobalSearch();
      setTimeout(() => gInput.focus(), 30);
    }
  }
  function closeSearch() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch { /* yok */ } }
  }
  J.openSearch = openSearch;
  J.closeSearch = closeSearch;

  /* ---------- Klavye kısayolları ---------- */
  const SHORTCUT_HELP =
    "Klavye kısayolları: Ctrl+K genel arama · Ctrl+Shift+N yeni sohbet · Alt+1…9 sekmeler · Ctrl+/ bu liste.";

  function bindShortcuts() {
    document.addEventListener("keydown", (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = (e.key || "").toLocaleLowerCase("tr-TR");
      if (mod && key === "k") {
        e.preventDefault();
        if (overlay && !overlay.hidden) closeSearch(); else openSearch();
        return;
      }
      if (mod && e.shiftKey && key === "n") {
        e.preventDefault();
        if (J.newChat) J.newChat();
        return;
      }
      if (mod && key === "/") {
        e.preventDefault();
        J.toast(SHORTCUT_HELP, "", 6000);
        return;
      }
      if (e.altKey && !mod && /^[1-9]$/.test(e.key || "")) {
        const idx = Number(e.key) - 1;
        if (TAB_NAMES[idx]) {
          e.preventDefault();
          J.switchTab(TAB_NAMES[idx]);
        }
        return;
      }
      if (e.key === "Escape") {
        if (overlay && !overlay.hidden) closeSearch();
      }
    });
  }

  /* ---------- Bağlama ve başlatma ---------- */
  function bindUI() {
    for (const b of $$(".tab")) b.addEventListener("click", () => J.switchTab(b.dataset.tab));

    for (const b of $$(".bnav")) {
      b.addEventListener("click", () => {
        const n = b.dataset.nav;
        if (n === "chat") {
          for (const x of $$(".bnav")) x.classList.toggle("active", x === b);
          window.scrollTo({ top: 0, behavior: "smooth" });
          const input = $("#chatInput");
          if (input) setTimeout(() => { try { input.focus({ preventScroll: true }); } catch { /* yok */ } }, 250);
          return;
        }
        J.switchTab(n);
        const side = $(".side");
        if (side) side.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    const themeSel = $("#themeSelect");
    if (themeSel) {
      themeSel.value = load(LS.theme, "auto");
      themeSel.addEventListener("change", () => {
        J.applyTheme(themeSel.value);
        J.toast("Tema: " + J.themeLabel(themeSel.value), "", 1800);
        renderSysInfo();
      });
    }

    const sBtn = $("#searchOpenBtn");
    if (sBtn) sBtn.addEventListener("click", openSearch);
    const sClose = $("#searchCloseBtn");
    if (sClose) sClose.addEventListener("click", closeSearch);
    if (overlay) {
      overlay.addEventListener("click", (e) => { if (e.target === overlay) closeSearch(); });
    }
    if (gInput) gInput.addEventListener("input", renderGlobalSearch);

    window.addEventListener("online", updateNet);
    window.addEventListener("offline", updateNet);

    bindSettings();
    bindBackup();
    bindShortcuts();
  }

  function init() {
    migrate();
    J.applyTheme(load(LS.theme, "auto"));
    runBoot();
    setupPWA();
    bindUI();
    J.updateBrainBadge();
    fillSettings();
    updateNet();
    renderSysInfo();
    J.switchTab(TAB_NAMES.includes(J.activeTab) ? J.activeTab : "overview");
    if (J.initChat) J.initChat();
    if (J.initTools) J.initTools();
    if (J.initCloud) J.initCloud();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
