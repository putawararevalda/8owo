const form = document.getElementById("solve-form");
const dateFields = document.getElementById("date-fields");
const dateToggles = document.getElementById("date-toggles");
const dayInput = document.getElementById("day-input");
const monthInput = document.getElementById("month-input");
const yearInput = document.getElementById("year-input");
const leadingZeroToggle = document.getElementById("leading-zero-toggle");
const shortYearToggle = document.getElementById("short-year-toggle");
const integerInput = document.getElementById("integer-input");
const statusEl = document.getElementById("status");
const resultsEl = document.getElementById("results");
const modeButtons = document.querySelectorAll(".mode-btn");

let mode = "date";

const today = new Date();
dayInput.value = today.getDate();
monthInput.value = today.getMonth() + 1;
yearInput.value = today.getFullYear();

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    mode = btn.dataset.mode;
    modeButtons.forEach((b) => b.classList.toggle("active", b === btn));
    dateFields.hidden = mode !== "date";
    dateToggles.hidden = mode !== "date";
    integerInput.hidden = mode !== "integer";
  });
});

function buildDateDigits() {
  const day = parseInt(dayInput.value, 10);
  const month = parseInt(monthInput.value, 10);
  const year = parseInt(yearInput.value, 10);

  if (Number.isNaN(day) || Number.isNaN(month) || Number.isNaN(year)) {
    return null;
  }

  let dayStr = String(day);
  let monthStr = String(month);
  if (leadingZeroToggle.checked) {
    dayStr = dayStr.padStart(2, "0");
    monthStr = monthStr.padStart(2, "0");
  }

  let yearStr = String(year);
  yearStr = shortYearToggle.checked ? yearStr.slice(-2) : yearStr.padStart(4, "0");

  return `${dayStr}${monthStr}${yearStr}`;
}

const clickSound = new Audio("click.mp3");
function playClickSound() {
  clickSound.currentTime = 0;
  clickSound.play().catch(() => {});
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  playClickSound();

  const rawInput = mode === "date" ? buildDateDigits() : integerInput.value;

  if (!rawInput) {
    statusEl.textContent = "Mohon masukkan nilai.";
    return;
  }

  statusEl.textContent = "Menghitung...";
  resultsEl.innerHTML = "";

  try {
    const res = await fetch("/api/solve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: rawInput }),
    });

    if (!res.ok) {
      const err = await res.json();
      statusEl.textContent = err.detail || "Terjadi kesalahan.";
      return;
    }

    const data = await res.json();
    statusEl.textContent = data.count
      ? `Ditemukan ${data.count} cara untuk membuat ${data.target}:`
      : `Tidak ditemukan cara untuk membuat ${data.target} dari angka tersebut.`;

    for (const expr of data.expressions) {
      const li = document.createElement("li");
      li.textContent = `${expr} = ${data.target}`;
      resultsEl.appendChild(li);
    }
  } catch (err) {
    statusEl.textContent = "Kesalahan jaringan — apakah server berjalan?";
  }
});
