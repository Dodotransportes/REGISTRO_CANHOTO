// aplica o tema antes do primeiro paint (evita "flash" de tema errado)
try {
  var t =
    localStorage.getItem("transp_theme") ||
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = t;
} catch (e) {}