// Läuft vor dem ersten Bild: Start-Wischer nur einmal je Sitzung und nie bei reduzierter Bewegung.
(function () {
  var root = document.documentElement;
  var seen = false;
  try {
    seen = sessionStorage.getItem("nota.boot") === "1";
    sessionStorage.setItem("nota.boot", "1");
  } catch (e) {}
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (seen || calm) root.classList.add("no-boot");
  else root.classList.add("booting");
})();
