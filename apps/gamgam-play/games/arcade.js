"use strict";
(() => {
  const root = document.getElementById("classic-games-note");
  if (!root) return;
  const $ = (selector) => root.querySelector(selector);
  const list = $("#arcade-games");
  const filter = $("#arcade-category");
  const count = $("#arcade-count");
  const status = $("#arcade-status");
  const stage = $("#arcade-stage");
  const roundLabel = $("#arcade-round");
  const restart = $("#arcade-restart");
  const classicTabs = { xo: "xo", memory: "memory", snake: "snake", "2048": "2048", "xo-family": "xo" };
  const categories = new Map();
  let current = null, score = 0, round = 0, locked = false, timer = null, startedAt = 0;

  const makeButton = (label, action, extra = "") => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "arcade-choice " + extra;
    button.textContent = label;
    button.addEventListener("click", action);
    return button;
  };
  const message = (value) => { status.textContent = value; };
  const shuffle = (items) => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const random = (max) => Math.floor(Math.random() * max);

  function nextRound() {
    if (timer) window.clearTimeout(timer);
    timer = null;
    locked = false;
    round += 1;
    roundLabel.textContent = "الجولة " + round + " — النقاط " + score;
    stage.replaceChildren();
    const title = document.createElement("h3");
    title.textContent = current.name;
    const prompt = document.createElement("p");
    prompt.className = "arcade-prompt";
    const choices = document.createElement("div");
    choices.className = "arcade-choices";
    stage.append(title, prompt, choices);

    const finish = (correct) => {
      if (locked) return;
      locked = true;
      if (correct) score += 1;
      message(correct ? "إجابة صحيحة! أحسنت." : "إجابة غير صحيحة. حاول في الجولة التالية.");
      roundLabel.textContent = "الجولة " + round + " — النقاط " + score;
      stage.append(makeButton("الجولة التالية ←", nextRound, "arcade-next"));
    };
    const pick = (items, answer, labeler = String) => {
      items.forEach((item) => choices.append(makeButton(labeler(item), () => finish(String(item) === String(answer)))));
    };

    if (current.type === "math" || current.type === "missing") {
      const a = 2 + random(18), b = 1 + random(12);
      const op = current.type === "missing" ? "sequence" : (random(2) ? "+" : "×");
      const answer = op === "sequence" ? a + 9 : (op === "+" ? a + b : a * b);
      prompt.textContent = op === "sequence" ? "أكمل المتتالية: " + a + "، " + (a + 3) + "، " + (a + 6) + "، ؟" : "كم الناتج؟ " + a + " " + op + " " + b;
      pick(shuffle([...new Set([answer, answer + 1, Math.max(0, answer - 2), answer + 3])]), answer);
    } else if (current.type === "compare") {
      const values = Array.from({ length: 4 }, () => 10 + random(90));
      prompt.textContent = "اختر أكبر رقم";
      pick(values, Math.max(...values));
    } else if (current.type === "count") {
      const symbols = current.id === "animal-count" ? ["🐱", "🐶", "🐰", "🦊"] : ["⭐"];
      const n = 2 + random(8);
      prompt.textContent = current.id === "animal-count" ? "كم حيوانًا ترى؟" : "كم عدد النجوم؟";
      const visual = document.createElement("div");
      visual.className = "arcade-stars";
      visual.textContent = (symbols[0] + " ").repeat(n);
      stage.insertBefore(visual, choices);
      pick(shuffle([n, n + 1, Math.max(1, n - 1), n + 2]), n);
    } else if (current.type === "pair") {
      const symbols = ["🍎", "🍋", "🍇", "🍒"];
      const answer = symbols[random(symbols.length)];
      prompt.textContent = "اعثر على الرمز المطابق: " + answer;
      pick(shuffle(symbols), answer);
    } else if (current.type === "odd") {
      const symbols = ["🍎", "🍋", "🍇", "🍒"];
      const base = symbols[random(4)];
      const odd = symbols[(symbols.indexOf(base) + 1 + random(3)) % 4];
      const values = Array(4).fill(base);
      values[random(4)] = odd;
      prompt.textContent = "اختر الرمز المختلف";
      pick(values, odd);
    } else if (current.type === "color") {
      const colors = [["أحمر", "#e65b5b"], ["أزرق", "#438bd3"], ["أخضر", "#39a978"], ["أصفر", "#e5bd45"]];
      const answer = colors[random(4)];
      prompt.textContent = "اختر اللون: " + answer[0];
      shuffle(colors).forEach((color) => {
        const button = makeButton(color[0], () => finish(color[0] === answer[0]));
        button.style.borderColor = color[1];
        button.style.background = color[1];
        button.style.color = "#101d35";
        choices.append(button);
      });
    } else if (current.type === "direction") {
      const directions = current.id === "left-right" ? [["←", "يسار"], ["→", "يمين"]] : [["↑", "أعلى"], ["↓", "أسفل"], ["←", "يسار"], ["→", "يمين"]];
      const answer = directions[random(directions.length)];
      prompt.textContent = "ما اتجاه السهم؟ " + answer[0];
      pick(shuffle(directions), answer[1], (item) => item[1]);
    } else if (current.type === "sequence") {
      const symbols = ["🔴", "🟡", "🔵", "🟢"];
      const sequence = Array.from({ length: 3 + Math.min(2, Math.floor(round / 4)) }, () => symbols[random(4)]);
      prompt.textContent = "احفظ ترتيب الرموز ثم أعد كتابته بنفس الترتيب.";
      const display = document.createElement("div");
      display.className = "arcade-sequence";
      display.textContent = sequence.join(" ");
      stage.insertBefore(display, choices);
      choices.append(makeButton("أخفي التسلسل", () => {
        display.textContent = "؟ ".repeat(sequence.length);
        prompt.textContent = "اكتب الرموز بالترتيب، مع مسافة بينها.";
        const input = document.createElement("input");
        input.className = "arcade-answer";
        input.setAttribute("aria-label", "أعد كتابة تسلسل الرموز");
        stage.insertBefore(input, choices);
        choices.replaceChildren(makeButton("تحقق", () => finish(input.value.trim().replace(/\s+/g, " ") === sequence.join(" "))));
        input.focus();
      }));
    } else if (current.type === "word") {
      const words = ["قمر", "شمس", "نجم", "بحر", "ورد", "باب"];
      const answer = words[random(words.length)];
      let letters = shuffle([...answer]);
      if (letters.join("") === answer && letters.length > 1) letters = [...letters.slice(1), letters[0]];
      prompt.textContent = current.id === "fast-spelling" ? "اكتب الكلمة كما هي: " + answer : "رتب الحروف لتكوين كلمة: " + letters.join(" ");
      const input = document.createElement("input");
      input.className = "arcade-answer";
      input.setAttribute("aria-label", "اكتب الكلمة");
      stage.insertBefore(input, choices);
      choices.append(makeButton("تحقق", () => finish(input.value.replace(/\s/g, "") === answer)));
      input.focus();
    } else if (current.type === "letter") {
      const letters = ["م", "س", "ب", "ن", "ر", "ك"];
      const answer = letters[random(letters.length)];
      prompt.textContent = "اختر الحرف المطلوب: " + answer;
      pick(shuffle(letters), answer);
    } else if (current.type === "guess") {
      const answer = 1 + random(10);
      prompt.textContent = "خمن الرقم المخفي من 1 إلى 10";
      pick(shuffle([1,2,3,4,5,6,7,8,9,10]), answer);
    } else if (current.type === "rps") {
      const options = ["حجر", "ورقة", "مقص"];
      const computer = options[random(3)];
      prompt.textContent = "اختر حجر أو ورقة أو مقص — اختيار الكمبيوتر مخفي حتى تختار.";
      options.forEach((choice) => choices.append(makeButton(choice, () => {
        const tie = choice === computer;
        const won = (choice === "حجر" && computer === "مقص") || (choice === "ورقة" && computer === "حجر") || (choice === "مقص" && computer === "ورقة");
        finish(won || tie);
        prompt.textContent = "اختيارك: " + choice + " — الكمبيوتر: " + computer + " — " + (tie ? "تعادل" : won ? "فزت!" : "الكمبيوتر فاز");
      })));
    } else if (current.type === "reaction") {
      prompt.textContent = "اضغط استعداد، وانتظر ظهور الهدف، ثم اضغطه بأسرع ما يمكن.";
      const ready = makeButton("استعد", () => {
        ready.disabled = true;
        prompt.textContent = "انتظر ظهور الهدف…";
        timer = window.setTimeout(() => {
          startedAt = Date.now();
          choices.append(makeButton(current.id === "target-hit" ? "🎯 اضرب الهدف" : "اضغط الآن!", () => {
            const elapsed = Date.now() - startedAt;
            finish(elapsed < 900);
            prompt.textContent = "زمن استجابتك: " + elapsed + " مللي ثانية.";
          }, "reaction-target"));
        }, 900 + random(2200));
      });
      choices.append(ready);
    } else {
      prompt.textContent = "اختر الإجابة الصحيحة";
      pick(["1", "2", "3", "4"], "1");
    }
  }

  function startGame(game) {
    current = game;
    score = 0;
    round = 0;
    message("ابدأ اللعب! كل إجابة صحيحة تمنحك نقطة.");
    nextRound();
    stage.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function render(data) {
    if (!Array.isArray(data.categories) || !Array.isArray(data.games) || data.games.length < 30) {
      throw new Error("بيانات كتالوج الألعاب غير مكتملة");
    }
    categories.clear();
    filter.replaceChildren();
    const all = document.createElement("option");
    all.value = "all";
    all.textContent = "كل الأقسام";
    filter.append(all);
    data.categories.forEach((category) => {
      categories.set(category.id, category.name);
      const option = document.createElement("option");
      option.value = category.id;
      option.textContent = category.name;
      filter.append(option);
    });

    function drawCards() {
      list.replaceChildren();
      const selected = filter.value;
      const games = data.games.filter((game) => selected === "all" || game.category === selected);
      games.forEach((game) => {
        const card = document.createElement("article");
        card.className = "arcade-card";
        const title = document.createElement("h3");
        title.textContent = game.name;
        const description = document.createElement("p");
        description.textContent = game.description;
        const category = document.createElement("small");
        category.textContent = categories.get(game.category) || "ألعاب متنوعة";
        const play = makeButton("العب الآن", () => {
          if (classicTabs[game.id]) {
            const tab = document.querySelector('[data-game="' + classicTabs[game.id] + '"]');
            if (tab) tab.click();
            document.getElementById("classic-games-note").scrollIntoView({ behavior: "smooth", block: "center" });
          } else {
            startGame(game);
          }
        });
        card.append(title, description, category, play);
        list.append(card);
      });
      count.textContent = games.length + " لعبة معروضة من " + data.games.length;
      count.dataset.state = "loaded";
    }
    filter.addEventListener("change", drawCards);
    drawCards();
  }

  restart.addEventListener("click", () => { if (current) startGame(current); });
  count.textContent = "جارٍ تحميل الألعاب…";
  count.dataset.state = "loading";

  // Resolve the JSON beside this script, not relative to an assumed page route.
  const scriptUrl = document.currentScript && document.currentScript.src
    ? document.currentScript.src
    : new URL("./arcade.js", window.location.href).href;
  const catalogUrl = new URL("./arcade-catalog.json", scriptUrl);
  fetch(catalogUrl.href + "?v=20261216-2", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(render)
    .catch((error) => {
      count.textContent = "تعذر تحميل الألعاب — " + (error && error.message ? error.message : "خطأ غير معروف");
      count.dataset.state = "error";
      message("لم يتم تحميل مكتبة الألعاب. حدّث الصفحة؛ وإذا استمرت المشكلة أرسل رسالة الخطأ الظاهرة.");
      console.error("GAMGAM Arcade catalog error:", error);
    });
})();