(() => {
  const STORAGE_KEY_LOCKED = "bricks_screen_locked";
  const STORAGE_KEY_PIN_HASH = "bricks_pos_pin_hash";
  const DEFAULT_PIN = "1234"; // Cámbialo o sincronízalo desde tu módulo de caja
  const IDLE_MINUTES = 5;
  const MAX_ATTEMPTS = 5;
  const COOLDOWN_MS = 30000;

  let currentPin = "";
  let failedAttempts = 0;
  let cooldownUntil = 0;
  let idleTimer = null;

  async function sha256(text) {
    if (!window.crypto || !crypto.subtle) return String(text);
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async function ensurePinHash() {
    if (!localStorage.getItem(STORAGE_KEY_PIN_HASH)) {
      localStorage.setItem(STORAGE_KEY_PIN_HASH, await sha256(DEFAULT_PIN));
    }
  }

  function buildOverlay() {
    if (document.getElementById("bricksLockOverlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "bricksLockOverlay";
    overlay.className = "bricks-lock-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "bricksLockTitle");

    overlay.innerHTML = `
      <div class="bricks-lock-card">
        <p class="bricks-lock-eyebrow">BRICK’S BAKED BITES · CONTROL DE ACCESO</p>
        <h2 id="bricksLockTitle">PANTALLA BLOQUEADA</h2>
        <p class="bricks-lock-sub">Ingresa el PIN del turno para continuar.</p>
        <div id="bricksLockDisplay" class="bricks-lock-display" aria-live="polite">••••</div>
        <div class="bricks-lock-keypad">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9]
            .map((n) => `<button type="button" class="bricks-lock-key" data-digit="${n}">${n}</button>`)
            .join("")}
          <button type="button" class="bricks-lock-key bricks-lock-key--action" data-action="clear">LIMPIAR</button>
          <button type="button" class="bricks-lock-key" data-digit="0">0</button>
          <button type="button" class="bricks-lock-key bricks-lock-key--action" data-action="back">⌫</button>
        </div>
        <button type="button" id="bricksLockSubmit" class="bricks-lock-submit">DESBLOQUEAR</button>
        <p id="bricksLockError" class="bricks-lock-error" role="alert"></p>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelectorAll("[data-digit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (currentPin.length >= 6) return;
        currentPin += btn.dataset.digit;
        updateDisplay("");
      });
    });

    overlay.querySelector('[data-action="clear"]').addEventListener("click", () => {
      currentPin = "";
      updateDisplay("");
    });

    overlay.querySelector('[data-action="back"]').addEventListener("click", () => {
      currentPin = currentPin.slice(0, -1);
      updateDisplay("");
    });

    document.getElementById("bricksLockSubmit").addEventListener("click", attemptUnlock);
  }

  function updateDisplay(errorMsg = "") {
    const display = document.getElementById("bricksLockDisplay");
    const err = document.getElementById("bricksLockError");
    if (display) display.textContent = currentPin ? "•".repeat(currentPin.length) : "••••";
    if (err) err.textContent = errorMsg;
  }

  function setLockedUI(locked) {
    const overlay = document.getElementById("bricksLockOverlay");
    if (!overlay) return;
    overlay.classList.toggle("is-locked", Boolean(locked));
    if (locked) {
      currentPin = "";
      updateDisplay("");
    }
  }

  function lock(persist = true) {
    if (persist) localStorage.setItem(STORAGE_KEY_LOCKED, "1");
    setLockedUI(true);
  }

  async function attemptUnlock() {
    const now = Date.now();
    if (now < cooldownUntil) {
      const seg = Math.ceil((cooldownUntil - now) / 1000);
      updateDisplay(`Demasiados intentos. Espera ${seg}s.`);
      return;
    }

    await ensurePinHash();
    const expectedHash = localStorage.getItem(STORAGE_KEY_PIN_HASH);
    const enteredHash = await sha256(currentPin);

    if (enteredHash === expectedHash) {
      failedAttempts = 0;
      currentPin = "";
      localStorage.setItem(STORAGE_KEY_LOCKED, "0");
      setLockedUI(false);
      resetIdleTimer();
    } else {
      failedAttempts += 1;
      currentPin = "";
      if (failedAttempts >= MAX_ATTEMPTS) {
        cooldownUntil = Date.now() + COOLDOWN_MS;
        failedAttempts = 0;
        updateDisplay("PIN bloqueado temporalmente (30s).");
      } else {
        updateDisplay(`PIN incorrecto (${failedAttempts}/${MAX_ATTEMPTS}).`);
      }
    }
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => lock(true), IDLE_MINUTES * 60 * 1000);
  }

  window.BricksLockScreen = {
    lock: () => lock(true),
    isLocked: () => localStorage.getItem(STORAGE_KEY_LOCKED) === "1",
    setPin: async (newPin) => {
      localStorage.setItem(STORAGE_KEY_PIN_HASH, await sha256(String(newPin)));
    }
  };

  window.addEventListener("DOMContentLoaded", async () => {
    buildOverlay();
    await ensurePinHash();
    setLockedUI(localStorage.getItem(STORAGE_KEY_LOCKED) === "1");
    resetIdleTimer();

    ["pointerdown", "keydown", "touchstart", "scroll"].forEach((evt) => {
      window.addEventListener(evt, resetIdleTimer, { passive: true });
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) lock(true);
    });

    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY_LOCKED) {
        setLockedUI(e.newValue === "1");
      }
    });
  });
})();
