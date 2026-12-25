// Jarvis — Cloudflare Worker: statik dosyalar + /api/search (anahtarsız arama)
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function json(data, status = 200, cache = "public, max-age=300") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function decodeEntities(s) {
  return String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

async function ddgSearch(q) {
  const res = await fetch("https://html.duckduckgo.com/html/", {
    method: "POST",
    headers: {
      "User-Agent": UA,
      "Content-Type": "application/x-www-form-urlencoded",
      "Accept": "text/html,application/xhtml+xml",
      "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.7",
    },
    body: "q=" + encodeURIComponent(q),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const html = await res.text();
  const out = [];

  const heads = [];
  const reA = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = reA.exec(html)) && heads.length < 8) {
    heads.push({ href: m[1], title: decodeEntities(m[2]) });
  }
  const snips = [];
  const reS = /class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div)>/g;
  while ((m = reS.exec(html)) && snips.length < 8) {
    snips.push(decodeEntities(m[1]));
  }

  for (let i = 0; i < heads.length; i++) {
    let u = heads[i].href;
    try {
      if (u.startsWith("//")) u = "https:" + u;
      const parsed = new URL(u, "https://duckduckgo.com");
      const uddg = parsed.searchParams.get("uddg");
      if (uddg) u = decodeURIComponent(uddg);
    } catch {
      continue;
    }
    if (!/^https?:\/\//.test(u)) continue;
    if (/duckduckgo\.com\/(y\.js|l\/)/.test(u)) continue;
    if (!heads[i].title) continue;
    out.push({ title: heads[i].title, url: u, snippet: snips[i] || "" });
  }
  return out.slice(0, 6);
}

async function wikiSearch(q) {
  const api =
    "https://tr.wikipedia.org/w/api.php?action=query&list=search&srlimit=6&format=json&srsearch=" +
    encodeURIComponent(q);
  const res = await fetch(api, {
    headers: { "User-Agent": "JarvisAsistan/1.0 (freebuff.site)", "Accept": "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const hits = (data && data.query && data.query.search) || [];
  return hits.map((r) => ({
    title: r.title,
    url: "https://tr.wikipedia.org/wiki/" + encodeURIComponent(String(r.title).replace(/ /g, "_")),
    snippet: decodeEntities(r.snippet || ""),
  }));
}

function searchLinks(q) {
  const e = encodeURIComponent(q);
  return [
    { label: "Google'da ara", url: "https://www.google.com/search?q=" + e },
    { label: "DuckDuckGo'da ara", url: "https://duckduckgo.com/?q=" + e },
    { label: "Bing'de ara", url: "https://www.bing.com/search?q=" + e },
    { label: "YouTube'da ara", url: "https://www.youtube.com/results?search_query=" + e },
    { label: "Vikipedi'de ara", url: "https://tr.wikipedia.org/w/index.php?search=" + e },
  ];
}

async function handleAI(request) {
  if (request.method !== "POST") return json({ error: "POST required" }, 405, "no-store");
  const authorization = request.headers.get("Authorization") || "";
  if (!/^Bearer\s+\S+/i.test(authorization)) return json({ error: "Bearer API key required" }, 401, "no-store");
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400, "no-store"); }
  if (!body || typeof body !== "object" || !Array.isArray(body.messages)) return json({ error: "Invalid chat request" }, 400, "no-store");
  const upstream = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": authorization, "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(55000),
  });
  return new Response(upstream.body, { status: upstream.status, headers: {
    "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8",
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
  }});
}

async function handleSearch(url) {
  const q = (url.searchParams.get("q") || "").trim().slice(0, 200);
  if (!q) return json({ error: "Arama sorgusu boş." }, 400, "no-store");

  let results = [];
  let source = "none";

  try {
    results = await ddgSearch(q);
    if (results.length) source = "duckduckgo";
  } catch {
    results = [];
  }

  if (!results.length) {
    try {
      results = await wikiSearch(q);
      if (results.length) source = "wikipedia";
    } catch {
      results = [];
    }
  }

  return json({ query: q, source, results, links: searchLinks(q) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/search" && request.method === "GET") {
      return handleSearch(url);
    }
    if (url.pathname === "/api/ai") return handleAI(request);
    if (url.pathname === "/api/health") {
      return json({ ok: true }, 200, "no-store");
    }

    const res = await env.ASSETS.fetch(request);
    if (res.status === 404 && request.method === "GET" && !url.pathname.includes(".")) {
      return env.ASSETS.fetch(new Request(new URL("/", url), request));
    }
    return res;
  },
};
