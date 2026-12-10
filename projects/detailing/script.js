(() => {
  "use strict";

  const header = document.getElementById("site-header");
  const menuBtn = document.getElementById("menu-btn");
  const mobileMenu = document.getElementById("mobile-menu");

  window.addEventListener(
    "scroll",
    () => {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 10);
    },
    { passive: true }
  );

  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener("click", () => {
      const open = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", String(!open));
      mobileMenu.hidden = open;
    });
    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        menuBtn.setAttribute("aria-expanded", "false");
        mobileMenu.hidden = true;
      });
    });
  }

  const classPills = [...document.querySelectorAll(".class-pill")];
  const serviceInputs = [...document.querySelectorAll(".service-check input")];
  const totalEl = document.getElementById("calc-total");
  const classDisplayEl = document.getElementById("calc-class-display");
  const daysEl = document.getElementById("calc-days");
  const listEl = document.getElementById("calc-list");
  const bonusEl = document.getElementById("calc-bonus");
  const applyCalcBtn = document.getElementById("apply-calc");
  const planField = document.getElementById("client-plan");
  const bookingSection = document.getElementById("booking");

  let multiplier = 1;
  let currentClassName = "Седан / хэтчбек";

  function formatRub(amount) {
    return `${Math.round(amount / 500) * 500}`.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }

  function formatDays(days) {
    if (days <= 0) return "—";
    if (days === 1) return "1 день";
    if (days <= 4) return `${days}–${days + 1} дня`;
    return `${days}–${days + 1} дней`;
  }

  function recalc() {
    let total = 0;
    let totalDays = 0;
    const picked = [];

    serviceInputs.forEach((input) => {
      const base = Number(input.dataset.price || 0);
      const scaled = Math.round((base * multiplier) / 500) * 500;
      const priceSpan = input.closest(".service-check")?.querySelector(".check-price");
      if (priceSpan) priceSpan.textContent = formatRub(scaled);

      if (input.checked) {
        total += scaled;
        totalDays += Number(input.dataset.days || 1);
        picked.push({ name: input.value, price: scaled });
      }
    });

    if (totalEl) totalEl.textContent = total > 0 ? formatRub(total) : "0 ₽";
    if (classDisplayEl) classDisplayEl.textContent = currentClassName;
    if (daysEl) daysEl.textContent = formatDays(Math.min(totalDays, 7));

    if (listEl) {
      listEl.innerHTML = "";
      if (!picked.length) {
        const empty = document.createElement("li");
        empty.textContent = "Выберите хотя бы одну услугу слева";
        listEl.appendChild(empty);
      } else {
        picked.forEach((item) => {
          const li = document.createElement("li");
          li.innerHTML = `<span>${item.name}</span><span>${formatRub(item.price)}</span>`;
          listEl.appendChild(li);
        });
      }
    }

    if (bonusEl) {
      bonusEl.hidden = total < 80000;
    }

    return { total, picked };
  }

  classPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      classPills.forEach((item) => {
        item.classList.remove("is-active");
        item.setAttribute("aria-pressed", "false");
      });
      pill.classList.add("is-active");
      pill.setAttribute("aria-pressed", "true");
      multiplier = Number(pill.dataset.multiplier || 1);
      currentClassName = pill.dataset.className || "Седан / хэтчбек";
      recalc();
    });
  });

  serviceInputs.forEach((input) => {
    input.addEventListener("change", recalc);
  });

  recalc();

  if (applyCalcBtn) {
    applyCalcBtn.addEventListener("click", () => {
      const { total, picked } = recalc();
      if (planField) {
        const names = picked.length ? picked.map((p) => p.name).join(", ") : "Нужна консультация по подбору услуг";
        planField.value = `${currentClassName}: ${names}. Расчёт: ${total > 0 ? formatRub(total) : "уточнить"}.`;
      }
      bookingSection?.scrollIntoView({ behavior: "smooth" });
      document.getElementById("client-name")?.focus();
    });
  }

  document.querySelectorAll(".package-pick").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (planField) planField.value = btn.dataset.package || "";
      bookingSection?.scrollIntoView({ behavior: "smooth" });
      document.getElementById("client-name")?.focus();
    });
  });

  const form = document.getElementById("booking-form");
  const statusEl = document.getElementById("form-status");

  if (form && statusEl) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = form.name.value.trim();
      const contact = form.contact.value.trim();

      if (!name || !contact) {
        statusEl.textContent = "Укажите имя и телефон или Telegram, чтобы мы могли связаться с вами.";
        return;
      }

      statusEl.textContent = `Спасибо, ${name}! Заявка принята — в рабочем проекте данные уходят напрямую в Telegram студии.`;
      form.reset();
    });
  }
})();
