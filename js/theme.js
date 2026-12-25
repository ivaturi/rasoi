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

  // The top of every screen, as in Fairbairn. A screen draws only its own <header class="top">, with the way back or where you are in it, and the rest is added here, so a new screen has it too.
  // On the home screen the gear, beside the large name, opens settings. On every other screen the small icon and name, at the right, go home.
  // Last, at the top right, the sun switches between light and dark: hollow in light, filled in dark.
  const GEAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 5.6L10.5 2.9L13.5 2.9L13.7 5.6L15.3 6.3L17.3 4.5L19.5 6.7L17.7 8.7L18.4 10.3L21.1 10.5L21.1 13.5L18.4 13.7L17.7 15.3L19.5 17.3L17.3 19.5L15.3 17.7L13.7 18.4L13.5 21.1L10.5 21.1L10.3 18.4L8.7 17.7L6.7 19.5L4.5 17.3L6.3 15.3L5.6 13.7L2.9 13.5L2.9 10.5L5.6 10.3L6.3 8.7L4.5 6.7L6.7 4.5L8.7 6.3Z"/><circle cx="12" cy="12" r="2.8"/></svg>`;
  const ICON = Looks && Looks.icons ? `<svg viewBox="64 64 384 384" aria-hidden="true">${Looks.icons.rasoi}</svg>` : "";
  function header() {
    const top = document.querySelector("#app .top"), name = document.querySelector("#app .home h1");
    if (!top || document.getElementById("mode")) return;
    if (name) name.insertAdjacentHTML("beforeend", `<a class="gear" href="#settings" aria-label="settings">${GEAR}</a>`);
    else top.insertAdjacentHTML("beforeend", `<a class="app-mark" href="#home" aria-label="Rasoi, home">${ICON}<span>rasoi</span></a>`);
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
    header();
    new MutationObserver(() => { header(); bar(); }).observe(document.getElementById("app"), { childList: true });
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
