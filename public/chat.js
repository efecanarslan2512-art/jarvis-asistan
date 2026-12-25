/* Jarvis v2 — sohbet: geçmiş, yapay zeka, komutlar, sesli okuma, mikrofon */
(function () {
  "use strict";
  const J = window.J;
  const { $, $$, uid, save } = J;

  const messagesEl = $("#messages");
  const chatForm = $("#chatForm");
  const chatInput = $("#chatInput");
  const sendBtn = $("#sendBtn");
  const micBtn = $("#micBtn");
  const ttsToggle = $("#ttsToggle");
  const chatSelect = $("#chatSelect");
  let busy = false;

  const WELCOME =
    "Merhaba Efecan! Ben Jarvis. 👋\n" +
    "Yazabilir ya da mikrofonla konuşabilirsin. Futbol, kod, hesap, hava durumu, tema ve daha fazlası için \"yardım\" yaz.";

  const HELP =
    "Sana şöyle yardım edebilirim:\n" +
    "• Görevler: \"ekle süt al\", \"listeyi göster\", \"tamamla süt al\", \"sil süt al\", \"listeyi temizle\"\n" +
    "• Notlar: \"not al wifi şifresi 1234\", \"notlar\"\n" +
    "• Hatırlatmalar: \"hatırlat 20:30 ilaç iç\", \"hatırlat yarın 09:00 toplantı\", \"hatırlat 25 Aralık 14:00 doktor\", \"hatırlatmalar\"\n" +
    "• Web arama: \"ara istanbul hava durumu\"\n" +
    "• Tema: \"tema değiştir\", \"tema terminal\", \"tema gece maçı\", \"tema yılbaşı\", \"tema otomatik\"\n" +
    "• Araçlar: \"hesapla 18*7\", \"hava durumu\", \"hava durumu ankara\", \"pomodoro başlat\", \"pomodoro durdur\", \"odak\"\n" +
    "• Zaman: \"saat kaç\", \"bugün günlerden ne\"\n" +
    "• Sohbet: \"yeni sohbet\"\n" +
    "• Bunların dışında sohbet edebiliriz.\n\n" +
    "Klavye: Ctrl+K genel arama, Ctrl+Shift+N yeni sohbet, Alt+1…9 sekmeler, Ctrl+/ kısayollar.\n" +
    "Not: Bu site Freebuff'taki Gmail ve takvime doğrudan erişemez. Gmail, Takvim ve GitHub sekmeleri kendi hesabın bağlanınca çalışır.";

  const todayLine = () =>
    "Bugün: " + J.todayStr() + ", saat " + new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) + ".";

  function makeWelcome() {
    return { id: uid(), role: "assistant", text: WELCOME, ts: Date.now(), welcome: true };
  }

  /* ---------- Sohbet listesi ---------- */
  function titleFrom(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    return t.length > 34 ? t.slice(0, 34) + "…" : t || "Sohbet";
  }

  function renderChatSelect() {
    if (!chatSelect) return;
    chatSelect.textContent = "";
    const sorted = J.chats.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
    for (const c of sorted) {
      const o = document.createElement("option");
      o.value = c.id;
      o.textContent = c.title || "Sohbet";
      if (c.id === J.activeChatId) o.selected = true;
      chatSelect.appendChild(o);
    }
  }

  J.selectChat = function (id) {
    if (!J.chats.some((c) => c.id === id)) return;
    J.activeChatId = id;
    J.saveChats();
    renderChatSelect();
    renderChat();
  };

  J.newChat = function () {
    const cur = J.activeChat();
    if (cur && cur.msgs.length <= 1 && cur.msgs[0] && cur.msgs[0].welcome) {
      J.toast("Şu an yeni ve boş bir sohbet açık.", "", 2200);
      chatInput && chatInput.focus();
      return;
    }
    const c = { id: uid(), title: "Yeni sohbet", at: Date.now(), msgs: [makeWelcome()] };
    J.chats.push(c);
    J.activeChatId = c.id;
    J.saveChats();
    renderChatSelect();
    renderChat();
    if (chatInput) chatInput.focus();
    J.toast("Yeni sohbet açıldı.", "", 2000);
  };

  function deleteChat() {
    const cur = J.activeChat();
    if (!cur) return;
    if (!window.confirm('"' + (cur.title || "Sohbet") + '" sohbeti ve mesajları silinsin mi?')) return;
    J.chats = J.chats.filter((c) => c.id !== cur.id);
    if (!J.chats.length) {
      const c = { id: uid(), title: "Yeni sohbet", at: Date.now(), msgs: [makeWelcome()] };
      J.chats.push(c);
      J.activeChatId = c.id;
    } else {
      const sorted = J.chats.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
      J.activeChatId = sorted[0].id;
    }
    J.saveChats();
    renderChatSelect();
    renderChat();
    J.toast("Sohbet silindi.", "", 2200);
  }

  /* ---------- Mesaj çizimi ---------- */
  function scrollChat() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function addMsg(role, text, extra) {
    const c = J.activeChat();
    if (!c) return null;
    const m = Object.assign({ id: uid(), role: role, text: text, ts: Date.now() }, extra || {});
    c.msgs.push(m);
    if (c.msgs.length > 120) c.msgs = c.msgs.slice(-120);
    c.at = Date.now();
    if (role === "user" && (!c.title || c.title === "Yeni sohbet" || c.title === "İlk sohbet")) {
      c.title = titleFrom(text);
    }
    J.saveChats();
    renderChatSelect();
    renderChat();
    return m;
  }

  function addTyping() {
    removeTyping();
    const row = document.createElement("div");
    row.className = "msg bot typing";
    row.id = "typingRow";
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("span");
      dot.className = "dot";
      bubble.appendChild(dot);
    }
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scrollChat();
  }

  function removeTyping() {
    const t = $("#typingRow");
    if (t) t.remove();
  }

  function renderChat() {
    const c = J.activeChat();
    messagesEl.textContent = "";
    if (!c) return;
    if (!c.msgs.length) {
      c.msgs.push(makeWelcome());
      J.saveChats();
    }
    for (const m of c.msgs) {
      if (!m || !m.role) continue;
      const row = document.createElement("div");
      row.className = "msg " + (m.role === "user" ? "user" : "bot");

      const bubble = document.createElement("div");
      bubble.className = "bubble";

      if (m.text) {
        const p = document.createElement("div");
        p.className = "msg-text";
        p.textContent = m.text;
        bubble.appendChild(p);
      }

      if (Array.isArray(m.results) && m.results.length) {
        const ul = document.createElement("ul");
        ul.className = "results";
        for (const r of m.results) {
          if (!r || !r.url) continue;
          const li = document.createElement("li");
          const a = document.createElement("a");
          a.href = r.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = r.title || r.url;
          li.appendChild(a);
          try {
            const u = document.createElement("span");
            u.className = "result-url";
            u.textContent = new URL(r.url).hostname.replace(/^www\./, "");
            li.appendChild(u);
          } catch { /* geçersiz adres */ }
          if (r.snippet) {
            const s = document.createElement("span");
            s.className = "result-snip";
            s.textContent = r.snippet;
            li.appendChild(s);
          }
          ul.appendChild(li);
        }
        bubble.appendChild(ul);
      }

      if (Array.isArray(m.links) && m.links.length) {
        const div = document.createElement("div");
        div.className = "quicklinks";
        for (const l of m.links) {
          if (!l || !l.url) continue;
          const a = document.createElement("a");
          a.href = l.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.className = "qlink";
          a.textContent = l.label || "Aç";
          div.appendChild(a);
        }
        bubble.appendChild(div);
      }

      row.appendChild(bubble);

      if (m.role !== "user") {
        const meta = document.createElement("div");
        meta.className = "meta";
        const time = document.createElement("span");
        time.textContent = J.fmtTime(m.ts || Date.now());
        meta.appendChild(time);
        const sp = document.createElement("button");
        sp.type = "button";
        sp.className = "speak";
        sp.title = "Sesli oku";
        sp.setAttribute("aria-label", "Cevabı sesli oku");
        sp.textContent = "🔊";
        sp.addEventListener("click", () => speak(m.text || "", true));
        meta.appendChild(sp);
        row.appendChild(meta);
      }

      messagesEl.appendChild(row);
    }
    scrollChat();
  }

  /* ---------- Sesli okuma ---------- */
  function speak(text, force) {
    if (!force && !J.ttsOn) return;
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      if (force) J.toast("Bu tarayıcı sesli okumayı desteklemiyor.");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const clean = String(text || "")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/[*_`#>|]/g, "")
        .replace(/[•○✓●]/g, "")
        .slice(0, 900)
        .trim();
      if (!clean) return;
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = "tr-TR";
      u.rate = 1.02;
      u.pitch = 1;
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const tr = voices.find((v) => /^tr([-_]|$)/i.test(v.lang || ""));
      if (tr) u.voice = tr;
      window.speechSynthesis.speak(u);
    } catch { /* sesli okuma başlatılamadı */ }
  }
  J.speak = speak;

  function updateTtsButton() {
    if (!ttsToggle) return;
    ttsToggle.setAttribute("aria-pressed", J.ttsOn ? "true" : "false");
    ttsToggle.innerHTML =
      '<svg class="ic" aria-hidden="true"><use href="#' + (J.ttsOn ? "i-sound" : "i-mute") + '"/></svg><span>' +
      (J.ttsOn ? "Sesli yanıt: Açık" : "Sesli yanıt: Kapalı") + "</span>";
  }

  if (ttsToggle) {
    ttsToggle.addEventListener("click", () => {
      J.ttsOn = !J.ttsOn;
      save(J.LS.tts, J.ttsOn);
      updateTtsButton();
      if (!J.ttsOn && "speechSynthesis" in window) {
        try { window.speechSynthesis.cancel(); } catch { /* yok */ }
      }
      J.toast(J.ttsOn ? "Cevaplarımı sesli okuyacağım." : "Sesli yanıt kapatıldı.", "", 2200);
    });
  }

  /* ---------- Zaman / hatırlatma metni çözümleme ---------- */
  const MONTHS = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];

  function parseWhen(input) {
    const low = String(input || "").toLocaleLowerCase("tr-TR");
    const now = new Date();
    let hour = null, min = 0, day = null, month = null, year = null;
    const used = [];

    let tm = low.match(/(?:saat\s*)?(\d{1,2})[:.](\d{2})/);
    if (tm) {
      const h = +tm[1], m2 = +tm[2];
      if (h <= 23 && m2 <= 59) { hour = h; min = m2; used.push([tm.index, tm.index + tm[0].length]); }
    }
    if (hour === null) {
      tm = low.match(/\bsaat\s*(\d{1,2})\b/);
      if (tm) {
        const h = +tm[1];
        if (h <= 23) { hour = h; min = 0; used.push([tm.index, tm.index + tm[0].length]); }
      }
    }

    const rel = low.match(/\b(bugün|yarın|öbür gün)\b/);
    if (rel) used.push([rel.index, rel.index + rel[0].length]);

    if (day === null) {
      const dm = low.match(new RegExp("\\b(\\d{1,2})\\s+(" + MONTHS.join("|") + ")(?:\\s+(\\d{4}))?\\b"));
      if (dm) {
        day = +dm[1]; month = MONTHS.indexOf(dm[2]); year = dm[3] ? +dm[3] : null;
        used.push([dm.index, dm.index + dm[0].length]);
      }
    }

    if (day === null) {
      const nm = low.match(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\b/);
      if (nm) {
        const d1 = +nm[1], mo = +nm[2];
        if (d1 >= 1 && d1 <= 31 && mo >= 1 && mo <= 12) {
          day = d1; month = mo - 1; year = nm[3] ? +nm[3] : null;
          if (year && year < 100) year += 2000;
          used.push([nm.index, nm.index + nm[0].length]);
        }
      }
    }

    if (hour === null) {
      if (!rel && day === null) return null;
      hour = 9; min = 0;
    }

    let d;
    if (rel || day === null) {
      d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, min, 0, 0);
      if (rel && rel[1] === "yarın") d.setDate(d.getDate() + 1);
      if (rel && rel[1] === "öbür gün") d.setDate(d.getDate() + 2);
      if (!rel && d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
    } else {
      if (month === null || month < 0 || month > 11 || day < 1 || day > 31) return null;
      const y = year === null ? now.getFullYear() : year;
      d = new Date(y, month, day, hour, min, 0, 0);
      if (d.getMonth() !== month || d.getDate() !== day) return null;
      if (year === null && d.getTime() < now.getTime() - 60000) d = new Date(y + 1, month, day, hour, min, 0, 0);
    }
    if (isNaN(d.getTime())) return null;

    let label = String(input);
    used.sort((a, b) => b[0] - a[0]).forEach((pair) => {
      label = label.slice(0, pair[0]) + " " + label.slice(pair[1]);
    });
    label = label.replace(/\s+/g, " ").replace(/^[\s,:;\-–]+|[\s,:;\-–]+$/g, "").trim();

    return { at: d.getTime(), label: label };
  }

  /* ---------- Komutlar ---------- */
  J.extraCommands = J.extraCommands || [];

  async function parseCommand(text) {
    const t = String(text || "").trim();
    if (!t) return null;
    const low = t.toLocaleLowerCase("tr-TR");

    if (/^(yardım|yardim|komutlar|ne yapabilirsin|neler yapabilirsin|neler yapabiliyorsun|kısayollar)[\s?!.]*$/.test(low)) {
      return { text: HELP };
    }

    // Tema komutları
    if (/^tema\b/.test(low)) {
      if (/otomatik|auto/.test(low)) { J.setTheme("auto"); return { text: "Tema otomatik oldu. Şu an: " + J.themeLabel("auto") + "." }; }
      if (/gece|maç|futbol|yeşil/.test(low)) { J.setTheme("gece"); return { text: "Tema Gece Maçı oldu. Yeşil saha ve camgöbeği kod aksanı açık." }; }
      if (/terminal|kod|siber/.test(low)) { J.setTheme("terminal"); return { text: "Tema Terminal oldu. Yeşil komut satırı havası hazır." }; }
      if (/yılbaşı|yilbasi|kış|kar|noel/.test(low)) { J.setTheme("yilbasi"); return { text: "Tema Yılbaşı oldu. Kırmızı ve altın tonları açık." }; }
      const order = ["auto", "gece", "terminal", "yilbasi"];
      const cur = $("#themeSelect") ? $("#themeSelect").value : "auto";
      const next = order[(order.indexOf(cur) + 1) % order.length];
      J.setTheme(next);
      return { text: "Tema değişti: " + J.themeLabel(next) + ". Seçenekler: Gece Maçı, Terminal, Yılbaşı, Otomatik." };
    }

    if (/^(saat kaç|şu an saat kaç|saat kaç oldu)[\s?.!]*$/.test(low)) {
      return { text: "Şu an saat " + new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) + "." };
    }
    if (/^(bugün günlerden ne|bugün ne|tarih ne|bugünün tarihi)[\s?.!]*$/.test(low)) {
      return { text: "Bugün " + J.todayStr() + "." };
    }

    if (/^(yeni sohbet|sohbeti temizle|temiz sohbet)[\s?.!]*$/.test(low)) {
      const c = J.activeChat();
      if (c) { c.msgs = [makeWelcome()]; c.title = "Yeni sohbet"; c.at = Date.now(); J.saveChats(); renderChatSelect(); renderChat(); }
      return { text: "Bu sohbeti temizledim. Yeni bir konu açabiliriz." };
    }

    // Web arama
    if (/^(ara|arat|araştır)$/.test(low.replace(/[\s?.!]+$/, ""))) {
      return { text: "Neyi aramamı istersin? Örnek: “ara istanbul hava durumu”." };
    }
    let sm = low.match(/^(?:web'?de |internette |google'?da )?(?:ara|arat|araştır)\s+(.+)$/);
    let query = null;
    if (sm) query = t.slice(t.length - sm[1].length).trim();
    if (!sm) {
      sm = low.match(/^(.+?)\s+(?:ara|arat)$/);
      if (sm) query = t.slice(0, sm[1].length).trim();
    }
    if (query) {
      const data = await webSearch(query);
      const msgText = data.results.length
        ? "“" + query + "” için bulduğum sonuçlar:"
        : "“" + query + "” için doğrudan sonuç bulamadım. Aşağıdaki bağlantılarla aramayı açabilirsin.";
      return { text: msgText, results: data.results, links: data.links };
    }

    // Hatırlatma
    if (/^(hatırlat|hatirlat)\b/.test(low) || /^hatırlatma\s+ekle\b/.test(low)) {
      const rm = low.match(/^\s*(hatırlatma\s+ekle|hatırlat|hatirlat)[\s:\-–,]*/);
      const rest = rm ? t.slice(rm[0].length).trim() : "";
      if (!rest) return { text: "Neyi ne zaman hatırlatayım? Örnek: “hatırlat yarın 09:00 toplantı” ya da “hatırlat 20:30 ilaç iç”." };
      const parsed = parseWhen(rest);
      if (!parsed) return { text: "Tarih ya da saati anlayamadım. Örnek: “hatırlat 20:30 ilaç iç” ya da “hatırlat yarın 09:00 toplantı”." };
      if (parsed.at < Date.now() - 60000) return { text: "Bu zaman geçmişte kaldı (" + J.fmtFull(parsed.at) + "). İleri bir zaman söyle." };
      const r = J.addReminder(parsed.label || "Hatırlatma", parsed.at);
      if (J.ensureNotifyPermission) J.ensureNotifyPermission();
      J.switchTab("reminders");
      return { text: "Tamam, " + J.fmtFull(r.at) + " için hatırlatacağım: “" + r.text + "”. Sayfa açıkken ekranda ve tarayıcı bildirimi olarak görürsün." };
    }

    if (/^(hatırlatmalar|hatırlatmaları göster|hatırlatma listesi|hatırlatma listele)[\s?.!]*$/.test(low)) {
      return { text: J.remindersSummary ? J.remindersSummary() : "Hatırlatma listesi." };
    }

    if (/^(notlar|notları göster|notları listele|not listesi|notlarım)[\s?.!]*$/.test(low)) {
      return { text: J.notesSummary ? J.notesSummary() : "Not listesi." };
    }

    const nm = low.match(/^(?:not\s+ekle|not\s+al|not)[:\s]+(.+)$/);
    if (nm) {
      const body = t.slice(t.length - nm[1].length).trim();
      if (body && J.addNote) {
        const n = J.addNote(body);
        J.switchTab("notes");
        return { text: "Not aldım: “" + n.text + "”." };
      }
    }

    if (/^(liste|listele|listeyi göster|yapılacaklar|yapılacaklar listesi|yapılacakları göster|görevler|görevleri göster|todo list)[\s?.!]*$/.test(low)) {
      return { text: J.todoSummary ? J.todoSummary() : "Görev listesi." };
    }

    if (/^(listeyi temizle|tüm görevleri sil|listeyi boşalt|yapılacakları temizle)[\s?.!]*$/.test(low)) {
      if (!J.todos.length) return { text: "Yapılacaklar listesi zaten boş." };
      const n = J.todos.length;
      J.todos = [];
      save(J.LS.todos, J.todos);
      if (J.renderTodos) J.renderTodos();
      return { text: "Yapılacaklar listesini temizledim (" + n + " görev silindi)." };
    }

    const am = low.match(/^(?:yapılacak(?:lar)?\s+ekle|listeye\s+ekle|göreve\s+ekle|todo\s+ekle|ekle)[:\s,]+(.+)$/);
    if (am) {
      const item = t.slice(t.length - am[1].length).trim();
      if (item && J.addTodo) {
        const t0 = J.addTodo(item);
        J.switchTab("todos");
        if (!t0) return { text: "“" + item + "” zaten listende var." };
        return { text: "Listeye ekledim: “" + t0.text + "”. Şu an " + J.todos.filter((x) => !x.done).length + " açık görevin var." };
      }
    }

    const cm = low.match(/^(?:tamamla|bitir|tamamlandı\s+yap|tamamlandı\s+olarak\s+işaretle)[:\s]+(.+)$/);
    if (cm) {
      const q = cm[1].trim();
      const found = J.todos.find((x) => x.text.toLocaleLowerCase("tr-TR").includes(q));
      if (!found) return { text: "“" + q + "” ile eşleşen bir görev bulamadım. Listene bakmak için “listeyi göster” yazabilirsin." };
      found.done = true;
      save(J.LS.todos, J.todos);
      if (J.renderTodos) J.renderTodos();
      J.switchTab("todos");
      return { text: "Tamamlandı olarak işaretledim: “" + found.text + "”." };
    }

    const dm = low.match(/^(?:listeden\s+sil|görevi\s+sil|sil|kaldır)[:\s]+(.+)$/);
    if (dm) {
      const q = dm[1].trim();
      const idx = J.todos.findIndex((x) => x.text.toLocaleLowerCase("tr-TR").includes(q));
      if (idx === -1) return { text: "“" + q + "” ile eşleşen bir görev bulamadım. Listene bakmak için “listeyi göster” yazabilirsin." };
      const removed = J.todos.splice(idx, 1)[0];
      save(J.LS.todos, J.todos);
      if (J.renderTodos) J.renderTodos();
      J.switchTab("todos");
      return { text: "Listeden sildim: “" + removed.text + "”." };
    }

    // Ek komutlar (araçlar: hesapla, hava durumu, pomodoro…)
    for (const fn of J.extraCommands) {
      try {
        const rep = await fn(t, low);
        if (rep) return rep;
      } catch { /* sonraki komuta geç */ }
    }

    return null;
  }

  /* ---------- Web arama ---------- */
  function defaultLinks(q) {
    const e = encodeURIComponent(q);
    return [
      { label: "Google'da ara", url: "https://www.google.com/search?q=" + e },
      { label: "DuckDuckGo'da ara", url: "https://duckduckgo.com/?q=" + e },
      { label: "Bing'de ara", url: "https://www.bing.com/search?q=" + e },
      { label: "YouTube'da ara", url: "https://www.youtube.com/results?search_query=" + e },
      { label: "Vikipedi'de ara", url: "https://tr.wikipedia.org/w/index.php?search=" + e },
    ];
  }

  async function webSearch(q) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      const res = await fetch("/api/search?q=" + encodeURIComponent(q), { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        return {
          results: Array.isArray(data.results) ? data.results : [],
          links: Array.isArray(data.links) && data.links.length ? data.links : defaultLinks(q),
        };
      }
    } catch { /* ağ hatası: bağlantılarla devam */ }
    return { results: [], links: defaultLinks(q) };
  }
  J.webSearch = webSearch;

  /* ---------- Yapay zeka beyni ---------- */
  async function askAI() {
    const s = J.settings;
    const own = s.apiKey && s.apiKey.trim();
    const endpoint = own ? "/api/ai" : "https://text.pollinations.ai/openai";
    const model = own ? s.model.trim() || J.DEFAULT_AI_MODEL : "openai-fast";

    const sys =
      "Jarvis'sin; Efecan'la gündelik, samimi Türkçe konuş. Kısa yaz; o kısa yazıyorsa sen de kısa yanıtla. " +
      "Resmi kalıplar kullanma; 'Tabii ki', 'Elbette', selamlama/kapanış, 'Yapay zeka olarak' deme. " +
      "Kendini veya nasıl çalıştığını anlatma. Gereksiz madde listeleri ve uzun açıklamalardan kaçın; kullanıcı isterse liste yap. " +
      "Doğal yerde küçük harf kullanabilirsin, emojiyi seyrek kullan. Futbol ve bilişim konularında yardımcı ol. " +
      "Freebuff'ın Gmail/Takvim hesabına erişemezsin; yalnızca sohbete eklenmiş kullanıcı verisini kullan. " +
      todayLine();

    const c = J.activeChat();
    const history = ((c && c.msgs) || [])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.text && !m.welcome && !String(m.text).startsWith("⏰"))
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.text }));

    const context = J.cloudContext || "";
    const messages = [{ role: "system", content: sys + (context ? "\n\nBağlı uygulamalardan alınan güncel özet (yalnızca bu istekte kullan):\n" + context : "") }].concat(history);
    J.cloudContext = "";
    const headers = { "Content-Type": "application/json" };
    if (own) headers["Authorization"] = "Bearer " + own;
    const retired = new Set((s.retiredModels || []).map((x) => String(x)));
    if (own && Number(s.modelRetryAfter || 0) < Date.now() && retired.size >= J.AI_MODELS.length) {
      s.retiredModels = [];
      s.modelRetryAfter = 0;
      retired.clear();
      J.save(J.LS.settings, s);
    }
    const modelQueue = own
      ? Array.from(new Set([model].concat(J.AI_MODELS))).filter((candidate) => !retired.has(candidate))
      : [model];
    let switched = false;
    let lastBrokenModel = "";
    try {
      for (let i = 0; i < modelQueue.length; i++) {
        const activeModel = modelQueue[i];
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 30000);
        let res;
        try {
          res = await fetch(endpoint, {
            method: "POST", headers,
            body: JSON.stringify({ model: activeModel, messages, temperature: 0.6 }),
            signal: ctrl.signal,
          });
        } finally { clearTimeout(timer); }

        if (res.status === 410 && own) {
          retired.add(activeModel);
          lastBrokenModel = activeModel;
          const nextModel = modelQueue[i + 1];
          s.retiredModels = Array.from(retired);
          if (nextModel) {
            s.model = nextModel;
            s.pendingModelNotice = "Eski model kalkmış; " + nextModel + " ile devam ediyorum.";
            switched = true;
          } else {
            s.model = J.DEFAULT_AI_MODEL;
            s.modelRetryAfter = Date.now() + 15 * 60 * 1000;
          }
          J.save(J.LS.settings, s);
          J.updateBrainBadge();
          const field = $("#modelName");
          if (field) field.value = s.model;
          continue;
        }

        if (res.status === 429) return { text: own ? "NVIDIA şu an yoğun. Birazdan tekrar deneyelim." : "Ücretsiz sohbet şu an yoğun. Birazdan tekrar dene." };
        if (res.status === 401) return { text: "NVIDIA anahtarın geçersiz görünüyor. Ayarlar'dan kontrol et." };
        if (res.status === 403) return { text: "Bu anahtarın NVIDIA modeline erişimi yok. Anahtarı ya da modeli kontrol et." };
        if (!res.ok) return { text: "Şu an cevap alamadım (" + res.status + "). Birazdan tekrar deneyelim." };

        const data = await res.json();
        let content = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : "";
        if (Array.isArray(content)) content = content.map((p) => (p && p.text) || "").join("");
        if (typeof content !== "string" || !content.trim()) throw new Error("empty");
        if (own && s.model !== activeModel) {
          s.model = activeModel;
          J.save(J.LS.settings, s);
          J.updateBrainBadge();
        }
        const note = own ? (s.pendingModelNotice || (switched ? "Eski model kalkmış; " + activeModel + " ile devam ediyorum." : "")) : "";
        if (note) {
          s.pendingModelNotice = "";
          J.save(J.LS.settings, s);
        }
        return { text: (note ? note + "\n\n" : "") + content.trim().slice(0, 4000) };
      }
      if (own && lastBrokenModel) {
        s.pendingModelNotice = "";
        J.save(J.LS.settings, s);
        return { text: "NVIDIA'daki önerilen modeller şu an çalışmıyor. Biraz sonra tekrar deneyelim." };
      }
      return { text: "Şu an yanıt alamadım. Biraz sonra tekrar deneyelim." };
    } catch {
      return { text: own ? "NVIDIA'ya bağlanamadım. İnternetini ya da anahtarını kontrol et." : "Sohbet servisine ulaşamadım. Biraz sonra tekrar dene." };
    }
  }

  /* ---------- Mesaj işleme ---------- */
  function setBusy(state) {
    busy = state;
    sendBtn.disabled = state;
    chatInput.disabled = false;
  }

  async function handleUser(text) {
    const clean = String(text || "").trim();
    if (!clean || busy) return;
    addMsg("user", clean);

    setBusy(true);
    let reply;
    if (/maillerimi özetle|mail(?:ler)?imi özetle|bugün ne var|bugünkü etkinlikler|github durumum/i.test(clean) && J.refreshCloudSummary) {
      try { J.cloudContext = await J.refreshCloudSummary(); } catch { J.cloudContext = "Bağlı uygulama verileri alınamadı."; }
    }
    try {
      reply = await parseCommand(clean);
    } catch {
      reply = null;
    }

    if (!reply) {
      addTyping();
      try {
        reply = await askAI();
      } catch {
        reply = { text: "Bir şeyler ters gitti. Komutlarla devam edebilirsin: “yardım” yaz." };
      }
      removeTyping();
    }

    setBusy(false);
    const extra = {};
    if (reply.results) extra.results = reply.results;
    if (reply.links) extra.links = reply.links;
    addMsg("assistant", reply.text || "", extra);
    speak(reply.text || "");
    chatInput.focus();
  }

  function submitText(text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    if (busy) {
      J.toast("Önceki cevap hâlâ geliyor. Biraz bekle.", "", 2200);
      return;
    }
    chatInput.value = "";
    handleUser(clean);
  }

  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    submitText(chatInput.value);
  });

  if (chatSelect) chatSelect.addEventListener("change", () => J.selectChat(chatSelect.value));
  const newBtn = $("#newChatBtn");
  if (newBtn) newBtn.addEventListener("click", () => J.newChat());
  const delBtn = $("#delChatBtn");
  if (delBtn) delBtn.addEventListener("click", deleteChat);

  /* ---------- Mikrofon (konuşma tanıma) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recog = null;
  let listening = false;
  let recogBase = "";

  if (SR) {
    micBtn.disabled = false;
    micBtn.addEventListener("click", () => {
      if (listening) {
        try { recog && recog.stop(); } catch { /* yok */ }
        return;
      }
      startRecognition();
    });
  } else {
    micBtn.disabled = true;
    micBtn.title = "Bu tarayıcı konuşma tanımayı desteklemiyor. Yazabilirsin.";
    micBtn.setAttribute("aria-label", "Mikrofon desteklenmiyor");
    const hint = $("#micHint");
    if (hint) hint.textContent = "Mikrofon bu tarayıcıda yok; yazarak devam edebilirsin. (Konuşma için Chrome ya da Edge dene.)";
  }

  function startRecognition() {
    if (busy) return;
    try {
      recog = new SR();
      recog.lang = "tr-TR";
      recog.interimResults = true;
      recog.continuous = false;
      recog.maxAlternatives = 1;
      recogBase = chatInput.value ? chatInput.value.trim() + " " : "";
      let finalText = "";

      recog.onstart = () => {
        listening = true;
        micBtn.classList.add("listening");
        micBtn.title = "Dinliyorum… durdurmak için bas";
        J.toast("Dinliyorum… konuşabilirsin.", "", 1600);
      };
      recog.onresult = (ev) => {
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r.isFinal) finalText += r[0].transcript + " ";
          else interim += r[0].transcript;
        }
        chatInput.value = (recogBase + finalText + interim).trim();
      };
      recog.onerror = (ev) => {
        const err = ev && ev.error;
        if (err === "not-allowed" || err === "service-not-allowed") J.toast("Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver.", "", 5000);
        else if (err === "no-speech") J.toast("Ses duyamadım, tekrar dene.", "", 3000);
        else if (err === "network") J.toast("Konuşma tanıma için internet bağlantısı gerekli.", "", 4000);
      };
      recog.onend = () => {
        listening = false;
        micBtn.classList.remove("listening");
        micBtn.title = "Mikrofonla konuş";
        const val = chatInput.value.trim();
        if (val && val !== recogBase.trim()) submitText(val);
      };
      recog.start();
    } catch {
      J.toast("Mikrofon başlatılamadı. Yazabilirsin.", "", 3500);
      listening = false;
      micBtn.classList.remove("listening");
    }
  }

  /* ---------- Başlat ---------- */
  J.initChat = function () {
    const c = J.activeChat();
    if (c && !c.msgs.length) {
      c.msgs.push(makeWelcome());
      J.saveChats();
    }
    updateTtsButton();
    renderChatSelect();
    renderChat();
  };
})();
