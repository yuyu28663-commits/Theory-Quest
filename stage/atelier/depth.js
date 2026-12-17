/* M38 · Relief for the original menu illustrations.
 * Move the existing groups, including their original animation bindings, into
 * parallel SVG planes. The buttons, labels, score and input handlers stay put.
 */
(function () {
  "use strict";
  var media = matchMedia("(prefers-reduced-motion: reduce)");
  var svgNS = "http://www.w3.org/2000/svg";
  // In menu_icons.js the musicians sit between the scenery and the accents.
  // Foreground starts at the group after the last named musician.
  var bands = {
    s1: ["marcher-a", "marcher-c"],
    s2: ["courier-a", "courier-b"],
    s3: ["singer-a", "singer-c"],
    s4: ["jumper-low", "jumper-high"],
    s5: ["step-star", "step-star"],
    s6: ["dj-head", "arm-right"]
  };
  // Only the instrument colours get enamel shading. Leave the ink, eyes,
  // highlights and author-drawn contact shadows intact.
  var enamel = {
    "#F477A6": ["#FFC5D7", "#FF87AE", "#F35A92", "#D74279"],
    "#50CEC8": ["#ABF7EB", "#68E2D5", "#37C6BD", "#219CBA"],
    "#FFD15B": ["#FFF2A6", "#FFDE72", "#FFC343", "#EF9147"],
    "#FFF9E7": ["#FFFFFF", "#FFFCF4", "#FFF5DC", "#E6D0CE"]
  };
  function shade(svg, name) {
    var defs = document.createElementNS(svgNS, "defs");
    var paints = Object.create(null);
    svg.querySelectorAll("[fill]").forEach(function (s) {
      var color = s.getAttribute("fill"), tones = enamel[color];
      if (!tones) return;
      if (!paints[color]) {
        var g = document.createElementNS(svgNS, "linearGradient");
        g.id = "tqEnamel-" + name + "-" + color.slice(1);
        g.setAttribute("x1", "35%"); g.setAttribute("y1", "0%");
        g.setAttribute("x2", "62%"); g.setAttribute("y2", "100%");
        [0, .26, .8, 1].forEach(function (v, index) {
          var stop = document.createElementNS(svgNS, "stop");
          stop.setAttribute("offset", v);
          stop.setAttribute("stop-color", tones[index]);
          g.appendChild(stop);
        });
        defs.appendChild(g); paints[color] = "url(#" + g.id + ")";
      }
      s.style.fill = paints[color];
    });
    if (defs.childElementCount) svg.insertBefore(defs, svg.firstChild);
  }
  function span(name) {
    var node = document.createElement("span");
    node.className = name;
    node.setAttribute("aria-hidden", "true");
    return node;
  }
  function mount(card) {
    var id = card.dataset.stage, range = bands[id];
    if (!range || card.classList.contains("tq-relief")) return;
    var art = card.querySelector(".card-art");
    var main = art && art.querySelector("svg.quest-icon");
    if (!main) return;
    var group = main.firstElementChild;
    var first = group.querySelector("." + range[0]), last = group.querySelector("." + range[1]);
    // A future illustration can opt out simply by not using these group names.
    if (!first || !last || first.parentNode !== group || last.parentNode !== group) return;
    function plane(cls) {
      var part = main.cloneNode(false);
      part.setAttribute("class", "tq-plane " + cls);
      part.appendChild(group.cloneNode(false));
      return part;
    }
    var rear = plane("tq-rear"), fore = plane("tq-fore");
    while (group.firstElementChild !== first) rear.firstElementChild.appendChild(group.firstElementChild);
    while (last.nextElementSibling) fore.firstElementChild.appendChild(last.nextElementSibling);
    var diorama = span("tq-diorama");
    [rear, main, fore].forEach(function (part, i) {
      shade(part, id + "-" + i);
      diorama.appendChild(part);
    });
    art.appendChild(diorama);
    var shell = span("tq-shell");
    shell.appendChild(span("tq-edge"));
    card.insertBefore(shell, card.firstChild);
    card.classList.add("tq-relief");
  }

  function install() {
    var holder = document.getElementById("stageCards"), title = document.getElementById("title");
    if (!holder || !title || holder.dataset.tqDepth) return;
    holder.dataset.tqDepth = "1";
    var frame = 0, active = null, x, y;
    function reset() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!active) return;
      active.style.removeProperty("--tq-x");
      active.style.removeProperty("--tq-y");
      active = null;
    }
    function aim() {
      frame = 0;
      if (!active || media.matches || title.dataset.menuActive !== "true") return reset();
      var b = active.getBoundingClientRect();
      if (!b.width || !b.height) return reset();
      var clamp = function (v) { return Math.max(-1, Math.min(1, v * 2 - 1)).toFixed(3); };
      active.style.setProperty("--tq-x", clamp((x - b.left) / b.width));
      active.style.setProperty("--tq-y", clamp((y - b.top) / b.height));
    }
    function mountAll() {
      reset();
      holder.querySelectorAll(".scard").forEach(mount);
    }
    mountAll();
    var kb = document.getElementById("kb");
    if (kb) {
      var caps = function () {
        kb.querySelectorAll(".wk,.bk").forEach(function (key) {
          if (!key.querySelector(".tq-key-face")) key.insertBefore(span("tq-key-face"), key.firstChild);
        });
      };
      caps();
      // The keyboard is recreated when switching between note naming modes.
      new MutationObserver(caps).observe(kb, { childList:true });
    }
    document.querySelectorAll("#result .rank").forEach(function (rank) {
      var update = function () {
        rank.classList.toggle("tq-rated", !!rank.textContent && rank.textContent !== "—");
      };
      update();
      new MutationObserver(update).observe(rank, { childList:true });
    });
    // TQMenu builds synchronously today. Also support deferred or rebuilt menus.
    new MutationObserver(mountAll).observe(holder, { childList:true });
    new MutationObserver(reset).observe(title, { attributes:true, attributeFilter:["data-menu-active"] });
    holder.addEventListener("pointermove", function (e) {
      if (media.matches || e.pointerType === "touch" || title.dataset.menuActive !== "true") return;
      var node = e.target.closest(".tq-relief");
      if (node !== active) { reset(); active = node; }
      if (!node) return;
      x = e.clientX; y = e.clientY;
      if (!frame) frame = requestAnimationFrame(aim);
    }, { passive:true });
    holder.addEventListener("pointerleave", reset);
    holder.addEventListener("pointercancel", reset);
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("blur", reset);
    media.addEventListener("change", reset);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install, { once:true });
  else install();
})();
