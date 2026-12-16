(function () {
  const STORAGE_KEY = "veip_studied_lectures_v1";
  const FONT_KEY = "veip_font_scale_v1";

  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
    catch (e) { return {}; }
  }

  function saveProgress(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function applyFontScale(delta) {
    let cur = parseFloat(localStorage.getItem(FONT_KEY) || "0.85");
    if (delta) {
      cur = Math.min(1.12, Math.max(0.72, +(cur + delta).toFixed(2)));
      try { localStorage.setItem(FONT_KEY, String(cur)); } catch (e) {}
    }
    document.documentElement.style.setProperty("--veip-font-size", cur + "rem");
  }

  function normalizePath(href) {
    try {
      const url = new URL(href, window.location.origin);
      return url.pathname.replace(/index\.html$/, "").replace(/\/$/, "");
    } catch (e) {
      return href;
    }
  }

  function initAll() {
    applyFontScale(0);
    const content = document.querySelector(".md-content__inner");
    if (!content) return;

    const progress = loadProgress();
    const currentPath = normalizePath(window.location.pathname);
    const isLecture = /\/(lektsiya_\d+|99_prilozheniya)(\.html)?$/.test(currentPath);

    // 1. Панель управления внутри лекции (Изучено + Размер шрифта)
    if (isLecture && !content.querySelector(".study-toolbar")) {
      const h1 = content.querySelector("h1");
      if (h1) {
        const toolbar = document.createElement("div");
        toolbar.className = "study-toolbar";

        const left = document.createElement("div");
        left.className = "study-toolbar-group";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "study-btn";
        const renderBtn = (done) => {
          btn.classList.toggle("is-done", !!done);
          btn.textContent = done ? "✓ Лекция изучена" : "☐ Отметить как изученную";
        };
        renderBtn(progress[currentPath]);
        btn.addEventListener("click", () => {
          const st = loadProgress();
          st[currentPath] = !st[currentPath];
          if (!st[currentPath]) delete st[currentPath];
          saveProgress(st);
          renderBtn(st[currentPath]);
        });
        left.appendChild(btn);

        const right = document.createElement("div");
        right.className = "study-toolbar-group";

        const fontMinus = document.createElement("button");
        fontMinus.type = "button";
        fontMinus.className = "study-btn";
        fontMinus.textContent = "A−";
        fontMinus.title = "Уменьшить шрифт";
        fontMinus.addEventListener("click", () => applyFontScale(-0.04));

        const fontPlus = document.createElement("button");
        fontPlus.type = "button";
        fontPlus.className = "study-btn";
        fontPlus.textContent = "A+";
        fontPlus.title = "Увеличить шрифт";
        fontPlus.addEventListener("click", () => applyFontScale(0.04));

        right.appendChild(fontMinus);
        right.appendChild(fontPlus);
        toolbar.appendChild(left);
        toolbar.appendChild(right);
        h1.insertAdjacentElement("afterend", toolbar);
      }
    }

    // 2. Общий прогресс на главной
    const doneKeys = Object.keys(progress).filter((k) => progress[k]);
    const overallBox = document.getElementById("overall-progress");
    if (overallBox) {
      const total = parseInt(overallBox.dataset.total || "0", 10);
      const count = doneKeys.length;
      const pct = total ? Math.round((count / total) * 100) : 0;
      overallBox.innerHTML =
        `<div><strong>Общий прогресс:</strong> изучено <strong>${count}</strong> из <strong>${total}</strong> разделов (${pct}%)</div>` +
        `<div class="progress-bar-track"><div class="progress-bar-fill" style="width:${pct}%"></div></div>`;

      // Добавляем прогресс-бары в карточки курсов на главной
      content.querySelectorAll(".grid.cards > ul > li").forEach((li) => {
        if (li.querySelector(".course-progress")) return;
        const link = li.querySelector('a[href$="index.md"], a[href$="/"]');
        if (!link) return;
        const href = link.getAttribute("href");
        const m = href.match(/^(\d+_[^/]+)\//);
        if (!m) return;
        const slug = m[1];
        const totalMatch = li.textContent.match(/Разделов:\s*(\d+)/);
        if (!totalMatch) return;
        const cTotal = parseInt(totalMatch[1], 10);
        const doneInCourse = doneKeys.filter((k) => k.includes("/" + slug + "/")).length;
        const cPct = cTotal ? Math.round((doneInCourse / cTotal) * 100) : 0;
        const bar = document.createElement("div");
        bar.className = "course-progress";
        bar.innerHTML =
          `<div class="course-progress-meta">Изучено: <strong>${doneInCourse} / ${cTotal}</strong> (${cPct}%)</div>` +
          `<div class="progress-bar-track"><div class="progress-bar-fill" style="width:${cPct}%"></div></div>`;
        link.parentElement.insertAdjacentElement("beforebegin", bar);
      });
    }

    // Прогресс на странице конкретного курса
    document.querySelectorAll(".course-progress[data-slug]").forEach((el) => {
      const slug = el.dataset.slug;
      const total = parseInt(el.dataset.total || "0", 10);
      const doneInCourse = doneKeys.filter((k) => k.includes("/" + slug + "/")).length;
      const pct = total ? Math.round((doneInCourse / total) * 100) : 0;
      el.innerHTML =
        `<div class="course-progress-meta">Изучено: <strong>${doneInCourse} / ${total}</strong> (${pct}%)</div>` +
        `<div class="progress-bar-track"><div class="progress-bar-fill" style="width:${pct}%"></div></div>`;
    });

    // Галочки напротив изученных лекций
    document.querySelectorAll(".md-content__inner a[href], .md-nav__link[href]").forEach((a) => {
      const p = normalizePath(a.getAttribute("href"));
      if (progress[p] && !a.querySelector(".study-badge-done")) {
        const badge = document.createElement("span");
        badge.className = "study-badge-done";
        badge.textContent = "✓";
        badge.title = "Изучено";
        a.appendChild(badge);
      }
    });

    // 3. Кнопки «Раскрыть / Скрыть все ответы»
    const questions = content.querySelectorAll("details.question");
    if (questions.length > 0 && !content.querySelector(".quiz-controls")) {
      const controls = document.createElement("div");
      controls.className = "quiz-controls";

      const openAll = document.createElement("button");
      openAll.type = "button";
      openAll.className = "study-btn";
      openAll.textContent = "Раскрыть все ответы";
      openAll.addEventListener("click", () => questions.forEach((d) => (d.open = true)));

      const closeAll = document.createElement("button");
      closeAll.type = "button";
      closeAll.className = "study-btn";
      closeAll.textContent = "Скрыть все ответы";
      closeAll.addEventListener("click", () => questions.forEach((d) => (d.open = false)));

      controls.appendChild(openAll);
      controls.appendChild(closeAll);
      questions[0].insertAdjacentElement("beforebegin", controls);
    }

    // 4. Живой фильтр глоссария без div-обёрток
    const filterInput = document.getElementById("glossary-filter");
    const counter = document.getElementById("glossary-counter");
    if (filterInput && !filterInput.dataset.bound) {
      filterInput.dataset.bound = "1";
      const headings = Array.from(content.querySelectorAll("h2"));
      const allItems = Array.from(content.querySelectorAll("ul > li"));

      const update = () => {
        const q = filterInput.value.trim().toLowerCase();
        let shown = 0;
        headings.forEach((h2) => {
          const ul = h2.nextElementSibling;
          if (!ul || ul.tagName !== "UL") return;
          let grpShown = 0;
          Array.from(ul.children).forEach((li) => {
            const match = !q || li.textContent.toLowerCase().includes(q);
            li.style.display = match ? "" : "none";
            if (match) {
              grpShown++;
              shown++;
            }
          });
          h2.style.display = grpShown > 0 ? "" : "none";
          ul.style.display = grpShown > 0 ? "" : "none";
        });
        if (counter) {
          counter.textContent = `Показано терминов: ${shown} из ${allItems.length}`;
        }
      };
      filterInput.addEventListener("input", update);
      update();
    }

    // 5. Экзаменационный тренажёр
    const trainerRoot = document.getElementById("quiz-trainer");
    const dataScript = document.getElementById("quiz-data");
    if (trainerRoot && dataScript && !trainerRoot.dataset.bound) {
      trainerRoot.dataset.bound = "1";
      const allQuestions = JSON.parse(dataScript.textContent);
      const select = document.getElementById("trainer-course");
      const nextBtn = document.getElementById("trainer-next");
      const toggleBtn = document.getElementById("trainer-toggle");
      const metaEl = document.getElementById("trainer-meta");
      const qEl = document.getElementById("trainer-question");
      const aEl = document.getElementById("trainer-answer");
      const countEl = document.getElementById("trainer-count");

      const courses = Array.from(new Set(allQuestions.map((x) => x.course)));
      courses.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = c;
        select.appendChild(opt);
      });

      let pool = allQuestions;
      let current = null;

      function pickQuestion() {
        const val = select.value;
        pool = val === "__ALL__" ? allQuestions : allQuestions.filter((x) => x.course === val);
        countEl.textContent = `В выборке вопросов: ${pool.length}`;
        if (!pool.length) return;
        let next = pool[Math.floor(Math.random() * pool.length)];
        if (pool.length > 1 && current && next.q === current.q) {
          next = pool[(pool.indexOf(next) + 1) % pool.length];
        }
        current = next;
        metaEl.innerHTML = `${current.course} → <a href="../${current.link}">${current.lecture}</a>`;
        qEl.innerHTML = current.q;
        aEl.innerHTML = current.a;
        aEl.style.display = "none";
        toggleBtn.textContent = "Показать ответ";
      }

      toggleBtn.addEventListener("click", () => {
        const hidden = aEl.style.display === "none";
        aEl.style.display = hidden ? "block" : "none";
        toggleBtn.textContent = hidden ? "Скрыть ответ" : "Показать ответ";
      });

      nextBtn.addEventListener("click", pickQuestion);
      select.addEventListener("change", pickQuestion);
      pickQuestion();
    }
  }

  if (typeof document$ !== "undefined") {
    document$.subscribe(initAll);
  } else {
    document.addEventListener("DOMContentLoaded", initAll);
  }
})();
