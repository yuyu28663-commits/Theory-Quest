/* 選択表示だけを担当する。ステージと進行状態の正本は TQCore。 */
(function (global) {
  "use strict";
  var entries = [], currentId = null, visible = false;
  function element(tag, className, text, parent) {
    var el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  }
  function byId(id) { return document.getElementById(id); }
  function accent(art) {
    TQUIMotion.nudge(art, "translateY(-4px) scale(1.045)", 300, "menu", "translateY(1px) scale(1.02,.96)");
  }
  function arrive(entry) {
    if (!visible || !entry) return;
    accent(entry.art);
    // Keep text opaque; interrupt from the current position instead of blinking
    // back to an entrance frame each time the selection changes.
    TQUIMotion.nudge(byId("questDetail"), "translateX(2px)", 220, "menu");
  }
  function setVisible(value) {
    value = !!value;
    if (visible === value) return;
    visible = value;
    byId("title").dataset.menuActive = value ? "true" : "false";
    if (!visible) TQUIMotion.cancel("menu");
    if (visible) entries.forEach(function (entry) { if (entry.stage.id === currentId) arrive(entry); });
  }
  function build(stages, mk) {
    var cards = byId("stageCards"), score = byId("questDetailScore");
    if (!global.TQMenuIcons || typeof global.TQMenuIcons.markup !== "function") {
      cards.textContent = "メニュー画像を読み込めません（menu_icons.js）";
      throw new Error("Theory Quest menu: TQMenuIcons.markup is unavailable; check menu_icons.js");
    }
    cards.innerHTML = ""; score.innerHTML = ""; entries = []; currentId = null; visible = false;
    byId("title").dataset.menuActive = "false";
    stages.forEach(function (stage, idx) {
      var number = String(idx + 1).padStart(2, "0");
      var card = element("button", "scard", undefined, cards);
      card.type = "button"; card.dataset.stage = stage.id;
      card.setAttribute("aria-pressed", "false");
      card.setAttribute("aria-label", "ステージ " + number + "　" + stage.title);
      card.setAttribute("aria-controls", "questDetail");
      element("span", "no", number, card).setAttribute("aria-hidden", "true");
      var art = element("span", "card-art", undefined, card);
      art.setAttribute("aria-hidden", "true");
      var markup = global.TQMenuIcons.markup(idx);
      if (typeof markup !== "string" || markup.indexOf("<svg") < 0) throw new Error("Theory Quest menu: missing icon for " + stage.id);
      art.innerHTML = markup;
      // A deliberate re-tap gets a small response without replaying the loop
      // or treating a repeated host snapshot as another selection.
      card.addEventListener("click", function () {
        if (visible && stage.id === currentId) accent(art);
      });
      element("span", "nm", stage.title, card);
      // 元の譜例をここに作り、buildScene が同じ mini ID に音符を描く。
      var mini = mk("svg", { "class": "mini", viewBox: "0 -4 200 54", id: "mini" + (idx + 1), "aria-hidden": "true" }, score);
      mini.style.display = "none";
      entries.push({ stage: stage, number: number, card: card, art: art, mini: mini });
    });
    if (entries.length) select(entries[0].stage.id);
  }
  function select(id) {
    var selected = null;
    entries.forEach(function (entry) { if (entry.stage.id === id) selected = entry; });
    if (!selected) throw new Error("Theory Quest menu: unknown stage " + id);
    if (id === currentId) return;
    // Capture the inner looping SVG parts before removing .sel. Their CSS
    // animation would otherwise vanish mid-gesture, snapping to the base pose.
    var parts = [];
    if (visible) entries.forEach(function (entry) {
      if (entry.stage.id === currentId || entry === selected) {
        entry.art.querySelectorAll(".tq-icon-part").forEach(function (part) { parts.push({ el: part, from: TQUIMotion.sample(part) }); });
      }
      if (entry.stage.id === currentId) parts.push({ el: entry.art, from: TQUIMotion.sample(entry.art) });
    });
    entries.forEach(function (entry) {
      var active = entry === selected;
      entry.card.classList.toggle("sel", active);
      entry.card.setAttribute("aria-pressed", active ? "true" : "false");
      entry.mini.style.display = active ? "block" : "none";
    });
    parts.forEach(function (part) { TQUIMotion.settle(part.el, part.from, "menu"); });
    currentId = id;
    byId("questDetail").dataset.stage = id;
    byId("questDetailKicker").textContent = "ステージ " + selected.number;
    byId("questDetailTitle").textContent = selected.stage.title;
    var description = byId("questDetailDescription");
    description.textContent = "";
    // 読点、または「を」の後で句を分け、語尾だけが次の行に残るのを防ぐ。
    var text = selected.stage.description, breakAt = text.indexOf("、");
    if (breakAt < 0) breakAt = text.indexOf("を");
    var clauses = breakAt < 0 ? [text] : [text.slice(0, breakAt + 1), text.slice(breakAt + 1)];
    clauses.forEach(function (part, idx) {
      if (idx) description.appendChild(document.createElement("br"));
      element("span", "detail-clause", part, description);
    });
    var meta = byId("questDetailMeta"), stage = selected.stage;
    meta.textContent = "";
    element("span", "", "学習 " + stage.learn.length + " ステップ", meta);
    if (stage.id === "s5") element("span", "", "自分のペース", meta);
    else if (stage.chart.length) element("span", "", "演奏 " + stage.chart.length + " 回", meta);
    byId("questDetailRhythm").textContent = stage.rhythm || (stage.id === "s4" ? "基準の音から、音程を組み立てる" : stage.id === "s5" ? "調号と音階を、ひとつずつ確かめる" : "和音と楽語を組み合わせて挑戦");
    arrive(selected);
  }
  global.TQMenu = { build: build, select: select, setVisible: setVisible };
})(window);
