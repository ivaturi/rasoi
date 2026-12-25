// The theme, the texture, the typeface and light or dark. On the launchpad's site, /looks.js has the list of them and the page where you choose, and /themes.css the fonts and colors.
// Loaded in the head, before anything shows, so the page never opens in the wrong colors.
// Rasoi follows the launchpad's choice ("launchpad.look.v1": { theme, texture, font, mode }) until it has its own, kept in "rasoi.look.v1"
// with the same shape, each part only when it differs. With no choice anywhere, it is slate in dark, with Space Grotesk.
// A launchpad choice without a theme or a mode is from before slate, and means ocean or light.
// Without those two files, Rasoi falls back to simple, from its own style.css.
(function () {
  const OWN = "rasoi.look.v1", LAUNCHPAD = "launchpad.look.v1";
  const root = document.documentElement;
  const Looks = window.Looks, available = !!Looks && getComputedStyle(root).getPropertyValue("--grain") !== "";   // only themes.css sets it
  let own = {}, launchpad = {};

  const parse = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } };
  const followed = chosen => Object.keys(chosen).length ? { theme: "ocean", font: "space", mode: "light", ...chosen } : { theme: "slate", font: "space", mode: "dark" };
  const followedMode = () => launchpad.mode === "dark" ? "dark" : "light";
  function read() { own = parse(OWN); launchpad = followed(parse(LAUNCHPAD)); show(); }
  function save() {
    try { if (own.theme || own.texture || own.font || own.mode) localStorage.setItem(OWN, JSON.stringify(own)); else localStorage.removeItem(OWN); } catch (e) {}   // it still changes, until the page is closed
    show();
  }
  function show() {
    const theme = available ? Looks.theme(own.theme) || Looks.theme(launchpad.theme) || "slate" : "simple";
    root.dataset.theme = theme;
    if (available) {
      root.dataset.texture = Looks.texture(own.texture) || Looks.texture(launchpad.texture, theme);
      root.dataset.font = Looks.font(own.font) || Looks.font(launchpad.font) || "space";
    }
    root.dataset.mode = own.mode || followedMode();
    bar();
    checked();
  }
  // The bar around the page on a phone. A handwritten recipe has a paper of its own.
  function bar() { document.querySelector("meta[name=theme-color]").content = getComputedStyle(root).getPropertyValue("--paper").trim(); }

  // The sun, at the top right of every screen, switches between light and dark: hollow in light, filled in dark.
  // A screen draws only its own <header class="top">, and the sun is added as the last thing in it, so a new screen has it too.
  function sun() {
    const top = document.querySelector("#app .top");
    if (!top || document.getElementById("mode")) return;
    top.insertAdjacentHTML("beforeend", `<button id="mode" type="button" role="switch" aria-label="dark mode"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M19.2 12.0L21.6 12.0M17.1 17.1L18.8 18.8M12.0 19.2L12.0 21.6M6.9 17.1L5.2 18.8M4.8 12.0L2.4 12.0M6.9 6.9L5.2 5.2M12.0 4.8L12.0 2.4M17.1 6.9L18.8 5.2"/></svg></button>`);
    document.getElementById("mode").onclick = toggle;
    checked();
  }
  function checked() {
    const button = document.getElementById("mode");
    if (button) button.setAttribute("aria-checked", root.dataset.mode === "dark");
  }
  // Back to what the launchpad has means following it again.
  function toggle() {
    const mode = root.dataset.mode === "dark" ? "light" : "dark";
    if (mode === followedMode()) delete own.mode; else own.mode = mode;
    save();
  }
  document.addEventListener("DOMContentLoaded", () => {
    sun();
    new MutationObserver(() => { sun(); bar(); }).observe(document.getElementById("app"), { childList: true });
  });

  read();
  addEventListener("storage", read);
  addEventListener("pageshow", read);   // back from the launchpad, where the theme may have changed

  window.RasoiTheme = {
    available,
    // What looks.js asks, to show the choices and make one. null: the same as the launchpad, for a theme its light or dark too.
    kinds: ["theme", "texture", "font"], follows: true,
    own: kind => Looks[kind](own[kind]),
    pick(kind, id) {
      if (id) own[kind] = id; else { delete own[kind]; if (kind === "theme") delete own.mode; }
      save();
    }
  };
})();
