/* Jarvis v2 — Gmail, Google Takvim (Google Identity Services) ve GitHub panelleri */
(function () {
  "use strict";
  const J = window.J;
  const { $, $$ } = J;

  const SCOPE = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.modify",
    "https://www.googleapis.com/auth/calendar.readonly",
  ].join(" ");

  const gState = { token: "", exp: 0, client: null, gisLoaded: false, gisLoading: false, email: "" };
  let gmailQuery = "";
  let unreadEstimate = 0;

  /* ================= GOOGLE GİRİŞİ ================= */
  function clientId() {
    return (J.settings.googleClientId || "").trim();
  }

  function gisLoad() {
    return new Promise((resolve, reject) => {
      if (gState.gisLoaded || (window.google && window.google.accounts && window.google.accounts.oauth2)) {
        gState.gisLoaded = true;
        resolve();
        return;
      }
      if (gState.gisLoading) {
        const t = setInterval(() => {
          if (gState.gisLoaded) { clearInterval(t); resolve(); }
        }, 100);
        setTimeout(() => { clearInterval(t); reject(new Error("gis-timeout")); }, 10000);
        return;
      }
      gState.gisLoading = true;
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.defer = true;
      s.onload = () => { gState.gisLoaded = true; gState.gisLoading = false; resolve(); };
      s.onerror = () => { gState.gisLoading = false; reject(new Error("gis-load")); };
      document.head.appendChild(s);
    });
  }

  function setStatus(el, text, cls) {
    const node = $(el);
    if (!node) return;
    node.textContent = text;
    node.className = "status-card" + (cls ? " " + cls : "");
    node.setAttribute("role", "status");
  }

  function tokenValid() {
    return !!gState.token && Date.now() < gState.exp - 30000;
  }

  async function googleSignIn() {
    const cid = clientId();
    if (!cid) {
      J.toast("Önce Ayarlar'dan Google istemci kimliğini gir.", "", 4000);
      return;
    }
    try {
      setStatus("#gmailStatus", "Google giriş penceresi açılıyor…");
      setStatus("#calStatus", "Google giriş penceresi açılıyor…");
      await gisLoad();
      if (!gState.client) {
        gState.client = window.google.accounts.oauth2.initTokenClient({
          client_id: cid,
          scope: SCOPE,
          callback: (resp) => {
            if (resp && resp.access_token) {
              gState.token = resp.access_token;
              gState.exp = Date.now() + (Number(resp.expires_in) || 3600) * 1000;
              gState.email = "";
              J.toast("Google hesabına bağlanıldı.", "", 2500);
              gmailUI();
              calUI();
              if (J.activeTab === "gmail") loadGmail();
              if (J.activeTab === "calendar") loadCalendar();
            } else {
              const msg = "Google girişi tamamlanmadı. Tekrar dene.";
              setStatus("#gmailStatus", msg, "warn");
              setStatus("#calStatus", msg, "warn");
            }
          },
          error_callback: (err) => {
            const t = err && err.type;
            if (t === "popup_closed") {
              setStatus("#gmailStatus", "Giriş penceresi kapandı. Hazır olduğunda tekrar dene.", "warn");
              setStatus("#calStatus", "Giriş penceresi kapandı. Hazır olduğunda tekrar dene.", "warn");
            } else if (t === "popup_failed_to_open") {
              setStatus("#gmailStatus", "Giriş penceresi açılamadı. Tarayıcı açılır pencerelere izin vermeli.", "err");
              setStatus("#calStatus", "Giriş penceresi açılamadı. Tarayıcı açılır pencerelere izin vermeli.", "err");
            } else {
              setStatus("#gmailStatus", "Google girişi başlatılamadı. Client ID'yi ve yetkili kaynak adresini kontrol et.", "err");
              setStatus("#calStatus", "Google girişi başlatılamadı. Client ID'yi ve yetkili kaynak adresini kontrol et.", "err");
            }
          },
        });
      }
      gState.client.requestAccessToken({ prompt: tokenValid() ? "" : "consent" });
    } catch {
      const msg = "Google giriş servisi yüklenemedi. İnternet bağlantını kontrol et.";
      setStatus("#gmailStatus", msg, "err");
      setStatus("#calStatus", msg, "err");
    }
  }

  function googleSignOut() {
    const t = gState.token;
    gState.token = "";
    gState.exp = 0;
    gState.email = "";
    try {
      if (t && window.google && window.google.accounts && window.google.accounts.oauth2) {
        window.google.accounts.oauth2.revoke(t, () => {});
      }
    } catch { /* yok */ }
    gmailUI();
    calUI();
    J.toast("Google bağlantısı kapatıldı.", "", 2200);
  }

  async function gfetch(url, opts) {
    const o = Object.assign({}, opts || {});
    o.headers = Object.assign({ Authorization: "Bearer " + gState.token }, o.headers || {});
    const res = await fetch(url, o);
    if (res.status === 401) {
      gState.token = "";
      gState.exp = 0;
      throw new Error("auth-expired");
    }
    return res;
  }

  /* ================= GMAIL ================= */
  function gmailUI() {
    const cid = clientId();
    const noCfg = $("#gmailNoConfig");
    const app = $("#gmailApp");
    if (!noCfg || !app) return;
    if (!cid) {
      noCfg.hidden = false;
      app.hidden = true;
      setStatus("#gmailStatus", "Google istemci kimliği girilmedi. Gmail paneli bağlantı modunda: Freebuff'taki Gmail hesabı bu siteye kapalıdır.", "warn");
      return;
    }
    noCfg.hidden = true;
    app.hidden = false;
    const signIn = $("#gmailSignIn");
    if (signIn) signIn.hidden = tokenValid();
    const signOut = $("#gmailSignOut");
    if (signOut) signOut.hidden = !tokenValid();
    if (tokenValid()) {
      setStatus("#gmailStatus", "Google hesabına bağlı." + (gState.email ? " (" + gState.email + ")" : "") + " Mail listesi aşağıda.", "ok");
    } else {
      setStatus("#gmailStatus", "Google istemci kimliği kayıtlı. Son mailleri görmek için “Google ile giriş yap”a bas.", "");
    }
  }

  function b64urlDecode(data) {
    try {
      let s = String(data || "").replace(/-/g, "+").replace(/_/g, "/");
      while (s.length % 4) s += "=";
      const bin = atob(s);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder("utf-8").decode(bytes);
    } catch {
      return "";
    }
  }

  function headerMap(headers) {
    const out = {};
    for (const h of headers || []) out[String(h.name || "").toLowerCase()] = h.value || "";
    return out;
  }

  function shortDate(v) {
    const d = new Date(v);
    if (isNaN(d.getTime())) return "";
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return J.fmtTime(d.getTime());
    return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
  }

  function findBodyText(payload) {
    if (!payload) return "";
    if (payload.mimeType === "text/plain" && payload.body && payload.body.data) return b64urlDecode(payload.body.data);
    if (payload.parts) {
      for (const p of payload.parts) {
        const t = findBodyText(p);
        if (t) return t;
      }
    }
    return "";
  }

  function findBodyHtml(payload) {
    if (!payload) return "";
    if (payload.mimeType === "text/html" && payload.body && payload.body.data) return b64urlDecode(payload.body.data);
    if (payload.parts) {
      for (const p of payload.parts) {
        const t = findBodyHtml(p);
        if (t) return t;
      }
    }
    return "";
  }

  function mailListMsg(text, cls) {
    const list = $("#gmailList");
    if (!list) return;
    list.textContent = "";
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = text;
    list.appendChild(li);
    if (cls) list.dataset.state = cls;
  }

  async function loadGmail() {
    gmailUI();
    if (!clientId() || !tokenValid()) {
      if (clientId()) mailListMsg("Son mailleri görmek için Google ile giriş yap.");
      return;
    }
    const summary = $("#gmailSummary");
    const detail = $("#gmailDetail");
    if (detail) detail.hidden = true;
    if (summary) summary.textContent = "Mailler yükleniyor…";
    mailListMsg("Yükleniyor…");
    try {
      const pRes = await gfetch("https://gmail.googleapis.com/gmail/v1/users/me/profile");
      if (!pRes.ok) throw new Error("profile-" + pRes.status);
      const profile = await pRes.json();
      gState.email = profile.emailAddress || "";
      gmailUI();
      try {
        const unreadRes = await gfetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=1&q=is%3Aunread");
        if (unreadRes.ok) unreadEstimate = Number((await unreadRes.json()).resultSizeEstimate) || 0;
      } catch { unreadEstimate = 0; }

      const q = gmailQuery ? "&q=" + encodeURIComponent(gmailQuery) : "";
      const lRes = await gfetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10" + q);
      if (!lRes.ok) throw new Error("list-" + lRes.status);
      const listData = await lRes.json();
      const ids = (listData.messages || []).map((m) => m.id);
      if (!ids.length) {
        mailListMsg(gmailQuery ? "“" + gmailQuery + "” için mail bulunamadı." : "Gelen kutusunda mail yok.");
        if (summary) summary.textContent = "Hesap: " + gState.email + " · Toplam " + (profile.messagesTotal || 0) + " mail";
        return;
      }
      const items = await Promise.all(
        ids.map(async (id) => {
          try {
            const r = await gfetch(
              "https://gmail.googleapis.com/gmail/v1/users/me/messages/" + encodeURIComponent(id) +
                "?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date"
            );
            if (!r.ok) return null;
            return await r.json();
          } catch {
            return null;
          }
        })
      );
      const list = $("#gmailList");
      list.textContent = "";
      let shown = 0;
      for (const m of items) {
        if (!m) continue;
        shown++;
        const h = headerMap(m.payload && m.payload.headers);
        const li = document.createElement("li");
        li.className = "item mail-item" + ((m.labelIds || []).includes("UNREAD") ? " unread" : "");
        li.tabIndex = 0;
        li.setAttribute("role", "button");
        li.dataset.id = m.id;

        const main = document.createElement("div");
        main.className = "mail-main";
        const from = document.createElement("span");
        from.className = "mail-from";
        from.textContent = (h.from || "Bilinmeyen gönderen").replace(/\s*<[^>]+>\s*/, " ");
        const subj = document.createElement("span");
        subj.className = "mail-subject";
        subj.textContent = h.subject || "(Konu yok)";
        const snip = document.createElement("span");
        snip.className = "mail-snip";
        snip.textContent = m.snippet || "";
        main.append(from, subj, snip);

        const date = document.createElement("span");
        date.className = "mail-date";
        date.textContent = shortDate(h.date);

        li.append(main, date);
        li.addEventListener("click", () => openMail(m.id));
        li.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openMail(m.id); }
        });
        list.appendChild(li);
      }
      if (!shown) mailListMsg("Mailler alınamadı. Biraz sonra tekrar dene.");
      if (summary) {
        summary.textContent =
          "Hesap: " + gState.email + " · " + shown + " mail" + (gmailQuery ? " (“" + gmailQuery + "”)" : " (son mailler)") +
          " · Toplam " + (profile.messagesTotal || 0) + " mail";
      }
    } catch (err) {
      const m = err && err.message;
      if (m === "auth-expired") {
        gmailUI();
        mailListMsg("Google oturumunun süresi doldu. “Google ile giriş yap”a tekrar bas.");
        if (summary) summary.textContent = "";
      } else if (m && (m.startsWith("list-403") || m.startsWith("profile-403"))) {
        mailListMsg("Gmail API izni yok ya da Gmail API projede etkin değil. Google Cloud'da Gmail API'yi aç ve tekrar giriş yap.");
        if (summary) summary.textContent = "";
      } else {
        mailListMsg("Mailler şu an alınamadı. İnternet bağlantını kontrol et ya da biraz sonra tekrar dene.");
        if (summary) summary.textContent = "";
      }
    }
  }

  async function openMail(id) {
    const detail = $("#gmailDetail");
    if (!detail) return;
    detail.hidden = false;
    detail.textContent = "";
    const loading = document.createElement("p");
    loading.className = "sub";
    loading.textContent = "Mail açılıyor…";
    detail.appendChild(loading);
    try {
      const r = await gfetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/" + encodeURIComponent(id) + "?format=full");
      if (!r.ok) throw new Error("msg-" + r.status);
      const m = await r.json();
      const h = headerMap(m.payload && m.payload.headers);
      let body = findBodyText(m.payload);
      if (!body) {
        const html = findBodyHtml(m.payload);
        if (html) {
          const doc = new DOMParser().parseFromString(html, "text/html");
          doc.querySelectorAll("script,style").forEach((n) => n.remove());
          body = (doc.body && doc.body.textContent) || "";
        }
      }
      body = body.replace(/\n{3,}/g, "\n\n").trim().slice(0, 6000);
      detail.textContent = "";

      const head = document.createElement("div");
      head.className = "detail-head";
      const h3 = document.createElement("h3");
      h3.textContent = h.subject || "(Konu yok)";
      const close = document.createElement("button");
      close.type = "button";
      close.className = "icon-btn-sm";
      close.setAttribute("aria-label", "Maili kapat");
      close.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>';
      close.addEventListener("click", () => { detail.hidden = true; });
      head.append(h3, close);

      const meta = document.createElement("p");
      meta.className = "sub";
      meta.textContent = (h.from || "") + (h.date ? " · " + h.date : "");

      const bodyEl = document.createElement("div");
      bodyEl.className = "detail-body";
      bodyEl.textContent = body || m.snippet || "(Mail içeriği boş görünüyor. Gmail'de açıp bakabilirsin.)";

      const actions = document.createElement("div");
      actions.className = "detail-actions";

      const open = document.createElement("a");
      open.className = "btn btn-ghost btn-sm";
      open.href = "https://mail.google.com/mail/u/0/#all/" + encodeURIComponent(id);
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      open.textContent = "Gmail'de aç";

      const unread = (m.labelIds || []).includes("UNREAD");
      const readBtn = document.createElement("button");
      readBtn.type = "button";
      readBtn.className = "btn btn-sm";
      readBtn.textContent = unread ? "Okundu işaretle" : "Okundu ✓";
      readBtn.disabled = !unread;
      readBtn.addEventListener("click", async () => {
        readBtn.disabled = true;
        readBtn.textContent = "İşaretleniyor…";
        try {
          const mr = await gfetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/" + encodeURIComponent(id) + "/modify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ removeLabelIds: ["UNREAD"] }),
          });
          if (!mr.ok) throw new Error("modify-" + mr.status);
          readBtn.textContent = "Okundu ✓";
          const li = document.querySelector('#gmailList .mail-item[data-id="' + String(id).replace(/"/g, "") + '"]');
          if (li) li.classList.remove("unread");
          J.toast("Mail okundu olarak işaretlendi.", "", 2200);
        } catch (err) {
          const msg = err && err.message;
          readBtn.disabled = false;
          readBtn.textContent = "Okundu işaretle";
          if (msg === "auth-expired") {
            J.toast("Google oturumunun süresi doldu. Tekrar giriş yap.", "", 4000);
            gmailUI();
          } else {
            J.toast("Okundu işaretlenemedi. Gmail izni (değiştirme) verilmemiş olabilir. Gmail'de açıp işaretleyebilirsin.", "", 4500);
          }
        }
      });

      actions.append(open, readBtn);
      detail.append(head, meta, bodyEl, actions);
    } catch {
      detail.textContent = "";
      const p = document.createElement("p");
      p.className = "sub";
      p.textContent = "Mail açılamadı. İnternet bağlantını kontrol et ya da Gmail'de aç.";
      detail.appendChild(p);
    }
  }

  /* ================= GOOGLE TAKVİM ================= */
  function calUI() {
    const cid = clientId();
    const noCfg = $("#calNoConfig");
    const app = $("#calApp");
    if (!noCfg || !app) return;
    if (!cid) {
      noCfg.hidden = false;
      app.hidden = true;
      setStatus("#calStatus", "Google istemci kimliği girilmedi. Takvim paneli bağlantı modunda.", "warn");
      return;
    }
    noCfg.hidden = true;
    app.hidden = false;
    const signIn = $("#calSignIn");
    if (signIn) signIn.hidden = tokenValid();
    if (tokenValid()) setStatus("#calStatus", "Google hesabına bağlı. Yaklaşan etkinlikler aşağıda.", "ok");
    else setStatus("#calStatus", "Google istemci kimliği kayıtlı. Etkinlikleri görmek için “Google ile giriş yap”a bas.", "");
  }

  function calMsg(text) {
    const list = $("#calList");
    if (!list) return;
    list.textContent = "";
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = text;
    list.appendChild(li);
  }

  async function loadCalendar(todayOnly) {
    calUI();
    if (!clientId() || !tokenValid()) {
      if (clientId()) calMsg("Etkinlikleri görmek için Google ile giriş yap.");
      return;
    }
    const summary = $("#calSummary");
    if (summary) summary.textContent = "Etkinlikler yükleniyor…";
    calMsg("Yükleniyor…");
    try {
      const now = new Date();
      const end = todayOnly ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : new Date(now.getTime() + 30 * 24 * 3600 * 1000);
      const url =
        "https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=12" +
        "&timeMin=" + encodeURIComponent(now.toISOString()) + "&timeMax=" + encodeURIComponent(end.toISOString());
      const r = await gfetch(url);
      if (r.status === 403) {
        calMsg("Takvim API izni yok ya da Google Takvim API projede etkin değil.");
        if (summary) summary.textContent = "";
        return;
      }
      if (!r.ok) throw new Error("cal-" + r.status);
      const data = await r.json();
      const items = (data.items || []).filter((ev) => !todayOnly || ((ev.start && ev.start.dateTime) ? new Date(ev.start.dateTime).toDateString() === now.toDateString() : ev.start && ev.start.date === now.toISOString().slice(0, 10)));
      if (!items.length) {
        calMsg("Önümüzdeki 30 günde etkinlik yok.");
        if (summary) summary.textContent = "Birincil takvim · 0 etkinlik";
        return;
      }
      const list = $("#calList");
      list.textContent = "";
      for (const ev of items) {
        const li = document.createElement("li");
        li.className = "item";
        const main = document.createElement("div");
        main.className = "rem-main";
        const when = document.createElement("span");
        when.className = "rem-when";
        if (ev.start && ev.start.dateTime) {
          const a = new Date(ev.start.dateTime);
          const b = ev.end && ev.end.dateTime ? new Date(ev.end.dateTime) : null;
          when.textContent = a.toLocaleString("tr-TR", { day: "2-digit", month: "long", weekday: "short", hour: "2-digit", minute: "2-digit" }) +
            (b ? " – " + b.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "");
        } else {
          const d = new Date((ev.start && ev.start.date) + "T12:00:00");
          when.textContent = d.toLocaleDateString("tr-TR", { day: "2-digit", month: "long", weekday: "short" }) + " · tüm gün";
        }
        const title = document.createElement("span");
        title.className = "item-text";
        title.textContent = ev.summary || "(Başlıksız etkinlik)";
        main.append(when, title);
        if (ev.location) {
          const loc = document.createElement("span");
          loc.className = "rem-time";
          loc.textContent = "Konum: " + ev.location;
          main.appendChild(loc);
        }
        li.appendChild(main);
        if (ev.htmlLink) {
          const a = document.createElement("a");
          a.className = "icon-btn-sm";
          a.href = ev.htmlLink;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.title = "Takvim'de aç";
          a.setAttribute("aria-label", "Etkinliği Takvim'de aç");
          a.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-ext"/></svg>';
          li.appendChild(a);
        }
        list.appendChild(li);
      }
      if (summary) summary.textContent = todayOnly ? "Bugün · " + items.length + " etkinlik" : "Birincil takvim · önümüzdeki 30 gün · " + items.length + " etkinlik";
    } catch (err) {
      const m = err && err.message;
      if (m === "auth-expired") {
        calUI();
        calMsg("Google oturumunun süresi doldu. “Google ile giriş yap”a tekrar bas.");
      } else {
        calMsg("Takvim etkinlikleri şu an alınamadı. İnternet bağlantını kontrol et ya da biraz sonra tekrar dene.");
      }
      if (summary) summary.textContent = "";
    }
  }

  /* ================= GITHUB ================= */
  function ghUI() {
    const user = (J.settings.githubUser || "").trim().replace(/^@/, "");
    const noCfg = $("#ghNoConfig");
    const app = $("#ghApp");
    if (!noCfg || !app) return false;
    if (!user) {
      noCfg.hidden = false;
      app.hidden = true;
      setStatus("#ghStatus", "GitHub kullanıcı adı girilmedi. GitHub paneli bağlantı modunda: sahte depo ya da commit gösterilmez.", "warn");
      return false;
    }
    noCfg.hidden = true;
    app.hidden = false;
    const label = $("#ghUserLabel");
    if (label) label.textContent = "@" + user;
    setStatus("#ghStatus", "GitHub bağlantısı hazır: @" + user, "ok");
    return true;
  }

  function ghMsg(text) {
    const list = $("#ghList");
    if (!list) return;
    list.textContent = "";
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = text;
    list.appendChild(li);
  }

  async function ghFetch(url) {
    const headers = { Accept: "application/vnd.github+json" };
    const token = (J.settings.githubToken || "").trim();
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetch(url, { headers: headers });
    return res;
  }

  async function loadGitHub() {
    if (!ghUI()) return;
    const user = (J.settings.githubUser || "").trim().replace(/^@/, "");
    const summary = $("#ghSummary");
    if (summary) summary.textContent = "GitHub yükleniyor…";
    ghMsg("Yükleniyor…");
    if (!navigator.onLine) {
      ghMsg("Çevrimdışısın; GitHub için internet gerekli.");
      if (summary) summary.textContent = "";
      return;
    }
    try {
      const r = await ghFetch("https://api.github.com/users/" + encodeURIComponent(user) + "/repos?sort=pushed&per_page=8&type=owner");
      if (r.status === 404) {
        ghMsg("“" + user + "” adlı GitHub kullanıcısı bulunamadı. Ayarlar'dan kullanıcı adını kontrol et.");
        if (summary) summary.textContent = "";
        return;
      }
      if (r.status === 403 || r.status === 429) {
        ghMsg("GitHub API sınırı doldu (anahtarsız saatte 60 istek). Biraz sonra dene ya da Ayarlar'dan erişim anahtarı ekle.");
        if (summary) summary.textContent = "";
        return;
      }
      if (!r.ok) throw new Error("gh-" + r.status);
      const repos = await r.json();
      if (!Array.isArray(repos) || !repos.length) {
        ghMsg("Bu hesapta görünür depo yok.");
        if (summary) summary.textContent = "";
        return;
      }
      const list = $("#ghList");
      list.textContent = "";
      let privateSummary = "";
      if ((J.settings.githubToken || "").trim()) {
        try {
          const [nr, ir] = await Promise.all([
            ghFetch("https://api.github.com/notifications?all=false&per_page=20"),
            ghFetch("https://api.github.com/issues?filter=assigned&state=open&per_page=20"),
          ]);
          if (nr.ok) privateSummary += "Okunmamış bildirim: " + (await nr.json()).length + ". ";
          if (ir.ok) privateSummary += "Atandığın açık issue/PR: " + (await ir.json()).length + ".";
        } catch { /* repo bilgileri yine gösterilir */ }
      }

      for (const repo of repos) {
        const li = document.createElement("li");
        li.className = "item";
        const main = document.createElement("div");
        main.className = "rem-main";

        const title = document.createElement("a");
        title.href = repo.html_url;
        title.target = "_blank";
        title.rel = "noopener noreferrer";
        title.className = "item-text";
        title.style.fontWeight = "700";
        title.textContent = repo.name + (repo.private ? " 🔒" : "");

        const meta = document.createElement("span");
        meta.className = "rem-time";
        meta.textContent =
          (repo.description ? repo.description + " · " : "") +
          (repo.language ? repo.language + " · " : "") +
          "★ " + (repo.stargazers_count || 0) +
          (repo.pushed_at ? " · " + new Date(repo.pushed_at).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" }) : "");

        main.append(title, meta);
        li.appendChild(main);
        list.appendChild(li);

        // Son commit'ler (ilk 4 depo için)
        if (repos.indexOf(repo) < 4) {
          try {
            const cr = await ghFetch("https://api.github.com/repos/" + encodeURIComponent(repo.full_name) + "/commits?per_page=3");
            if (cr.ok) {
              const commits = await cr.json();
              if (Array.isArray(commits) && commits.length) {
                const ul = document.createElement("ul");
                ul.className = "list";
                ul.style.marginTop = "6px";
                ul.style.paddingLeft = "10px";
                for (const c of commits) {
                  const cli = document.createElement("li");
                  cli.className = "rem-time";
                  cli.style.overflowWrap = "anywhere";
                  const sha = c.sha ? String(c.sha).slice(0, 7) : "";
                  const msg = (c.commit && c.commit.message ? String(c.commit.message).split("\n")[0] : "(mesaj yok)").slice(0, 90);
                  const date = c.commit && c.commit.author && c.commit.author.date
                    ? new Date(c.commit.author.date).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" })
                    : "";
                  cli.textContent = sha + " · " + msg + (date ? " · " + date : "");
                  ul.appendChild(cli);
                }
                main.appendChild(ul);
              }
            }
          } catch { /* commit alınamadı, depo yine görünür */ }
        }
      }
      if (summary) summary.textContent = repos.length + " depo · " + (privateSummary || "bildirim ve issue ayrıntıları için Ayarlar'a GitHub erişim anahtarı ekle.");
    } catch {
      ghMsg("GitHub verileri şu an alınamadı. İnternet bağlantını kontrol et ya da biraz sonra tekrar dene.");
      if (summary) summary.textContent = "";
    }
  }

  /* ================= BAĞLAMA ================= */
  J.cloudRefresh = function () {
    gmailUI();
    calUI();
    ghUI();
  };

  J.refreshCloudSummary = async function () {
    const mail = $("#overviewMail"), calendar = $("#overviewCalendar"), github = $("#overviewGitHub");
    if (mail) mail.textContent = "Gmail yenileniyor…";
    if (calendar) calendar.textContent = "Takvim yenileniyor…";
    if (github) github.textContent = "GitHub yenileniyor…";
    await Promise.all([loadGmail(), loadCalendar(true), loadGitHub()]);
    const mailRows = $$("#gmailList .mail-item").slice(0, 3);
    const mailText = !tokenValid() ? "Google ile giriş yapılmadı." : "Okunmamış: " + unreadEstimate + "\n" + (mailRows.length ? mailRows.map((n) => n.querySelector(".mail-from")?.textContent + " — " + n.querySelector(".mail-subject")?.textContent).join("\n") : "Son mail görünmüyor.");
    const calText = !tokenValid() ? "Google ile giriş yapılmadı." : ($$("#calList .item").map((n) => n.innerText.replace(/\s+/g, " ").trim()).join("\n") || "Bugün etkinlik yok.");
    const ghText = !(J.settings.githubUser || "").trim() ? "Ayarlar'da GitHub kullanıcı adını kaydet." : (($$("#ghList .item").length || 0) + " depo. " + (("#ghSummary" && $("#ghSummary")) ? $("#ghSummary").textContent : ""));
    if (mail) mail.textContent = mailText;
    if (calendar) calendar.textContent = calText;
    if (github) github.textContent = ghText;
    return "Gmail:\n" + mailText + "\n\nBugünkü takvim:\n" + calText + "\n\nGitHub:\n" + ghText;
  };

  const overviewRefresh = $("#overviewRefresh");
  if (overviewRefresh) overviewRefresh.addEventListener("click", async () => {
    overviewRefresh.disabled = true;
    try { await J.refreshCloudSummary(); } finally { overviewRefresh.disabled = false; }
  });

  J.initCloud = function () {
    gmailUI();
    calUI();
    ghUI();

    const bindSign = (sel) => {
      const b = $(sel);
      if (b) b.addEventListener("click", googleSignIn);
    };
    bindSign("#gmailSignIn");
    bindSign("#calSignIn");

    const gOut = $("#gmailSignOut");
    if (gOut) gOut.addEventListener("click", googleSignOut);

    const gRef = $("#gmailRefresh");
    if (gRef) gRef.addEventListener("click", loadGmail);
    const cRef = $("#calRefresh");
    if (cRef) cRef.addEventListener("click", loadCalendar);
    const hRef = $("#ghRefresh");
    if (hRef) hRef.addEventListener("click", loadGitHub);

    const gs = $("#gmailSearchForm");
    if (gs) {
      gs.addEventListener("submit", (e) => {
        e.preventDefault();
        gmailQuery = ($("#gmailQuery") ? $("#gmailQuery").value : "").trim();
        loadGmail();
      });
    }

    J.onTabShow("gmail", () => {
      if (tokenValid()) loadGmail();
      else gmailUI();
    });
    J.onTabShow("calendar", () => {
      if (tokenValid()) loadCalendar();
      else calUI();
    });
    J.onTabShow("github", () => loadGitHub());
  };
})();
