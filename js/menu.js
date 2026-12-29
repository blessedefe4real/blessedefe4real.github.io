/* Opens and closes the menu on phones. */
(function () {
  "use strict";
  var b = document.getElementById("menu"), nav = b.parentNode;
  function set(open) {
    nav.classList.toggle("open", open);
    b.setAttribute("aria-expanded", open);
    b.textContent = open ? "Close" : "Menu";
  }
  b.onclick = function () { set(!nav.classList.contains("open")); };
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) set(false); });
  document.addEventListener("click", function (e) { if (!nav.contains(e.target)) set(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("open")) { set(false); b.focus(); }
  });
})();
