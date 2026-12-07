(function () {
  /* Schriftgröße wie in der App (Infos → Schriftgröße), ohne eigene Speicherung */
  try {
    var ui = JSON.parse(localStorage.getItem("tpb-beta-ui") || "null");
    var f = parseFloat(ui && ui.fs) || 1, base = 16;
    if (window.CSS && CSS.supports && CSS.supports("font", "-apple-system-body")) {
      var d = document.createElement("div");
      d.style.cssText = "position:absolute;visibility:hidden;font:-apple-system-body";
      document.body.appendChild(d);
      var v = parseFloat(getComputedStyle(d).fontSize);
      d.parentNode.removeChild(d);
      if (v > 0) base = v * 16 / 17;
    }
    document.documentElement.style.fontSize = Math.round(Math.min(base * f, 26) * 100) / 100 + "px";
  } catch (e) { /* Standardgröße */ }
  /* Sprache: #en oder #de in der Adresse (kein Element trägt diese id, damit die Seite oben bleibt), sonst Gerätesprache (Deutsch, wenn sie Deutsch ist) */
  function setLang(l) {
    document.documentElement.lang = l;
    document.getElementById("text-de").hidden = l !== "de";
    document.getElementById("text-en").hidden = l !== "en";
    document.title = l === "en" ? "Privacy · TPB Ensemble" : "Datenschutz · TPB Ensemble";
    [].forEach.call(document.querySelectorAll("[data-lang]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === l)); });
    var back = document.querySelector(".back");
    back.textContent = back.getAttribute("data-" + l);
  }
  var h = location.hash.replace("#", "");
  setLang(h === "en" || h === "de" ? h : (/^de\b/i.test(navigator.language || "de") ? "de" : "en"));
  document.querySelector(".lang").addEventListener("click", function (e) {
    var b = e.target.closest("[data-lang]");
    if (!b) return;
    setLang(b.getAttribute("data-lang"));
    try { history.replaceState(null, "", "#" + b.getAttribute("data-lang")); } catch (x) { /* egal */ }
  });
})();
