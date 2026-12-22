/* TPB-App · gebaut aus TPB-Backup/app-werkzeug/quelle/app/ (21 Module). Nicht von Hand ändern. */
(function () {
  "use strict";

  /* ---------- Verbindung zu Supabase (öffentliche Adresse und öffentlicher Schlüssel; geschützt durch die Rechte in der Datenbank) ---------- */
  var SB_URL = "https://vibrpjzjwpzifpljjukp.supabase.co";
  var SB_KEY = "sb_publishable_lVHKTlObiihOnrm-724Wdg_oPmVxItB";
  var UI_KEY = "tpb-beta-ui";
  var VERSION_LABEL = "Version 13.7 · Stand 22.12.2026";

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  if (!window.supabase || !window.supabase.createClient) {
    document.getElementById("app").innerHTML = '<main class="screen"><p class="banner">Die App konnte nicht geladen werden. Bitte Verbindung prüfen und die App neu öffnen.</p></main>';
    return;
  }
  var sb = window.supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "tpb-auth" }
  });

  /* ---------- Register, Plätze ---------- */
  var REGS = ["Trompete", "Horn", "Posaune", "Tenorhorn", "Tuba", "Pauke", "Schlagzeug"];
  var REG_SHORT = { Trompete: "Trp", Horn: "Hr", Posaune: "Pos", Tenorhorn: "Thr", Tuba: "Tb", Pauke: "Pk", Schlagzeug: "Schlgz." };
  var SEATS = [];
  var SEAT = {};
  var SEAT_IDX = {};

  /* ---------- Werkzeuge (öffnen in der App) ---------- */
  /* Härtungsplan C1: Die Werkzeuge ziehen mit der App zur Organisation (gleiche Adresse, gemeinsame Anmeldung „tpb-auth“).
     Übergang: resolveTools prüft zuerst die neue, dann die alte Adresse; „url“ gilt, bis die Probe antwortet (die alte Adresse
     leitet nach dem Umzug selbst weiter). Nach dem Umzug nur noch die neue Adresse. */
  var TOOLS = [
    { id: "buehne", title: "Bühnenplaner", sub: "Bühnenpläne je Programm", url: "https://leouli23.github.io/TPB-B-hnenplan/",
      urls: ["https://thephilharmonicbrass.github.io/TPB-B-hnenplan/", "https://leouli23.github.io/TPB-B-hnenplan/"] },
    { id: "instr", title: "Instrumentenübersicht", sub: "Schlagwerk-Disposition je Stück, wächst mit dem Notenarchiv", url: "https://leouli23.github.io/TPB-Schlagwerk-Disposition/",
      urls: ["https://thephilharmonicbrass.github.io/TPB-Schlagwerk-Disposition/", "https://leouli23.github.io/TPB-Schlagwerk-Disposition/"] }
  ];
  function resolveTools() {
    TOOLS.forEach(function (t) {
      if (!t.urls || !window.fetch) return;
      (function next(i) {
        if (i >= t.urls.length) return;
        fetch(t.urls[i], { method: "HEAD", cache: "no-store" }).then(function (res) {
          if (res.ok) { t.url = t.urls[i]; } else { next(i + 1); }
        }).catch(function () { /* nicht erreichbar: bisherige Adresse bleibt */ });
      })(0);
    });
  }
  function toolById(id) { return TOOLS.filter(function (t) { return t.id === id; })[0]; }

  /* ---------- Sparten der Leitung ---------- */
  var SPARTEN = [
    { id: "vorstand", title: "Vorstand", sub: "Verträge, Grundsatzentscheidungen",
      icon: '<path d="M12 3l8 4H4z M5 9h14M6 9v8M10 9v8M14 9v8M18 9v8M4 20h16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' },
    { id: "medien", title: "Medien & Social Media", sub: "Online-Präsenz, Presse, Fotos und Videos",
      icon: '<rect x="3" y="6" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12.5" r="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 6l1.5-2h5L16 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' },
    { id: "finanzen", title: "Finanzen", sub: "Budget, Gagen, Abrechnungen",
      icon: '<rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 9.5v5M18 9.5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' },
    { id: "reise", title: "Reiseleitung & Tourneeplanung", sub: "Reisen, Hotels, Abfahrten, Tourpläne",
      icon: '<path d="M3 14l18-7-6 13-3-5z M12 15l9-8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' },
    { id: "musik", title: "Musikalische Leitung", sub: "Programm, Besetzung, Proben",
      icon: '<path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="7" cy="18" rx="2.5" ry="2" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="17" cy="16" rx="2.5" ry="2" fill="none" stroke="currentColor" stroke-width="1.6"/>' }
  ];
  function sparteById(id) { return SPARTEN.filter(function (s) { return s.id === id; })[0]; }
  var SPARTE_TITLE = {};
  SPARTEN.forEach(function (s) { SPARTE_TITLE[s.id] = s.title; });

  /* ---------- Zustand der Oberfläche (nur dieses Gerät) ---------- */
  var ui = { tab: "start", pid: null, view: null, filter: "alle", fs: "1", archiv: {} };
  try {
    var savedUi = JSON.parse(localStorage.getItem(UI_KEY) || "null");
    if (savedUi) { ui.tab = savedUi.tab || "start"; ui.filter = savedUi.filter || "alle"; ui.fs = savedUi.fs || "1"; }
  } catch (e) { /* ohne Speicher */ }
  function saveUi() { try { localStorage.setItem(UI_KEY, JSON.stringify({ tab: ui.tab, filter: ui.filter, fs: ui.fs })); } catch (e) { /* ohne Speicher */ } }

  /* ---------- Daten ---------- */
  var phase = "boot"; /* boot · login · noaccess · error · app */
  var me = null;
  var userEmail = "";
  var projects = [];
  var documents = [];
  var stagePlans = [];
  var readReqs = [];
  var pendingHash = location.hash || "";
  var APP_ART = /\/beta\//.test(location.pathname) ? "beta" : "haupt";
  /* Pfad zu den Dateien im Hauptordner (Logo, Datenschutz): unter /beta/ eine Ebene höher */
  var BASIS = APP_ART === "beta" ? "../" : "";
  var pushOn = false;
  var members = [];
  var emails = {};
  var lastLoad = 0;
  var loadErr = "";
  var login = { step: "email", email: "", error: "", info: "", cooldownUntil: 0 };

  /* ---------- Offline (F-034): letzter Stand und Dateien auf dem Gerät ---------- */
  var OFF_KEY = "tpb-offline-stand";
  var MANUAL_KEY = "tpb-offline-manuell";
  var DATEI_CACHE = "tpb-dateien-v1";
  var offline = false;      /* letzter Ladeversuch ohne Netz: Anzeige aus dem gespeicherten Stand */
  var standIso = "";        /* Zeitpunkt des angezeigten Stands */
  var offlineIds = {};      /* Dateien, die auf diesem Gerät gespeichert sind */
  function readSnap() { try { return JSON.parse(localStorage.getItem(OFF_KEY) || "null"); } catch (e) { return null; } }
  function writeSnap(raw) { try { localStorage.setItem(OFF_KEY, JSON.stringify(raw)); } catch (e) { /* Speicher voll oder gesperrt */ } }
  function manualList() { try { return JSON.parse(localStorage.getItem(MANUAL_KEY) || "[]"); } catch (e) { return []; } }
  function setManual(list) { try { localStorage.setItem(MANUAL_KEY, JSON.stringify(list)); } catch (e) { /* ohne Speicher */ } }
  function isNetErr(e) {
    var m = (e && (e.message || e.msg || e.name)) || String(e || "");
    return !navigator.onLine || /fetch|network|Load failed|NetworkError|AuthRetryableFetchError|timeout/i.test(m);
  }
  function standText(iso) {
    try {
      var d = new Date(iso);
      return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + ". " +
        String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    } catch (e) { return ""; }
  }
  function fileUrl(id) { return new URL(swScope() + "datei/" + encodeURIComponent(id), location.href).href; }

  function isLead() { return !!(me && me.is_leitung); }
  /* Administrator (F-067, Migration 013): Löschregel-Hinweis und Aufschub nur für ihn */
  function isAdmin() { return !!(me && me.is_admin); }
  /* Besetzungsrecht (Leo 03.12.2026, Migration 014): Namen, Stammplätze und die Besetzung aller Projekte ändern.
     Nur aus der eigenen Mitgliedszeile gelesen; gesetzt wird es nur per SQL. */
  function canBesetzen() { return !!(me && me.active && me.darf_besetzen); }
  /* Register (Leo 03.12.2026, F-064): Posaune mit Tenorhorn, Schlagzeug mit Pauke */
  var GRUPPE = { Trompete: "Trompete", Horn: "Horn", Posaune: "Posaune", Tenorhorn: "Posaune", Tuba: "Tuba", Schlagzeug: "Schlagwerk", Pauke: "Schlagwerk" };
  function gruppe(reg) { return GRUPPE[reg] || null; }
  function myGruppe() { return me && me.active ? gruppe(me.register) : null; }
  function inMyRegister(sid) { var g = myGruppe(); return !!(g && SEAT[sid] && gruppe(SEAT[sid].reg) === g); }
  /* Platz bearbeiten (Zusage, Aushilfe, Platztausch): Leitung überall, Mitglieder im eigenen Register */
  function canSeat(p, sid) { return isLead() || (canBesetzen() && !!p && !archived(p)) || (p && p.status === "zugesagt" && inMyRegister(sid)); }
  /* Bühnenpläne speichern dürfen Leitung, Pauke und Schlagzeug (wie in der Datenbank, 008) */
  function canEditStage() { return !!(me && (me.is_leitung || me.register === "Pauke" || me.register === "Schlagzeug")); }
  function mySeat() { return me ? me.seat : null; }
  function one(x) { return Array.isArray(x) ? (x[0] || null) : (x || null); }
  function chk(res) { if (res && res.error) throw res.error; return res; }

  function mapProject(p) {
    var resp = {};
    var players = {};
    var seats = (p.project_seats || []).map(function (ps) {
      var r = one(ps.responses);
      var s = one(ps.substitutes);
      var o = { r: r ? r.answer : "offen" };
      if (r && r.reminded_at) o.reminded = true;
      if (s) { o.sub = s.status; if (s.name) o.subName = s.name; }
      if (ps.member_id) players[ps.seat] = ps.member_id;
      resp[ps.seat] = o;
      return ps.seat;
    }).filter(function (sid) { return SEAT[sid]; }).sort(function (a, b) { return SEAT_IDX[a] - SEAT_IDX[b]; });
    var days = (p.project_days || []).slice().sort(function (a, b) {
      return a.day < b.day ? -1 : a.day > b.day ? 1 : (a.sort - b.sort);
    }).map(function (d) {
      return { id: d.id, d: d.day, e: d.day_end, t: d.time_text, type: d.type, text: d.text, place: d.place, confirmed: d.confirmed };
    });
    return { id: p.id, slug: p.slug, title: p.title, status: p.status, start: p.start_date, end: p.end_date,
      rangeLabel: p.range_label, conductor: p.conductor, hint: p.hint, seats: seats, days: days, resp: resp, players: players,
      /* Löschregel mit Vorwarnung (Migration 012): fehlen die Felder (ältere Datenbank), gilt die Datumsregel */
      loeschFelder: p.daten_geloescht_am !== undefined, deletedAt: p.daten_geloescht_am || null,
      aufschub: p.loeschung_aufgeschoben_bis || null, vorgewarnt: p.loeschung_vorgewarnt_am || null };
  }

  var PROJ_SEL = "id,slug,title,status,start_date,end_date,range_label,conductor,hint," +
    "project_days(id,day,day_end,time_text,type,text,place,confirmed,sort)," +
    "project_seats(seat,member_id,responses(answer,reminded_at,answered_by,updated_at),substitutes(status,note,name))";
  /* Mit den Feldern der Löschregel (012); fehlen sie in der Datenbank noch, ohne sie */
  async function loadProjects() {
    var r = await sb.from("projects").select(PROJ_SEL + ",daten_geloescht_am,loeschung_aufgeschoben_bis,loeschung_vorgewarnt_am");
    if (r.error && !isNetErr(r.error)) r = await sb.from("projects").select(PROJ_SEL);
    return r;
  }

  async function loadAll(silent) {
    if (!silent) {
      var first = phase === "boot" && readSnap();
      if (first) {
        /* sofort mit dem letzten Stand öffnen, im Hintergrund frisch laden (F-034) */
        applyRaw(first); phase = "app"; render(); refreshOfflineIds();
      } else { phase = "boot"; render(); }
    }
    try {
      var u = await sb.auth.getUser();
      if (u.error || !u.data || !u.data.user) {
        if (u.error && isNetErr(u.error)) throw u.error;
        clearOffline();
        phase = "login"; me = null; render(); return;
      }
      userEmail = u.data.user.email || "";
      /* Administrator (013) und Besetzungsrecht (014) nur aus der eigenen Zeile; fehlt eine Spalte noch, ohne sie */
      var meCols = ["id,name,register,seat,is_leitung,is_admin,darf_besetzen,sparte,active,user_id", "id,name,register,seat,is_leitung,is_admin,sparte,active,user_id", "id,name,register,seat,is_leitung,sparte,active,user_id"];
      var r1 = null;
      for (var ci = 0; ci < meCols.length; ci++) {
        r1 = await sb.from("members").select(meCols[ci]).eq("user_id", u.data.user.id).maybeSingle();
        if (!r1.error || isNetErr(r1.error)) break;
      }
      chk(r1);
      me = r1.data;
      if (!me || !me.active) { clearOffline(); phase = "noaccess"; render(); return; }
      var res = await Promise.all([
        sb.from("seats").select("id,register,label,sort").order("sort"),
        loadProjects(),
        sb.from("documents").select("id,sparte,stage,title,kind,url,storage_path,file_type,file_size,project_id,created_by,created_at").order("created_at", { ascending: false }),
        sb.from("members").select("id,name,register,seat,is_leitung,is_admin,sparte,active,user_id").order("name"),
        isLead() ? sb.from("member_emails").select("member_id,email") : Promise.resolve({ data: [] }),
        sb.from("stage_plans").select("id,title,project_id,updated_at").order("updated_at", { ascending: false }),
        sb.from("read_requests").select("document_id,member_id,requested_by,requested_at,read_at,reminded_at"),
        /* Pinnboard (018): fehlt die Tabelle, bleibt das Brett ausgeblendet */
        sb.from("pinn_karten").select("id,von,an,an_person,an_register,art,text,frist,project_id,pruef_status,geprueft_von,umfrage_optionen,umfrage_offen,umfrage_id,anzahl,erstellt_am,erledigt_am,loeschen_am,absender_gesehen_am," +
          "pinn_empfaenger(karte_id,member_id,gelesen_am,erledigt_am,gesehen_am,angepinnt,ausgeblendet),pinn_antworten(id,karte_id,von,text,system,erstellt_am),pinn_stimmen(karte_id,member_id,option)"),
        /* Reiseplan (020): fehlt die Tabelle, bleibt er ausgeblendet */
        sb.from("reise_plaene").select(RP_SEL)
      ]);
      res.slice(0, 5).forEach(chk);
      var raw = {
        uid: u.data.user.id, email: userEmail, me: me, stand: new Date().toISOString(),
        seats: res[0].data, projects: res[1].data, documents: res[2].data || [], members: res[3].data || [],
        emails: res[4].data || [],
        /* Bühnenpläne und Leseaufforderungen: fehlt die Tabelle, läuft die App ohne sie weiter */
        stagePlans: res[5] && !res[5].error ? (res[5].data || []) : [],
        readReqs: res[6] && !res[6].error ? (res[6].data || []) : [],
        pinn: res[7] && !res[7].error ? pinnFlach(res[7].data || []) : null,
        reise: res[8] && !res[8].error ? (res[8].data || []) : null
      };
      applyRaw(raw);
      offline = false;
      writeSnap(raw);
      lastLoad = Date.now();
      loadErr = "";
      phase = "app";
      if (pendingHash) { applyHash(pendingHash); pendingHash = ""; }
      render();
      checkPush();
      syncFiles();
    } catch (e) {
      console.error(e);
      if (isNetErr(e) && showOffline()) return;
      loadErr = errText(e);
      if (phase !== "app") { phase = "error"; }
      render();
      if (phase === "app") toast(loadErr);
    }
  }
  /* ohne Netz: letzter gespeicherter Stand (F-034) */
  function showOffline() {
    var snap = readSnap();
    if (!snap) return false;
    applyRaw(snap);
    offline = true;
    phase = "app";
    if (pendingHash) { applyHash(pendingHash); pendingHash = ""; }
    render();
    refreshOfflineIds();
    return true;
  }
  function applyRaw(raw) {
    me = raw.me; userEmail = raw.email || "";
    standIso = raw.stand || "";
    stagePlans = raw.stagePlans || [];
    readReqs = raw.readReqs || [];
    SEATS = (raw.seats || []).map(function (s) { return { id: s.id, reg: s.register, label: s.label }; });
    SEAT = {}; SEAT_IDX = {};
    SEATS.forEach(function (s, i) { SEAT[s.id] = s; SEAT_IDX[s.id] = i; });
    projects = (raw.projects || []).map(mapProject);
    documents = raw.documents || [];
    members = raw.members || [];
    emails = {};
    (raw.emails || []).forEach(function (e) { emails[e.member_id] = e.email; });
    pinnRaw = raw.pinn || null;
    rpRaw = raw.reise || null;
    buildPinn();
    if (!isLead() && (ui.tab === "leitung")) ui.tab = "start";
  }

  /* Dateien für unterwegs: automatisch alles fürs Ensemble, alles mit Leseaufforderung an mich,
     alles zu Projekten der nächsten 30 Tage; dazu, was jemand von Hand offline speichert */
  function projectSoon(pid) {
    var p = pid && byId(pid);
    if (!p || !p.start || archived(p)) return false;
    return p.start <= plusDays(todayIso(), 30) && (projEnd(p) || p.start) >= todayIso();
  }
  function wantOffline(d) {
    if (!d || !d.storage_path) return false;
    if (manualList().indexOf(d.id) >= 0) return true;
    if (d.stage === "ensemble") return true;
    if (me && readReqs.some(function (r) { return r.document_id === d.id && r.member_id === me.id; })) return true;
    return projectSoon(d.project_id);
  }
  function autoOffline(d) {
    return !!(d && d.storage_path && (d.stage === "ensemble" || projectSoon(d.project_id) ||
      (me && readReqs.some(function (r) { return r.document_id === d.id && r.member_id === me.id; }))));
  }
  async function refreshOfflineIds() {
    var next = {};
    try {
      if ("caches" in window) {
        var c = await caches.open(DATEI_CACHE);
        (await c.keys()).forEach(function (rq) { var m = /\/datei\/([^/?#]+)/.exec(rq.url); if (m) next[decodeURIComponent(m[1])] = true; });
      }
    } catch (e) { /* ohne Speicher */ }
    var changed = Object.keys(next).sort().join() !== Object.keys(offlineIds).sort().join();
    offlineIds = next;
    if (changed && phase === "app") render();
  }
  var syncing = false, syncAgain = false;
  async function syncFiles() {
    if (offline || !("caches" in window) || !me) return;
    if (syncing) { syncAgain = true; return; }
    syncing = true;
    syncAgain = false;
    try {
      var c = await caches.open(DATEI_CACHE);
      var keys = await c.keys();
      var have = {};
      for (var i = 0; i < keys.length; i++) {
        var m = /\/datei\/([^/?#]+)/.exec(keys[i].url);
        var id = m ? decodeURIComponent(m[1]) : null;
        var d = id ? docById(id) : null;
        if (!d || !wantOffline(d)) await c.delete(keys[i]);
        else have[id] = true;
      }
      var todo = documents.filter(function (d) { return wantOffline(d) && !have[d.id]; });
      for (var j = 0; j < todo.length; j++) {
        var doc = todo[j];
        try {
          var s = await sb.storage.from("dokumente").createSignedUrl(doc.storage_path, 600);
          if (s.error || !s.data) continue;
          var r = await fetch(s.data.signedUrl);
          if (!r.ok) continue;
          var blob = await r.blob();
          await c.put(fileUrl(doc.id), new Response(blob, { headers: { "content-type": doc.file_type || blob.type || "application/octet-stream" } }));
        } catch (e) { if (isNetErr(e)) break; }
      }
    } catch (e) { console.error(e); }
    finally { syncing = false; }
    refreshOfflineIds();
    if (syncAgain) syncFiles();
  }
  async function clearOffline() {
    try { localStorage.removeItem(OFF_KEY); localStorage.removeItem(MANUAL_KEY); } catch (e) { /* egal */ }
    try { if ("caches" in window) await caches.delete(DATEI_CACHE); } catch (e) { /* egal */ }
    offlineIds = {}; standIso = ""; offline = false;
  }
  window.addEventListener("online", function () { if (phase === "app" && offline) loadAll(true); });
  window.addEventListener("offline", function () { if (phase === "app") { offline = true; render(); } });

  function errText(e) {
    if (e && e.tpbText) return e.tpbText;
    var m = (e && (e.message || e.msg || e.error_description)) || String(e || "");
    if (/Mindestens eine Person/.test(m)) return "Mindestens eine Person muss zur Leitung gehören.";
    if (/duplicate key|already exists|unique/i.test(m)) return "Diese Adresse oder dieser Platz ist schon vergeben.";
    /* feste Meldungen der Besetzungs-Funktionen (014) */
    if (/^Besetzung: /.test(m)) return m.slice(11);
    /* feste Meldung der Leitungsregel (Migration 015, B6) */
    if (/^Leitung: /.test(m)) return m.slice(9);
    /* feste Meldungen des Reiseplans (020) */
    if (/^Reiseplan: /.test(m)) return m.slice(11);
    if (/row-level security|permission denied|42501/i.test(m)) return "Dafür fehlen die Rechte.";
    if (/exceeded the maximum allowed size|Payload too large|413/i.test(m)) return "Die Datei ist zu groß (höchstens 25 MB).";
    if (/mime type|not supported/i.test(m)) return "Dieser Dateityp wird nicht unterstützt (PDF, Bilder, Office-Dateien).";
    if (/fetch|network|Load failed/i.test(m)) return "Keine Verbindung. Bitte später noch einmal versuchen.";
    return "Das hat nicht geklappt. Bitte noch einmal versuchen.";
  }

  /* ---------- Schriftgröße (F-014) ---------- */
  var FS = [["1", "Normal", "1rem"], ["1.15", "Größer", "1.2rem"], ["1.3", "Groß", "1.4rem"]];
  function systemBase() {
    var base = 16;
    try {
      if (window.CSS && CSS.supports && CSS.supports("font", "-apple-system-body")) {
        var d = document.createElement("div");
        d.style.cssText = "position:absolute;visibility:hidden;font:-apple-system-body";
        document.body.appendChild(d);
        var v = parseFloat(getComputedStyle(d).fontSize);
        d.parentNode.removeChild(d);
        if (v > 0) base = v * 16 / 17;
      }
    } catch (e) { /* ohne Systemwert bleibt 16 px */ }
    return base;
  }
  function applyFont() {
    var px = Math.min(systemBase() * (parseFloat(ui.fs) || 1), 26);
    document.documentElement.style.fontSize = (Math.round(px * 100) / 100) + "px";
  }

  /* ---------- Hilfen ---------- */
  var WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  function toDate(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dm(iso) { var p = iso.split("-"); return p[2] + "." + p[1] + "."; }
  function dmy(ts) { var d = new Date(ts); return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear(); }
  function dayLabel(x) { return WD[toDate(x.d).getDay()] + " " + dm(x.d) + (x.e ? "–" + dm(x.e) : ""); }
  function range(p) {
    if (p.rangeLabel) return p.rangeLabel;
    if (!p.start) return "Zeitraum offen";
    return dm(p.start) + "–" + dm(p.end) + p.end.slice(0, 4);
  }
  function todayIso() {
    var t = new Date();
    return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  }
  /* Löschregel (F-031): 3 Tage nach Projektende sind Zusagen, Besetzung und Unterlagen gelöscht;
     das Projekt bleibt als Eintrag. Ende = Enddatum, sonst letzter Termin, sonst Start. */
  function projEnd(p) {
    if (p.end) return p.end;
    var last = null;
    p.days.forEach(function (d) { var x = d.e || d.d; if (x && (!last || x > last)) last = x; });
    return last || p.start || null;
  }
  function plusDays(iso, n) {
    var d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function archived(p) {
    if (p.loeschFelder) return !!p.deletedAt;
    var e = projEnd(p); return !!e && plusDays(e, 3) <= todayIso();
  }
  /* Löschtag wie in der Datenbank: 3 Tage nach Projektende, bei Aufschub frühestens am Aufschub-Tag */
  function loeschtag(p) {
    var e = projEnd(p); if (!e) return null;
    var t = plusDays(e, 3);
    return p.aufschub && p.aufschub > t ? p.aufschub : t;
  }
  var STATUS_LABEL = { zugesagt: "Zugesagt", planung: "In Planung", idee: "Idee" };
  var TYPE_LABEL = { reise: "Reise", probe: "Probe", konzert: "Konzert", aufnahme: "Aufnahme" };
  function byId(id) { return projects.filter(function (p) { return p.id === id; })[0]; }
  function sorted() {
    return projects.slice().sort(function (a, b) {
      if (!a.start) return 1;
      if (!b.start) return -1;
      return a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
    });
  }
  /* Projekt vorbei (F-076): wandert in der Übersicht ins Archiv, geordnet nach Jahr */
  function vorbei(p) { var e = projEnd(p); return !!e && e < todayIso(); }
  function upcoming() {
    var t = todayIso();
    return sorted().filter(function (p) { return p.start && p.end >= t; });
  }
  function resp(p, sid) { return (p.resp && p.resp[sid]) || { r: "offen" }; }
  function klaerCount(p) { return p.days.filter(function (d) { return d.confirmed === false; }).length; }
  function staffing(p) {
    if (p.status !== "zugesagt") return { state: "locked" };
    var c = { ja: 0, nein: 0, offen: 0, ang: 0, zu: 0, gaps: 0 };
    p.seats.forEach(function (sid) {
      var r = resp(p, sid);
      if (r.r === "ja") c.ja++;
      else if (r.r === "nein") {
        c.nein++;
        if (r.sub === "zugesagt") c.zu++;
        else if (r.sub === "angefragt") c.ang++;
        else c.gaps++;
      } else c.offen++;
    });
    c.total = p.seats.length;
    c.filled = c.ja + c.zu;
    if (!isLead() && !canBesetzen()) {
      /* Musiker sehen den Aushilfen-Status nicht: neutral zählen, ohne Alarmfarbe */
      c.state = (c.offen || c.nein) ? "gelb" : "gruen";
      c.label = c.offen ? (c.offen === 1 ? "1 Rückmeldung offen" : c.offen + " Rückmeldungen offen")
        : c.nein ? (c.nein === 1 ? "1 Absage" : c.nein + " Absagen") : "Besetzung vollständig";
      return c;
    }
    c.state = c.gaps ? "rot" : (c.offen || c.ang) ? "gelb" : "gruen";
    c.label = c.gaps ? (c.gaps === 1 ? "1 Lücke ohne Aushilfe" : c.gaps + " Lücken ohne Aushilfe")
      : c.offen ? (c.offen === 1 ? "1 Rückmeldung offen" : c.offen + " Rückmeldungen offen")
      : c.ang ? "Aushilfe angefragt" : "Besetzung vollständig";
    return c;
  }
  function housing(st, big) {
    return '<span class="housing ' + st + (big ? " big" : "") + '" aria-hidden="true"><span class="lamp l-rot"></span><span class="lamp l-gelb"></span><span class="lamp l-gruen"></span></span>';
  }
  var LOCK = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  function seatPill(r) {
    if (r.r === "ja") return '<span class="pill ja">Zusage</span>';
    if (r.r === "nein") {
      if (r.sub === "zugesagt") return '<span class="pill ja">Aushilfe fix</span>';
      if (r.sub === "angefragt") return '<span class="pill sub">Aushilfe angefragt</span>';
      return '<span class="pill nein">Absage</span>';
    }
    return '<span class="pill offen">' + (r.reminded ? "erinnert" : "offen") + "</span>";
  }
  function regSummary(seats) {
    return REGS.map(function (reg) {
      var n = seats.filter(function (sid) { return SEAT[sid] && SEAT[sid].reg === reg; }).length;
      return n ? n + " " + REG_SHORT[reg] : "";
    }).filter(Boolean).join(" · ");
  }
  function myOpen() {
    return upcoming().filter(function (p) { var s = mySeatIn(p); return p.status === "zugesagt" && s && resp(p, s).r === "offen"; });
  }
  function openSeatsTotal() {
    var n = 0;
    upcoming().forEach(function (p) {
      if (p.status !== "zugesagt") return;
      p.seats.forEach(function (sid) { var r = resp(p, sid); if (r.r === "offen" || (r.r === "nein" && !r.sub)) n++; });
    });
    return n;
  }
  function memberOnSeat(sid) { return members.filter(function (m) { return m.seat === sid && m.active; })[0]; }
  /* Platztausch je Projekt (F-021): gesetzter Spieler vor Stammspieler; wer woanders gesetzt ist, spielt seinen Stammplatz in diesem Projekt nicht */
  function seatOfMemberIn(p, mid) {
    for (var k in (p.players || {})) { if (p.players[k] === mid) return k; }
    return null;
  }
  function playerOf(p, sid) {
    if (p.players && p.players[sid]) return memberById(p.players[sid]) || null;
    var m = memberOnSeat(sid);
    if (m && seatOfMemberIn(p, m.id)) return null;
    return m || null;
  }
  function mySeatIn(p) {
    if (!me) return null;
    var k = seatOfMemberIn(p, me.id);
    if (k) return p.seats.indexOf(k) >= 0 ? k : null;
    var s = me.seat;
    if (s && p.seats.indexOf(s) >= 0 && !(p.players && p.players[s])) return s;
    return null;
  }
  function firstName(n) { return String(n || "").trim().split(/\s+/)[0] || ""; }

  /* ---------- Bausteine ---------- */
  function card(p) {
    var st = staffing(p);
    var k = klaerCount(p);
    var side = archived(p) ? '<span class="lock">Abge&shy;schlossen</span>' : p.status === "zugesagt"
      ? housing(st.state) + "<span>" + st.filled + "/" + st.total + "</span>"
      : '<span class="lock">' + LOCK + "Besetzung<br>gesperrt</span>";
    var mine = "";
    var s = mySeatIn(p);
    if (s && p.status === "zugesagt" && !archived(p)) {
      var r = resp(p, s);
      mine = r.r === "ja" ? '<span class="pill ja">Du: Zusage</span>' : r.r === "nein" ? '<span class="pill nein">Du: Absage</span>' : '<span class="pill offen">Du: offen</span>';
    }
    return '<button type="button" class="pcard s-' + p.status + '" data-action="open" data-pid="' + p.id + '">' +
      "<span>" +
        '<span class="pc-title"><i class="dot ' + p.status + '" aria-hidden="true"></i>' + esc(p.title) + "</span>" +
        '<span class="pc-date">' + esc(range(p)) + (p.conductor ? " · " + esc(p.conductor) : "") + "</span>" +
        '<span class="pc-tags"><span class="chip ' + p.status + '">' + STATUS_LABEL[p.status] + "</span>" +
          (k ? '<span class="chip klaer">' + k + " in Klärung</span>" : "") + mine + "</span>" +
      "</span>" +
      '<span class="pc-side">' + side + "</span>" +
    "</button>";
  }
  function legend() {
    return '<ul class="legend">' +
      '<li><i class="dot zugesagt"></i>Zugesagt</li>' +
      '<li><i class="dot planung"></i>In Planung</li>' +
      '<li><i class="dot idee"></i>Idee</li>' +
      '<li><i class="dot klaer"></i>In Klärung, gesperrt</li>' +
    "</ul>";
  }

  /* ---------- Hinweis zum Installieren (F-003) ---------- */
  var HINT_KEY = "tpb-install-hint";
  var deferredPrompt = null;
  function isStandalone() {
    try { return navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches; } catch (e) { return false; }
  }
  function isIOS() {
    var ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }
  function hintDismissed() { try { return localStorage.getItem(HINT_KEY) === "1"; } catch (e) { return false; } }
  function installHint() {
    if (isStandalone() || window.top !== window || hintDismissed()) return "";
    var body;
    if (deferredPrompt) {
      body = "<p>Die App lässt sich direkt installieren, mit dem TPB-Logo auf dem Startbildschirm.</p>" +
        '<div class="btns"><button type="button" class="btn primary" data-action="install">App installieren</button><button type="button" class="btn" data-action="hint-off">Später</button></div>';
    } else if (isIOS()) {
      body = "<p>In Safari unten auf Teilen tippen, dann „Zum Home-Bildschirm“. Kommst du über WhatsApp oder Mail, erst „In Safari öffnen“ wählen.</p>" +
        '<div class="btns"><button type="button" class="btn" data-action="hint-off">Verstanden</button></div>';
    } else {
      return "";
    }
    return '<div class="panel"><p><b>Als App auf den Startbildschirm</b></p>' + body + "</div>";
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (phase === "app") render();
  });

  /* ---------- Bildschirme ---------- */
  function screenStart() {
    var up = upcoming();
    var next = up.filter(function (p) { return p.status !== "idee"; }).slice(0, 3);
    var counts = { zugesagt: 0, planung: 0, idee: 0 };
    projects.forEach(function (p) { counts[p.status]++; });
    var html = installHint() + '<p class="banner">Beta mit echten Daten. Erinnerungen werden in der Beta noch nicht per E-Mail verschickt.</p>';
    html += rpStart();
    html += pbDashboard();
    html += readSection();
    var open = myOpen();
    if (isLead()) {
      var alerts = up.filter(function (p) { return p.status === "zugesagt" && staffing(p).state !== "gruen"; });
      html += '<section class="sec"><h2 class="sec-h">Braucht Aufmerksamkeit</h2>';
      html += alerts.length ? '<div class="list">' + alerts.map(function (p) {
        var st = staffing(p);
        return '<button type="button" class="alert" data-action="open" data-pid="' + p.id + '">' + housing(st.state) +
          "<span><b>" + esc(p.title) + "</b><span>" + st.label + "</span></span></button>";
      }).join("") + "</div>" : '<p class="note">Alle zugesagten Projekte sind vollständig besetzt.</p>';
      html += "</section>";
      if (open.length) {
        html += '<section class="sec"><h2 class="sec-h">Deine offenen Rückmeldungen<span>' + open.length + "</span></h2>" + open.map(respRow).join("") + "</section>";
      }
    } else if (mySeat() || projects.some(function (p) { return mySeatIn(p); })) {
      html += '<section class="sec"><h2 class="sec-h">Deine offenen Rückmeldungen<span>' + open.length + "</span></h2>";
      html += open.length ? open.map(respRow).join("") : '<p class="note">Du hast auf alles geantwortet.</p>';
      html += "</section>";
    } else {
      html += '<p class="note">Dir ist noch kein Platz zugeordnet. Die Leitung trägt ihn ein, dann kannst du hier zusagen.</p>';
    }
    html += '<section class="sec"><h2 class="sec-h">Als Nächstes</h2><div class="list">' + next.map(card).join("") + "</div></section>";
    html += '<p class="tally"><span><b>' + counts.zugesagt + "</b> zugesagt</span><span><b>" + counts.planung + "</b> in Planung</span><span><b>" + counts.idee + "</b> Idee</span></p>";
    html += pbSection();
    return html;
  }

  /* Archiv je Jahr, neuestes zuerst, zugeklappt (F-076) */
  function archivSection(alt) {
    if (!alt.length) return "";
    var jahre = {};
    alt.forEach(function (p) { var j = projEnd(p).slice(0, 4); (jahre[j] = jahre[j] || []).unshift(p); });
    return '<section class="sec"><h2 class="sec-h">Archiv</h2>' + Object.keys(jahre).sort().reverse().map(function (j) {
      var auf = !!ui.archiv[j];
      return '<button type="button" class="fchip archiv-jahr" data-action="archiv" data-v="' + j + '" aria-expanded="' + auf + '"><span>' + j + "</span><span>" +
        jahre[j].length + (jahre[j].length === 1 ? " Projekt" : " Projekte") + "</span></button>" +
        (auf ? '<div class="list">' + jahre[j].map(card).join("") + "</div>" : "");
    }).join("") + "</section>";
  }

  function screenKalender() {
    var f = ui.filter;
    var list = sorted().filter(function (p) { return f === "alle" || p.status === f; });
    var html = '<div class="filters" role="group" aria-label="Filter">' +
      [["alle", "Alle"], ["zugesagt", "Zugesagt"], ["planung", "In Planung"], ["idee", "Idee"]].map(function (x) {
        return '<button type="button" class="fchip" data-action="filter" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + "</button>";
      }).join("") + "</div>" + legend();
    /* Aktuelles zuerst, Vergangenes im Archiv am Ende (F-076) */
    var alt = list.filter(vorbei);
    var groups = {};
    var order = [];
    list.filter(function (p) { return !vorbei(p); }).forEach(function (p) {
      var g = p.start ? p.start.slice(0, 4) : "Ohne Datum";
      if (!groups[g]) { groups[g] = []; order.push(g); }
      groups[g].push(p);
    });
    if (!list.length) html += '<p class="note">Keine Projekte in diesem Filter.</p>';
    order.forEach(function (g) {
      html += '<section class="sec"><h2 class="year">' + g + '</h2><div class="list">' + groups[g].map(card).join("") + "</div></section>";
    });
    return html + archivSection(alt);
  }

  function respRow(p) {
    var s = mySeatIn(p);
    var r = resp(p, s);
    var k = klaerCount(p);
    var als = s && s !== mySeat() ? " · als " + SEAT[s].label : "";
    return '<div class="rrow"><div class="rrow-h"><span><b>' + esc(p.title) + "</b><span>" + esc(range(p)) + als + "</span></span>" +
      '<button type="button" class="link" data-action="open" data-pid="' + p.id + '">Details</button></div>' +
      (k ? '<p class="note">' + k + (k === 1 ? " Termin ist" : " Termine sind") + " noch in Klärung und zählen erst nach der Bestätigung.</p>" : "") +
      '<div class="btns"><button type="button" class="btn yes" data-action="respond" data-pid="' + p.id + '" data-v="ja" aria-pressed="' + (r.r === "ja") + '">Zusage</button>' +
      '<button type="button" class="btn no" data-action="respond" data-pid="' + p.id + '" data-v="nein" aria-pressed="' + (r.r === "nein") + '">Absage</button></div></div>';
  }

  function screenMeine() {
    var up = upcoming();
    if (!isLead()) {
      var mine = up.filter(function (p) { return p.status === "zugesagt" && mySeatIn(p); });
      var planned = up.filter(function (p) { return p.status === "planung"; });
      var html = '<section class="sec"><h2 class="sec-h">Zugesagte Projekte</h2>' + (mine.length ? mine.map(respRow).join("") : '<p class="note">Für deinen Platz steht nichts an.</p>') + "</section>";
      html += '<section class="sec"><h2 class="sec-h">In Planung</h2><p class="note">Hier öffnet sich die Rückmeldung, sobald die Leitung ein Projekt zusagt.</p><div class="list">' + planned.map(card).join("") + "</div></section>";
      return html;
    }
    var html2 = "";
    var withOpen = up.filter(function (p) { return p.status === "zugesagt" && staffing(p).offen; });
    html2 += '<section class="sec"><h2 class="sec-h">Ohne Rückmeldung</h2>';
    html2 += withOpen.length ? withOpen.map(function (p) {
      var ids = p.seats.filter(function (sid) { return resp(p, sid).r === "offen"; });
      var all = ids.every(function (sid) { return resp(p, sid).reminded; });
      return '<div class="rrow"><div class="rrow-h"><span><b>' + esc(p.title) + "</b><span>" + ids.map(function (s) { return SEAT[s].label; }).join(", ") + "</span></span>" +
        '<button type="button" class="link" data-action="open" data-pid="' + p.id + '">Details</button></div>' +
        '<div class="btns"><button type="button" class="btn' + (all ? "" : " primary") + '" data-action="remindall" data-pid="' + p.id + '">' + (all ? "Alle vorgemerkt" : "Alle " + ids.length + " zum Erinnern vormerken") + "</button></div></div>";
    }).join("") : '<p class="note">Alle haben sich eingetragen.</p>';
    html2 += "</section>";
    var gaps = [];
    up.forEach(function (p) {
      if (p.status !== "zugesagt") return;
      p.seats.forEach(function (sid) { var r = resp(p, sid); if (r.r === "nein" && !r.sub) gaps.push([p, sid]); });
    });
    html2 += '<section class="sec"><h2 class="sec-h">Lücken ohne Aushilfe</h2>';
    html2 += gaps.length ? gaps.map(function (g) {
      var pl = playerOf(g[0], g[1]);
      return '<div class="rrow"><div class="rrow-h"><span><b>' + SEAT[g[1]].label + "</b><span>" + esc(g[0].title) + (pl ? " · " + esc(pl.name) + " hat abgesagt" : "") + "</span></span>" +
        '<button type="button" class="link" data-action="seat" data-pid="' + g[0].id + '" data-sid="' + g[1] + '">Platz</button></div>' +
        '<div class="btns"><button type="button" class="btn primary" data-action="seatact" data-pid="' + g[0].id + '" data-sid="' + g[1] + '" data-v="sub-ask">Aushilfe als angefragt markieren</button></div></div>';
    }).join("") : '<p class="note">Keine offenen Lücken.</p>';
    html2 += "</section>";
    return html2;
  }

  /* Ablage */
  var STAGE_LABEL = { intern: "Intern · nur Leitung", ensemble: "Fürs Ensemble freigegeben" };
  function typeTag(d) {
    if (d.kind === "link") return "LINK";
    var t = d.file_type || "";
    if (/pdf/.test(t)) return "PDF";
    if (/^image\//.test(t)) return "BILD";
    if (/word|msword/.test(t)) return "DOK";
    if (/sheet|excel/.test(t)) return "TAB";
    if (/presentation|powerpoint/.test(t)) return "FOL";
    return "DATEI";
  }
  function sizeLabel(b) {
    if (!b) return "";
    if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + " KB";
    return (b / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
  }
  function docRow(d, withSparte) {
    var meta = [dmy(d.created_at)];
    if (withSparte) meta.push(SPARTE_TITLE[d.sparte] || d.sparte);
    if (d.file_size) meta.push(sizeLabel(d.file_size));
    if (isLead() && readSummary(d.id)) meta.push(readSummary(d.id));
    if (offlineIds[d.id]) meta.push("offline gespeichert");
    /* Links deutlich als Link (F-065): Gold, unterstrichen, Pfeil und Zieladresse */
    if (d.kind === "link") {
      var host = "";
      try { host = new URL(d.url).hostname.replace(/^www\./, ""); } catch (e) { /* ohne Adresse */ }
      if (host) meta.unshift(host);
      return '<button type="button" class="file is-link" data-action="doc" data-v="' + d.id + '"><span class="ftype">' + typeTag(d) + '</span><span><b>' + esc(d.title) + ' <span class="link-arrow" aria-hidden="true">↗</span></b><span class="sub">Link öffnen · ' + esc(meta.join(" · ")) + "</span></span></button>";
    }
    return '<button type="button" class="file" data-action="doc" data-v="' + d.id + '"><span class="ftype">' + typeTag(d) + "</span><span><b>" + esc(d.title) + '</b><span class="sub">' + esc(meta.join(" · ")) + "</span></span></button>";
  }
  function docById(id) { return documents.filter(function (d) { return d.id === id; })[0]; }

  /* ---------- Leseaufforderungen (F-025) ---------- */
  function myReadOpen() {
    if (!me) return [];
    return readReqs.filter(function (r) { return r.member_id === me.id && !r.read_at; })
      .map(function (r) { return { r: r, d: docById(r.document_id) }; }).filter(function (x) { return x.d; });
  }
  function readRows(docId) { return readReqs.filter(function (r) { return r.document_id === docId; }); }
  function readSummary(docId) {
    var rows = readRows(docId);
    if (!rows.length) return "";
    var done = rows.filter(function (r) { return r.read_at; }).length;
    return done + " von " + rows.length + " gelesen";
  }
  function notify(body) {
    try {
      body.app = APP_ART;
      var pr = sb.functions.invoke("tpb-push", { body: body });
      if (pr && pr.catch) pr.catch(function () { /* Nachricht ist Zusatz, App läuft weiter */ });
    } catch (e) { /* ohne Nachricht weiter */ }
  }
  function recipientPicker(already) {
    already = already || {};
    var list = members.filter(function (m) { return m.active && (!me || m.id !== me.id); })
      .sort(function (a, b) { return (a.seat ? SEAT_IDX[a.seat] : 99) - (b.seat ? SEAT_IDX[b.seat] : 99) || a.name.localeCompare(b.name); });
    var regs = REGS.filter(function (reg) { return list.some(function (m) { return m.register === reg; }); });
    var quick = [["alle", "Alle"], ["leitung", "Leitung"]].concat(regs.map(function (reg) { return ["reg:" + reg, reg]; }));
    return '<div class="fld rr-pick"><label>Lesen bitte (optional)</label>' +
      '<div class="filters" role="group" aria-label="Schnellauswahl">' + quick.map(function (q) {
        return '<button type="button" class="fchip" data-action="rr-pick" data-v="' + esc(q[0]) + '">' + esc(q[1]) + "</button>";
      }).join("") + "</div>" +
      '<div class="rr-list">' + list.map(function (m) {
        var was = already[m.id];
        return '<label class="check"><input type="checkbox" name="rr" value="' + m.id + '" data-reg="' + esc(m.register || "") + '" data-lead="' + (m.is_leitung ? 1 : 0) + '"' + (was ? " checked disabled" : "") + "> " +
          esc(m.name) + (m.seat && SEAT[m.seat] ? " · " + esc(SEAT[m.seat].label) : "") + (was ? (was.read_at ? " · gelesen" : " · schon gebeten") : "") + "</label>";
      }).join("") + "</div>" +
      '<p class="note">Die Ausgewählten sehen die Datei auch, wenn sie nur für die Leitung freigegeben ist, und bekommen eine Nachricht aufs Handy.</p></div>';
  }
  function pickedIds(form) {
    return Array.prototype.slice.call(form.querySelectorAll("input[name=rr]:checked:not(:disabled)")).map(function (i) { return i.value; });
  }
  async function addReadRequests(docId, ids) {
    if (!ids.length) return;
    await sb.from("read_requests").upsert(ids.map(function (id) { return { document_id: docId, member_id: id }; }), { onConflict: "document_id,member_id", ignoreDuplicates: true }).then(chk);
    notify({ art: "lesen", document_id: docId, member_ids: ids });
  }
  function markRead(docId) {
    if (!me) return;
    var r = readReqs.filter(function (x) { return x.document_id === docId && x.member_id === me.id && !x.read_at; })[0];
    if (!r) return;
    r.read_at = new Date().toISOString();
    sb.from("read_requests").update({ read_at: r.read_at }).eq("document_id", docId).eq("member_id", me.id)
      .then(function () { render(); }, function () { /* nächstes Laden zeigt den Stand */ });
  }
  function readSheet(d) {
    var already = {};
    readRows(d.id).forEach(function (r) { already[r.member_id] = r; });
    openSheet('<h2 id="sheet-title">Leseaufforderung</h2><p class="note">' + esc(d.title) + "</p>" +
      '<form id="f-read" novalidate>' + recipientPicker(already) +
      '<p class="form-error" id="f-read-err" role="alert" hidden></p>' +
      '<div class="btns"><button type="submit" class="btn primary">Senden</button><button type="button" class="btn" data-action="close">Abbrechen</button></div></form>', { docId: d.id });
  }
  async function submitRead(form) {
    var docId = sheetCtx && sheetCtx.docId;
    var ids = pickedIds(form);
    if (!ids.length) return formError("f-read-err", "Bitte mindestens eine Person auswählen.");
    closeSheet();
    await run(function () { return addReadRequests(docId, ids); }, ids.length === 1 ? "Leseaufforderung gesendet." : "Leseaufforderung an " + ids.length + " Personen gesendet.");
  }
  function readSection() {
    var open = myReadOpen();
    if (!open.length) return "";
    return '<section class="sec" id="lesen"><h2 class="sec-h">Bitte lesen<span>' + open.length + "</span></h2>" + open.map(function (x) {
      var from = x.r.requested_by ? memberById(x.r.requested_by) : null;
      return '<div class="rrow"><div class="rrow-h"><span><b>' + esc(x.d.title) + "</b><span>" + esc([from ? "von " + from.name : "", dmy(x.r.requested_at)].filter(Boolean).join(" · ")) + "</span></span></div>" +
        '<div class="btns"><button type="button" class="btn primary" data-action="doc-open" data-v="' + x.d.id + '">Öffnen</button>' +
        '<button type="button" class="btn" data-action="rr-done" data-v="' + x.d.id + '">Gelesen</button></div></div>';
    }).join("") + "</section>";
  }

  /* ---------- Pinnboard „Mein Brett“ (Stufe P1, Migration 018, Go Leo 08.12.2026) ----------
     Vorlage: app-werkzeug/pinnboard/prototyp.html (Version 4). Karten an Person, Register, Leitung, Ensemble oder privat;
     Spalten nach Lesestand („Nicht gelesen“ · „Gelesen“ · „Wird gelöscht“), Art nur als Überschrift der Karte.
     Lesen über den Zeilenschutz, Schreiben nur über die Funktionen public.pinn_* der Datenbank.
     Fehlt die Tabelle (018 noch nicht eingespielt), bleibt das Brett ausgeblendet und die Startseite wie bisher.
     Inhalte von Nutzern nur über esc() (SICHERHEIT.md 3.4). Dateianhänge folgen in einer späteren Stufe. */
  var PB_MAX = 2000;
  var PB_SOON = 2;   /* „Wird gelöscht“: erledigt oder Löschung in höchstens 2 Tagen */
  var PB_WARN = 3;   /* Hinweis bei Ungelesenem kurz vor dem Löschen */
  var PB_KINDS = { pruefen: "Bitte prüfen", lesen: "Bitte lesen", frage: "Frage", info: "Zur Info", umfrage: "Umfrage" };
  var PB_GRUPPEN = ["Trompete", "Horn", "Posaune", "Tuba", "Schlagwerk"];
  var PB_COLS = [["ungelesen", "Nicht gelesen"], ["gelesen", "Gelesen"], ["loesch", "Wird gelöscht"]];
  var PB_COLS_OUT = { ungelesen: "Noch nicht gelesen", gelesen: "Gelesen", loesch: "Wird gelöscht" };
  var pinnRaw = null;
  var pinn = [];
  function pbEmptyDraft() { return { open: false, kind: "", to: "", text: "", due: "", proj: "", opts: false, resendOf: null, err: "" }; }
  var pb = { view: "fuer", filter: "", open: {}, fcol: {}, snap: {}, pollFor: null, showHidden: false, rd: {}, delAsk: null, draft: pbEmptyDraft() };

  function pbOn() { return !!(pinnRaw && me); }
  /* ein Abruf je Laden: Karten mit eingebetteten Empfängern, Antworten und Stimmen (Zeilenschutz gilt für jede Tabelle) */
  function pinnFlach(rows) {
    var out = { k: [], e: [], a: [], s: [] };
    rows.forEach(function (r) {
      out.e = out.e.concat(r.pinn_empfaenger || []); out.a = out.a.concat(r.pinn_antworten || []); out.s = out.s.concat(r.pinn_stimmen || []);
      var k = Object.assign({}, r); delete k.pinn_empfaenger; delete k.pinn_antworten; delete k.pinn_stimmen; out.k.push(k);
    });
    return out;
  }
  function buildPinn() {
    pinn = [];
    if (!pbOn()) return;
    var byK = {};
    (pinnRaw.k || []).forEach(function (k) { var c = Object.assign({}, k, { rows: [], mine: null, replies: [], votes: [] }); byK[k.id] = c; pinn.push(c); });
    (pinnRaw.e || []).forEach(function (e) { var c = byK[e.karte_id]; if (!c) return; c.rows.push(e); if (e.member_id === me.id) c.mine = e; });
    (pinnRaw.a || []).forEach(function (a) { var c = byK[a.karte_id]; if (c) c.replies.push(a); });
    (pinnRaw.s || []).forEach(function (s) { var c = byK[s.karte_id]; if (c) c.votes.push(s); });
    pinn.forEach(function (c) { c.replies.sort(function (a, b) { return a.erstellt_am < b.erstellt_am ? -1 : a.erstellt_am > b.erstellt_am ? 1 : 0; }); });
  }
  function pbById(id) { return pinn.filter(function (c) { return c.id === id; })[0]; }
  function pbTime(iso) { return iso ? Date.parse(iso) : 0; }
  function pbExpired(c) { return !!c.loeschen_am && pbTime(c.loeschen_am) <= Date.now(); }
  function pbLive(c) { return !pbExpired(c); }
  function pbDaysLeft(c) { return c.loeschen_am ? Math.max(0, Math.ceil((pbTime(c.loeschen_am) - Date.now()) / 864e5)) : Infinity; }
  function pbOwn(c) { return c.von === me.id; }
  function pbReadRow(e) { return !!(e.gelesen_am || e.erledigt_am); }
  function pbHasRead(c) { return c.an === "privat" || !c.mine || pbReadRow(c.mine); }
  function pbVoteOf(c, mid) { var v = c.votes.filter(function (x) { return x.member_id === mid; })[0]; return v ? v.option : -1; }
  function pbDoneFor(c, row) {
    if (c.art === "pruefen") return c.pruef_status === "freigegeben";
    if (c.art === "umfrage") return pbVoteOf(c, row.member_id) >= 0 || !c.umfrage_offen;
    if (c.an === "ensemble" && c.umfrage_id) return true;
    return !!row.erledigt_am;
  }
  function pbDone(c) { if (c.an === "privat") return !!c.erledigt_am; return c.mine ? pbDoneFor(c, c.mine) : false; }
  function pbSimple(c) { return c.art === "lesen" || c.art === "frage" || c.art === "info"; }
  /* ungelesen wie im Chat: die Karte selbst plus neue Antworten anderer seit dem letzten Öffnen */
  function pbUnread(c) {
    if (!c.mine && !pbOwn(c)) return 0;
    var n = c.mine && !pbReadRow(c.mine) ? 1 : 0;
    var seen = pbTime(c.mine ? c.mine.gesehen_am : c.absender_gesehen_am);
    c.replies.forEach(function (r) { if (r.von !== me.id && pbTime(r.erstellt_am) > seen) n++; });
    return n;
  }
  function pbNeeds(c) {
    if (!c.mine || pbDone(c) || c.an === "privat") return false;
    if (c.art === "frage") return !c.replies.some(function (r) { return r.von === me.id && !r.system; });
    if (c.art === "pruefen") return c.pruef_status === "offen";
    if (c.art === "umfrage") return pbVoteOf(c, me.id) < 0;
    return false;
  }
  function pbUnreadBy(c) { return c.rows.filter(function (e) { return !pbReadRow(e); }); }
  function pbCol(c) {
    if (pbUnread(c) > 0) return "ungelesen";
    if (pbDone(c) || pbDaysLeft(c) <= PB_SOON) return "loesch";
    return "gelesen";
  }
  function pbSenderCol(c) {
    if (c.an === "privat") return pbDone(c) || pbDaysLeft(c) <= PB_SOON ? "loesch" : "gelesen";
    if (pbUnreadBy(c).length) return "ungelesen";
    if (pbDaysLeft(c) <= PB_SOON || (c.rows.length && c.rows.every(function (e) { return pbDoneFor(c, e); }))) return "loesch";
    return "gelesen";
  }
  function pbName(id) { var m = memberById(id); return m ? m.name : "Ehemaliges Mitglied"; }
  function pbFromLead(c) { var m = memberById(c.von); return !!(m && m.is_leitung); }
  function pbToLabel(c) {
    if (c.an === "privat") return "nur für dich";
    if (c.an === "leitung") return "Leitung";
    if (c.an === "ensemble") return pbFromLead(c) ? "ganzes Ensemble" : "ganzes Ensemble (zuerst an die Leitung)";
    if (c.an === "register") return "Register " + c.an_register;
    return c.an_person === me.id ? "dich" : pbName(c.an_person);
  }
  function pbDay(iso) { if (!iso) return ""; var d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso); return WD[d.getDay()] + " " + String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "."; }
  function pbPlural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function pbDelLabel(c) {
    var n = pbDaysLeft(c);
    if (!isFinite(n)) return "bleibt, bis du sie erledigst";
    if (n <= 0) return "gelöscht";
    if (n === 1) return "wird morgen gelöscht";
    return "wird gelöscht in " + n + " Tagen";
  }
  function pbDiffDays(iso) { return Math.round((toDate(iso) - toDate(todayIso())) / 864e5); }
  function pbDueFor(c, done) {
    if (!c.frist) return null;
    var diff = pbDiffDays(c.frist);
    if (done) return { cls: "", t: "Frist " + pbDay(c.frist) };
    if (diff < 0) return { cls: "pb-ueber", t: "überfällig seit " + pbPlural(-diff, "Tag", "Tagen") + " (Frist " + pbDay(c.frist) + ")" };
    if (diff === 0) return { cls: "pb-faellig", t: "fällig heute" };
    if (diff === 1) return { cls: "pb-faellig", t: "fällig morgen" };
    return { cls: "", t: "Frist " + pbDay(c.frist) };
  }
  function pbDueOut(c) {
    if (!c.frist) return null;
    if (c.an === "privat") return pbDueFor(c, pbDone(c));
    var open = c.rows.filter(function (e) { return !pbDoneFor(c, e); });
    if (!open.length) return { cls: "", t: "Frist " + pbDay(c.frist) + " · " + (c.anzahl === 1 ? "erledigt" : "alle erledigt") };
    var base = pbDueFor(c, false);
    var wer = c.anzahl === 1 ? "" : " – offen bei " + (open.length <= 3 ? open.map(function (e) { return pbName(e.member_id); }).join(", ") : open.length + " von " + c.anzahl);
    return { cls: base.cls, t: base.t + wer };
  }
  function pbRank(c) {
    var done = pbDone(c);
    if (c.mine && c.mine.angepinnt) return 0;
    if (c.frist && pbDiffDays(c.frist) < 0 && !done) return 1;
    if (c.frist && pbDiffDays(c.frist) <= 1 && !done) return 2;
    if (pbUnread(c)) return 3;
    return 4;
  }
  function pbByRank(a, b) {
    var ra = pbRank(a), rb = pbRank(b);
    if (ra !== rb) return ra - rb;
    var da = a.frist || "9999", db = b.frist || "9999";
    if (da !== db) return da < db ? -1 : 1;
    return a.erstellt_am < b.erstellt_am ? 1 : a.erstellt_am > b.erstellt_am ? -1 : 0;
  }
  function pbStatus(c) {
    if (c.an === "privat") return "Privat" + (c.erledigt_am ? " · erledigt" : "");
    var n = c.anzahl, r = c.rows.filter(pbReadRow).length;
    var s = ["gesendet", n === 1 ? (r ? "gelesen" : "noch nicht gelesen") : "gelesen von " + r + "/" + n];
    if (c.art === "pruefen") s.push(c.pruef_status === "freigegeben" ? "geprüft und freigegeben" : c.pruef_status === "rueckfrage" ? "Rückfrage" : "Prüfung offen");
    else if (c.art === "umfrage") s.push(c.votes.length + " von " + n + " abgestimmt" + (c.umfrage_offen ? "" : " · geschlossen"));
    else if (c.an === "ensemble" && c.umfrage_id) s.push("Umfrage geöffnet");
    else { var d = c.rows.filter(function (e) { return e.erledigt_am; }).length; if (d) s.push(n === 1 ? "erledigt" : "erledigt " + d + "/" + n); }
    return s.join(" · ");
  }
  function pbLeadMaySee(c) { return c.an === "leitung" || c.an === "ensemble" || c.an === "register"; }
  function pbInbox() { return pinn.filter(function (c) { return pbLive(c) && (c.mine || (c.an === "privat" && pbOwn(c))); }); }
  function pbResendList() {
    return pinn.filter(function (c) { return pbOwn(c) && pbExpired(c) && c.an !== "privat" && c.art !== "umfrage" && pbUnreadBy(c).length; });
  }
  function pbMetrics() {
    var all = pbInbox().filter(function (c) { return !(c.mine && c.mine.ausgeblendet); });
    var unread = all.filter(function (c) { return pbUnread(c) > 0; });
    var unans = all.filter(pbNeeds);
    var done = all.filter(pbDone);
    var minLeft = all.reduce(function (m, c) { return Math.min(m, pbDaysLeft(c)); }, 99);
    var soon = all.filter(function (c) { return pbDaysLeft(c) === minLeft; });
    var delDays = done.map(function (c) { return c.loeschen_am || ""; }).filter(Boolean).sort();
    return { all: all, unread: unread, unans: unans, done: done, soon: soon, minLeft: minLeft, delFirst: delDays[0], delSame: delDays.length && pbDay(delDays[0]) === pbDay(delDays[delDays.length - 1]) };
  }
  var PB_FILTERS = {
    unread: function (c) { return pbUnread(c) > 0; },
    unans: pbNeeds,
    done: pbDone,
    soon: function (c) { return pbDaysLeft(c) === pbMetrics().minLeft; }
  };
  function pbTiles(m) {
    return [
      ["unread", "pb-t-unread", m.unread.length, m.unread.length === 1 ? "ungelesene Nachricht" : "ungelesene Nachrichten", "Grüner Punkt an der Karte"],
      ["unans", "pb-t-unans", m.unans.length, m.unans.length === 1 ? "Nachricht nicht beantwortet" : "Nachrichten nicht beantwortet", "Fragen, Prüfungen, Umfragen"],
      ["done", "pb-t-done", m.done.length, "erledigt", m.done.length ? (m.delFirst ? (m.delSame ? "gelöscht am " : "gelöscht ab ") + pbDay(m.delFirst) : "bleiben bis gelöscht") : "nichts erledigt"],
      ["soon", "pb-t-soon", m.minLeft < 99 ? m.soon.length : 0, m.minLeft < 99 ? "gelöscht in " + pbPlural(m.minLeft, "Tag", "Tagen") : "bald gelöscht", "Karten nach 2 Wochen, erledigte To-dos nach 1 Tag"]
    ];
  }
  var PB_CLIP = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12.5l6.5-6.5a3.5 3.5 0 0 1 5 5L11 19.5a5 5 0 0 1-7-7L12 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  /* Dashboard oben (dunkel): Kennzahlen, Antippen filtert das Brett */
  function pbDashboard() {
    if (!pbOn()) return "";
    var tiles = pbTiles(pbMetrics());
    var rs = pbResendList();
    return (rs.length ? '<section class="sec" aria-label="Nicht gelesen – erneut senden">' + rs.map(pbResendRow).join("") + "</section>" : "") +
      '<section class="sec pb-dash" aria-labelledby="pb-h-ueber"><h2 class="sec-h" id="pb-h-ueber">Mein Brett<span>Antippen filtert</span></h2><div class="pb-tiles">' +
      tiles.map(function (t) {
        return '<button type="button" class="pb-tile ' + t[1] + '" data-action="pb-filter" data-v="' + t[0] + '" aria-pressed="' + (pb.view === "fuer" && pb.filter === t[0]) + '" aria-controls="brett">' +
          '<span class="pb-num">' + t[2] + '</span><span class="pb-tt">' + t[3] + '</span><span class="pb-ts">' + esc(t[4]) + "</span></button>";
      }).join("") + "</div></section>";
  }

  /* ---------- Karte: Kopf zum Aufklappen, Inhalt darunter ---------- */
  function pbCard(c, mode) {
    var open = !!pb.open[c.id];
    var n = pbUnread(c), cardUnread = !!c.mine && !pbReadRow(c.mine);
    if (open && pb.snap[c.id]) { n = pb.snap[c.id].n; cardUnread = pb.snap[c.id].cu; }
    var di = mode === "in" ? pbDueFor(c, pbDone(c)) : pbDueOut(c);
    var over = mode === "in" && di && di.cls === "pb-ueber";
    var h = '<article class="pb-card pb-k-' + c.art + (open ? " is-open" : "") + (over ? " pb-ueber" : "") + '" data-card="' + c.id + '">';
    h += '<button type="button" class="pb-head" data-action="pb-toggle" data-id="' + c.id + '" aria-expanded="' + open + '" aria-controls="pb-kb-' + c.id + '">';
    h += '<span class="pb-top"><span class="pb-kind' + (c.an === "privat" ? " pb-todo" : "") + '">' + (c.an === "privat" ? "To-do" : PB_KINDS[c.art]) + "</span>" +
      (c.mine && c.mine.angepinnt ? '<span class="pb-pin">Angepinnt</span>' : "") + '<span class="pb-grow"></span>' +
      (n ? '<span class="pb-dot' + (n === 1 && cardUnread ? " solo" : "") + '">' + (n === 1 && cardUnread ? "" : '<span aria-hidden="true">' + n + "</span>") + '<span class="vh"> ' + pbPlural(n, "ungelesene Nachricht", "ungelesene Nachrichten") + "</span></span>" : "") + "</span>";
    h += '<span class="pb-text">' + esc(c.text) + "</span>";
    if (mode === "in") h += '<span class="pb-meta">Von ' + esc(pbOwn(c) ? "dir" : pbName(c.von)) + (c.an === "person" && c.an_person === me.id ? "" : " an " + esc(pbToLabel(c))) + " · " + pbDay(c.erstellt_am) + "</span>";
    else if (mode === "all") h += '<span class="pb-meta">' + esc(pbName(c.von)) + " → " + esc(pbToLabel(c)) + " · " + pbDay(c.erstellt_am) + "</span>";
    else h += '<span class="pb-meta">An ' + esc(pbToLabel(c)) + " · " + pbDay(c.erstellt_am) + "</span>";
    if (mode !== "in" || pbOwn(c)) h += '<span class="pb-status">' + esc(pbStatus(c)) + "</span>";
    else if (pbDone(c)) h += '<span class="pb-status pb-ok">' + (c.art === "pruefen" ? "Geprüft und freigegeben" : c.art === "umfrage" ? (pbVoteOf(c, me.id) >= 0 ? "Abgestimmt" : "Umfrage geschlossen") : c.umfrage_id ? "Umfrage geöffnet" : "Erledigt") + "</span>";
    else if (c.art === "pruefen" && c.pruef_status === "rueckfrage") h += '<span class="pb-status">Rückfrage gestellt</span>';
    var tags = [];
    if (di) tags.push('<span class="' + di.cls + '">' + esc(di.t) + "</span>");
    var pr = c.project_id && byId(c.project_id);
    if (pr) tags.push("<span>" + esc(pr.title) + "</span>");
    if (c.replies.length) tags.push("<span>" + pbPlural(c.replies.length, "Antwort", "Antworten") + "</span>");
    tags.push("<span>" + pbDelLabel(c) + "</span>");
    h += '<span class="pb-tags">' + tags.join("") + "</span>";
    if (mode === "in" && cardUnread && pbDaysLeft(c) <= PB_WARN) h += '<span class="pb-warn">Ungelesen – ' + pbDelLabel(c) + ". Danach muss " + esc(pbName(c.von)) + " sie neu schicken.</span>";
    if (mode === "out" && c.an !== "privat" && pbUnreadBy(c).length && pbDaysLeft(c) <= PB_WARN) h += '<span class="pb-warn">Noch nicht gelesen von ' + esc(pbUnreadBy(c).map(function (e) { return pbName(e.member_id); }).join(", ")) + " – " + pbDelLabel(c) + ".</span>";
    h += "</button>";
    if (open) h += '<div class="pb-body" id="pb-kb-' + c.id + '">' + pbBody(c) + "</div>";
    else if (mode === "out") h += '<div class="pb-foot">' + pbDelBtn(c) + "</div>";
    h += "</article>";
    return h;
  }
  function pbDelBtn(c) {
    var ask = pb.delAsk === c.id;
    return '<button type="button" class="btn pb-danger" data-action="pb-delete" data-id="' + c.id + '" aria-label="' + (ask ? "Wirklich löschen: " : "Karte löschen: ") + esc(c.text.slice(0, 40)) + '">' + (ask ? "Wirklich löschen?" : "Löschen") + "</button>";
  }

  function pbBody(c) {
    var rec = !!c.mine, own = pbOwn(c), h = "";
    h += '<p class="pb-full">' + esc(c.text) + "</p>";
    var meta = [];
    var pr = c.project_id && byId(c.project_id);
    if (pr) meta.push("Projekt: " + esc(pr.title));
    meta.push(esc(pbDelLabel(c).charAt(0).toUpperCase() + pbDelLabel(c).slice(1)) + ".");
    h += '<p class="note">' + meta.join("<br>") + "</p>";
    if ((own || (isLead() && pbLeadMaySee(c))) && c.an !== "privat") {
      var rd = c.rows.filter(pbReadRow), ur = pbUnreadBy(c);
      h += '<div class="pb-panel"><p class="pb-lbl">Stand</p><p class="pb-status">' + esc(pbStatus(c)) + "</p>" +
        (c.anzahl > 1 ? '<p class="note">Gelesen: ' + (rd.length ? esc(rd.map(function (e) { return pbName(e.member_id); }).join(", ")) : "noch niemand") +
          (ur.length ? "<br>Noch nicht: " + esc(ur.map(function (e) { return pbName(e.member_id); }).join(", ")) : "") + "</p>" : "") + "</div>";
    }
    if (c.art === "pruefen") {
      h += '<div class="pb-panel"><p class="pb-lbl">Prüfung</p><p class="pb-big ' + (c.pruef_status === "freigegeben" ? "pb-ok" : c.pruef_status === "rueckfrage" ? "pb-rf" : "") + '">' +
        (c.pruef_status === "freigegeben" ? "Geprüft und freigegeben" + (c.geprueft_von ? " von " + esc(pbName(c.geprueft_von)) : "") : c.pruef_status === "rueckfrage" ? "Rückfrage – wartet auf Antwort" : "Offen – noch nicht geprüft") + "</p></div>";
    }
    if (c.an === "ensemble" && !pbFromLead(c) && c.art !== "umfrage") {
      h += '<p class="pb-hint">' + (c.umfrage_id ? "Die Leitung hat daraus eine Umfrage ans Ensemble gemacht." : "Diese Frage ans ganze Ensemble liegt zuerst bei der Leitung.") + "</p>";
    }
    if (c.art === "umfrage") {
      var mine = pbVoteOf(c, me.id), total = c.votes.length, opts = c.umfrage_optionen || [];
      var showRes = mine >= 0 || own || (isLead() && pbLeadMaySee(c)) || !c.umfrage_offen;
      h += '<section class="pb-poll" aria-label="Umfrage"><p class="pb-lbl">' + (c.umfrage_offen ? "Umfrage · offen" : "Umfrage · geschlossen") + "</p>";
      if (rec && c.umfrage_offen && pbLive(c)) {
        h += '<div class="pb-opts" role="group" aria-label="Deine Stimme">' + opts.map(function (o, i) {
          return '<button type="button" class="btn pb-opt" data-action="pb-vote" data-id="' + c.id + '" data-v="' + i + '" aria-pressed="' + (mine === i) + '"><span>' + esc(o) + "</span><span>" + (mine === i ? "Deine Stimme" : "Abstimmen") + "</span></button>";
        }).join("") + "</div>";
      }
      if (showRes) {
        h += '<div class="pb-poll"><p class="pb-lbl">Ergebnis · ' + pbPlural(total, "Stimme", "Stimmen") + " von " + c.anzahl + "</p>" + opts.map(function (o, i) {
          var k = c.votes.filter(function (v) { return v.option === i; }).length, pct = total ? Math.round(k * 100 / total) : 0;
          return '<div class="pb-res"><b>' + esc(o) + "</b><span>" + k + " · " + pct + ' %</span></div><progress class="pb-bar" max="100" value="' + pct + '">' + pct + " %</progress>";
        }).join("") + "</div>";
      } else h += '<p class="note">Das Ergebnis siehst du nach deiner Stimme.</p>';
      h += "</section>";
    }
    if (pbLive(c)) {
      if ((rec && pbSimple(c) && !(c.an === "ensemble" && c.umfrage_id)) || (c.an === "privat" && own)) {
        var dn = pbDone(c);
        h += '<div class="fld"><span class="pb-lbl" id="pb-st-' + c.id + '">Status · ' + (dn ? "erledigt" : "offen") + '</span><div class="btns" role="group" aria-labelledby="pb-st-' + c.id + '">' +
          (dn ? '<button type="button" class="btn pb-wide" data-action="pb-done" data-id="' + c.id + '" data-v="0">Erledigt ✓ – zurücknehmen</button>'
              : '<button type="button" class="btn primary pb-wide" data-action="pb-done" data-id="' + c.id + '" data-v="1">Erledigt</button>') +
          '</div><p class="note">' + (c.an === "privat" ? "Erledigte To-dos werden nach 1 Tag gelöscht." : "Erledigte Karten liegen unter „Wird gelöscht“.") + "</p></div>";
      }
      var b = [];
      if (rec && c.art === "pruefen" && c.pruef_status !== "freigegeben") {
        b.push('<button type="button" class="btn primary pb-wide" data-action="pb-approve" data-id="' + c.id + '">Geprüft – freigeben</button>');
        b.push('<button type="button" class="btn pb-wide" data-action="pb-query" data-id="' + c.id + '">Rückfrage stellen</button>');
      }
      if (rec && isLead() && c.an === "ensemble" && !pbFromLead(c) && c.art !== "umfrage" && !c.umfrage_id && pb.pollFor !== c.id) b.push('<button type="button" class="btn primary pb-wide" data-action="pb-pollform" data-id="' + c.id + '">Umfrage ans Ensemble öffnen</button>');
      if (c.art === "umfrage" && c.umfrage_offen && (own || isLead())) b.push('<button type="button" class="btn pb-wide" data-action="pb-closepoll" data-id="' + c.id + '">Umfrage schließen</button>');
      if (rec && c.an !== "privat") {
        b.push('<button type="button" class="btn pb-quiet" data-action="pb-pin" data-id="' + c.id + '">' + (c.mine.angepinnt ? "Nicht mehr anpinnen" : "Anpinnen") + "</button>");
        b.push('<button type="button" class="btn pb-quiet" data-action="pb-hide" data-id="' + c.id + '">' + (c.mine.ausgeblendet ? "Wieder einblenden" : "Ausblenden") + "</button>");
      }
      if (own) b.push(pbDelBtn(c));
      if (b.length) h += '<div class="btns">' + b.join("") + "</div>";
      if (pb.pollFor === c.id) h += pbPollForm(c);
    }
    if (c.an !== "privat") {
      h += '<section class="pb-chat" aria-label="Verlauf"><p class="pb-lbl">Verlauf · ' + c.replies.length + "</p>" +
        (c.replies.length ? c.replies.map(function (r) {
          if (r.system) return '<div class="pb-msg pb-sys"><p>' + esc(r.text) + '</p><span class="pb-when">' + pbDay(r.erstellt_am) + "</span></div>";
          return '<div class="pb-msg' + (r.von === me.id ? " pb-mine" : "") + '"><b>' + esc(r.von === me.id ? "Du" : pbName(r.von)) + "</b><p>" + esc(r.text) + '</p><span class="pb-when">' + pbDay(r.erstellt_am) + "</span></div>";
        }).join("") : '<p class="note">Noch keine Antworten.</p>') + "</section>";
      if ((rec || own) && pbLive(c)) {
        var v = pb.rd[c.id] || "";
        h += '<form class="pb-reply" data-id="' + c.id + '" novalidate><div class="fld"><label for="pb-r-' + c.id + '">Antworten</label>' +
          '<div class="pb-row"><textarea id="pb-r-' + c.id + '" rows="1" maxlength="' + PB_MAX + '" aria-describedby="pb-r-' + c.id + '-n" placeholder="Deine Antwort …">' + esc(v) + "</textarea>" +
          '<button type="submit" class="btn primary">Senden</button></div><p class="pb-count" id="pb-r-' + c.id + '-n">' + v.length + " / " + PB_MAX + " Zeichen</p></div>" +
          '<p class="form-error" id="pb-r-' + c.id + '-err" role="alert" hidden></p></form>';
      }
    }
    return h;
  }
  function pbPollForm(c) {
    var id = c.id;
    return '<form class="pb-pform" data-id="' + id + '" novalidate><p class="pb-lbl">Umfrage ans Ensemble</p>' +
      '<div class="fld"><label for="pb-pq-' + id + '">Frage</label><textarea id="pb-pq-' + id + '" rows="2" maxlength="' + PB_MAX + '">' + esc(c.text) + "</textarea></div>" +
      ["Ja", "Nein", "", ""].map(function (o, i) { return '<div class="fld"><label for="pb-po' + i + "-" + id + '">Antwort ' + (i + 1) + (i > 1 ? " (optional)" : "") + '</label><input type="text" id="pb-po' + i + "-" + id + '" maxlength="120" value="' + esc(o) + '"></div>'; }).join("") +
      '<p class="form-error" id="pb-pe-' + id + '" role="alert" hidden></p><div class="btns"><button type="submit" class="btn primary pb-wide">Umfrage öffnen</button><button type="button" class="btn" data-action="pb-pollcancel" data-id="' + id + '">Abbrechen</button></div>' +
      '<p class="note">Geht an alle im Ensemble. Das Ergebnis sieht jede Person nach ihrer Stimme.</p></form>';
  }
  function pbResendRow(c) {
    return '<div class="pb-rrow"><span><b>Nicht gelesen – erneut senden</b><span class="pb-sub">' + esc(PB_KINDS[c.art]) + " an " + esc(pbToLabel(c)) + " vom " + pbDay(c.erstellt_am) + ": „" + esc(c.text) + "“</span>" +
      '<span class="pb-sub">Nicht gelesen von ' + esc(pbUnreadBy(c).map(function (e) { return pbName(e.member_id); }).join(", ")) + ". Die Karte wurde nach 2 Wochen gelöscht.</span></span>" +
      '<div class="btns"><button type="button" class="btn primary pb-wide" data-action="pb-resend" data-id="' + c.id + '">Erneut senden</button><button type="button" class="btn" data-action="pb-dismiss" data-id="' + c.id + '">Verwerfen</button></div></div>';
  }

  /* ---------- Anheften: Eingabeleiste ---------- */
  function pbToHint() {
    var v = pb.draft.to, k = pb.draft.kind;
    if (v === "e" && !isLead()) return "Geht zuerst an die gesamte Leitung. Sie kann daraus eine Umfrage ans Ensemble machen.";
    if (v === "e") return "Geht direkt an alle im Ensemble.";
    if (v === "m") return "Nur du siehst diese Karte. Private To-dos bleiben, bis du sie erledigst, und werden einen Tag danach gelöscht.";
    if (k === "pruefen" && !v) return "Rechnungen prüft Gaspard (Leitung, Finanzen): bei „Personen“ auswählen.";
    var ids = pbTargets(v);
    if (ids) return ids.length ? "Geht an " + ids.map(function (m) { return m.name; }).join(", ") + "." : "Niemand ist für diese Auswahl freigeschaltet.";
    return "";
  }
  /* Vorschau der Empfänger wie private.pinn_empfaenger_ids (018) */
  function pbTargets(v) {
    if (!v || v === "m") return null;
    var act = members.filter(function (m) { return m.active && m.id !== me.id; });
    if (v === "l" || (v === "e" && !isLead())) return act.filter(function (m) { return m.is_leitung; });
    if (v === "e") return act;
    if (v.indexOf("r:") === 0) return act.filter(function (m) { return gruppe(m.register) === v.slice(2); });
    if (v.indexOf("p:") === 0) return act.filter(function (m) { return m.id === v.slice(2); });
    return null;
  }
  function pbComposer() {
    var d = pb.draft;
    if (!d.open) {
      var hasDraft = !!(d.kind || d.text || d.to);
      return '<div class="pb-composer pb-closed"><button type="button" class="btn primary" data-action="pb-copen" aria-expanded="false" aria-controls="pb-form">' + (hasDraft ? "Entwurf weiter bearbeiten" : "+ Neue Karte anheften") + "</button></div>";
    }
    var h = '<form class="pb-composer" id="pb-form" aria-labelledby="pb-c-h" novalidate><h3 class="pb-lbl" id="pb-c-h">Anheften</h3>';
    if (d.resendOf) h += '<p class="pb-hint">Erneut senden: Text und Empfänger sind übernommen.</p>';
    h += '<div class="pb-kinds" role="group" aria-label="Art der Karte">' + [["pruefen", "Bitte prüfen"], ["lesen", "Bitte lesen"], ["frage", "Frage"], ["info", "Zur Info"]].map(function (x) {
      return '<button type="button" class="pb-kchip" data-action="pb-ckind" data-v="' + x[0] + '" aria-pressed="' + (d.kind === x[0]) + '">' + x[1] + "</button>";
    }).join("") + "</div>";
    function opt(v, t) { return '<option value="' + esc(v) + '"' + (d.to === v ? " selected" : "") + ">" + esc(t) + "</option>"; }
    var people = members.filter(function (m) { return m.active && m.id !== me.id; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    h += '<div class="fld"><label for="pb-to">An</label><select id="pb-to"><option value="">Bitte wählen</option>' +
      '<optgroup label="Gruppen">' + opt("l", "Leitung (alle)") + opt("e", isLead() ? "Ganzes Ensemble" : "Ganzes Ensemble – geht zuerst an die Leitung") + opt("m", "Nur für mich (privates To-do)") + "</optgroup>" +
      '<optgroup label="Register">' + PB_GRUPPEN.map(function (r) { return opt("r:" + r, "Register " + r); }).join("") + "</optgroup>" +
      '<optgroup label="Personen">' + people.map(function (m) { return opt("p:" + m.id, m.name + " · " + (m.is_leitung ? "Leitung" : (gruppe(m.register) || m.register || "ohne Register"))); }).join("") + "</optgroup>" +
      '</select><p class="note" id="pb-to-hint">' + esc(pbToHint()) + "</p></div>";
    h += '<div class="fld"><label for="pb-text">Nachricht</label><div class="pb-row"><textarea id="pb-text" rows="2" maxlength="' + PB_MAX + '" aria-describedby="pb-text-n" placeholder="Was soll jemand wissen oder tun?">' + esc(d.text) + "</textarea>" +
      '<button type="submit" class="btn primary">Anheften</button></div><p class="pb-count" id="pb-text-n">' + d.text.length + " / " + PB_MAX + " Zeichen</p></div>";
    h += '<div class="btns"><button type="button" class="btn pb-quiet" data-action="pb-copts" aria-expanded="' + d.opts + '" aria-controls="pb-opts">' + (d.opts ? "Weniger Optionen" : "Frist, Projekt") + "</button>" +
      (d.kind || d.text || d.to ? '<button type="button" class="btn pb-quiet" data-action="pb-cclear">Verwerfen</button>' : "") +
      '<button type="button" class="btn pb-quiet" data-action="pb-cclose" aria-expanded="true" aria-controls="pb-form">Zuklappen</button></div>';
    if (d.opts) {
      var projs = upcoming().filter(function (p) { return !archived(p); });
      h += '<div class="pb-opts-box" id="pb-opts"><div class="fld"><label for="pb-due">Frist (optional)</label><input type="date" id="pb-due" min="' + todayIso() + '" value="' + esc(d.due) + '"></div>' +
        '<div class="fld"><label for="pb-proj">Projekt (optional)</label><select id="pb-proj"><option value="">Ohne Projekt</option>' +
        projs.map(function (p) { return '<option value="' + esc(p.id) + '"' + (d.proj === p.id ? " selected" : "") + ">" + esc(p.title) + "</option>"; }).join("") + "</select></div>" +
        '<p class="note">Dateien anhängen folgt in einer späteren Stufe.</p></div>';
    }
    h += '<p class="form-error" id="pb-err" role="alert" tabindex="-1"' + (d.err ? "" : " hidden") + ">" + esc(d.err) + "</p></form>";
    return h;
  }

  /* ---------- Brett (hell): Ansichten Für mich · Gesendet · Ensemble (Leitung) ---------- */
  function pbBoard(list, mode) {
    var out = mode === "out", byCol = { ungelesen: [], gelesen: [], loesch: [] };
    list.forEach(function (c) { byCol[pb.open[c.id] && pb.fcol[c.id] ? pb.fcol[c.id] : (out ? pbSenderCol(c) : pbCol(c))].push(c); });
    var label = function (s) { return out ? PB_COLS_OUT[s[0]] : s[1]; };
    var empty = { ungelesen: "Alles gelesen.", gelesen: out ? "Noch nichts gelesen." : "Nichts weiter.", loesch: "Nichts wird bald gelöscht." };
    return '<div class="pb-colnav" role="group" aria-label="Zu Spalte springen">' + PB_COLS.map(function (s) {
      return '<button type="button" class="btn pb-quiet" data-action="pb-gocol" data-v="' + s[0] + '">' + label(s) + ' <span class="pb-n">' + byCol[s[0]].length + "</span></button>";
    }).join("") + "</div>" +
      '<div class="pb-cols" id="pb-cols">' + PB_COLS.map(function (s) {
        var cs = byCol[s[0]];
        return '<section class="pb-col" id="pb-col-' + s[0] + '" data-col="' + s[0] + '" aria-labelledby="pb-ch-' + s[0] + '"><h3 class="pb-col-h" id="pb-ch-' + s[0] + '" tabindex="-1">' + label(s) + ' <span class="pb-n">' + cs.length + "</span></h3>" +
          (cs.length ? cs.map(function (c) { return pbCard(c, mode); }).join("") : '<p class="pb-empty">' + empty[s[0]] + "</p>") + "</section>";
      }).join("") + "</div>";
  }
  function pbSection() {
    if (!pbOn()) return "";
    var views = [["fuer", "Für mich"], ["gesendet", "Gesendet"]];
    if (isLead()) views.push(["ensemble", "Ensemble"]);
    if (pb.view === "ensemble" && !isLead()) pb.view = "fuer";
    var outUnread = pinn.filter(function (c) { return pbOwn(c) && pbLive(c) && pbUnread(c) > 0; }).length;
    var h = '<section class="sec pb-hell" id="brett" aria-labelledby="pb-h-board"><h2 class="pb-big-h" id="pb-h-board">Nachrichten</h2>' +
      '<div class="pb-views" role="group" aria-label="Ansicht">' + views.map(function (v) {
        var n = v[0] === "gesendet" ? outUnread : 0;
        return '<button type="button" class="pb-vbtn" data-action="pb-view" data-v="' + v[0] + '" aria-pressed="' + (pb.view === v[0]) + '">' + v[1] +
          (n ? ' <span class="pb-n"><span aria-hidden="true">' + n + '</span><span class="vh"> ungelesen</span></span>' : "") + "</button>";
      }).join("") + "</div>";
    if (pb.view === "gesendet") h += pbScreenOut();
    else if (pb.view === "ensemble") h += pbScreenEnsemble();
    else h += pbScreenIn();
    h += "</section>";
    return h;
  }
  function pbScreenIn() {
    var all = pbInbox();
    var hidden = all.filter(function (c) { return c.mine && c.mine.ausgeblendet; });
    var list = all.filter(function (c) { return pb.showHidden || !(c.mine && c.mine.ausgeblendet); })
      .filter(function (c) { return !pb.filter || PB_FILTERS[pb.filter](c) || pb.open[c.id]; });
    list.sort(pbByRank);
    var h = pbComposer();
    if (pb.filter) {
      var t = pbTiles(pbMetrics()).filter(function (x) { return x[0] === pb.filter; })[0];
      h += '<p class="pb-fbar" role="status"><span>Gefiltert: <b>' + t[2] + " " + t[3] + '</b></span><button type="button" class="pb-link" data-action="pb-filter" data-v="">Filter aufheben</button></p>';
    }
    h += pbBoard(list, "in");
    if (hidden.length) h += '<button type="button" class="pb-link" data-action="pb-showhidden">' + (pb.showHidden ? "Ausgeblendete verbergen" : "Ausgeblendete anzeigen (" + hidden.length + ")") + "</button>";
    h += '<p class="note">Spalten nach Lesestand: nicht gelesen, gelesen, wird gelöscht. Erledigt markierst du in der aufgeklappten Karte. Karten und Antworten werden nach 2 Wochen gelöscht.</p>';
    return h;
  }
  function pbScreenOut() {
    var mine = pinn.filter(function (c) { return pbOwn(c) && pbLive(c); }).sort(function (a, b) { return a.erstellt_am < b.erstellt_am ? 1 : -1; });
    var rs = pbResendList();
    var h = rs.length ? '<div class="list">' + rs.map(pbResendRow).join("") + "</div>" : "";
    h += mine.length ? pbBoard(mine, "out") : '<p class="note">Du hast nichts angeheftet, das noch aufbewahrt wird.</p>';
    h += '<p class="note">Eigene Karten kannst du jederzeit löschen. Nach 2 Wochen werden Karten automatisch gelöscht.</p>';
    return h;
  }
  function pbScreenEnsemble() {
    var qs = pinn.filter(function (c) { return pbLive(c) && c.an === "ensemble" && !pbFromLead(c) && c.art !== "umfrage" && !c.umfrage_id; });
    var polls = pinn.filter(function (c) { return pbLive(c) && c.art === "umfrage" && c.umfrage_offen; });
    var open = pinn.filter(function (c) {
      return pbLive(c) && pbLeadMaySee(c) && c.art !== "umfrage" && qs.indexOf(c) < 0 && !(c.an === "ensemble" && c.umfrage_id) && c.rows.some(function (e) { return !e.erledigt_am; });
    }).sort(function (a, b) { return (a.frist || "9999") < (b.frist || "9999") ? -1 : 1; });
    function block(title, list, emptyText, note) {
      return '<h3 class="pb-lbl pb-block-h">' + title + " · " + list.length + "</h3>" + (note ? '<p class="note">' + note + "</p>" : "") +
        (list.length ? '<div class="list">' + list.map(function (c) { return pbCard(c, "all"); }).join("") + "</div>" : '<p class="note">' + emptyText + "</p>");
    }
    return block("Fragen ans Ensemble", qs, "Keine offenen Fragen.", "Fragen ans ganze Ensemble landen zuerst hier bei der Leitung. Ihr könnt antworten oder daraus eine Umfrage machen.") +
      block("Offene Umfragen", polls, "Keine offenen Umfragen.") +
      block("Offene Karten an Leitung, Register und Ensemble", open, "Alles erledigt.", "Nur für die Leitung. Karten von Person zu Person und private To-dos sind nicht dabei.");
  }

  /* ---------- Aktionen ---------- */
  function pbRpc(fn, args) {
    return sb.rpc(fn, args).then(function (r) {
      if (r.error) { var e = new Error(r.error.message); var m = /^Pinnboard: (.*)$/.exec(r.error.message || ""); if (m) e.tpbText = m[1]; throw e; }
      return r.data;
    });
  }
  function pbFocus(sel) { setTimeout(function () { var el = document.querySelector(sel); if (el) { try { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "nearest" }); } catch (e) { /* egal */ } } }, 0); }
  /* aufgeklappt = gelesen (wie im Chat): sofort auf dem Gerät, im Hintergrund in der Datenbank */
  function pbMarkSeen(c) {
    var now = new Date().toISOString(), need = false;
    if (c.mine) {
      need = !pbReadRow(c.mine) || pbUnread(c) > 0;
      (pinnRaw.e || []).forEach(function (e) { if (e.karte_id === c.id && e.member_id === me.id) { if (!e.gelesen_am) e.gelesen_am = now; e.gesehen_am = now; } });
    } else if (pbOwn(c)) {
      need = pbUnread(c) > 0;
      (pinnRaw.k || []).forEach(function (k) { if (k.id === c.id) k.absender_gesehen_am = now; });
    }
    buildPinn();
    if (need && !offline && navigator.onLine && pbLive(c)) pbRpc("pinn_gelesen", { p_karte: c.id }).catch(function () { /* nächstes Laden zeigt den Stand */ });
  }
  function pbToggle(id) {
    var c = pbById(id);
    if (!c) return;
    if (pb.open[id]) {
      delete pb.open[id]; delete pb.fcol[id]; delete pb.snap[id]; if (pb.pollFor === id) pb.pollFor = null;
      render(); pbFocus('[data-action="pb-toggle"][data-id="' + id + '"]');
      return;
    }
    pb.fcol[id] = pb.view === "gesendet" ? pbSenderCol(c) : pbCol(c);
    pb.snap[id] = { n: pbUnread(c), cu: !!c.mine && !pbReadRow(c.mine) };
    pb.open[id] = true;
    pbMarkSeen(c);
    render();
  }
  async function pbSubmitCompose() {
    var d = pb.draft;
    var ta = $("#pb-text"); d.text = ta ? ta.value.trim() : d.text;
    var err = "";
    if (!d.kind) err = "Wähle die Art der Karte.";
    else if (!d.to) err = "Wähle, an wen die Karte geht.";
    else if (!d.text) err = "Schreib eine Nachricht.";
    else if (d.due && d.due < todayIso()) err = "Die Frist liegt in der Vergangenheit.";
    else if (pbTargets(d.to) && !pbTargets(d.to).length) err = "Niemand ist für diese Auswahl freigeschaltet.";
    if (err) { d.err = err; render(); pbFocus("#pb-err"); return; }
    var an = d.to === "m" ? "privat" : d.to === "l" ? "leitung" : d.to === "e" ? "ensemble" : d.to.indexOf("r:") === 0 ? "register" : "person";
    var args = { p_an: an, p_art: d.kind, p_text: d.text, p_an_person: an === "person" ? d.to.slice(2) : null, p_an_register: an === "register" ? d.to.slice(2) : null,
      p_frist: d.due || null, p_project: d.proj || null };
    var label = an === "privat" ? "dich (privat)" : d.to === "l" ? "die Leitung" : d.to === "e" ? (isLead() ? "das ganze Ensemble" : "die Leitung (Frage ans Ensemble)") : an === "register" ? "Register " + args.p_an_register : pbName(args.p_an_person);
    var old = d.resendOf;
    var ok = false;
    await run(async function () {
      var id = await pbRpc("pinn_anheften", args);
      ok = true;
      if (an !== "privat") notify({ art: "pinn", karte_id: id });
      if (old) await sb.from("pinn_karten").delete().eq("id", old).then(chk);
    }, "Angeheftet an " + label + (an === "privat" ? "." : ". Stand unter „Gesendet“."));
    if (ok) { pb.draft = pbEmptyDraft(); render(); pbFocus('[data-action="pb-copen"]'); }
  }
  async function pbSubmitReply(f) {
    var id = f.getAttribute("data-id"), c = pbById(id), ta = $("#pb-r-" + id), txt = ta ? ta.value.trim() : "";
    if (!c) return;
    if (!txt) { var er = $("#pb-r-" + id + "-err"); er.textContent = "Schreib zuerst eine Antwort."; er.hidden = false; ta.focus(); return; }
    var ok = false;
    await run(async function () { await pbRpc("pinn_antwort", { p_karte: id, p_text: txt }); ok = true; notify({ art: "pinn", karte_id: id, antwort: true }); }, "Antwort gesendet.");
    if (ok) { delete pb.rd[id]; render(); pbFocus("#pb-r-" + id); }
  }
  async function pbSubmitPoll(f) {
    var id = f.getAttribute("data-id");
    var q = ($("#pb-pq-" + id).value || "").trim();
    var opts = [0, 1, 2, 3].map(function (i) { return ($("#pb-po" + i + "-" + id).value || "").trim(); }).filter(Boolean);
    var e = $("#pb-pe-" + id);
    if (!q || opts.length < 2) { e.textContent = "Frage und mindestens zwei Antworten eintragen."; e.hidden = false; return; }
    var ok = false;
    await run(async function () { var pid = await pbRpc("pinn_umfrage_oeffnen", { p_quelle: id, p_frage: q, p_optionen: opts }); ok = true; notify({ art: "pinn", karte_id: pid }); }, "Umfrage ans Ensemble geöffnet.");
    if (ok) { pb.pollFor = null; render(); pbFocus('[data-action="pb-toggle"][data-id="' + id + '"]'); }
  }
  function pbAct(a, el) {
    var id = el.getAttribute("data-id"), v = el.getAttribute("data-v"), c = id ? pbById(id) : null, d = pb.draft;
    if (a !== "pb-delete") pb.delAsk = null;
    function keepText() { var t = $("#pb-text"); if (t) d.text = t.value; }
    switch (a) {
      case "pb-view": pb.view = v; pb.open = {}; pb.fcol = {}; pb.snap = {}; pb.pollFor = null; pb.filter = ""; render(); return;
      case "pb-filter":
        pb.view = "fuer"; pb.filter = pb.filter === v ? "" : v; pb.open = {}; pb.fcol = {}; pb.snap = {}; pb.pollFor = null; render();
        if (pb.filter) { var b = $("#brett"); if (b) b.scrollIntoView({ block: "start" }); }
        return;
      case "pb-showhidden": pb.showHidden = !pb.showHidden; render(); return;
      case "pb-gocol": { var col = $("#pb-col-" + v); if (!col) return; col.scrollIntoView({ block: "nearest", inline: "start" }); $("#pb-ch-" + v).focus({ preventScroll: true }); return; }
      case "pb-toggle": pbToggle(id); return;
      case "pb-copen": d.open = true; render(); pbFocus('[data-action="pb-ckind"]'); return;
      case "pb-cclose": keepText(); d.open = false; render(); pbFocus('[data-action="pb-copen"]'); return;
      case "pb-cclear": pb.draft = pbEmptyDraft(); pb.draft.open = true; render(); pbFocus('[data-action="pb-ckind"]'); return;
      case "pb-copts": keepText(); d.opts = !d.opts; render(); return;
      case "pb-ckind": keepText(); d.kind = v; d.err = ""; if (v === "pruefen") d.opts = true; render(); return;
      case "pb-pollform": pb.pollFor = id; render(); pbFocus("#pb-pq-" + id); return;
      case "pb-pollcancel": pb.pollFor = null; render(); pbFocus('[data-action="pb-toggle"][data-id="' + id + '"]'); return;
      case "pb-resend":
        if (!c) return;
        pb.view = "fuer"; pb.filter = "";
        pb.draft = { open: true, kind: c.art, to: c.an === "privat" ? "m" : c.an === "leitung" ? "l" : c.an === "ensemble" ? "e" : c.an === "register" ? "r:" + c.an_register : "p:" + c.an_person,
          text: c.text, due: "", proj: c.project_id || "", opts: false, resendOf: c.id, err: "" };
        render(); var br = $("#brett"); if (br) br.scrollIntoView({ block: "start" }); pbFocus("#pb-text"); return;
    }
    if (!c) return;
    /* ab hier: Schreiben in die Datenbank (Funktionen der Migration 018) */
    if (a === "pb-done") {
      delete pb.fcol[id];
      run(function () { return pbRpc("pinn_erledigt", { p_karte: id, p_erledigt: v === "1" }); }, v === "1" ? (c.an === "privat" ? "Erledigt – wird nach 1 Tag gelöscht." : "Erledigt – liegt jetzt unter „Wird gelöscht“.") : "Wieder offen.");
    } else if (a === "pb-approve") {
      delete pb.fcol[id];
      run(function () { return pbRpc("pinn_pruefen", { p_karte: id, p_freigeben: true, p_text: null }); }, "Geprüft und freigegeben. " + pbName(c.von) + " sieht den Stand.");
    } else if (a === "pb-query") {
      var ta = $("#pb-r-" + id), txt = ta ? ta.value.trim() : "";
      if (!txt) { var er = $("#pb-r-" + id + "-err"); if (er) { er.textContent = "Schreib in „Antworten“ kurz, was fehlt, und tippe dann noch einmal auf „Rückfrage stellen“."; er.hidden = false; } if (ta) ta.focus(); return; }
      delete pb.fcol[id];
      run(async function () { await pbRpc("pinn_pruefen", { p_karte: id, p_freigeben: false, p_text: txt }); delete pb.rd[id]; notify({ art: "pinn", karte_id: id, antwort: true }); }, "Rückfrage an " + pbName(c.von) + " gestellt.");
    } else if (a === "pb-vote") {
      delete pb.fcol[id];
      run(function () { return pbRpc("pinn_abstimmen", { p_karte: id, p_option: parseInt(v, 10) }); }, "Stimme gespeichert.");
    } else if (a === "pb-closepoll") {
      run(function () { return pbRpc("pinn_umfrage_schliessen", { p_karte: id }); }, "Umfrage geschlossen.");
    } else if (a === "pb-pin") {
      run(function () { return pbRpc("pinn_markieren", { p_karte: id, p_angepinnt: !c.mine.angepinnt, p_ausgeblendet: null }); }, c.mine.angepinnt ? "Nicht mehr angepinnt." : "Angepinnt.");
    } else if (a === "pb-hide") {
      var hide = !c.mine.ausgeblendet;
      if (hide) { delete pb.open[id]; delete pb.fcol[id]; }
      run(function () { return pbRpc("pinn_markieren", { p_karte: id, p_angepinnt: null, p_ausgeblendet: hide }); }, hide ? "Ausgeblendet. Unten unter „Ausgeblendete anzeigen“ holst du sie zurück." : "Wieder eingeblendet.");
    } else if (a === "pb-delete" || a === "pb-dismiss") {
      if (!pbOwn(c)) return;
      if (a === "pb-delete" && pb.delAsk !== id) { pb.delAsk = id; render(); pbFocus('[data-action="pb-delete"][data-id="' + id + '"]'); return; }
      pb.delAsk = null; delete pb.open[id]; delete pb.fcol[id];
      run(function () { return sb.from("pinn_karten").delete().eq("id", id).then(chk); }, a === "pb-dismiss" ? "Verworfen." : "Karte gelöscht.");
    }
  }

  /* ---------- Push-Nachrichten ---------- */
  function pushSupported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function b64ToBytes(s) {
    var pad = "=".repeat((4 - s.length % 4) % 4);
    var raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function swScope() { return APP_ART === "beta" ? "../" : "./"; }
  async function checkPush() {
    try {
      if (!pushSupported() || Notification.permission !== "granted") { pushOn = false; return; }
      var reg = await navigator.serviceWorker.getRegistration(swScope());
      var sub = reg && await reg.pushManager.getSubscription();
      var was = pushOn;
      pushOn = !!sub;
      if (was !== pushOn && ui.tab === "infos") render();
    } catch (e) { pushOn = false; }
  }
  async function enablePush() {
    if (!pushSupported()) return;
    var perm = await Notification.requestPermission();
    if (perm !== "granted") { toast("Benachrichtigungen sind nicht erlaubt. Das lässt sich in den Einstellungen des Telefons ändern."); render(); return; }
    setBusy(true);
    try {
      var reg = await navigator.serviceWorker.register(swScope() + "sw.js", { scope: swScope() });
      await navigator.serviceWorker.ready;
      var k = await sb.functions.invoke("tpb-push", { method: "GET" });
      if (k.error || !k.data || !k.data.publicKey) throw (k.error || new Error("kein Schlüssel"));
      var sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.data.publicKey) });
      var j = sub.toJSON();
      await sb.from("push_subscriptions").delete().eq("endpoint", j.endpoint);
      await sb.from("push_subscriptions").insert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }).then(chk);
      pushOn = true;
      notify({ art: "test" });
      toast("Benachrichtigungen sind eingeschaltet.");
    } catch (e) {
      console.error(e);
      toast("Benachrichtigungen konnten nicht eingeschaltet werden. Bitte später noch einmal versuchen.");
    } finally {
      setBusy(false);
      render();
    }
  }
  async function disablePush() {
    setBusy(true);
    try {
      var reg = await navigator.serviceWorker.getRegistration(swScope());
      var sub = reg && await reg.pushManager.getSubscription();
      if (sub) {
        await sb.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        await sub.unsubscribe();
      }
      pushOn = false;
      toast("Benachrichtigungen auf diesem Gerät ausgeschaltet.");
    } catch (e) { toast("Das hat nicht geklappt. Bitte noch einmal versuchen."); }
    finally { setBusy(false); render(); }
  }
  function pushSection() {
    var body;
    if (isIOS() && !isStandalone()) {
      body = '<p class="note">Auf dem iPhone kommen Nachrichten, sobald die App auf dem Home-Bildschirm liegt: in Safari unten Teilen tippen, „Zum Home-Bildschirm“ wählen, die App von dort öffnen und hier einschalten.</p>';
    } else if (!pushSupported()) {
      body = '<p class="note">Dieser Browser kann keine Nachrichten empfangen. Auf Android bitte Chrome verwenden, auf dem iPhone die App vom Home-Bildschirm öffnen.</p>';
    } else if (Notification.permission === "denied") {
      body = '<p class="note">Nachrichten sind für diese App gesperrt. Freigeben lassen sie sich in den Einstellungen des Telefons (Mitteilungen bzw. Website-Einstellungen).</p>';
    } else if (pushOn) {
      body = '<p class="note">Eingeschaltet für dieses Gerät: Leseaufforderungen, neue Projekte und bestätigte Termine.</p><div class="btns"><button type="button" class="btn" data-action="push-off">Auf diesem Gerät ausschalten</button></div>';
    } else {
      body = '<p class="note">Bekomme eine Nachricht aufs Handy bei Leseaufforderungen, neuen Projekten und bestätigten Terminen.</p><div class="btns"><button type="button" class="btn primary" data-action="push-on">Benachrichtigungen einschalten</button></div>';
    }
    return '<section class="sec"><h2 class="sec-h">Benachrichtigungen</h2>' + body + "</section>";
  }
  /* ---------- Reiseplan ---------- */
  var RP_SEL = "project_id,name,push_text,reise_tage(tag,ort,tz,restaurants)," +
    "reise_eintraege(id,tag,von,bis,tz,art,titel,ort,karte,notiz,fuer_alle,frei_am,reise_personen(member_id))," +
    "reise_kontakte(id,name,aufgabe,telefon)";
  var RP_SPRACHE = "tpb-reise-sprache";
  var RP_ARTEN = { reise: ["Reise", "Travel"], hotel: ["Hotel", "Hotel"], probe: ["Probe", "Rehearsal"], konzert: ["Konzert", "Concert"], essen: ["Essen", "Meal"],
    kurs: ["Meisterkurs", "Masterclass"], frei: ["Frei", "Free time"], sonst: ["Sonstiges", "Other"] };
  var RP_ZONEN = [["Europe/Vienna", "Wien, Berlin, Madrid", "Vienna, Berlin, Madrid"], ["Europe/Bucharest", "Klausenburg (+1 Std.)", "Cluj-Napoca (+1 h)"], ["Europe/London", "London (−1 Std.)", "London (−1 h)"]];
  var rpRaw = null; /* null = Migration 020 fehlt, Reiseplan ausgeblendet */
  var rp = { l: "de", pid: null, tag: null, heute: null, offen: null, kont: false, edit: false };
  try { if (localStorage.getItem(RP_SPRACHE) === "en") rp.l = "en"; } catch (e) { /* ohne Speicher */ }

  function rpL(de, en) { return rp.l === "de" ? de : en; }
  function rpAn() { return !!rpRaw; }
  /* Bearbeiten: Leitung und Besetzungsrecht (Helmut, Leo); Reisezeiten freigeben: nur Besetzungsrecht (wie 020) */
  function rpDarf() { return isLead() || canBesetzen(); }
  function rpKannAendern() { return rpDarf() && !offline; }

  /* Plan eines Projekts; wer bearbeiten darf, sieht auch noch leere Projekte und Tage */
  function rpPlan(pid) {
    var p = byId(pid);
    if (!rpAn() || !p || p.deletedAt) return null;
    var r = rpRaw.filter(function (x) { return x.project_id === pid; })[0];
    if (!r && !(rpDarf() && p.start)) return null;
    var e = ((r && r.reise_eintraege) || []).map(function (x) {
      return { id: x.id, tag: x.tag, von: (x.von || "").slice(0, 5), bis: (x.bis || "").slice(0, 5), tz: x.tz || "", art: x.art, titel: x.titel, ort: x.ort || "",
        karte: x.karte || "", notiz: x.notiz || "", alle: x.fuer_alle, frei: x.art !== "reise" || !!x.frei_am, wer: (x.reise_personen || []).map(function (w) { return w.member_id; }) };
    });
    var tage = ((r && r.reise_tage) || []).map(function (t) { return { tag: t.tag, ort: t.ort || "", tz: t.tz, essen: t.restaurants || [] }; });
    if (rpDarf() && p.start) {
      for (var d = p.start, i = 0; d <= (projEnd(p) || p.start) && i < 61; d = plusDays(d, 1), i++) {
        if (!tage.some(function (t) { return t.tag === d; })) tage.push({ tag: d, ort: "", tz: "Europe/Vienna", essen: [] });
      }
    } else {
      tage = tage.filter(function (t) { return t.ort || t.essen.length || e.some(function (x) { return x.tag === t.tag; }); });
    }
    if (!tage.length) return null;
    tage.sort(function (a, b) { return a.tag < b.tag ? -1 : 1; });
    return { p: p, name: (r && r.name) || p.title, push: (r && r.push_text) || "", eigen: (r && r.name) || "", tage: tage, eintraege: e, kontakte: (r && r.reise_kontakte) || [] };
  }

  /* ----- Zeit: Tag + Ortszeit + Zeitzone (Sommerzeit über Intl) ----- */
  function rpMin(t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }
  function rpHm(m) { return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function rpTeile(ms, tz) {
    var t = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(ms).forEach(function (x) { t[x.type] = x.value; });
    return t;
  }
  function rpVersatz(ms, tz) {
    var t = rpTeile(ms, tz);
    return Date.UTC(+t.year, +t.month - 1, +t.day, +t.hour, +t.minute) - Math.floor(ms / 6e4) * 6e4;
  }
  function rpPunkt(tag, zeit, tz) {
    var u = Date.parse(tag + "T" + zeit + ":00Z"), a = u - rpVersatz(u, tz);
    return u - rpVersatz(a, tz);
  }
  function rpTagObj(P, tag) { return P.tage.filter(function (t) { return t.tag === tag; })[0]; }
  function rpTz(P, x) { var t = rpTagObj(P, x.tag); return x.tz || (t ? t.tz : "Europe/Vienna"); }
  function rpBeginn(P, x) { return x.von ? rpPunkt(x.tag, x.von, rpTz(P, x)) : null; }
  function rpEnde(P, x) {
    if (!x.von || !x.bis) return null;
    var z = rpPunkt(x.tag, x.bis, rpTz(P, x));
    return z <= rpBeginn(P, x) ? z + 864e5 : z;
  }
  /* Heute nach der Ortszeit des jeweiligen Tages */
  function rpHeute(P) {
    function lokal(tz) { var t = rpTeile(Date.now(), tz); return t.year + "-" + t.month + "-" + t.day; }
    var h = P.tage.filter(function (t) { return lokal(t.tz) === t.tag; })[0];
    return h ? h.tag : lokal(P.tage[0].tz);
  }
  function rpDatum(tag, o) { return new Intl.DateTimeFormat(rpL("de-AT", "en-GB"), Object.assign({ timeZone: "UTC" }, o)).format(new Date(tag + "T12:00:00Z")); }
  function rpListe(P, tag) {
    return P.eintraege.filter(function (x) { return x.tag === tag; }).sort(function (a, b) {
      return (rpBeginn(P, a) || 9e15) - (rpBeginn(P, b) || 9e15) || a.bis.localeCompare(b.bis) || a.titel.localeCompare(b.titel);
    });
  }
  function rpNaechster(P) {
    var n = Date.now();
    return P.eintraege.filter(function (x) { return x.von && rpBeginn(P, x) > n; }).sort(function (a, b) { return rpBeginn(P, a) - rpBeginn(P, b); })[0];
  }
  function rpDauer(ms) {
    var m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60), t = Math.round(m / 1440);
    if (m >= 2160) return rpL("in " + t + " Tagen", "in " + t + " days");
    if (h) return rpL("in " + h + " Std." + (m % 60 ? " " + m % 60 + " Min." : ""), "in " + h + " h" + (m % 60 ? " " + m % 60 + " min" : ""));
    return rpL("in " + m + " Min.", "in " + m + " min");
  }
  /* nur https und nur Google Maps (wie private.reise_karte_ok); leer = "", nicht erlaubt = null */
  function rpLink(u) {
    if (!u) return "";
    if (/[\s"'<>\\]/.test(u)) return null;
    return /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|maps\.google\.(com|de|at)\/|(www\.)?google\.(com|de|at)\/maps([\/?]|$))/.test(u) ? u : null;
  }

  /* ----- Anzeige ----- */
  var RP_PFEIL = '<svg class="rp-pfeil" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 5l4.5 4.5L11.5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function rpKnopf(a, v, text, kl) { return '<button type="button" class="' + (kl || "btn") + '" data-action="rp-' + a + '" data-v="' + esc(v) + '">' + text + "</button>"; }
  function rpNamen(ids) { return ids.map(function (id) { var m = memberById(id); return m ? m.name : ""; }).filter(Boolean).sort().join(", "); }
  function rpZonenName(tz) { var z = RP_ZONEN.filter(function (x) { return x[0] === tz; })[0]; return (z ? z[rp.l === "de" ? 1 : 2] : tz).replace(/ \(.*/, ""); }

  function rpZeile(P, x, nx, heute) {
    var n = Date.now(), b = rpBeginn(P, x), z = rpEnde(P, x), t = rpTagObj(P, x.tag);
    var laeuft = b && z && b <= n && n < z, vorbeiE = b ? (z || b) <= n : x.tag < heute, next = nx && nx.id === x.id, auf = rp.offen === x.id;
    var fremd = x.tz && t && rpVersatz(rpPunkt(x.tag, "12:00", x.tz), x.tz) !== rpVersatz(rpPunkt(x.tag, "12:00", x.tz), t.tz);
    var marke = "";
    if (next) marke += '<span class="rp-jetzt">' + rpL("Als Nächstes, ", "Up next, ") + rpDauer(b - n) + "</span>";
    if (laeuft) marke += '<span class="rp-jetzt">' + rpL("Läuft gerade", "Now") + "</span>";
    if (fremd) marke += "<span>" + rpL("Ortszeit ", "Local time ") + esc(rpZonenName(x.tz)) + "</span>";
    if (!x.alle) marke += '<span class="rp-nur">' + (rpDarf() ? x.wer.length + " " + (x.wer.length === 1 ? rpL("Person", "person") : rpL("Personen", "people")) : rpL("Einzeltermin", "Individual")) + "</span>";
    if (!x.frei) marke += '<span class="rp-intern">' + rpL("Noch nicht freigegeben", "Not released yet") + "</span>";
    var h = rpLink(x.karte), innen = "";
    if (x.notiz) innen += "<p>" + esc(x.notiz) + "</p>";
    if (h) innen += '<a class="rp-karte" href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + rpL("In Google Maps öffnen", "Open in Google Maps") + "</a>";
    if (!x.alle && rpDarf()) innen += '<p class="leise">' + rpL("Für: ", "For: ") + esc(rpNamen(x.wer)) + "</p>";
    if (!innen) innen = '<p class="leise">' + rpL("Weitere Angaben folgen.", "More details to follow.") + "</p>";
    if (!x.frei) innen += canBesetzen() && !offline ? '<div class="btns">' + rpKnopf("frei", x.id, rpL("Reisezeit freigeben", "Release travel time"), "btn primary") + "</div>"
      : rpDarf() && !canBesetzen() ? '<p class="leise">' + rpL("Freigeben kann nur Helmut.", "Only Helmut can release this.") + "</p>" : "";
    if (rp.edit && rpKannAendern()) innen += '<div class="btns">' + rpKnopf("bearb", x.id, rpL("Bearbeiten", "Edit")) + rpKnopf("kopie", x.id, rpL("Kopieren", "Copy")) +
      (x.art === "reise" && x.frei && canBesetzen() ? rpKnopf("sperr", x.id, rpL("Freigabe zurücknehmen", "Withdraw release")) : "") + "</div>";
    return '<li class="rp-e ' + x.art + (vorbeiE ? " vorbei" : "") + (next ? " naechster" : "") + '">' +
      '<button type="button" class="rp-auf" data-action="rp-auf" data-v="' + x.id + '" aria-expanded="' + auf + '" aria-controls="rp-m-' + x.id + '">' +
      (x.von ? '<span class="rp-zeit">' + esc(x.von) + (x.bis ? "<small>" + rpL("bis ", "to ") + esc(x.bis) + "</small>" : "") + "</span>" : '<span class="rp-zeit folgt">' + rpL("folgt", "tba") + "</span>") +
      '<span class="rp-was"><span class="rp-art"><span>' + RP_ARTEN[x.art][rp.l === "de" ? 0 : 1] + "</span>" + marke + '</span><span class="rp-titel">' + esc(x.titel) + "</span>" +
      (x.ort ? '<span class="rp-ort">' + esc(x.ort) + "</span>" : x.art === "frei" ? "" : '<span class="rp-ort folgt">' + rpL("Ort folgt", "Venue tba") + "</span>") + "</span>" + RP_PFEIL + "</button>" +
      '<div class="rp-mehr' + (auf ? " offen" : "") + '" id="rp-m-' + x.id + '"><div><div class="rp-innen">' + innen + "</div></div></div></li>";
  }
  function rpZeitzone(t) {
    var a = rpPunkt(t.tag, "12:00", t.tz), diff = Math.round((rpVersatz(a, t.tz) - rpVersatz(a, "Europe/Vienna")) / 36e5), n = Math.abs(diff);
    return diff ? "<br>" + rpL("Ortszeit, " + n + " Std. " + (diff > 0 ? "vor" : "hinter") + " Wien", "Local time, " + n + " h " + (diff > 0 ? "ahead of" : "behind") + " Vienna") : "";
  }
  function rpKopf() {
    return '<div class="rp-lang" role="group" aria-label="Sprache / Language">' + ["de", "en"].map(function (l) {
      return '<button type="button" data-action="rp-l" data-v="' + l + '" aria-pressed="' + (rp.l === l) + '">' + l.toUpperCase() + "</button>";
    }).join("") + "</div>";
  }

  function screenReise(P) {
    var tage = P.tage, h = rpHeute(P);
    /* öffnet immer beim heutigen Tag, vor der Reise beim ersten, danach beim letzten; auch wenn inzwischen ein neuer Tag begonnen hat */
    if (rp.pid !== P.p.id || rp.heute !== h || !rpTagObj(P, rp.tag)) {
      if (rp.pid !== P.p.id) { rp.edit = false; rp.kont = false; }
      rp.pid = P.p.id; rp.heute = h; rp.offen = null;
      rp.tag = rpTagObj(P, h) ? h : (tage.filter(function (t) { return t.tag > h; })[0] || tage[tage.length - 1]).tag;
    }
    var t = rpTagObj(P, rp.tag), l = rpListe(P, rp.tag), nx = rpNaechster(P), ed = rp.edit && rpKannAendern();
    var html = '<div class="rp" lang="' + rp.l + '"><div class="rp-tage" role="tablist" aria-label="' + rpL("Tage", "Days") + '">' + tage.map(function (x) {
      var on = x.tag === rp.tag;
      return '<button type="button" role="tab" id="rp-t-' + x.tag + '" class="rp-tag' + (x.tag === h ? " heute" : "") + (x.tag < h ? " vorbei" : "") + '" data-action="rp-tag" data-v="' + x.tag +
        '" aria-label="' + esc(rpDatum(x.tag, { weekday: "long", day: "numeric", month: "long" }) + (x.tag === h ? rpL(", heute", ", today") : "")) + '" aria-selected="' + on + '" aria-controls="rp-ablauf" tabindex="' + (on ? 0 : -1) + '">' +
        "<span>" + (x.tag === h ? rpL("Heute", "Today") : esc(rpDatum(x.tag, { weekday: "short" }).replace(".", ""))) + "</span><b>" + (+x.tag.slice(8)) + "</b></button>";
    }).join("") + '</div><div id="rp-ablauf" role="tabpanel" aria-labelledby="rp-t-' + rp.tag + '">';
    html += '<div class="rp-gross"><h2><span>' + esc(rpDatum(t.tag, { weekday: "long" })) + "</span>" + esc(rpDatum(t.tag, { day: "numeric", month: "long" })) + '</h2><div class="rp-zeile"><p>' +
      (t.tag === h ? '<span class="rp-heute">' + rpL("Heute", "Today") + "</span>" : "") + (t.ort ? esc(t.ort) : rpL("Ort folgt", "Place tba")) + rpZeitzone(t) + "</p>" +
      (t.tag !== h && rpTagObj(P, h) ? rpKnopf("tag", h, rpL("Zurück zu heute", "Back to today"), "rp-link") : "") +
      (rpKannAendern() ? rpKnopf("edit", "", ed ? rpL("Fertig", "Done") : rpL("Bearbeiten", "Edit"), "rp-link") : "") + "</div></div>";
    html += l.length ? '<ol class="rp-liste">' + l.map(function (x) { return rpZeile(P, x, nx, h); }).join("") + "</ol>"
      : '<p class="rp-leer">' + rpL("Der Ablauf für diesen Tag folgt.", "The schedule for this day will follow.") + "</p>";
    if (ed) html += '<div class="rp-werk">' + rpKnopf("plus", "", rpL("Eintrag hinzufügen", "Add entry"), "btn primary") + rpKnopf("tagb", "", rpL("Tag und Restaurants", "Day and restaurants")) +
      (l.length && tage.length > 1 ? rpKnopf("tagk", "", rpL("Tag kopieren", "Copy day")) : "") + rpKnopf("tagneu", "", rpL("Weiterer Tag", "Another day")) + rpKnopf("name", "", rpL("Name und Nachricht", "Name and notification")) + "</div>";
    if (rp.tag === h && nx && nx.tag !== h) html += '<p class="rp-ende">' + rpL("Für heute geschafft. Weiter geht es ", "That's it for today. Next: ") +
      rpKnopf("tag", nx.tag, esc(rpDatum(nx.tag, { weekday: "long" }) + ", " + nx.von + " " + nx.titel), "rp-link") + "</p>";
    if (t.essen.length) html += '<section class="rp-abend"><h2 class="rp-h">' + rpL("Restaurants am Abend", "Restaurants tonight") + '</h2><ul class="rp-rest">' + t.essen.map(function (r) {
      var u = rpLink(r.karte);
      return "<li>" + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(r.name) + "<small>Google Maps</small></a>" : "<span>" + esc(r.name) + "</span>") + "</li>";
    }).join("") + "</ul></section>";
    if (P.kontakte.length || ed) html += '<section class="rp-kont"><button type="button" class="rp-auf" data-action="rp-kont" data-v="" aria-expanded="' + rp.kont + '" aria-controls="rp-m-kont"><span class="rp-h">' + rpL("Kontakte", "Contacts") + "</span>" + RP_PFEIL +
      '</button><div class="rp-mehr' + (rp.kont ? " offen" : "") + '" id="rp-m-kont"><div>' + P.kontakte.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (k) {
        return '<div class="rp-person"><span><b>' + esc(k.name) + "</b><small>" + esc(k.aufgabe || "") + '</small></span><a href="tel:' + esc(k.telefon.replace(/[^+\d]/g, "")) + '">' + esc(k.telefon) + "</a>" + (ed ? rpKnopf("kb", k.id, rpL("Ändern", "Edit"), "rp-link") : "") + "</div>";
      }).join("") + (ed ? '<div class="rp-werk">' + rpKnopf("kb", "", rpL("Kontakt hinzufügen", "Add contact")) + "</div>" : "") + '<p class="rp-ende">' + rpL("Kontakte werden nach dem Projekt gelöscht.", "Contacts are deleted after the project.") + "</p></div></div></section>";
    return html + '<p class="rp-fuss">' + rpL("Auch ohne Netz lesbar. Alle Zeiten in Ortszeit.", "Readable offline. All times are local.") + "</p></div></div>";
  }
  /* nach jedem render(): gewählten Tag in die Mitte der Reiter holen */
  function rpNachRender() {
    var on = $('.rp-tag[aria-selected="true"]'), leiste = $(".rp-tage");
    if (on && leiste) leiste.scrollLeft = on.offsetLeft - (leiste.clientWidth - on.offsetWidth) / 2;
  }
  /* Neu zeichnen, ohne den Tastaturfokus zu verlieren */
  function rpZeichnen() {
    var f = document.activeElement, a = f && f.getAttribute && f.getAttribute("data-action"), v = a && f.getAttribute("data-v");
    render();
    if (a) { var z = [].filter.call(document.querySelectorAll("#app [data-action]"), function (x) { return x.getAttribute("data-action") === a && x.getAttribute("data-v") === v; })[0]; if (z) z.focus({ preventScroll: true }); }
  }
  /* Zugang vom Projekt und vom Start aus */
  function rpProjektKnopf(p) {
    return rpPlan(p.id) ? '<div class="btns"><button type="button" class="btn primary" data-action="rp-zeig" data-v="' + p.id + '">Reiseplan öffnen</button></div>' : "";
  }
  function rpStart() {
    if (!rpAn()) return "";
    var html = rpRaw.map(function (r) { return rpPlan(r.project_id); }).filter(Boolean).filter(function (P) {
      var h = rpHeute(P);
      return P.eintraege.length && P.tage[P.tage.length - 1].tag >= h && P.tage[0].tag <= plusDays(h, 14);
    }).sort(function (a, b) { return a.tage[0].tag < b.tage[0].tag ? -1 : 1; }).map(function (P) {
      var h = rpHeute(P), nx = rpNaechster(P);
      var was = nx ? (nx.tag === h ? "Heute" : rpDatumDe(nx.tag)) + (", " + nx.von + " " + nx.titel) : "ab " + rpDatumDe(P.tage[0].tag);
      return '<button type="button" class="row" data-action="rp-zeig" data-v="' + P.p.id + '"><span><b>' + esc(P.name) + "</b><span>" + esc(was) + "</span></span></button>";
    }).join("");
    return html ? '<section class="sec"><h2 class="sec-h">Reiseplan</h2><div class="links">' + html + "</div></section>" : "";
  }
  function rpDatumDe(tag) { return WD[toDate(tag).getDay()] + " " + dm(tag); }
  function rpZeig(pid) { if (!rpPlan(pid)) return false; enterSub(); ui.pid = null; ui.view = "reise:" + pid; rp.pid = null; return true; }

  /* ----- Fenster ----- */
  function rpBlatt(titel, html, ctx) { openSheet('<h2 id="sheet-title">' + titel + '</h2><div class="rp-blatt" lang="' + rp.l + '">' + html + "</div>", { rp: ctx || {} }); }
  function rpFeld(id, name, typ, wert, x) { return '<div class="fld"><label for="' + id + '">' + name + '</label><input id="' + id + '" type="' + typ + '" value="' + esc(wert) + '" ' + (x || "") + "></div>"; }
  function rpFuss(weg) { return '<p class="form-error" role="alert"></p><div class="btns"><button type="submit" class="btn primary">' + rpL("Speichern", "Save") + "</button>" + (weg || "") + "</div>"; }
  function rpTagWahl(P, id, name, wert, ohne) {
    return '<div class="fld"><label for="' + id + '">' + name + '</label><select id="' + id + '">' + P.tage.filter(function (t) { return t.tag !== ohne; }).map(function (t) {
      return '<option value="' + t.tag + '"' + (t.tag === wert ? " selected" : "") + ">" + esc(rpDatum(t.tag, { weekday: "short", day: "numeric", month: "numeric" }) + (t.ort ? ", " + t.ort : "")) + "</option>";
    }).join("") + "</select></div>";
  }
  function rpZonenWahl(id, name, wert, leer) {
    var l = RP_ZONEN.map(function (z) { return [z[0], z[rp.l === "de" ? 1 : 2]]; });
    if (wert && !l.some(function (z) { return z[0] === wert; })) l.push([wert, wert]);
    if (leer) l.unshift(["", leer]);
    return '<div class="fld"><label for="' + id + '">' + name + '</label><select id="' + id + '">' + l.map(function (z) { return '<option value="' + esc(z[0]) + '"' + (z[0] === (wert || "") ? " selected" : "") + ">" + esc(z[1]) + "</option>"; }).join("") + "</select></div>";
  }
  var RP_MAPS = 'placeholder="https://maps.app.goo.gl/…" autocomplete="off" maxlength="2000"';
  function rpFormEintrag(P, x, neu, titel) {
    var leute = members.filter(function (m) { return m.active; });
    rpBlatt(titel, '<form id="rp-f-eintrag" novalidate>' +
      '<div class="fld" role="group" aria-label="' + rpL("Art", "Type") + '"><label>' + rpL("Art", "Type") + '</label><div class="wahl">' + Object.keys(RP_ARTEN).map(function (a) {
        return '<button type="button" class="fchip" data-action="rp-art" data-v="' + a + '" aria-pressed="' + (a === x.art) + '">' + RP_ARTEN[a][rp.l === "de" ? 0 : 1] + "</button>"; }).join("") + "</div></div>" +
      rpFeld("rp-titel", rpL("Titel", "Title"), "text", x.titel, 'maxlength="120" autocomplete="off"') + rpTagWahl(P, "rp-tagw", rpL("Tag", "Day"), x.tag) +
      '<div class="zwei">' + rpFeld("rp-von", rpL("Beginn", "Start"), "time", x.von) + rpFeld("rp-bis", rpL("Ende", "End"), "time", x.bis) + "</div>" +
      '<p class="note">' + rpL("Leer lassen, wenn etwas noch fehlt. Dann steht dort „folgt“.", "Leave empty if unknown. It will read “tba”.") + "</p>" +
      '<div class="schieb" id="rp-schieb" hidden><label class="check"><input type="checkbox" id="rp-mit"><span id="rp-mitt"></span></label></div>' +
      rpZonenWahl("rp-tz", rpL("Ortszeit", "Local time"), x.tz, rpL("wie am Morgen dieses Tages", "same as this morning")) +
      rpFeld("rp-ort", rpL("Ort", "Place"), "text", x.ort, 'maxlength="160" autocomplete="off"') + rpFeld("rp-karte", rpL("Google-Maps-Link", "Google Maps link"), "url", x.karte, RP_MAPS) +
      '<div class="fld"><label for="rp-notiz">' + rpL("Notiz", "Note") + '</label><textarea id="rp-notiz" maxlength="1000">' + esc(x.notiz) + "</textarea></div>" +
      '<div class="fld" role="group" aria-label="' + rpL("Für wen", "For whom") + '"><label>' + rpL("Für wen", "For whom") + '</label><div class="wahl"><button type="button" class="fchip" data-action="rp-wer" data-v="alle" aria-pressed="' + x.alle + '">' + rpL("Alle", "Everyone") +
      '</button><button type="button" class="fchip" data-action="rp-wer" data-v="einzeln" aria-pressed="' + !x.alle + '">' + rpL("Einzelne Personen", "Selected people") + "</button></div></div>" +
      '<div id="rp-leute"' + (x.alle ? " hidden" : "") + '><div class="leute">' + leute.map(function (m) {
        return '<label class="check"><input type="checkbox" name="rp-p" value="' + m.id + '"' + (x.wer.indexOf(m.id) >= 0 ? " checked" : "") + "><span>" + esc(m.name) + "</span></label>"; }).join("") +
      '</div><p class="note">' + rpL("Nur diese Personen und die Leitung sehen den Eintrag.", "Only these people and the management see this entry.") + "</p></div>" +
      '<div id="rp-reise"' + (x.art === "reise" ? "" : " hidden") + '><p class="note">' + rpL("Reisezeiten sieht das Ensemble erst nach der Freigabe durch Helmut. Nach jeder Änderung ist eine neue Freigabe nötig.", "The ensemble sees travel times only once Helmut has released them. Any change needs a new release.") + "</p>" +
      (canBesetzen() ? '<label class="check"><input type="checkbox" id="rp-gleich"' + (!neu && x.art === "reise" && x.frei ? " checked" : "") + "><span>" + rpL("Gleich freigeben", "Release right away") + "</span></label>" : "") + "</div>" +
      rpFuss(neu ? "" : rpKnopf("weg", x.id, rpL("Eintrag löschen", "Delete entry"), "btn weg")) + "</form>", { x: x, neu: neu, art: x.art, P: P });
  }
  function rpFolgende(c) {
    if (c.neu || !c.x.von) return [];
    var b = rpBeginn(c.P, c.x);
    return c.P.eintraege.filter(function (y) { return y.tag === c.x.tag && y.id !== c.x.id && y.von && rpBeginn(c.P, y) >= b; });
  }
  /* Beginn geändert: Das Ende wandert mit, solange es niemand selbst geändert hat; Häkchen „mitverschieben“ anbieten */
  function rpSchieb() {
    var c = sheetCtx && sheetCtx.rp, x = c && c.x;
    if (!x || c.neu || !$("#rp-von")) return;
    var v = $("#rp-von").value, f = rpFolgende(c), delta = v && x.von ? rpMin(v) - rpMin(x.von) : 0, an = !!delta && f.length > 0 && $("#rp-tagw").value === x.tag;
    if (v && x.von && x.bis && !c.bisSelbst) $("#rp-bis").value = rpHm((rpMin(x.bis) + delta + 1440) % 1440);
    $("#rp-schieb").hidden = !an;
    if (!an) { $("#rp-mit").checked = false; return; }
    $("#rp-mitt").textContent = rpL("Folgende Einträge des Tages mitverschieben (", "Move the following entries too (") + f.length + ", " + (delta > 0 ? "+" : "−") + Math.abs(delta) + " Min.)";
  }
  function rpRestZeilen(l) {
    return l.map(function (r, i) { return '<div class="rzeile">' + rpFeld("rp-rn" + i, "Restaurant " + (i + 1), "text", r.name, 'maxlength="120" autocomplete="off"') + rpFeld("rp-rk" + i, rpL("Google-Maps-Link", "Google Maps link"), "url", r.karte || "", RP_MAPS) + "</div>"; }).join("");
  }
  function rpLesRest() { var o = []; for (var i = 0; $("#rp-rn" + i); i++) o.push({ name: $("#rp-rn" + i).value.trim(), karte: $("#rp-rk" + i).value.trim() }); return o; }
  function rpFehler(m) { var f = $("#sheet .form-error"); if (!f || $("#sheet").hidden) { toast(m); return; } f.textContent = m; f.scrollIntoView({ block: "nearest" }); }
  function rpLinkFehler() { rpFehler(rpL("Bitte einen Google-Maps-Link einfügen, der mit https:// beginnt.", "Please paste a Google Maps link starting with https://.")); }

  /* ----- Speichern: Das Fenster schließt erst, wenn es geklappt hat ----- */
  async function rpTun(fn, args, danach) {
    if (busy) return;
    if (offline || !navigator.onLine) { rpFehler(rpL("Ohne Netz geht das nicht. Bitte noch einmal versuchen, sobald Netz da ist.", "This needs a connection. Please try again once you are online.")); return; }
    setBusy(true);
    var data = null, ok = false;
    try {
      data = chk(await sb.rpc(fn, args)).data;
      ok = true;
      closeSheet();
      await loadAll(true);
    } catch (e) {
      console.warn("Reiseplan", e);
      rpFehler(errText(e));
    } finally { setBusy(false); }
    if (ok) danach(data);
  }
  /* „Ensemble benachrichtigen?“ – nie automatisch, nur Betroffene, je Änderung höchstens einmal (prüft auch der Server) */
  function rpFragen(r, was) {
    var P = rpPlan(rp.pid);
    if (!r || !r.aenderung || !P) { toast(was); return; }
    var n = r.empfaenger.length;
    rpBlatt(rpL("Ensemble benachrichtigen?", "Notify the ensemble?"), '<p class="note">' + esc(was) + " " + rpL("Möchtest du jetzt eine Nachricht schicken?", "Send a notification now?") + "</p>" +
      '<div class="rp-push"><b>TPB Ensemble</b><span>' + esc("Änderung im Tagesplan: " + P.name) + "</span></div><p>" +
      (r.alle ? rpL("Geht an alle, die mitspielen (" + n + (n === 1 ? " Person)." : " Personen)."), "Goes to everyone playing (" + n + (n === 1 ? " person)." : " people).")) : rpL("Geht nur an: ", "Goes only to: ") + esc(rpNamen(r.empfaenger))) + "</p>" +
      '<div class="btns">' + rpKnopf("senden", r.aenderung, rpL("Jetzt senden", "Send now"), "btn primary") + '<button type="button" class="btn" data-action="close">' + rpL("Nicht senden", "Don't send") + "</button></div>", { senden: true });
  }
  async function rpSenden(id) {
    var c = sheetCtx && sheetCtx.rp;
    if (!c || !c.senden || c.weg) return;
    c.weg = true; /* zweiter Tipp zählt nicht */
    closeSheet();
    setBusy(true);
    try {
      var r = await sb.functions.invoke("tpb-reiseplan", { body: { aenderung: id, app: APP_ART } });
      var st = r.error && r.error.context && r.error.context.status;
      if (r.error) toast(st === 409 ? rpL("Diese Nachricht wurde schon geschickt.", "This notification was already sent.") : rpL("Die Nachricht konnte nicht geschickt werden. Der Plan ist gespeichert.", "The notification could not be sent. The plan is saved."));
      else if (!r.data || !r.data.gesendet) toast(rpL("Von den Betroffenen hat niemand Benachrichtigungen eingeschaltet.", "None of the people concerned have notifications turned on."));
      else toast(rpL("Nachricht geschickt.", "Notification sent."));
    } catch (e) { toast(rpL("Die Nachricht konnte nicht geschickt werden. Der Plan ist gespeichert.", "The notification could not be sent. The plan is saved.")); }
    finally { setBusy(false); }
  }

  /* ----- Bedienung (aufgerufen aus Modul 19) ----- */
  function rpKlapp(el, id) {
    var o = el.getAttribute("aria-expanded") === "true", z = document.getElementById(id);
    el.setAttribute("aria-expanded", String(!o));
    if (z) z.classList.toggle("offen", !o);
  }
  function rpDruck(el) { el.parentNode.querySelectorAll(".fchip").forEach(function (x) { x.setAttribute("aria-pressed", String(x === el)); }); }
  function rpSicher(el) { if (el.getAttribute("data-armed") === "1") return true; el.setAttribute("data-armed", "1"); el.textContent = rpL("Wirklich löschen?", "Really delete?"); return false; }
  function rpAct(a, el) {
    var v = el.getAttribute("data-v");
    if (a === "zeig") { if (rpZeig(v)) { render(); window.scrollTo(0, 0); } return; }
    if (a === "l") { rp.l = v; try { localStorage.setItem(RP_SPRACHE, v); } catch (e) { /* ohne Speicher */ } rpZeichnen(); return; }
    var P = rp.pid && rpPlan(rp.pid);
    if (!P) return;
    if (a === "tag") { rp.tag = v; rp.offen = null; render(); var tb = document.getElementById("rp-t-" + v); if (tb) tb.focus({ preventScroll: true }); return; }
    if (a === "auf") {
      if (rp.offen && rp.offen !== v) { var alt = $('.rp-auf[data-v="' + rp.offen + '"]'); if (alt) rpKlapp(alt, "rp-m-" + rp.offen); }
      rpKlapp(el, "rp-m-" + v); rp.offen = rp.offen === v ? null : v; return;
    }
    if (a === "kont") { rpKlapp(el, "rp-m-kont"); rp.kont = !rp.kont; return; }
    /* ab hier ändern: nur Leitung und Besetzungsrecht */
    if (!rpDarf()) return;
    var x = P.eintraege.filter(function (y) { return y.id === v; })[0], c = sheetCtx && sheetCtx.rp;
    if (a === "edit") { rp.edit = !rp.edit; rpZeichnen(); }
    else if (a === "plus") rpFormEintrag(P, { tag: rp.tag, von: "", bis: "", tz: "", art: "probe", titel: "", ort: "", karte: "", notiz: "", alle: true, wer: [] }, true, rpL("Neuer Eintrag", "New entry"));
    else if (a === "bearb" && x) rpFormEintrag(P, x, false, rpL("Eintrag bearbeiten", "Edit entry"));
    else if (a === "kopie" && x) rpFormEintrag(P, x, true, rpL("Kopie des Eintrags", "Copy of entry"));
    else if (a === "art" && c) { c.art = v; rpDruck(el); $("#rp-reise").hidden = v !== "reise"; }
    else if (a === "wer") { rpDruck(el); $("#rp-leute").hidden = v === "alle"; }
    else if (a === "weg") { if (rpSicher(el)) rpTun("reise_eintrag_loeschen", { p_id: v }, function (r) { rpFragen(r, rpL("Eintrag gelöscht.", "Entry deleted.")); }); }
    else if (a === "frei" && canBesetzen()) rpTun("reise_eintrag_freigeben", { p_id: v, p_frei: true }, function (r) { rpFragen(r, rpL("Freigegeben, die Reisezeit ist jetzt sichtbar.", "Released, the travel time is now visible.")); });
    else if (a === "sperr" && canBesetzen()) rpTun("reise_eintrag_freigeben", { p_id: v, p_frei: false }, function () { toast(rpL("Die Reisezeit ist wieder verborgen.", "The travel time is hidden again.")); });
    else if (a === "senden") rpSenden(v);
    else if (a === "tagb" || a === "tagneu") {
      var t = rpTagObj(P, rp.tag), neu = a === "tagneu", erst = P.p.start || P.tage[0].tag, letzt = projEnd(P.p) || erst;
      if (neu) t = { ort: "", tz: t.tz, essen: [] };
      rpBlatt(neu ? rpL("Weiterer Tag", "Another day") : rpL("Tag und Restaurants", "Day and restaurants"), '<form id="rp-f-tag" novalidate>' +
        (neu ? rpFeld("rp-tagd", rpL("Datum", "Date"), "date", "", 'min="' + plusDays(erst, -7) + '" max="' + plusDays(letzt, 2) + '"') : "") +
        rpFeld("rp-tort", rpL("Stadt", "City"), "text", t.ort, 'maxlength="80" autocomplete="off"') + rpZonenWahl("rp-ttz", rpL("Ortszeit am Morgen", "Local time in the morning"), t.tz) +
        '<p class="note">' + rpL("Restaurants am Abend. Zum Entfernen den Namen leeren.", "Restaurants for the evening. Clear the name to remove one.") + '</p><div id="rp-rest">' + rpRestZeilen(t.essen.length ? t.essen : [{ name: "" }]) + "</div>" +
        rpKnopf("restplus", "", rpL("Weiteres Restaurant", "Another restaurant"), "rp-link") + rpFuss() + "</form>", { tag: neu ? null : rp.tag });
    }
    else if (a === "restplus") { var l = rpLesRest(); if (l.length < 8) { l.push({ name: "" }); $("#rp-rest").innerHTML = rpRestZeilen(l); $("#rp-rn" + (l.length - 1)).focus(); } }
    else if (a === "tagk") {
      var n = rpListe(P, rp.tag).length, dat = rpDatum(rp.tag, { day: "numeric", month: "long" }), ziel = P.tage.filter(function (y) { return y.tag > rp.tag; })[0] || P.tage[0];
      rpBlatt(rpL("Tag kopieren", "Copy day"), '<form id="rp-f-tagk"><p class="note">' + esc(rpL("Einträge vom " + dat + ": " + n + ". Sie kommen zu den Einträgen des gewählten Tages dazu, nichts wird überschrieben. Reisezeiten müssen dort neu freigegeben werden.",
        "Entries on " + dat + ": " + n + ". They are added to the chosen day, nothing is overwritten. Travel times need a new release there.")) + "</p>" + rpTagWahl(P, "rp-ziel", rpL("Auf welchen Tag?", "To which day?"), ziel.tag, rp.tag) + rpFuss() + "</form>");
    }
    else if (a === "name") rpBlatt(rpL("Name und Nachricht", "Name and notification"), '<form id="rp-f-name">' + rpFeld("rp-name", rpL("Name des Plans", "Name of the plan"), "text", P.name, 'maxlength="80" autocomplete="off"') +
      rpFeld("rp-ptext", rpL("Nachricht am Morgen: Hier der neue Tagesplan …", "Morning message (German): Hier der neue Tagesplan …"), "text", P.push, 'maxlength="60" autocomplete="off" placeholder="unserer Mai-Tour"') +
      '<p class="note">' + rpL("Beides steht in den Nachrichten aufs Handy. Bitte keine privaten Angaben.", "Both appear in phone notifications. Please no private details.") + "</p>" + rpFuss() + "</form>");
    else if (a === "kb") {
      var k = P.kontakte.filter(function (y) { return y.id === v; })[0] || { name: "", aufgabe: "", telefon: "" };
      rpBlatt(v ? rpL("Kontakt ändern", "Edit contact") : rpL("Neuer Kontakt", "New contact"), '<form id="rp-f-kontakt" novalidate>' + rpFeld("rp-kname", "Name", "text", k.name, 'maxlength="120" autocomplete="off"') +
        rpFeld("rp-kaufg", rpL("Aufgabe", "Role"), "text", k.aufgabe || "", 'maxlength="120" autocomplete="off"') + rpFeld("rp-ktel", rpL("Telefon", "Phone"), "tel", k.telefon, 'maxlength="40" autocomplete="off"') +
        '<label class="check"><input type="checkbox" id="rp-kok"><span>' + rpL("Im Einvernehmen: Die Person ist damit einverstanden, dass ihre Nummer hier steht.", "Agreed: this person has consented to being listed here.") + '</span></label><p class="note">' + rpL("Wird nach dem Projekt gelöscht.", "Deleted after the project.") + "</p>" +
        rpFuss(v ? rpKnopf("kweg", v, rpL("Kontakt löschen", "Delete contact"), "btn weg") : "") + "</form>", { k: v || null });
    }
    else if (a === "kweg") { if (rpSicher(el)) rpTun("reise_kontakt_loeschen", { p_id: v }, function () { toast(rpL("Kontakt gelöscht.", "Contact deleted.")); }); }
  }

  function rpSubmit(f) {
    var c = sheetCtx && sheetCtx.rp, P = rp.pid && rpPlan(rp.pid), w = function (id) { return $("#" + id).value.trim(); };
    if (!c || !P || !rpDarf()) return;
    var gut = function () { toast(rpL("Gespeichert.", "Saved.")); };
    $("#sheet .form-error").textContent = "";
    if (f.id === "rp-f-eintrag") {
      var x = c.x, von = w("rp-von"), bis = w("rp-bis"), karte = rpLink(w("rp-karte")), einzeln = !$("#rp-leute").hidden, tag = w("rp-tagw");
      var wer = [].map.call(document.querySelectorAll('[name="rp-p"]:checked'), function (i) { return i.value; });
      if (!w("rp-titel")) return rpFehler(rpL("Bitte einen Titel eintragen.", "Please enter a title."));
      if (bis && !von) return rpFehler(rpL("Bitte auch den Beginn eintragen.", "Please enter a start time too."));
      if (karte === null) return rpLinkFehler();
      if (einzeln && !wer.length) return rpFehler(rpL("Bitte mindestens eine Person wählen.", "Please choose at least one person."));
      var mit = $("#rp-mit").checked && !$("#rp-schieb").hidden, delta = mit ? rpMin(von) - rpMin(x.von) : 0;
      if (mit && rpFolgende(c).some(function (y) { var z = rpMin(y.von) + delta; return z < 0 || z > 1439; })) return rpFehler(rpL("So rutscht ein Eintrag über Mitternacht. Bitte einzeln ändern.", "An entry would move past midnight. Please change it separately."));
      rpTun("reise_eintrag_speichern", { p_id: c.neu ? null : x.id, p_project: P.p.id, p_tag: tag, p_von: von || null, p_bis: bis || null, p_tz: w("rp-tz") || null, p_art: c.art, p_titel: w("rp-titel"), p_ort: w("rp-ort") || null,
        p_karte: karte || null, p_notiz: w("rp-notiz") || null, p_personen: einzeln ? wer : null, p_mitverschieben: mit, p_freigeben: c.art === "reise" && !!($("#rp-gleich") && $("#rp-gleich").checked) }, function (r) {
        rp.tag = tag; rp.offen = null; render();
        rpFragen(r, r && r.verschoben ? rpL("Gespeichert, " + r.verschoben + " weitere verschoben.", "Saved, " + r.verschoben + " more moved.") : rpL("Gespeichert.", "Saved."));
      });
    } else if (f.id === "rp-f-tag") {
      var ziel = c.tag || w("rp-tagd"), l = rpLesRest().filter(function (r) { return r.name; });
      if (!ziel) return rpFehler(rpL("Bitte ein Datum wählen.", "Please choose a date."));
      if (l.some(function (r) { return rpLink(r.karte) === null; })) return rpLinkFehler();
      if (!c.tag && rpTagObj(P, ziel)) return rpFehler(rpL("Diesen Tag gibt es schon.", "This day already exists."));
      rpTun("reise_tag_speichern", { p_project: P.p.id, p_tag: ziel, p_ort: w("rp-tort") || null, p_tz: w("rp-ttz"), p_restaurants: l.map(function (r) { return { name: r.name, karte: r.karte || null }; }) }, function () { rp.tag = ziel; render(); gut(); });
    } else if (f.id === "rp-f-tagk") {
      var nach = w("rp-ziel");
      rpTun("reise_tag_kopieren", { p_project: P.p.id, p_von: rp.tag, p_nach: nach }, function (r) { rp.tag = nach; rp.offen = null; render(); rpFragen(r, rpL("Einträge kopiert: ", "Entries copied: ") + (r ? r.kopiert : 0) + "."); });
    } else if (f.id === "rp-f-name") {
      rpTun("reise_plan_speichern", { p_project: P.p.id, p_name: w("rp-name") === P.p.title ? null : w("rp-name") || null, p_push_text: w("rp-ptext") || null }, gut);
    } else if (f.id === "rp-f-kontakt") {
      if (!w("rp-kname") || !/^[+0-9][0-9 ()\/-]{4,39}$/.test(w("rp-ktel"))) return rpFehler(rpL("Bitte Name und Telefonnummer eintragen.", "Please enter name and phone number."));
      if (!$("#rp-kok").checked) return rpFehler(rpL("Ohne das Einvernehmen lässt sich der Kontakt nicht speichern.", "The contact can't be saved without consent."));
      rpTun("reise_kontakt_speichern", { p_id: c.k, p_project: P.p.id, p_name: w("rp-kname"), p_aufgabe: w("rp-kaufg") || null, p_telefon: w("rp-ktel"), p_einvernehmen: true }, function () { rp.kont = true; render(); gut(); });
    }
  }
  function rpEingabe(t) {
    var c = sheetCtx && sheetCtx.rp;
    if (!c) return;
    if (t.id === "rp-bis") c.bisSelbst = true;
    if (t.id === "rp-von" || t.id === "rp-tagw") rpSchieb();
  }

  /* ----- Tage wechseln: Pfeiltasten und Wischen. Der Tag folgt dem Finger, sobald die Bewegung klar waagrecht ist; senkrecht
     scrollt der Browser wie immer (touch-action: pan-y). Der Bildschirmrand bleibt frei für die Zurück-Geste des Telefons. ----- */
  function rpOffenJetzt() { return phase === "app" && !!$("#rp-ablauf") && $("#sheet").hidden; }
  function rpNachbar(r) { var P = rpPlan(rp.pid), l = P ? P.tage.map(function (t) { return t.tag; }) : []; return l[l.indexOf(rp.tag) + r]; }
  function rpWechsel(z, r, fokus) {
    rp.tag = z; rp.offen = null; render();
    var m = $("#rp-ablauf"), tb = document.getElementById("rp-t-" + z);
    if (m) m.classList.add(r > 0 ? "von-rechts" : "von-links");
    if (fokus && tb) tb.focus({ preventScroll: true });
  }
  function rpTaste(e) {
    if (!/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !rpOffenJetzt() || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    var r = e.key === "ArrowRight" ? 1 : -1, z = rpNachbar(r);
    if (z) { e.preventDefault(); rpWechsel(z, r, true); }
  }
  var rpW = null;
  function rpWischAus() { var m = $("#rp-ablauf"); if (rpW && rpW.an && m) { m.classList.add("zurueck"); m.style.transform = ""; } rpW = null; }
  document.addEventListener("touchstart", function (e) {
    var t = e.touches[0];
    if (rpW) rpWischAus();
    if (e.touches.length > 1 || !rpOffenJetzt() || !e.target.closest || !e.target.closest("#rp-ablauf") || t.clientX < 24 || t.clientX > window.innerWidth - 24) return;
    rpW = { x: t.clientX, y: t.clientY, t: e.timeStamp, dx: 0, an: false };
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!rpW) return;
    if (e.touches.length > 1 || !rpOffenJetzt()) { rpWischAus(); return; }
    var t = e.touches[0], dx = t.clientX - rpW.x, dy = t.clientY - rpW.y;
    if (!rpW.an) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { rpW = null; return; }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      rpW.an = true;
    }
    rpW.dx = dx;
    $("#rp-ablauf").style.transform = "translateX(" + (rpNachbar(dx < 0 ? 1 : -1) ? dx : dx / 5) + "px)";
  }, { passive: true });
  document.addEventListener("touchcancel", rpWischAus);
  document.addEventListener("touchend", function (e) {
    if (!rpW || !rpW.an) { rpW = null; return; }
    var r = rpW.dx < 0 ? 1 : -1, z = rpNachbar(r), weit = Math.abs(rpW.dx) > window.innerWidth * 0.28 || (Math.abs(rpW.dx) > 40 && Math.abs(rpW.dx) / (e.timeStamp - rpW.t) > 0.4);
    if (z && weit) { rpW = null; rpWechsel(z, r); } else rpWischAus();
  });
  /* „Als Nächstes, in … Min.“ und „Heute“ aktuell halten */
  setInterval(function () { if (!document.hidden && !busy && !rpW && rpOffenJetzt()) rpZeichnen(); }, 60000);

  function applyHash(h) {
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* egal */ }
    if (h === "#lesen") { ui.tab = "start"; ui.pid = null; ui.view = null; }
    else if (h === "#brett") { ui.tab = "start"; ui.pid = null; ui.view = null; pb.view = "fuer"; pb.filter = ""; }
    else if (h === "#infos") { ui.tab = "infos"; ui.pid = null; ui.view = null; }
    else if (/^#reise=/.test(h)) rpZeig(h.slice(7));
    else if (/^#p=/.test(h)) { var pid = h.slice(3); if (byId(pid)) { enterSub(); ui.pid = pid; ui.view = null; } }
  }

  function screenLeitung() {
    var html = '<p class="note">Die Leitung sieht alle Sparten und kann überall ablegen. Jede Ablage hat zwei Stufen: intern für die Leitung und freigegeben fürs Ensemble.</p>';
    html += '<section class="sec"><h2 class="sec-h">Sparten</h2><div class="tiles">' + SPARTEN.map(function (s) {
      var list = documents.filter(function (d) { return d.sparte === s.id; });
      var i = list.filter(function (d) { return d.stage === "intern"; }).length;
      return '<button type="button" class="tile" data-action="sparte" data-v="' + s.id + '">' +
        '<span class="tile-ico"><svg viewBox="0 0 24 24" aria-hidden="true">' + s.icon + "</svg></span>" +
        "<span><b>" + esc(s.title) + '</b><span class="tile-sub">' + esc(s.sub) + '</span><span class="tile-count">' + i + " intern · " + (list.length - i) + " fürs Ensemble</span></span>" +
        "</button>";
    }).join("") + "</div></section>";
    var act = members.filter(function (m) { return m.active; });
    var notYet = act.filter(function (m) { return !m.user_id; }).length;
    html += '<section class="sec"><h2 class="sec-h">Ensemble</h2><div class="tiles"><button type="button" class="tile" data-action="members">' +
      '<span class="tile-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 19c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2M16 5.5a3 3 0 0 1 0 5.6M18 13.8c1.7.7 2.8 2.4 3.1 5.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></span>' +
      '<span><b>Mitglieder & Einladungen</b><span class="tile-sub">Wer die App nutzen darf, mit Platz und Rolle</span><span class="tile-count">' + act.length + " aktiv · " + notYet + " noch nicht angemeldet</span></span></button></div></section>";
    return html;
  }

  function screenSparte(s) {
    var html = '<p class="note">' + esc(s.sub) + "</p>";
    html += '<div class="btns"><button type="button" class="btn primary" data-action="doc-upload" data-v="' + s.id + '">Datei hochladen</button><button type="button" class="btn" data-action="doc-link" data-v="' + s.id + '">Link hinzufügen</button></div>';
    ["intern", "ensemble"].forEach(function (st) {
      var list = documents.filter(function (d) { return d.sparte === s.id && d.stage === st; });
      html += '<section class="sec"><h2 class="sec-h"><span class="stage ' + st + '">' + STAGE_LABEL[st] + "</span><span>" + list.length + "</span></h2>" +
        (list.length ? '<div class="files">' + list.map(function (d) { return docRow(d); }).join("") + "</div>" : '<p class="note">Noch nichts abgelegt.</p>') + "</section>";
    });
    return html;
  }

  function screenMembers() {
    var html = '<div class="btns"><button type="button" class="btn primary" data-action="invite">Person einladen</button></div>' +
      '<p class="note">Eingeladene melden sich mit ihrer E-Mail-Adresse und einem Code an. Eine Einladungs-E-Mail verschickt die Beta noch nicht; bitte Bescheid geben und den Link zur App schicken.</p>';
    REGS.concat(["ohne"]).forEach(function (reg) {
      var list = members.filter(function (m) { return reg === "ohne" ? REGS.indexOf(m.register) < 0 : m.register === reg; })
        .sort(function (a, b) { return (a.seat ? SEAT_IDX[a.seat] : 99) - (b.seat ? SEAT_IDX[b.seat] : 99) || a.name.localeCompare(b.name); });
      if (!list.length) return;
      html += '<div class="reg"><p class="reg-h"><span>' + esc(reg) + "</span><span>" + list.length + "</span></p>" + list.map(function (m) {
        var sub = [m.seat ? SEAT[m.seat].label : "ohne festen Platz"];
        if (m.is_leitung) sub.push("Leitung" + (m.sparte ? " · " + SPARTE_TITLE[m.sparte] : ""));
        if (emails[m.id]) sub.push(emails[m.id]);
        var pill = !m.active ? '<span class="pill nein">inaktiv</span>' : m.user_id ? '<span class="pill ja">angemeldet</span>' : emails[m.id] ? '<span class="pill offen">eingeladen</span>' : '<span class="pill offen">ohne Einladung</span>';
        return '<button type="button" class="seat" data-action="member" data-v="' + m.id + '"><span><span class="seat-name">' + esc(m.name) + '</span><span class="seat-sub">' + esc(sub.join(" · ")) + "</span></span>" + pill + "</button>";
      }).join("") + "</div>";
    });
    return html;
  }

  function screenTool(t) {
    if (offline) return offlineNote();
    return '<iframe class="toolframe" src="' + esc(t.url) + '" title="' + esc(t.title) + '" loading="lazy"></iframe>' +
      '<p class="note"><a href="' + esc(t.url) + '" target="_blank" rel="noopener">Im Browser öffnen</a></p>';
  }

  function screenDatei(d) {
    var u = fileUrl(d.id);
    return '<p class="note">Auf dem Gerät gespeichert · ' + esc(dmy(d.created_at)) + "</p>" +
      '<iframe class="toolframe" src="' + esc(u) + '" title="' + esc(d.title) + '"></iframe>' +
      '<p class="note"><a href="' + esc(u) + '" target="_blank" rel="noopener">In eigenem Fenster öffnen</a></p>';
  }
  function offlineNote() { return '<p class="note">Ohne Netz nicht verfügbar. Bitte wieder öffnen, sobald Netz da ist.</p>'; }
  function planById(id) { return stagePlans.filter(function (x) { return x.id === id; })[0]; }
  function planDate(s) { try { return new Date(s).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }); } catch (e) { return ""; } }
  function planRows(list, withProject) {
    return '<div class="links">' + list.map(function (x) {
      var pr = withProject && x.project_id ? byId(x.project_id) : null;
      var sub = [pr ? pr.title : "", "Stand " + planDate(x.updated_at)].filter(Boolean).join(" · ");
      return '<button type="button" class="row" data-action="plan" data-v="' + x.id + '"><span><b>' + esc(x.title) + "</b><span>" + esc(sub) + "</span></span></button>";
    }).join("") + "</div>";
  }
  function plansSection() {
    var t = toolById("buehne");
    var html = '<section class="sec"><h2 class="sec-h">Bühnenpläne<span>' + stagePlans.length + "</span></h2>";
    html += stagePlans.length ? planRows(stagePlans, true) : '<p class="note">Noch keine Aufstellung gespeichert.</p>';
    if (canEditStage() && t) {
      html += '<p class="note">Neue Aufstellungen im Bühnenplaner entwerfen und dort über „TPB-App“ speichern.</p>' +
        '<div class="btns"><button type="button" class="btn" data-action="tool" data-v="buehne">Bühnenplaner öffnen</button></div>';
    }
    return html + "</section>";
  }
  function screenPlan(x) {
    if (offline) return offlineNote();
    var t = toolById("buehne");
    var url = t.url + "?plan=" + encodeURIComponent(x.id);
    var pr = x.project_id ? byId(x.project_id) : null;
    return '<p class="note">' + (pr ? esc(pr.title) + " · " : "") + "Stand " + planDate(x.updated_at) + ". PDF über die Taste „PDF“ im Plan.</p>" +
      '<iframe class="toolframe" src="' + esc(url) + '" title="' + esc(x.title) + '" loading="lazy"></iframe>' +
      '<p class="note"><a href="' + esc(url) + '" target="_blank" rel="noopener">Im Browser öffnen</a></p>';
  }

  function screenInfos() {
    var shared = documents.filter(function (d) { return d.stage === "ensemble"; });
    var forMe = isLead() ? [] : documents.filter(function (d) { return d.stage !== "ensemble" && readReqs.some(function (r) { return r.document_id === d.id && r.member_id === me.id; }); });
    var fsSec = '<section class="sec"><h2 class="sec-h">Schriftgröße</h2><div class="filters fsbtns" role="group" aria-label="Schriftgröße">' +
      FS.map(function (f) {
        return '<button type="button" class="fchip" data-action="fs" data-v="' + f[0] + '" aria-pressed="' + (ui.fs === f[0]) + '"><span class="fs-a fs-a-' + f[0].replace(".", "-") + '">A</span>' + f[1] + "</button>";
      }).join("") + '</div><p class="note">Gilt für dieses Gerät. Zusätzlich übernimmt die App die Textgröße aus den iPhone-Einstellungen (Anzeige &amp; Helligkeit → Textgröße).</p></section>';
    var docs = '<section class="sec"><h2 class="sec-h">Von der Leitung freigegeben<span>' + shared.length + "</span></h2>" +
      (shared.length ? '<div class="files">' + shared.map(function (d) { return docRow(d, true); }).join("") + "</div>" : '<p class="note">Noch nichts freigegeben.</p>') + "</section>";
    var acc = '<section class="sec"><h2 class="sec-h">Dein Konto</h2><div class="panel"><p><b>' + esc(me.name) + "</b></p>" +
      '<p class="note">' + esc(userEmail) + "<br>" + (mySeat() ? esc(SEAT[mySeat()].label) : "Noch kein Platz zugeordnet") + (isLead() ? " · Leitung" + (me.sparte ? " (" + esc(SPARTE_TITLE[me.sparte]) + ")" : "") : "") + "</p>" +
      '<div class="btns"><button type="button" class="btn" data-action="logout">Abmelden</button></div></div></section>';
    var dress = '<section class="sec"><h2 class="sec-h">Kleiderordnung</h2><div class="panel"><p>Herren im Frack, Frauen dementsprechend schwarz.</p></div></section>';
    var mine = forMe.length ? '<section class="sec"><h2 class="sec-h">Für dich freigegeben<span>' + forMe.length + "</span></h2>" +
      '<div class="files">' + forMe.map(function (d) { return docRow(d, true); }).join("") + "</div></section>" : "";
    return fsSec + pushSection() + dress + plansSection() + docs + mine + '<section class="sec"><h2 class="sec-h">Infos & Links</h2><div class="links">' +
      TOOLS.map(function (t) {
        return '<button type="button" class="row" data-action="tool" data-v="' + t.id + '"><span><b>' + esc(t.title) + "</b><span>" + esc(t.sub) + "</span></span></button>";
      }).join("") + "</div></section>" + acc +
      '<section class="sec"><h2 class="sec-h">Als App installieren</h2><ol class="steps">' +
      "<li>iPhone: Seite in Safari öffnen (Link aus WhatsApp oder Mail erst mit „In Safari öffnen“), unten Teilen tippen, „Zum Home-Bildschirm“ wählen.</li>" +
      "<li>Android: Seite in Chrome öffnen, im Menü „App installieren“ wählen.</li></ol></section>" +
      '<section class="sec"><h2 class="sec-h">Datenschutz</h2><div class="links">' +
      '<a class="row" href="' + BASIS + 'datenschutz/#de" data-dsgvo="de"><span><b>Datenschutzerklärung</b><span>Welche Daten die App speichert, wer sie sieht, welche Rechte bestehen</span></span></a>' +
      '<a class="row" href="' + BASIS + 'datenschutz/#en" lang="en" data-dsgvo="en"><span><b>Privacy Policy</b><span>English version</span></span></a></div></section>' +
      '<section class="sec"><h2 class="sec-h">Version</h2><p class="note">' + VERSION_LABEL + " · Daten liegen bei Supabase in Frankfurt.</p></section>";
  }

  function screenNoten() {
    var rows = [1, 2, 3].map(function (n) {
      return '<div class="score"><span><b>Beispiel-Arrangement ' + n + '</b><br><span class="note">Partitur · Stimmen je Register · Bühnenplan</span></span><span class="chip">Stufe 2</span></div>';
    }).join("");
    return '<section class="sec"><h2 class="sec-h">Ausbaustufe 2</h2>' +
      '<p class="note">Hier liegen später eure eigenen Arrangements: je Stück Partitur und die Stimmen des eigenen Registers.</p>' +
      '<div class="links">' + rows + "</div></section>";
  }

  function screenDetail(p) {
    var st = staffing(p);
    var lead = isLead();
    var s = mySeatIn(p);
    var html = '<p class="meta"><span class="chip ' + p.status + '">' + STATUS_LABEL[p.status] + "</span><span>" + esc(range(p)) + "</span>" + (p.conductor ? "<span>" + esc(p.conductor) + "</span>" : "") + "</p>";
    if (p.hint) html += '<p class="note">' + esc(p.hint) + "</p>";
    html += rpProjektKnopf(p);
    var lt = p.loeschFelder && !p.deletedAt ? loeschtag(p) : null;
    if (isAdmin() && lt && (lt <= plusDays(todayIso(), 14) || p.aufschub)) {
      var ltTxt = lt < todayIso() ? "frühestens 3 Tage nach der Vorwarnung" : "am " + dmy(lt + "T12:00:00");
      html += '<div class="panel"><p><b>Löschregel</b></p><p>Zusagen, Besetzung, Aushilfen und Unterlagen zu diesem Projekt werden ' + esc(ltTxt) +
        " gelöscht. Das Projekt bleibt mit seinen Terminen im Archiv." + (p.aufschub ? " Bereits aufgeschoben." : "") + "</p>" +
        '<div class="btns"><button type="button" class="btn" data-action="aufschieben" data-pid="' + p.id + '">Löschung um 30 Tage aufschieben</button></div></div>';
    }
    if (archived(p)) {
      html += '<div class="panel locked"><p><span class="lock">' + LOCK + "Projekt abgeschlossen</span></p>" +
        "<p>Zusagen, Besetzung und Unterlagen zu diesem Projekt werden 3 Tage nach Projektende gelöscht. Das Projekt bleibt mit seinen Terminen als Eintrag.</p></div>";
    } else if (p.status === "zugesagt") {
      html += '<div class="panel"><div class="staff">' + housing(st.state, true) + "<span><b>" + st.label + "</b><span>" + st.filled + " von " + st.total + " Plätzen besetzt · " + regSummary(p.seats) + "</span></span></div>";
      if (s) {
        var r = resp(p, s);
        html += '<p class="note">Deine Rückmeldung als ' + esc(SEAT[s].label) + '</p><div class="btns"><button type="button" class="btn yes" data-action="respond" data-pid="' + p.id + '" data-v="ja" aria-pressed="' + (r.r === "ja") + '">Zusage</button>' +
          '<button type="button" class="btn no" data-action="respond" data-pid="' + p.id + '" data-v="nein" aria-pressed="' + (r.r === "nein") + '">Absage</button></div>';
      }
      html += "</div>";
    } else {
      html += '<div class="panel locked"><p><span class="lock">' + LOCK + "Besetzung gesperrt</span></p><p>" +
        (p.status === "idee" ? "Eine Idee wird erst zum Projekt, wenn die Leitung sie plant." : "Die Besetzung öffnet sich, sobald die Leitung das Projekt zusagt. Soll-Besetzung: " + p.seats.length + " Plätze, " + regSummary(p.seats) + ".") + "</p>" +
        (canBesetzen() ? '<p class="note">Mit deinem Besetzungsrecht kannst du die Plätze unten schon jetzt eintragen.</p>' : "") +
        (lead && p.status === "planung" ? '<div class="btns"><button type="button" class="btn primary" data-action="confirmproject" data-pid="' + p.id + '">Projekt zusagen</button></div>' : "") +
        (lead && p.status === "idee" ? '<div class="btns"><button type="button" class="btn" data-action="toplan" data-pid="' + p.id + '">In Planung nehmen</button></div>' : "") +
        "</div>";
    }
    if (p.days.length) {
      html += '<section class="sec"><h2 class="sec-h">Ablaufplan</h2><ul class="days">' + p.days.map(function (d, i) {
        var kl = d.confirmed === false;
        return '<li class="day is-' + d.type + (kl ? " is-klaer" : "") + '"><span class="day-date">' + dayLabel(d) + "</span>" +
          '<span class="day-body"><span class="day-type">' + TYPE_LABEL[d.type] + (d.t ? " · " + esc(d.t) : "") + (kl ? " · in Klärung" : "") + "</span>" +
          '<span class="day-text">' + esc(d.text) + "</span>" +
          (kl ? '<span class="day-place">Ort in Klärung, für die Besetzung gesperrt</span>' : d.place ? '<span class="day-place">' + esc(d.place) + "</span>" : "") +
          (kl && lead ? '<button type="button" class="btn small klaer" data-action="confirmday" data-pid="' + p.id + '" data-i="' + i + '">Termin bestätigen</button>' : "") +
          "</span></li>";
      }).join("") + "</ul></section>";
    }
    var pplans = stagePlans.filter(function (x) { return x.project_id === p.id; });
    if (pplans.length) {
      html += '<section class="sec"><h2 class="sec-h">Bühnenplan<span>' + pplans.length + "</span></h2>" + planRows(pplans, false) + "</section>";
    }
    var pdocs = documents.filter(function (d) { return d.project_id === p.id; });
    if (pdocs.length) {
      html += '<section class="sec"><h2 class="sec-h">Unterlagen</h2><div class="files">' + pdocs.map(function (d) { return docRow(d, true); }).join("") + "</div></section>";
    }
    if ((p.status === "zugesagt" || canBesetzen()) && !archived(p) && p.seats.length) {
      html += '<section class="sec"><h2 class="sec-h">Besetzung Platz für Platz</h2>';
      REGS.forEach(function (reg) {
        var ids = p.seats.filter(function (sid) { return SEAT[sid].reg === reg; });
        if (!ids.length) return;
        var filled = ids.filter(function (sid) { var r = resp(p, sid); return r.r === "ja" || r.sub === "zugesagt"; }).length;
        html += '<div class="reg"><p class="reg-h"><span>' + reg + "</span><span>" + filled + "/" + ids.length + "</span></p>" + ids.map(function (sid) {
          var r = resp(p, sid);
          var m = playerOf(p, sid);
          var home = memberOnSeat(sid);
          var edit = canSeat(p, sid);
          var tag = edit ? "button" : "div";
          var attrs = edit ? ' type="button" data-action="seat" data-pid="' + p.id + '" data-sid="' + sid + '"' : "";
          var subWho = r.subName ? ": " + esc(r.subName) : "";
          var sub = r.r === "nein" && r.sub === "zugesagt" ? "abgesagt, Aushilfe" + subWho + " spielt" : r.r === "nein" && r.sub === "angefragt" ? "abgesagt, Aushilfe" + subWho + " angefragt" : r.r === "nein" ? "abgesagt" : "";
          var moved = home && !m ? seatOfMemberIn(p, home.id) : null;
          var who = m ? esc(m.name) + (p.players[sid] ? " · nur in diesem Projekt" : "")
            : moved ? "frei · " + esc(home.name) + " spielt " + esc(SEAT[moved] ? SEAT[moved].label : "einen anderen Platz") : "noch niemand eingetragen";
          return "<" + tag + ' class="seat' + (sid === s ? " mine" : "") + '"' + attrs + '><span><span class="seat-name">' + SEAT[sid].label + (sid === s ? " · du" : "") + '</span><span class="seat-sub">' + who + (sub ? " · " + sub : "") + "</span></span>" + seatPill(r) + "</" + tag + ">";
        }).join("") + "</div>";
      });
      html += "</section>";
    }
    return html;
  }

  /* ---------- Anmeldung ---------- */
  function renderLogin() {
    var err = login.error ? '<p class="form-error" role="alert">' + esc(login.error) + "</p>" : "";
    var info = login.info ? '<p class="form-ok" role="status">' + esc(login.info) + "</p>" : "";
    var h = '<div class="login"><img class="login-logo" src="' + BASIS + 'apple-touch-icon.png?v=3" alt="" width="84" height="84">' +
      '<div><p class="eyebrow">The Philharmonic Brass</p><h1>Ensemble-App</h1></div>';
    if (login.step === "email") {
      h += '<p class="note">Melde dich mit der E-Mail-Adresse an, unter der dich die Leitung eingetragen hat. Du bekommst einen Code per E-Mail, ein Passwort brauchst du nicht.</p>' +
        '<form id="f-login" novalidate><div class="fld"><label for="f-email">E-Mail-Adresse</label>' +
        '<input id="f-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" required value="' + esc(login.email) + '"></div>' +
        err + info + '<button type="submit" class="btn primary">Code anfordern</button></form>' +
        '<p class="note">Mit der Anmeldung verarbeitet die App deine Daten wie in der <a href="' + BASIS + 'datenschutz/#de">Datenschutzerklärung</a> beschrieben (<a href="' + BASIS + 'datenschutz/#en" lang="en">Privacy Policy</a>).</p>';
    } else {
      h += '<p class="note">Wir haben einen Code an <b>' + esc(login.email) + "</b> geschickt. Er kommt meist innerhalb einer Minute, sonst bitte im Spam-Ordner nachsehen.</p>" +
        '<form id="f-code" novalidate><div class="fld"><label for="f-code-in">Code aus der E-Mail</label>' +
        '<input id="f-code-in" name="code" class="code-input" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="10" required></div>' +
        err + info + '<button type="submit" class="btn primary">Anmelden</button></form>' +
        '<div class="btns"><button type="button" class="linklike" data-action="login-resend">Neuen Code anfordern</button><button type="button" class="linklike" data-action="login-back">Andere Adresse</button></div>';
    }
    h += "</div>";
    $("#app").innerHTML = h;
    var f = $(login.step === "email" ? "#f-email" : "#f-code-in");
    if (f && !login.email) setTimeout(function () { try { f.focus(); } catch (e) { /* egal */ } }, 50);
    if (f && login.step === "code") setTimeout(function () { try { f.focus(); } catch (e) { /* egal */ } }, 50);
  }

  async function requestCode(email) {
    email = String(email || "").trim().toLowerCase();
    login.email = email;
    login.error = ""; login.info = "";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { login.error = "Bitte eine gültige E-Mail-Adresse eingeben."; render(); return; }
    if (Date.now() < login.cooldownUntil) {
      login.info = "Bitte noch " + Math.ceil((login.cooldownUntil - Date.now()) / 1000) + " Sekunden warten, dann kannst du einen neuen Code anfordern.";
      render(); return;
    }
    setBusy(true);
    try {
      var r = await sb.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true } });
      if (r.error) throw r.error;
      login.step = "code";
      login.cooldownUntil = Date.now() + 60000;
      login.info = "";
    } catch (e) {
      var m = (e && (e.message || "")) + " " + (e && e.status ? e.status : "");
      if (/rate|429|seconds/i.test(m)) login.error = "Bitte warte eine Minute, bevor du einen neuen Code anforderst.";
      else if (/freigeschaltet|Database error|not allowed|signups/i.test(m)) login.error = "Für diese Adresse ist kein Zugang freigeschaltet. Bitte prüfe die Schreibweise oder frag die Leitung.";
      else if (/fetch|network|Load failed/i.test(m)) login.error = "Keine Verbindung. Bitte später noch einmal versuchen.";
      else login.error = "Der Code konnte nicht verschickt werden. Bitte später noch einmal versuchen.";
    } finally {
      setBusy(false);
      render();
    }
  }

  async function verifyCode(code) {
    code = String(code || "").replace(/\D/g, "");
    login.error = ""; login.info = "";
    if (code.length < 6) { login.error = "Bitte den Code aus der E-Mail eingeben."; render(); return; }
    setBusy(true);
    try {
      var r = await sb.auth.verifyOtp({ email: login.email, token: code, type: "email" });
      if (r.error) throw r.error;
      login = { step: "email", email: "", error: "", info: "", cooldownUntil: 0 };
      ui.tab = "start"; ui.pid = null; ui.view = null;
      saveUi();
      await loadAll();
    } catch (e) {
      var m = (e && e.message) || "";
      login.error = /fetch|network|Load failed/i.test(m) ? "Keine Verbindung. Bitte später noch einmal versuchen." : "Der Code stimmt nicht oder ist abgelaufen. Bitte noch einmal versuchen oder einen neuen Code anfordern.";
      render();
    } finally {
      setBusy(false);
    }
  }

  function renderSpecial() {
    $("#tabbar").hidden = true;
    if (phase === "login") { renderLogin(); return; }
    var body;
    if (phase === "noaccess") {
      body = '<div class="login"><img class="login-logo" src="' + BASIS + 'apple-touch-icon.png?v=3" alt="" width="84" height="84"><div><p class="eyebrow">The Philharmonic Brass</p><h1>Kein Zugang</h1></div>' +
        '<p class="note">Du bist angemeldet als <b>' + esc(userEmail) + "</b>, aber dieses Konto ist nicht (mehr) für die App freigeschaltet. Bitte wende dich an die Leitung.</p>" +
        '<div class="btns"><button type="button" class="btn" data-action="logout">Abmelden</button></div></div>';
    } else if (phase === "error") {
      body = '<div class="login"><img class="login-logo" src="' + BASIS + 'apple-touch-icon.png?v=3" alt="" width="84" height="84"><div><p class="eyebrow">The Philharmonic Brass</p><h1>Gerade nicht erreichbar</h1></div>' +
        '<p class="note">' + esc(loadErr || "Die Daten konnten nicht geladen werden.") + "</p>" +
        '<div class="btns"><button type="button" class="btn primary" data-action="reload">Erneut versuchen</button><button type="button" class="btn" data-action="logout">Abmelden</button></div></div>';
    } else {
      body = '<div class="login"><img class="login-logo" src="' + BASIS + 'apple-touch-icon.png?v=3" alt="" width="84" height="84"><p class="note" role="status">Lädt …</p></div>';
    }
    $("#app").innerHTML = body;
  }

  /* ---------- Darstellung ---------- */
  var TABS = [
    ["start", "Start", '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'],
    ["kalender", "Kalender", '<rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 10h16M9 3v4M15 3v4" fill="none" stroke="currentColor" stroke-width="1.7"/>'],
    ["meine", "", '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.7"/>'],
    ["leitung", "Leitung", '<path d="M3 7.5V18a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 18V9.5A1.5 1.5 0 0 0 19.5 8H12l-2-2.5H4.5A1.5 1.5 0 0 0 3 7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>', true],
    ["infos", "Infos", '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 11v6M12 7.5v.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'],
    ["noten", "Noten", '<path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><ellipse cx="7" cy="18" rx="2.5" ry="2" fill="none" stroke="currentColor" stroke-width="1.7"/><ellipse cx="17" cy="16" rx="2.5" ry="2" fill="none" stroke="currentColor" stroke-width="1.7"/>']
  ];
  var TITLES = { start: "", kalender: "Kalender", leitung: "Leitung", infos: "Infos & Links", noten: "Noten" };
  var BACK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function subView() {
    if (ui.pid) { var p = byId(ui.pid); if (p) return { k: "projekt", p: p, title: p.title }; }
    if (ui.view) {
      var parts = ui.view.split(":");
      if (parts[0] === "sparte" && isLead()) { var s = sparteById(parts[1]); if (s) return { k: "sparte", s: s, title: s.title }; }
      if (parts[0] === "members" && isLead()) return { k: "members", title: "Mitglieder" };
      if (parts[0] === "tool") { var t = toolById(parts[1]); if (t) return { k: "tool", t: t, title: t.title }; }
      if (parts[0] === "plan") { var sp = planById(parts.slice(1).join(":")); if (sp) return { k: "plan", sp: sp, title: sp.title }; }
      if (parts[0] === "reise") { var rpl = rpPlan(parts[1]); if (rpl) return { k: "reise", P: rpl, title: rpl.name }; }
      if (parts[0] === "datei") { var dv = docById(parts.slice(1).join(":")); if (dv) return { k: "datei", d: dv, title: dv.title }; }
    }
    ui.pid = null;
    ui.view = null;
    return null;
  }

  function render() {
    if (phase !== "app") { renderSpecial(); return; }
    var lead = isLead();
    if (!lead && ui.tab === "leitung") ui.tab = "start";
    var sv = subView();
    var p = sv && sv.k === "projekt" ? sv.p : null;
    var title = sv ? sv.title
      : ui.tab === "start" ? "Guten Tag, " + firstName(me.name)
      : ui.tab === "meine" ? (lead ? "Erinnerungen" : "Meine Rückmeldung")
      : TITLES[ui.tab];
    var reise = sv && sv.k === "reise";
    var top = '<header class="top' + (reise ? " rp-top" : "") + '"><div class="top-row"><p class="eyebrow">The Philharmonic Brass</p>' + (offline ? '<span class="chip beta">Offline</span>' : "") + "</div>" +
      (offline ? '<p class="me">Ohne Netz · Stand ' + esc(standText(standIso)) + ". Zusagen und Änderungen gehen wieder, sobald Netz da ist.</p>" : "") +
      (sv ? '<button type="button" class="back" data-action="back">' + BACK_ICON + "Zurück</button>" : "") +
      "<h1>" + esc(title) + "</h1>" + (reise ? rpKopf() : "") +
      (!sv && ui.tab === "start" ? '<p class="me">' + (mySeat() ? "Dein Platz: " + esc(SEAT[mySeat()].label) : "Noch kein Platz zugeordnet") + (lead ? " · Leitung" : "") + "</p>" : "") +
      "</header>";
    var body = p ? screenDetail(p)
      : sv && sv.k === "sparte" ? screenSparte(sv.s)
      : sv && sv.k === "members" ? screenMembers()
      : sv && sv.k === "tool" ? screenTool(sv.t)
      : sv && sv.k === "plan" ? screenPlan(sv.sp)
      : reise ? screenReise(sv.P)
      : sv && sv.k === "datei" ? screenDatei(sv.d)
      : ui.tab === "kalender" ? screenKalender()
      : ui.tab === "leitung" ? screenLeitung()
      : ui.tab === "meine" ? screenMeine()
      : ui.tab === "infos" ? screenInfos()
      : ui.tab === "noten" ? screenNoten()
      : screenStart();
    $("#app").innerHTML = top + '<main class="screen">' + body + "</main>";
    var badge = lead ? openSeatsTotal() : myOpen().length;
    var pbBadge = pbOn() ? pbMetrics().unread.length + pbResendList().length : 0;
    var tabs = TABS.filter(function (t) { return lead || !t[3]; });
    var bar = $("#tabbar");
    bar.hidden = false;
    bar.style.gridTemplateColumns = "repeat(" + tabs.length + ", minmax(0, 1fr))";
    bar.innerHTML = tabs.map(function (t) {
      var label = t[0] === "meine" ? (lead ? "Erinnern" : "Zusagen") : t[1];
      var cur = ui.tab === t[0];
      return '<button type="button" class="tab" data-action="tab" data-v="' + t[0] + '"' + (cur ? ' aria-current="page"' : "") + ">" +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' + t[2] + "</svg>" + label +
        (t[0] === "meine" && badge ? '<span class="badge">' + badge + "</span>" : "") +
        (t[0] === "start" && pbBadge ? '<span class="badge pb-badge"><span aria-hidden="true">' + pbBadge + '</span><span class="vh">, ' + pbBadge + " ungelesen</span></span>" : "") + "</button>";
    }).join("");
    if (reise) rpNachRender();
  }

  /* ---------- Blatt, Hinweis, Laden ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }
  var sheetCtx = null;
  /* Zusatzfenster (Version 13.3): ein Muster für alle Fenster. Kopf mit Titel und Schließen-Knopf bleibt stehen,
     der Inhalt scrollt innen, die Seite dahinter steht still, die Tastatur des iPhones schiebt das Fenster nach oben. */
  var sheetLockY = 0;
  function sheetFit() {
    var sh = $("#sheet");
    if (!sh || sh.hidden) return;
    var vv = window.visualViewport;
    if (!vv) { sh.style.bottom = ""; sh.style.maxHeight = ""; return; }
    var kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    sh.style.bottom = kb + "px";
    sh.style.maxHeight = Math.round(vv.height * 0.85) + "px";
  }
  function sheetShowField(el) {
    if (!el || !el.closest || !el.closest("#sheet-body") || !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
    setTimeout(function () { try { el.scrollIntoView({ block: "nearest" }); } catch (e) { /* egal */ } }, 320);
  }
  function openSheet(html, ctx) {
    sheetCtx = ctx || null;
    $("#sheet-inner").innerHTML = html;
    /* Titel in den festen Kopf, links neben den Schließen-Knopf */
    var head = $("#sheet-head"), old = head.querySelector("h2");
    if (old) head.removeChild(old);
    var h = $("#sheet-inner > h2");
    if (h) head.insertBefore(h, $("#sheet-close"));
    $("#sheet-body").scrollTop = 0;
    if (!document.documentElement.classList.contains("sheet-open")) {
      sheetLockY = window.scrollY || 0;
      document.body.style.top = -sheetLockY + "px";
      document.documentElement.classList.add("sheet-open");
    }
    $("#scrim").hidden = false;
    $("#sheet").hidden = false;
    sheetFit();
    var f = $("#sheet-inner input:not([type=file]):not([type=radio]):not([type=checkbox]), #sheet-inner button");
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) { /* egal */ } }, 30);
  }
  function closeSheet() {
    $("#sheet").hidden = true;
    $("#scrim").hidden = true;
    sheetCtx = null;
    if (document.documentElement.classList.contains("sheet-open")) {
      document.documentElement.classList.remove("sheet-open");
      document.body.style.top = "";
      window.scrollTo(0, sheetLockY);
    }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", function () { sheetFit(); sheetShowField(document.activeElement); });
    window.visualViewport.addEventListener("scroll", sheetFit);
  }
  document.addEventListener("focusin", function (e) { sheetShowField(e.target); });
  var busy = 0;
  function setBusy(on) {
    busy = Math.max(0, busy + (on ? 1 : -1));
    document.body.classList.toggle("busy", busy > 0);
  }
  async function run(task, okMsg) {
    if (busy) return;
    if (offline || !navigator.onLine) { toast("Ohne Netz geht das nicht. Bitte noch einmal versuchen, sobald Netz da ist."); return; }
    setBusy(true);
    try {
      await task();
      if (okMsg) toast(okMsg);
    } catch (e) {
      console.error(e);
      toast(errText(e));
    } finally {
      /* erst nach dem Neuladen wieder freigeben, damit niemand auf veraltete Knöpfe tippt */
      await loadAll(true);
      setBusy(false);
    }
  }

  /* ---------- Schreiben in die Datenbank ---------- */
  function upsertResp(pid, sid, fields) {
    return sb.from("responses").upsert(Object.assign({ project_id: pid, seat: sid }, fields), { onConflict: "project_id,seat" }).then(chk);
  }
  function upsertSub(pid, sid, status) {
    return sb.from("substitutes").upsert({ project_id: pid, seat: sid, status: status }, { onConflict: "project_id,seat" }).then(chk);
  }
  function deleteSub(pid, sid) {
    return sb.from("substitutes").delete().eq("project_id", pid).eq("seat", sid).then(chk);
  }

  function seatSheet(p, sid) {
    var r = resp(p, sid);
    var m = playerOf(p, sid);
    var home = memberOnSeat(sid);
    var acts = [];
    var lead = isLead();
    var besetzen = canBesetzen();
    if (r.r === "offen") { if (lead) acts.push(["remind", r.reminded ? "Erinnerung erneut vormerken" : "Zum Erinnern vormerken", " primary"]); acts.push(["set-ja", "Als Zusage eintragen", lead ? "" : " primary"]); acts.push(["set-nein", "Als Absage eintragen", ""]); }
    if (r.r === "ja") acts.push(["set-nein", "Als Absage eintragen", ""]);
    if (r.r === "nein" && !r.sub) acts.push(["sub-ask", "Aushilfe als angefragt markieren", " primary"]);
    if (r.r === "nein" && r.sub === "angefragt") { acts.push(["sub-yes", "Aushilfe hat zugesagt", " primary"]); acts.push(["sub-no", "Aushilfe hat abgesagt", ""]); }
    if (r.r === "nein" && r.sub === "zugesagt") acts.push(["sub-no", "Aushilfe austragen", ""]);
    /* Besetzungsrecht (014): eine Absage direkt in eine Zusage ändern */
    if (besetzen && r.r === "nein") acts.push(["set-ja", "Doch als Zusage eintragen", ""]);
    if (r.r !== "offen") acts.push(["reset", "Zurück auf offen", ""]);
    var stateText = r.r === "ja" ? "Hat zugesagt." : r.r === "offen" ? (r.reminded ? "Noch keine Rückmeldung, zum Erinnern vorgemerkt." : "Noch keine Rückmeldung.")
      : r.sub === "zugesagt" ? "Hat abgesagt, die Aushilfe spielt." : r.sub === "angefragt" ? "Hat abgesagt, Aushilfe ist angefragt." : "Hat abgesagt, noch keine Aushilfe.";
    var cur = p.players[sid] || "";
    var g = gruppe(SEAT[sid].reg);
    /* 017 (Leo 07.12.2026): den eigenen Platz in einem Projekt ändert nur die Leitung – sich selbst nicht auswählbar,
       niemand, dessen Wegsetzen den eigenen Stammplatz zurückgäbe */
    var eigenPl = eigenerProjektplatz(p, sid);
    var others = members.filter(function (x) { return x.active && (!home || x.id !== home.id) && (lead || besetzen || (g && gruppe(x.register) === g))
        && !(nurAndere() && (x.id === me.id || (seatOfMemberIn(p, x.id) && eigenerProjektplatz(p, seatOfMemberIn(p, x.id))))); })
      .sort(function (a, b) { return (a.seat ? SEAT_IDX[a.seat] : 99) - (b.seat ? SEAT_IDX[b.seat] : 99) || a.name.localeCompare(b.name); });
    var playerForm = eigenPl ? '<p class="note" id="f-player-eigen">' + EIGENER_PROJEKTPLATZ_HINWEIS + "</p>" : '<form id="f-player" class="seat-form" novalidate><div class="fld"><label for="f-pl">Wer spielt diesen Platz in diesem Projekt?</label><select id="f-pl" name="member">' +
      '<option value="">' + (home ? "Stammspieler: " + esc(home.name) : "Stammplatz (noch frei)") + "</option>" +
      others.map(function (x) { return '<option value="' + x.id + '"' + (x.id === cur ? " selected" : "") + ">" + esc(x.name) + " · " + (x.seat && SEAT[x.seat] ? esc(SEAT[x.seat].label) : "ohne festen Platz") + "</option>"; }).join("") +
      "</select></div>" + (nurAndere() ? '<p class="note" id="f-player-eigen">' + EIGENER_PROJEKTPLATZ_HINWEIS + "</p>" : "") +
      '<div class="btns"><button type="submit" class="btn">Spieler übernehmen</button></div></form>';
    var subForm = r.r === "nein" ? '<form id="f-subname" class="seat-form" novalidate><div class="fld"><label for="f-sn">Name der Aushilfe</label>' +
      '<input id="f-sn" name="name" type="text" maxlength="80" autocomplete="off" placeholder="z. B. Vor- und Nachname" value="' + esc(r.subName || "") + '"></div>' +
      '<p class="note">Aushilfen und ihre Namen sehen nur die Leitung, das eigene Register und wer das Besetzungsrecht hat.</p><div class="btns"><button type="submit" class="btn">Name speichern</button></div></form>' : "";
    openSheet('<h2 id="sheet-title">' + SEAT[sid].label + '</h2><p class="note">' + (m ? esc(m.name) + " · " : "") + esc(p.title) + " · " + stateText + (r.subName ? " Aushilfe: " + esc(r.subName) + "." : "") + "</p>" +
      '<div class="btns">' + acts.map(function (a) {
        return '<button type="button" class="btn' + a[2] + '" data-action="seatact" data-pid="' + p.id + '" data-sid="' + sid + '" data-v="' + a[0] + '">' + a[1] + "</button>";
      }).join("") + "</div>" + subForm + playerForm + (besetzen ? stammForms(home, eigenerPlatz(home)) : "") +
      '<div class="btns"><button type="button" class="btn" data-action="close">Abbrechen</button></div>', { pid: p.id, sid: sid });
    if (besetzen) fillStamm(sid, home);
  }

  /* ---------- Besetzungsrecht (Leo 03.12.2026, Migration 014): Name und Stammplatz im Platz-Fenster ----------
     Namen kommen nur per textContent bzw. value ins Fenster, nie als HTML.
     Eigener Platz (Leo 07.12.2026, G04, Migration 016): Das Besetzungsrecht ändert nur Plätze anderer; den eigenen
     Stammplatz (sich selbst setzen, eigenen Platz leeren, belegen oder tauschen) ändert nur die Leitung. */
  var EIGENER_PLATZ_HINWEIS = "Deinen eigenen Stammplatz ändert nur die Leitung.";
  function nurAndere() { return !isLead() && !!(me && me.id); }
  function eigenerPlatz(home) { return nurAndere() && !!home && home.id === me.id; }
  /* 017 (Leo 07.12.2026): eigener Platz je Projekt – wie private.mein_projektplatz: dort gesetzt, oder eigener Stammplatz,
     solange man im Projekt nicht woanders gesetzt ist. Ohne Leitung nicht änderbar (auch nicht abgeben oder zurückholen). */
  var EIGENER_PROJEKTPLATZ_HINWEIS = "Deinen eigenen Platz ändert nur die Leitung.";
  function eigenerProjektplatz(p, sid) {
    if (!nurAndere() || !p) return false;
    if (p.players && p.players[sid] === me.id) return true;
    var home = memberOnSeat(sid);
    return !!home && home.id === me.id && !seatOfMemberIn(p, me.id);
  }
  function stammForms(home, eigen) {
    return '<div class="stamm"><p class="stamm-h">Stammplatz · gilt für alle Projekte</p>' +
      (home ? '<form id="f-stammname" class="seat-form" novalidate><div class="fld"><label for="f-stn">Name des Stammspielers</label>' +
        '<input id="f-stn" name="name" type="text" maxlength="80" autocomplete="off"></div>' +
        '<div class="btns"><button type="submit" class="btn">Namen speichern</button></div></form>'
        : '<p class="note">Dieser Platz hat noch keinen Stammspieler.</p>') +
      (eigen ? '<p class="note" id="f-stamm-eigen">' + EIGENER_PLATZ_HINWEIS + "</p></div>" :
      '<form id="f-stamm" class="seat-form" novalidate><div class="fld"><label for="f-st">Stammplatz neu besetzen</label><select id="f-st" name="wer"></select></div>' +
      '<div class="fld" id="f-stneu-wrap" hidden><label for="f-stneu">Neuer Name</label><input id="f-stneu" name="neu" type="text" maxlength="80" autocomplete="off" placeholder="Vor- und Nachname"></div>' +
      '<p class="form-error" id="f-stamm-err" role="alert" hidden></p>' +
      (nurAndere() ? '<p class="note" id="f-stamm-eigen">' + EIGENER_PLATZ_HINWEIS + "</p>" : "") +
      '<div class="btns"><button type="submit" class="btn">Stammplatz ändern …</button></div></form></div>');
  }
  function addOpt(sel, v, text) { var o = document.createElement("option"); o.value = v; o.textContent = text; sel.appendChild(o); return o; }
  function fillStamm(sid, home) {
    var inp = $("#f-stn");
    if (inp && home) inp.value = home.name;
    var sel = $("#f-st");
    if (!sel) return;
    addOpt(sel, "", "Bitte wählen");
    addOpt(sel, "__neu", "Neuen Namen eintragen …");
    if (home) addOpt(sel, "__frei", "Platz leeren · " + home.name + " ohne festen Platz");
    members.filter(function (x) { return x.active && (!home || x.id !== home.id) && !(nurAndere() && x.id === me.id); })
      .sort(function (a, b) { return (a.seat ? SEAT_IDX[a.seat] : 99) - (b.seat ? SEAT_IDX[b.seat] : 99) || a.name.localeCompare(b.name); })
      .forEach(function (x) { addOpt(sel, x.id, x.name + " · " + (x.seat && SEAT[x.seat] ? SEAT[x.seat].label : "ohne festen Platz")); });
    /* freier Platz: gleich „Neuen Namen eintragen“ */
    if (!home) { sel.value = "__neu"; $("#f-stneu-wrap").hidden = false; }
  }
  function cleanName(v) { return String(v || "").trim().replace(/\s+/g, " ").slice(0, 80); }
  async function submitStammName(form) {
    var c = sheetCtx || {};
    var home = c.sid ? memberOnSeat(c.sid) : null;
    if (!home) return;
    var name = cleanName(form.name.value);
    if (!name || name === home.name) { closeSheet(); return; }
    closeSheet();
    await run(function () { return sb.rpc("besetzung_name", { p_member: home.id, p_name: name }).then(chk); }, "Name geändert: " + name + ".");
  }
  function stammAsk(form) {
    var c = sheetCtx || {};
    var sid = c.sid;
    if (!sid || !SEAT[sid]) return;
    var home = memberOnSeat(sid);
    var v = form.wer.value;
    var plan = { sid: sid, art: "", tausch: false };
    if (eigenerPlatz(home) || (nurAndere() && v === me.id)) { formError("f-stamm-err", EIGENER_PLATZ_HINWEIS); return; }
    if (!v) { formError("f-stamm-err", "Bitte auswählen, wer den Stammplatz bekommt."); return; }
    if (v === "__neu") {
      plan.art = "neu"; plan.name = cleanName(form.neu.value);
      if (!plan.name) { formError("f-stamm-err", "Bitte einen Namen eintragen."); return; }
      if (home) { formError("f-stamm-err", "Ein neuer Name geht nur auf einen freien Platz. Bitte zuerst den Platz leeren oder den Namen oben ändern."); return; }
    } else if (v === "__frei") {
      plan.art = "leeren";
    } else {
      var x = memberById(v);
      if (!x) return;
      plan.art = "setzen"; plan.mid = x.id; plan.tausch = !!(home && x.seat && SEAT[x.seat]);
    }
    stammConfirm(plan);
  }
  function stammConfirm(plan) {
    var label = SEAT[plan.sid].label;
    var home = memberOnSeat(plan.sid);
    var x = plan.mid ? memberById(plan.mid) : null;
    var btns = plan.tausch
      ? '<button type="button" class="btn primary" data-action="stamm-do" data-v="tausch">Ja, Plätze tauschen</button><button type="button" class="btn" data-action="stamm-do" data-v="setzen">Ja, nur umsetzen</button>'
      : '<button type="button" class="btn primary" data-action="stamm-do" data-v="' + plan.art + '">Ja, ändern</button>';
    openSheet('<h2 id="sheet-title">Stammplatz ändern?</h2><p class="note" id="f-stq"></p>' +
      '<p class="note">Das gilt für alle Projekte. In kommenden Projekten steht die Rückmeldung für die betroffenen Plätze danach wieder auf offen, außer wo für ein Projekt jemand anderes gesetzt ist. Eingetragene Aushilfen bleiben stehen.</p>' +
      '<div class="btns">' + btns + '<button type="button" class="btn" data-action="close">Nein</button></div>', { stamm: plan });
    var q;
    if (plan.art === "neu") q = "„" + plan.name + "“ wird Stammspieler auf " + label + ". Ohne E-Mail-Adresse; einladen kann die Leitung später.";
    else if (plan.art === "leeren") q = label + " wird frei. " + (home ? home.name + " ist danach ohne festen Platz." : "");
    else {
      q = x.name + " wird Stammspieler auf " + label + "." + (x.seat && SEAT[x.seat] ? " Bisher " + SEAT[x.seat].label + "." : "");
      if (home) q += plan.tausch ? " Beim Tausch bekommt " + home.name + " " + SEAT[x.seat].label + ", beim Umsetzen ist " + home.name + " ohne festen Platz." : " " + home.name + " ist danach ohne festen Platz.";
    }
    $("#f-stq").textContent = q;
  }
  function stammDo(plan, v) {
    var label = SEAT[plan.sid].label;
    var x = plan.mid ? memberById(plan.mid) : null;
    return run(function () {
      if (plan.art === "neu") return sb.rpc("besetzung_neu", { p_seat: plan.sid, p_name: plan.name }).then(chk);
      if (plan.art === "leeren") return sb.rpc("besetzung_stammplatz", { p_seat: plan.sid, p_member: null, p_tauschen: false }).then(chk);
      return sb.rpc("besetzung_stammplatz", { p_seat: plan.sid, p_member: plan.mid, p_tauschen: v === "tausch" }).then(chk);
    }, plan.art === "leeren" ? label + " ist jetzt frei." : (plan.art === "neu" ? plan.name : (x ? x.name : "")) + " ist jetzt Stammspieler auf " + label + ".");
  }

  async function submitPlayer(form) {
    var c = sheetCtx || {};
    var p = byId(c.pid), sid = c.sid;
    if (!p || !sid) return;
    var mid = form.member.value || null;
    var home = memberOnSeat(sid);
    var vorher = mid ? seatOfMemberIn(p, mid) : null;
    if (eigenerProjektplatz(p, sid) || (nurAndere() && mid === me.id) || (vorher && eigenerProjektplatz(p, vorher))) { closeSheet(); toast(EIGENER_PROJEKTPLATZ_HINWEIS); return; }
    if (home && mid === home.id) mid = null;
    if ((p.players[sid] || null) === mid) { closeSheet(); return; }
    var who = mid ? memberById(mid) : home;
    var label = SEAT[sid].label;
    closeSheet();
    await run(async function () {
      if (mid) {
        await sb.from("project_seats").update({ member_id: null }).eq("project_id", p.id).eq("member_id", mid).then(chk);
        var hs = who && who.seat;
        if (hs && hs !== sid && p.seats.indexOf(hs) >= 0 && !p.players[hs] && resp(p, hs).r !== "offen") {
          if (resp(p, hs).sub) await deleteSub(p.id, hs);
          await upsertResp(p.id, hs, { answer: "offen" });
        }
      }
      await sb.from("project_seats").update({ member_id: mid }).eq("project_id", p.id).eq("seat", sid).then(chk);
      if (resp(p, sid).sub) await deleteSub(p.id, sid);
      await upsertResp(p.id, sid, { answer: "offen" });
    }, (who ? who.name + " spielt " : "Stammbesetzung für ") + label + " in diesem Projekt. Die Rückmeldung steht wieder auf offen.");
  }
  async function submitSubName(form) {
    var c = sheetCtx || {};
    var p = byId(c.pid), sid = c.sid;
    if (!p || !sid) return;
    var name = (form.name.value || "").trim().replace(/\s+/g, " ").slice(0, 80);
    var r = resp(p, sid);
    if (!name && !r.sub) { closeSheet(); return; }
    closeSheet();
    await run(function () {
      if (!name) return sb.from("substitutes").update({ name: null }).eq("project_id", p.id).eq("seat", sid).then(chk);
      return sb.from("substitutes").upsert({ project_id: p.id, seat: sid, status: r.sub || "angefragt", name: name }, { onConflict: "project_id,seat" }).then(chk);
    }, name ? "Aushilfe " + name + " für " + SEAT[sid].label + " eingetragen." : "Name der Aushilfe entfernt.");
  }

  function seatAct(p, sid, v) {
    var cur = resp(p, sid);
    var label = SEAT[sid].label;
    if (v === "remind") return run(function () { return upsertResp(p.id, sid, { answer: "offen", reminded_at: new Date().toISOString() }); }, label + " zum Erinnern vorgemerkt.");
    if (v === "set-ja") return run(async function () { if (cur.r === "nein" && cur.sub) await deleteSub(p.id, sid); await upsertResp(p.id, sid, { answer: "ja" }); }, "Zusage für " + label + " eingetragen.");
    if (v === "set-nein") return run(function () { return upsertResp(p.id, sid, { answer: "nein" }); }, "Absage für " + label + " eingetragen.");
    if (v === "sub-ask") return run(async function () { if (cur.r !== "nein") await upsertResp(p.id, sid, { answer: "nein" }); await upsertSub(p.id, sid, "angefragt"); }, "Aushilfe für " + label + " als angefragt markiert.");
    if (v === "sub-yes") return run(function () { return upsertSub(p.id, sid, "zugesagt"); }, "Aushilfe spielt. Platz ist besetzt.");
    if (v === "sub-no") return run(function () { return deleteSub(p.id, sid); }, "Aushilfe ausgetragen.");
    if (v === "reset") return run(async function () { if (cur.sub) await deleteSub(p.id, sid); await upsertResp(p.id, sid, { answer: "offen" }); }, label + " steht wieder auf offen.");
  }

  /* Ablage: öffnen, hochladen, verlinken, freigeben, löschen */
  function openDoc(d) {
    if (offline || !navigator.onLine) {
      if (d.kind !== "link" && offlineIds[d.id]) { enterSub(); ui.view = "datei:" + d.id; ui.pid = null; render(); window.scrollTo(0, 0); return; }
      toast(d.kind === "link" ? "Links gehen nur mit Netz." : "Diese Datei ist nicht auf dem Gerät gespeichert.");
      return;
    }
    markRead(d.id);
    if (d.kind === "link") { window.open(d.url, "_blank", "noopener"); return; }
    var w = null;
    try { w = window.open("", "_blank"); } catch (e) { w = null; }
    sb.storage.from("dokumente").createSignedUrl(d.storage_path, 3600).then(function (r) {
      if (r.error || !r.data) { if (w) w.close(); toast("Die Datei konnte nicht geöffnet werden."); return; }
      if (w) w.location.href = r.data.signedUrl; else window.location.href = r.data.signedUrl;
    }).catch(function () { if (w) w.close(); toast("Keine Verbindung. Bitte später noch einmal versuchen."); });
  }
  function docSheet(d) {
    var lead = isLead();
    var meta = [SPARTE_TITLE[d.sparte], STAGE_LABEL[d.stage], dmy(d.created_at)];
    if (d.file_size) meta.push(sizeLabel(d.file_size));
    var rows = readRows(d.id);
    var open = rows.filter(function (r) { return !r.read_at; });
    var rinfo = "";
    if (lead && rows.length) {
      var namen = function (list) { return list.map(function (r) { var m = memberById(r.member_id); return m ? m.name : "?"; }).join(", "); };
      rinfo = '<div class="panel"><p><b>' + readSummary(d.id) + "</b></p>" +
        (open.length ? '<p class="note">Noch nicht gelesen: ' + esc(namen(open)) + "</p>" : '<p class="note">Alle haben gelesen.</p>') + "</div>";
    }
    openSheet('<h2 id="sheet-title">' + esc(d.title) + '</h2><p class="note">' + esc(meta.join(" · ")) + "</p>" + rinfo +
      (d.storage_path ? '<p class="note">' + (offlineIds[d.id] ? "Auf diesem Gerät offline gespeichert" + (autoOffline(d) ? " (automatisch)." : ".") : "Nicht offline gespeichert.") + "</p>" : "") +
      '<div class="btns"><button type="button" class="btn primary" data-action="doc-open" data-v="' + d.id + '">Öffnen</button>' +
      (d.storage_path && !autoOffline(d) ? '<button type="button" class="btn" data-action="doc-offline" data-v="' + d.id + '">' + (manualList().indexOf(d.id) >= 0 ? "Nicht mehr offline speichern" : "Offline speichern") + "</button>" : "") +
      (lead ? '<button type="button" class="btn" data-action="rr-sheet" data-v="' + d.id + '">Leseaufforderung senden</button>' +
        (open.length ? '<button type="button" class="btn" data-action="rr-remind" data-v="' + d.id + '">Ungelesene erinnern</button>' : "") +
        '<button type="button" class="btn" data-action="doc-stage" data-v="' + d.id + '">' + (d.stage === "intern" ? "Fürs Ensemble freigeben" : "Nur noch intern") + "</button>" +
        '<button type="button" class="btn no" data-action="doc-del" data-v="' + d.id + '">Löschen</button>' : "") +
      '<button type="button" class="btn" data-action="close">Abbrechen</button></div>');
  }
  function stageRadios(def) {
    return '<div class="fld"><label>Wer soll es sehen?</label><div class="radio-row">' +
      '<label><input type="radio" name="stage" value="intern"' + (def !== "ensemble" ? " checked" : "") + "> Nur Leitung</label>" +
      '<label><input type="radio" name="stage" value="ensemble"' + (def === "ensemble" ? " checked" : "") + "> Ganzes Ensemble</label></div></div>";
  }
  function projectSelect() {
    var list = upcoming().filter(function (p) { return p.status !== "idee"; });
    return '<div class="fld"><label for="f-proj">Zu einem Projekt (optional)</label><select id="f-proj" name="project"><option value="">Kein bestimmtes Projekt</option>' +
      list.map(function (p) { return '<option value="' + p.id + '">' + esc(p.title) + "</option>"; }).join("") + "</select></div>";
  }
  var MAX_BYTES = 25 * 1024 * 1024;
  var EXT_TYPES = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic",
    doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", txt: "text/plain" };
  function fileType(file) {
    var ext = (file.name.split(".").pop() || "").toLowerCase();
    return EXT_TYPES[ext] || file.type || "";
  }
  function safeName(n) {
    var base = String(n || "datei").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    return (base || "datei").slice(-80);
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  function uploadSheet(sparte) {
    openSheet('<h2 id="sheet-title">Datei hochladen</h2><p class="note">' + esc(SPARTE_TITLE[sparte]) + " · PDF, Bilder oder Office-Dateien bis 25 MB</p>" +
      '<form id="f-upload" novalidate><div class="fld"><label for="f-file">Datei</label><input id="f-file" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt" required></div>' +
      '<div class="fld"><label for="f-title">Titel</label><input id="f-title" name="title" type="text" maxlength="120" autocomplete="off" placeholder="z. B. Tourplan mit Hoteldaten"></div>' +
      stageRadios("intern") + projectSelect() + recipientPicker() +
      '<p class="form-error" id="f-upload-err" role="alert" hidden></p>' +
      '<div class="btns"><button type="submit" class="btn primary">Hochladen</button><button type="button" class="btn" data-action="close">Abbrechen</button></div></form>', { sparte: sparte });
  }
  function linkSheet(sparte) {
    openSheet('<h2 id="sheet-title">Link hinzufügen</h2><p class="note">' + esc(SPARTE_TITLE[sparte]) + "</p>" +
      '<form id="f-link" novalidate><div class="fld"><label for="f-ltitle">Titel</label><input id="f-ltitle" name="title" type="text" maxlength="120" autocomplete="off" required placeholder="z. B. Fotos zum Teilen"></div>' +
      '<div class="fld"><label for="f-url">Adresse</label><input id="f-url" name="url" type="url" inputmode="url" autocapitalize="none" spellcheck="false" required placeholder="https://"></div>' +
      stageRadios("intern") + projectSelect() +
      '<p class="form-error" id="f-link-err" role="alert" hidden></p>' +
      '<div class="btns"><button type="submit" class="btn primary">Speichern</button><button type="button" class="btn" data-action="close">Abbrechen</button></div></form>', { sparte: sparte });
  }
  function formError(id, msg) { var el = document.getElementById(id); if (el) { el.textContent = msg; el.hidden = false; } }

  async function submitUpload(form) {
    var file = form.file.files && form.file.files[0];
    if (!file) return formError("f-upload-err", "Bitte eine Datei wählen.");
    if (file.size > MAX_BYTES) return formError("f-upload-err", "Die Datei ist zu groß (höchstens 25 MB).");
    var type = fileType(file);
    if (!type) return formError("f-upload-err", "Dieser Dateityp wird nicht unterstützt (PDF, Bilder, Office-Dateien).");
    var sparte = sheetCtx && sheetCtx.sparte;
    var title = (form.title.value || "").trim() || file.name.replace(/\.[^.]+$/, "");
    var stage = (form.querySelector("input[name=stage]:checked") || {}).value || "intern";
    var project = form.project ? form.project.value || null : null;
    var path = sparte + "/" + uuid() + "-" + safeName(file.name);
    var ids = pickedIds(form);
    closeSheet();
    await run(async function () {
      var up = await sb.storage.from("dokumente").upload(path, file, { contentType: type, upsert: false });
      if (up.error) throw up.error;
      var ins = await sb.from("documents").insert({ sparte: sparte, stage: stage, title: title.slice(0, 120), kind: "datei", storage_path: path, file_type: type, file_size: file.size, project_id: project }).select("id").single();
      if (ins.error) { await sb.storage.from("dokumente").remove([path]); throw ins.error; }
      if (ids.length) await addReadRequests(ins.data.id, ids);
      if (stage === "ensemble") notify({ art: "dokument", document_id: ins.data.id, ohne: ids });
    }, (stage === "ensemble" ? "Hochgeladen und fürs Ensemble freigegeben." : "Hochgeladen, nur für die Leitung sichtbar.") +
      (ids.length ? " Leseaufforderung an " + (ids.length === 1 ? "1 Person" : ids.length + " Personen") + " gesendet." : ""));
  }
  async function submitLink(form) {
    var title = (form.title.value || "").trim();
    var url = (form.url.value || "").trim();
    if (!title) return formError("f-link-err", "Bitte einen Titel eingeben.");
    if (!/^https:\/\/\S+\.\S+/.test(url)) return formError("f-link-err", "Bitte eine vollständige Adresse eingeben, die mit https:// beginnt.");
    var sparte = sheetCtx && sheetCtx.sparte;
    var stage = (form.querySelector("input[name=stage]:checked") || {}).value || "intern";
    var project = form.project ? form.project.value || null : null;
    closeSheet();
    await run(function () {
      return sb.from("documents").insert({ sparte: sparte, stage: stage, title: title.slice(0, 120), kind: "link", url: url, project_id: project }).then(chk);
    }, "Link gespeichert.");
  }

  /* Mitglieder einladen und verwalten */
  function inviteSheet() {
    var taken = {};
    members.forEach(function (m) { if (m.seat && m.active) taken[m.seat] = m.name; });
    openSheet('<h2 id="sheet-title">Person einladen</h2><p class="note">Danach kann sich die Person mit dieser E-Mail-Adresse und einem Code anmelden.</p>' +
      '<form id="f-invite" novalidate>' +
      '<div class="fld"><label for="f-iname">Name</label><input id="f-iname" name="name" type="text" maxlength="80" autocomplete="off" required></div>' +
      '<div class="fld"><label for="f-iemail">E-Mail-Adresse</label><input id="f-iemail" name="email" type="email" inputmode="email" autocapitalize="none" spellcheck="false" required></div>' +
      '<div class="fld"><label for="f-iseat">Platz</label><select id="f-iseat" name="seat"><option value="">Ohne festen Platz</option>' +
        SEATS.map(function (s) { return '<option value="' + s.id + '"' + (taken[s.id] ? " disabled" : "") + ">" + esc(s.label) + (taken[s.id] ? " · " + esc(taken[s.id]) : "") + "</option>"; }).join("") + "</select></div>" +
      '<div class="fld"><label for="f-ireg">Register</label><select id="f-ireg" name="register">' + REGS.map(function (r) { return '<option value="' + r + '">' + r + "</option>"; }).join("") + "</select></div>" +
      '<label class="check"><input type="checkbox" name="lead" id="f-ilead"> Gehört zur Leitung</label>' +
      '<div class="fld" id="f-isparte-wrap" hidden><label for="f-isparte">Zuständig für</label><select id="f-isparte" name="sparte"><option value="">Keine bestimmte Sparte</option>' +
        SPARTEN.map(function (s) { return '<option value="' + s.id + '">' + esc(s.title) + "</option>"; }).join("") + "</select></div>" +
      '<p class="form-error" id="f-invite-err" role="alert" hidden></p>' +
      '<div class="btns"><button type="submit" class="btn primary">Einladen</button><button type="button" class="btn" data-action="close">Abbrechen</button></div></form>');
  }
  async function submitInvite(form) {
    var name = (form.name.value || "").trim();
    var email = (form.email.value || "").trim().toLowerCase();
    var seat = form.seat.value || null;
    var register = seat ? SEAT[seat].reg : form.register.value;
    var lead = form.lead.checked;
    var sparte = lead ? (form.sparte.value || null) : null;
    if (!name) return formError("f-invite-err", "Bitte einen Namen eingeben.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return formError("f-invite-err", "Bitte eine gültige E-Mail-Adresse eingeben.");
    closeSheet();
    await run(function () {
      return sb.rpc("invite_member", { p_name: name, p_email: email, p_register: register, p_seat: seat, p_is_leitung: lead, p_sparte: sparte }).then(chk);
    }, name + " ist eingeladen und kann sich jetzt anmelden.");
  }
  /* B6 (13.4, Migration 015): Mitglieder der Leitung und den Administrator löscht, sperrt oder nimmt aus der Leitung nur
     der Administrator (Leo). Die Datenbank prüft das selbst; die App blendet die Knöpfe nur aus und erklärt es. */
  function nurAdmin(m) { return !!(me && m && m.id !== me.id && (m.is_leitung || m.is_admin) && !isAdmin()); }
  function memberSheet(m) {
    var gesperrt = nurAdmin(m);
    openSheet('<h2 id="sheet-title">' + esc(m.name) + '</h2><p class="note">' + esc([m.seat ? SEAT[m.seat].label : "ohne festen Platz", emails[m.id] || "", m.user_id ? "hat sich schon angemeldet" : "hat sich noch nicht angemeldet"].filter(Boolean).join(" · ")) + "</p>" +
      (gesperrt ? '<p class="note" data-hinweis="nur-admin">Mitglieder der Leitung löscht, sperrt oder nimmt aus der Leitung nur der Administrator (Leo). Bitte bei Leo melden.</p>' : "") +
      '<div class="btns">' +
      (gesperrt ? "" : '<button type="button" class="btn" data-action="member-lead" data-v="' + m.id + '">' + (m.is_leitung ? "Aus der Leitung nehmen" : "Zur Leitung machen") + "</button>") +
      (gesperrt ? "" : '<button type="button" class="btn' + (m.active ? " no" : "") + '" data-action="member-active" data-v="' + m.id + '">' + (m.active ? "Zugang sperren" : "Zugang wieder freigeben") + "</button>") +
      (me && m.id !== me.id && !gesperrt ? '<button type="button" class="btn no" data-action="member-delete-ask" data-v="' + m.id + '">Konto löschen</button>' : "") +
      '<button type="button" class="btn" data-action="close">Abbrechen</button></div>');
  }
  /* Konto löschen (F-031): nur Leitung, mit Rückfrage „Wirklich löschen?“ Ja/Nein */
  function memberDeleteAsk(m) {
    openSheet('<h2 id="sheet-title">Wirklich löschen?</h2><p class="note">Das Konto von ' + esc(m.name) + " wird endgültig gelöscht: Anmeldung, E-Mail-Adresse, Benachrichtigungen und Leseaufforderungen. " +
      "Das lässt sich nicht rückgängig machen. Zusagen und Besetzung bleiben beim Platz." +
      (m.is_leitung ? " " + esc(m.name) + " gehört zur Leitung; du bestätigst die Löschung als Administrator." : "") +
      " Die Löschung wird im Änderungsprotokoll vermerkt (wer, wann).</p>" +
      '<div class="btns"><button type="button" class="btn no" data-action="member-delete" data-v="' + m.id + '">Ja</button>' +
      '<button type="button" class="btn" data-action="close">Nein</button></div>');
  }
  async function memberDelete(m) {
    var r = await sb.functions.invoke("tpb-konto-loeschen", { body: { member_id: m.id } });
    if (r.error) {
      var msg = "";
      try { var j = await r.error.context.json(); msg = j && j.fehler; } catch (e) { /* ohne Text */ }
      var err = new Error(msg || "Löschen hat nicht geklappt.");
      err.tpbText = /Mindestens eine Person/.test(msg) ? "Mindestens eine Person muss zur Leitung gehören." :
        /^Leitung: /.test(msg) ? msg.slice(9) : (msg || "Löschen hat nicht geklappt. Bitte noch einmal versuchen.");
      throw err;
    }
  }
  function memberById(id) { return members.filter(function (m) { return m.id === id; })[0]; }

  /* ---------- Zurück per Wischgeste und Android-Zurücktaste ---------- */
  var inSub = false;
  function enterSub() {
    if (inSub) return;
    try { history.pushState({ tpbSub: 1 }, ""); inSub = true; } catch (e) { inSub = false; }
  }
  function leaveSub() {
    ui.pid = null;
    ui.view = null;
    if (inSub) { inSub = false; try { history.back(); } catch (e) { /* ohne Verlauf */ } }
  }
  window.addEventListener("popstate", function () {
    if (!inSub && !ui.pid && !ui.view) return;
    inSub = false;
    ui.pid = null;
    ui.view = null;
    closeSheet();
    render();
    window.scrollTo(0, 0);
  });
  document.addEventListener("touchstart", function () {}, { passive: true });

  /* ---------- Bedienung ---------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-action]");
    if (!el) return;
    var a = el.getAttribute("data-action");
    var p = el.getAttribute("data-pid") ? byId(el.getAttribute("data-pid")) : null;
    var v = el.getAttribute("data-v");
    var scrollTop = false;

    if (a === "login-back") { login.step = "email"; login.error = ""; login.info = ""; render(); return; }
    if (a === "login-resend") { requestCode(login.email); return; }
    if (a === "logout") {
      closeSheet();
      clearTimeout(toastTimer);
      $("#toast").hidden = true;
      clearOffline();
      sb.auth.signOut().finally(function () {
        me = null; phase = "login";
        login = { step: "email", email: "", error: "", info: "", cooldownUntil: 0 };
        ui.tab = "start"; ui.pid = null; ui.view = null; inSub = false;
        rpRaw = null; rp.pid = null; rp.edit = false; pinnRaw = null; pinn = []; pb = { view: "fuer", filter: "", open: {}, fcol: {}, snap: {}, pollFor: null, showHidden: false, rd: {}, delAsk: null, draft: pbEmptyDraft() };
        saveUi();
        render();
      });
      return;
    }
    if (a === "reload") { loadAll(); return; }
    if (a === "close") { closeSheet(); return; }
    if (phase !== "app") return;
    if (busy && ["tab", "open", "back", "sparte", "tool", "plan", "members", "filter", "archiv", "fs", "doc", "doc-open", "pb-toggle", "pb-view", "pb-filter", "pb-gocol", "pb-showhidden", "rp-zeig", "rp-tag", "rp-auf", "rp-kont", "rp-l"].indexOf(a) < 0) {
      toast("Einen Moment bitte, es wird noch gespeichert …");
      return;
    }

    if (a.indexOf("pb-") === 0) { if (pbOn()) pbAct(a, el); return; }
    if (a.indexOf("rp-") === 0) { if (rpAn()) rpAct(a.slice(3), el); return; }
    if (a === "tab") { leaveSub(); ui.tab = v; scrollTop = true; }
    else if (a === "open" && p) { enterSub(); ui.pid = p.id; ui.view = null; scrollTop = true; }
    else if (a === "sparte") { enterSub(); ui.view = "sparte:" + v; ui.pid = null; scrollTop = true; }
    else if (a === "members") { enterSub(); ui.view = "members"; ui.pid = null; scrollTop = true; }
    else if (a === "tool") { enterSub(); ui.view = "tool:" + v; ui.pid = null; scrollTop = true; }
    else if (a === "plan") { enterSub(); ui.view = "plan:" + v; ui.pid = null; scrollTop = true; }
    else if (a === "back") {
      if (inSub) { history.back(); return; }
      ui.pid = null; ui.view = null; scrollTop = true;
    }
    else if (a === "filter") { ui.filter = v; }
    else if (a === "archiv") { ui.archiv[v] = !ui.archiv[v]; }
    else if (a === "fs") { ui.fs = v; applyFont(); }
    else if (a === "hint-off") { try { localStorage.setItem(HINT_KEY, "1"); } catch (err) { /* nur in diesem Fenster */ } }
    else if (a === "install" && deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () { deferredPrompt = null; render(); });
      return;
    }
    else if (a === "respond" && p && mySeatIn(p)) {
      var mys = mySeatIn(p);
      var cur = resp(p, mys);
      var ans = cur.r === v ? "offen" : v;
      p.resp[mys] = Object.assign({}, cur, { r: ans });
      render();
      run(function () { return upsertResp(p.id, mys, { answer: ans }); },
        ans === "ja" ? "Zusage gespeichert" : ans === "nein" ? "Absage gespeichert. Die Leitung sieht es sofort." : "Rückmeldung zurückgenommen");
      return;
    }
    else if (a === "seat" && p && canSeat(p, el.getAttribute("data-sid"))) { seatSheet(p, el.getAttribute("data-sid")); return; }
    else if (a === "seatact" && p && canSeat(p, el.getAttribute("data-sid"))) { closeSheet(); seatAct(p, el.getAttribute("data-sid"), v); return; }
    else if (a === "stamm-do" && canBesetzen() && sheetCtx && sheetCtx.stamm) { var plan = sheetCtx.stamm; closeSheet(); stammDo(plan, v); return; }
    else if (a === "remindall" && p && isLead()) {
      var rows = p.seats.filter(function (sid) { return resp(p, sid).r === "offen"; }).map(function (sid) {
        return { project_id: p.id, seat: sid, answer: "offen", reminded_at: new Date().toISOString() };
      });
      run(function () { return sb.from("responses").upsert(rows, { onConflict: "project_id,seat" }).then(chk); }, "Alle offenen Plätze zum Erinnern vorgemerkt.");
      return;
    }
    else if (a === "confirmproject" && p && isLead()) {
      run(async function () { await sb.from("projects").update({ status: "zugesagt" }).eq("id", p.id).then(chk); notify({ art: "projekt", project_id: p.id }); }, "Projekt zugesagt. Die Besetzung ist jetzt offen für Rückmeldungen.");
      return;
    }
    else if (a === "aufschieben" && p && isAdmin()) {
      var neuTag = null;
      run(async function () {
        var r = chk(await sb.rpc("loeschung_aufschieben", { p_project_id: p.id }));
        neuTag = r.data;
        toast("Löschung aufgeschoben bis " + dmy(String(neuTag) + "T12:00:00") + ". Vorher kommt eine neue Vorwarnung.");
      }, null);
      return;
    }
    else if (a === "toplan" && p && isLead()) {
      run(function () { return sb.from("projects").update({ status: "planung" }).eq("id", p.id).then(chk); }, "Idee in Planung genommen.");
      return;
    }
    else if (a === "confirmday" && p && isLead()) {
      var i = +el.getAttribute("data-i");
      var d = p.days[i];
      openSheet('<h2 id="sheet-title">Termin bestätigen</h2><p class="note">' + esc(p.title) + " · " + dayLabel(d) + " · " + TYPE_LABEL[d.type] + "</p>" +
        '<div class="fld"><label for="f-ort">Ort</label><input id="f-ort" type="text" autocomplete="off" maxlength="80" placeholder="z. B. Stadt und Saal"></div>' +
        '<p class="note">Danach ist der Termin bestätigt und für die Besetzung offen.</p>' +
        '<div class="btns"><button type="button" class="btn primary" data-action="confirmday-save">Bestätigen und freigeben</button><button type="button" class="btn" data-action="close">Abbrechen</button></div>', { dayId: d.id });
      return;
    }
    else if (a === "confirmday-save" && sheetCtx && sheetCtx.dayId) {
      var dayId = sheetCtx.dayId;
      var ort = ($("#f-ort").value || "").trim();
      closeSheet();
      var dp = projects.filter(function (x) { return x.days.some(function (dd) { return dd.id === dayId; }); })[0];
      run(async function () { await sb.from("project_days").update({ confirmed: true, place: ort || null }).eq("id", dayId).then(chk); if (dp && dp.status === "zugesagt") notify({ art: "termin", project_id: dp.id, day_id: dayId }); }, "Termin bestätigt und freigegeben.");
      return;
    }
    else if (a === "doc") {
      var dd = docById(v);
      if (!dd) return;
      if (isLead()) docSheet(dd); else openDoc(dd);
      return;
    }
    else if (a === "doc-open") { var d1 = docById(v); closeSheet(); if (d1) openDoc(d1); return; }
    else if (a === "doc-offline") {
      var ml = manualList(), at = ml.indexOf(v);
      if (at >= 0) ml.splice(at, 1); else ml.push(v);
      setManual(ml);
      closeSheet();
      toast(at >= 0 ? "Wird nicht mehr offline gespeichert." : (offline ? "Wird gespeichert, sobald Netz da ist." : "Wird auf diesem Gerät gespeichert."));
      syncFiles();
      return;
    }
    else if (a === "doc-stage" && isLead()) {
      var d2 = docById(v);
      closeSheet();
      if (d2) run(async function () { var to = d2.stage === "intern" ? "ensemble" : "intern"; await sb.from("documents").update({ stage: to }).eq("id", d2.id).then(chk); if (to === "ensemble") notify({ art: "dokument", document_id: d2.id }); },
        d2.stage === "intern" ? "Fürs Ensemble freigegeben." : "Nur noch für die Leitung sichtbar.");
      return;
    }
    else if (a === "doc-del" && isLead()) {
      if (el.getAttribute("data-armed") !== "1") { el.setAttribute("data-armed", "1"); el.textContent = "Wirklich löschen?"; return; }
      var d3 = docById(v);
      closeSheet();
      if (d3) run(async function () {
        /* B7 (13.4): erst den Eintrag löschen, dann die Datei. Klappt das Entfernen der Datei nicht, ist sie nur noch
           verwaist (ohne Eintrag für niemanden sichtbar); tpb-aufraeumen räumt sie später auf. */
        await sb.from("documents").delete().eq("id", d3.id).then(chk);
        if (d3.storage_path) {
          try { var rm = await sb.storage.from("dokumente").remove([d3.storage_path]); if (rm.error) console.warn("Datei bleibt bis zum Aufräumen liegen", rm.error); }
          catch (e) { console.warn("Datei bleibt bis zum Aufräumen liegen", e); }
        }
      }, "Gelöscht.");
      return;
    }
    else if (a === "doc-upload" && isLead()) { uploadSheet(v); return; }
    else if (a === "rr-sheet" && isLead()) { var d4 = docById(v); if (d4) readSheet(d4); return; }
    else if (a === "rr-remind" && isLead()) {
      var ids4 = readRows(v).filter(function (r) { return !r.read_at; }).map(function (r) { return r.member_id; });
      closeSheet();
      if (ids4.length) { notify({ art: "lesen", document_id: v, member_ids: ids4 }); toast("Erinnerung an " + (ids4.length === 1 ? "1 Person" : ids4.length + " Personen") + " gesendet."); }
      return;
    }
    else if (a === "rr-done") { markRead(v); toast("Als gelesen markiert."); return; }
    else if (a === "rr-pick") {
      var form = el.closest("form");
      if (!form) return;
      var boxes = Array.prototype.slice.call(form.querySelectorAll("input[name=rr]:not(:disabled)")).filter(function (i) {
        return v === "alle" || (v === "leitung" && i.getAttribute("data-lead") === "1") || (v.indexOf("reg:") === 0 && i.getAttribute("data-reg") === v.slice(4));
      });
      var allOn = boxes.length && boxes.every(function (i) { return i.checked; });
      boxes.forEach(function (i) { i.checked = !allOn; });
      return;
    }
    else if (a === "push-on") { enablePush(); return; }
    else if (a === "push-off") { disablePush(); return; }
    else if (a === "doc-link" && isLead()) { linkSheet(v); return; }
    else if (a === "invite" && isLead()) { inviteSheet(); return; }
    else if (a === "member" && isLead()) { var m0 = memberById(v); if (m0) memberSheet(m0); return; }
    else if (a === "member-lead" && isLead()) {
      var m1 = memberById(v);
      closeSheet();
      if (m1 && nurAdmin(m1)) { toast("Mitglieder der Leitung nimmt nur der Administrator (Leo) aus der Leitung."); return; }
      if (m1) run(function () { return sb.from("members").update({ is_leitung: !m1.is_leitung }).eq("id", m1.id).then(chk); },
        m1.is_leitung ? m1.name + " gehört nicht mehr zur Leitung." : m1.name + " gehört jetzt zur Leitung.");
      return;
    }
    else if (a === "member-delete-ask" && isLead()) {
      var m3 = memberById(v);
      if (m3 && nurAdmin(m3)) { toast("Mitglieder der Leitung löscht nur der Administrator (Leo)."); return; }
      if (m3) memberDeleteAsk(m3);
      return;
    }
    else if (a === "member-delete" && isLead()) {
      var m4 = memberById(v);
      closeSheet();
      if (m4) run(function () { return memberDelete(m4); }, "Konto von " + m4.name + " gelöscht.");
      return;
    }
    else if (a === "member-active" && isLead()) {
      var m2 = memberById(v);
      if (m2 && nurAdmin(m2)) { toast("Mitglieder der Leitung sperrt nur der Administrator (Leo)."); return; }
      if (m2 && m2.active && el.getAttribute("data-armed") !== "1") { el.setAttribute("data-armed", "1"); el.textContent = "Wirklich sperren?"; return; }
      closeSheet();
      if (m2) run(function () { return sb.from("members").update({ active: !m2.active }).eq("id", m2.id).then(chk); },
        m2.active ? "Zugang von " + m2.name + " gesperrt." : "Zugang von " + m2.name + " wieder freigegeben.");
      return;
    }
    else return;

    saveUi();
    render();
    if (scrollTop) window.scrollTo(0, 0);
  });

  document.addEventListener("submit", function (e) {
    var f = e.target;
    e.preventDefault();
    if (busy) { toast("Einen Moment bitte, es wird noch gespeichert …"); return; }
    if (f.id === "f-login") requestCode(f.email.value);
    else if (f.id === "f-code") verifyCode(f.code.value);
    else if (f.id === "f-upload") submitUpload(f);
    else if (f.id === "f-link") submitLink(f);
    else if (f.id === "f-invite") submitInvite(f);
    else if (f.id === "f-read") submitRead(f);
    else if (f.id === "f-player") submitPlayer(f);
    else if (f.id === "f-subname") submitSubName(f);
    else if (f.id === "f-stammname" && canBesetzen()) submitStammName(f);
    else if (f.id === "f-stamm" && canBesetzen()) stammAsk(f);
    else if (f.id.indexOf("rp-f-") === 0 && rpAn()) rpSubmit(f);
    else if (f.id === "pb-form" && pbOn()) pbSubmitCompose();
    else if (f.classList.contains("pb-reply") && pbOn()) pbSubmitReply(f);
    else if (f.classList.contains("pb-pform") && pbOn()) pbSubmitPoll(f);
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "f-file" && t.files && t.files[0]) {
      var title = $("#f-title");
      if (title && !title.value) title.value = t.files[0].name.replace(/\.[^.]+$/, "");
    }
    if (t.id === "f-iseat" && t.value && SEAT[t.value]) { var reg = $("#f-ireg"); if (reg) reg.value = SEAT[t.value].reg; }
    if (t.id === "f-st") { var nw = $("#f-stneu-wrap"); if (nw) nw.hidden = t.value !== "__neu"; var se = $("#f-stamm-err"); if (se) se.hidden = true; }
    if (t.id === "f-ilead") { var w = $("#f-isparte-wrap"); if (w) w.hidden = !t.checked; }
    if (t.id === "pb-to") { pb.draft.to = t.value; pb.draft.err = ""; var hn = $("#pb-to-hint"); if (hn) hn.textContent = pbToHint(); }
    rpEingabe(t);
    if (t.id === "pb-due") pb.draft.due = t.value;
    if (t.id === "pb-proj") pb.draft.proj = t.value;
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "f-code-in") {
      var digits = e.target.value.replace(/\D/g, "");
      if (digits !== e.target.value) e.target.value = digits;
    }
    var pt = e.target;
    rpEingabe(pt);
    if (pt.id === "pb-text") pb.draft.text = pt.value;
    else if (pt.id && pt.id.indexOf("pb-r-") === 0) pb.rd[pt.id.slice(5)] = pt.value;
    if (pt.id && pt.tagName === "TEXTAREA" && pt.id.indexOf("pb-") === 0) {
      var cn = document.getElementById(pt.id + "-n");
      if (cn) cn.textContent = pt.value.length + " / " + PB_MAX + " Zeichen" + (pt.value.length >= PB_MAX ? " – Höchstlänge erreicht" : "");
    }
  });
  $("#scrim").addEventListener("click", closeSheet);
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") { rpTaste(e); return; }
    if (!$("#sheet").hidden) { closeSheet(); return; }
    var art = e.target.closest && e.target.closest(".pb-card.is-open");
    if (art && pbOn()) { e.preventDefault(); pbToggle(art.getAttribute("data-card")); }
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    applyFont();
    if (phase === "app" && Date.now() - lastLoad > 30000 && !busy) loadAll(true);
  });

  window.addEventListener("hashchange", function () {
    if (!location.hash) return;
    if (phase === "app") { applyHash(location.hash); render(); window.scrollTo(0, 0); }
    else pendingHash = location.hash;
  });

  sb.auth.onAuthStateChange(function (event) {
    if (event === "SIGNED_OUT") {
      clearOffline();
      me = null;
      phase = "login";
      setTimeout(render, 0);
    }
  });

  /* ---------- Start ---------- */
  applyFont();
  render();
  resolveTools();
  /* Service Worker gleich beim Start: App-Seite, Schriften und Dateien für unterwegs (F-034) */
  if ("serviceWorker" in navigator) {
    try { navigator.serviceWorker.register(swScope() + "sw.js", { scope: swScope() }).catch(function () { /* ohne Offline */ }); } catch (e) { /* ohne Offline */ }
  }
  sb.auth.getSession().then(function (r) {
    if (r && r.data && r.data.session) loadAll();
    else if ((!navigator.onLine || (r && r.error && isNetErr(r.error))) && showOffline()) return;
    else { phase = "login"; render(); }
  }).catch(function (e) { if (isNetErr(e) && showOffline()) return; phase = "login"; render(); });
})();
