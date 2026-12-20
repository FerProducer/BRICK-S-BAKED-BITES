(() => {
  const POS_PIN = "2806";
  const AUTH_KEY = "bricks_pos_auth";

  const PAGE_META = {
    inventario: {
      eyebrow: "SISTEMA DE INVENTARIO",
      title: 'INVENTARIO <em>BRICK’S.</em>',
      sub: "Ingresa el PIN operativo para abrir el inventario.",
      btn: "ENTRAR A INVENTARIO ↗"
    },
    clientes: {
      eyebrow: "SISTEMA DE CLIENTES",
      title: 'CLIENTES <em>BRICK’S.</em>',
      sub: "Ingresa el PIN operativo para abrir el módulo de clientes.",
      btn: "ENTRAR A CLIENTES ↗"
    },
    caja: {
      eyebrow: "SISTEMA DE PUNTO DE VENTA",
      title: 'CAJA <em>BRICK’S.</em>',
      sub: "Ingresa el PIN operativo para abrir el panel.",
      btn: "ENTRAR A CAJA ↗"
    }
  };

  function detectModule() {
    const attr = document.body.dataset.lockModule;
    if (attr && PAGE_META[attr]) return attr;
    const path = window.location.pathname.toLowerCase();
    if (path.includes("inventario")) return "inventario";
    if (path.includes("clientes")) return "clientes";
    return "caja";
  }

  function ensurePinGate() {
    let gate = document.getElementById("pinGate");
    if (gate) return gate;

    const meta = PAGE_META[detectModule()];
    gate = document.createElement("div");
    gate.className = "pin-gate";
    gate.id = "pinGate";
    gate.innerHTML = `
      <div class="pin-card">
        <img src="assets/logo-bricks.webp" alt="BRICK'S BAKED BITES">
        <p class="eyebrow">${meta.eyebrow}</p>
        <h1>${meta.title}</h1>
        <p class="pin-sub">${meta.sub}</p>
        <input type="password" id="pinInput" inputmode="numeric" maxlength="6" placeholder="••••">
        <button class="btn btn-dark full" id="pinSubmit">${meta.btn}</button>
        <small id="pinError" class="error-msg"></small>
        <a href="index.html" class="back-link">← Volver al menú público</a>
      </div>
    `;
    document.body.prepend(gate);
    return gate;
  }

  function setUnlocked(unlocked) {
    const gate = document.getElementById("pinGate");
    if (!gate) return;
    gate.classList.toggle("is-unlocked", unlocked);
    gate.style.display = unlocked ? "none" : "grid";
  }

  function triggerModuleSync() {
    if (typeof window.syncFromSheets === "function") {
      window.syncFromSheets();
    } else if (typeof window.syncInventory === "function") {
      window.syncInventory();
    }
  }

  window.BricksLockScreen = {
    lock() {
      sessionStorage.removeItem(AUTH_KEY);
      const input = document.getElementById("pinInput");
      const err = document.getElementById("pinError");
      if (input) input.value = "";
      if (err) err.textContent = "";
      setUnlocked(false);
    },
    isUnlocked() {
      return sessionStorage.getItem(AUTH_KEY) === "1";
    }
  };

  window.addEventListener("DOMContentLoaded", () => {
    ensurePinGate();

    const input = document.getElementById("pinInput");
    const submit = document.getElementById("pinSubmit");
    const error = document.getElementById("pinError");

    const validatePin = () => {
      if (!input) return;
      if (input.value.trim() === POS_PIN) {
        if (error) error.textContent = "";
        sessionStorage.setItem(AUTH_KEY, "1");
        setUnlocked(true);
        triggerModuleSync();
      } else if (error) {
        error.textContent = "PIN incorrecto.";
      }
    };

    if (submit) submit.addEventListener("click", validatePin);
    if (input) {
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") validatePin();
      });
    }

    if (sessionStorage.getItem(AUTH_KEY) === "1") {
      setUnlocked(true);
      triggerModuleSync();
    }
  });
})();
