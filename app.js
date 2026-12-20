const WHATSAPP_NUMBER = "5216391342577";
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbw0U-Vg8JfuaI68a125Zop3eieiu_iUiJUSX7bqQKwbw9D9xEcMrrya3JqjpuSwaMat/exec";

const PRODUCTS = {
  chip: { name: "Brick´s Mega Bite", price: 199 },
  double: { name: "Double Chocolate", price: 40 },
  caramel: { name: "Chunky Caramel", price: 45 },
  box6: { name: "Brick’s Bite Pack", price: 60 }
};

const cart = {};
let checkoutSending = false;
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const money = (n) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const overlay = $("#cartOverlay"), items = $("#cartItems"), total = $("#cartTotal"), count = $("#cartCount");

function showToast(message) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = message;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2100);
}

function cartCount() {
  return Object.values(cart).reduce((a, b) => a + b, 0);
}

function renderCart() {
  count.textContent = cartCount();
  const entries = Object.entries(cart).filter(([, q]) => q > 0);
  if (!entries.length) {
    items.innerHTML = '<p class="empty-cart">Tu caja está esperando algo delicioso.</p>';
    total.textContent = money(0);
    return;
  }
  items.innerHTML = entries.map(([id, q]) => {
    const p = PRODUCTS[id];
    return `<div class="cart-line"><div><strong>${p.name}</strong><small>${money(p.price)} c/u · ${money(p.price * q)}</small></div><div class="quantity"><button data-change="-1" data-id="${id}" aria-label="Quitar uno">−</button><span>${q}</span><button data-change="1" data-id="${id}" aria-label="Agregar uno">+</button></div></div>`;
  }).join("");
  const sum = entries.reduce((s, [id, q]) => s + PRODUCTS[id].price * q, 0);
  total.textContent = money(sum);
}

function openCart() {
  overlay.classList.add("open");
  overlay.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeCart() {
  overlay.classList.remove("open");
  overlay.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

$$(".add-btn").forEach((btn) => btn.addEventListener("click", () => {
  const id = btn.dataset.id;
  if (!PRODUCTS[id]) return;
  cart[id] = (cart[id] || 0) + 1;
  renderCart();
  showToast(`${PRODUCTS[id].name} agregado a tu caja`);
}));

$("#openCart").addEventListener("click", openCart);
$("#closeCart").addEventListener("click", closeCart);
overlay.addEventListener("click", (e) => { if (e.target === overlay) closeCart(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCart(); });

items.addEventListener("click", (e) => {
  const b = e.target.closest("[data-change]");
  if (!b) return;
  const id = b.dataset.id;
  cart[id] = (cart[id] || 0) + Number(b.dataset.change);
  if (cart[id] <= 0) delete cart[id];
  renderCart();
});

$("#checkout").addEventListener("click", () => {
  if (checkoutSending) return;
  const entries = Object.entries(cart).filter(([, q]) => q > 0);
  if (!entries.length) {
    showToast("Agrega al menos un producto a tu caja");
    return;
  }

  checkoutSending = true;
  setTimeout(() => { checkoutSending = false; }, 1800);

  const lines = entries.map(([id, q]) => `• ${PRODUCTS[id].name} x${q} — ${money(PRODUCTS[id].price * q)}`);
  const sum = entries.reduce((s, [id, q]) => s + PRODUCTS[id].price * q, 0);
  const notes = ($("#orderNotes")?.value || "").trim();

  if (APPS_SCRIPT_URL.startsWith("http")) {
    const payload = {
      action: "registrar_pedido_web",
      cliente: notes ? `Web (${notes})` : "Cliente Web",
      items: entries.map(([id, q]) => ({
        id,
        nombre: PRODUCTS[id].name,
        precio: PRODUCTS[id].price,
        qty: q
      })),
      resumen: entries.map(([id, q]) => `${q}x ${PRODUCTS[id].name}`).join(", "),
      total: sum
    };

    try {
      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
    } catch (_) {}
  }

  const message = `¡Hola, BRICK’S BAKED BITES! Quiero hacer este pedido:\n\n${lines.join("\n")}\n\nSubtotal estimado: ${money(sum)}${notes ? `\n\nNotas: ${notes}` : ""}\n\n¿Me confirman disponibilidad, total final y opciones de entrega/pago?`;
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
});

$$(".filter").forEach((btn) => btn.addEventListener("click", () => {
  $$(".filter").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  const f = btn.dataset.filter;
  $$(".product-card").forEach((card) => {
    card.hidden = !(f === "all" || card.dataset.category === f);
  });
}));

const toggle = $(".menu-toggle"), nav = $(".nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  $$(".nav a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("open")));
}
if ($("#year")) $("#year").textContent = String(new Date().getFullYear());
renderCart();
