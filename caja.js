const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbw0U-Vg8JfuaI68a125Zop3eieiu_iUiJUSX7bqQKwbw9D9xEcMrrya3JqjpuSwaMat/exec";
const CAJA_CACHE_KEY = "bricks_caja_snapshot_v1";

const FALLBACK_PRODUCTS = [
  { id: "box6", nombre: "BRICK’S BITE PACK (20 pzas)", categoria: "boxes", precio: 60, stock: 10, unidad: "cajas" },
  { id: "masa_b2b", nombre: "Masa Cruda Chocolate Chip (1 kg)", categoria: "b2b", precio: 415, stock: 10, unidad: "kg" },
  { id: "BMB", nombre: "BRICK’S MEGA BITE (~53 pzas)", categoria: "boxes", precio: 199, stock: 2, unidad: "cajas" }
];

let state = {
  productos: [...FALLBACK_PRODUCTS],
  ticket: [],
  turnoActivo: null,
  ventas: [],
  movimientos: []
};

const $ = (id) => document.getElementById(id);
const money = (n) => `$${Number(n || 0).toFixed(0)} MXN`;

function showToast(msg) {
  const t = $("posToast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}

function loadCachedCajaSnapshot() {
  try {
    const raw = localStorage.getItem(CAJA_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.data ? parsed : null;
  } catch (_) {
    return null;
  }
}

function saveCachedCajaSnapshot(data) {
  try {
    localStorage.setItem(CAJA_CACHE_KEY, JSON.stringify({
      savedAt: new Date().toISOString(),
      data
    }));
  } catch (_) {}
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    const panel = $(`tab-${btn.dataset.tab}`);
    if (panel) panel.classList.add("active");
  });
});

window.syncFromSheets = async function syncFromSheets() {
  if (!APPS_SCRIPT_URL.startsWith("http")) {
    $("syncStatus").textContent = "Modo local (configura APPS_SCRIPT_URL)";
    renderAll();
    return;
  }

  $("syncStatus").textContent = "Sincronizando...";
  try {
    const res = await fetch(`${APPS_SCRIPT_URL}?action=sync`, { cache: "no-store" });
    const data = await res.json();
    if (data && data.ok) {
      if (data.productos && data.productos.length) state.productos = data.productos;
      state.turnoActivo = data.turnoActivo || null;
      state.ventas = data.ventas || [];
      state.movimientos = data.movimientos || [];
      saveCachedCajaSnapshot({
        productos: state.productos,
        turnoActivo: state.turnoActivo,
        ventas: state.ventas,
        movimientos: state.movimientos
      });
      $("syncStatus").textContent = `Conectado · ${new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`;
    } else {
      $("syncStatus").textContent = (data && data.error) || "Error al sincronizar";
    }
  } catch (err) {
    console.error("Error GET Apps Script:", err);
    const snap = loadCachedCajaSnapshot();
    if (snap && snap.data) {
      state.productos = snap.data.productos || state.productos;
      state.turnoActivo = snap.data.turnoActivo ?? state.turnoActivo;
      state.ventas = snap.data.ventas || state.ventas;
      state.movimientos = snap.data.movimientos || state.movimientos;
      const hora = new Date(snap.savedAt).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
      $("syncStatus").textContent = `Respaldo local · ${hora}`;
    } else {
      $("syncStatus").textContent = "Sin conexión (usando caché local)";
    }
  }
  renderAll();
};

async function postToSheets(payload) {
  if (!APPS_SCRIPT_URL.startsWith("http")) {
    showToast("Configura tu URL de Google Apps Script primero.");
    return { ok: false };
  }
  try {
    const res = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch (_) {
      return { ok: true, raw: text };
    }
  } catch (err) {
    console.error("Error POST Apps Script:", err);
    showToast("Error de conexión con Google Sheets. Revisa permisos del Script.");
    return { ok: false, error: String(err) };
  }
}

function renderProducts() {
  const container = $("posProducts");
  container.innerHTML = state.productos.map((p) => {
    const stock = Number(p.stock || 0);
    const lowClass = stock <= 5 ? "low" : "";
    const outClass = stock <= 0 ? "out" : "";
    return `
      <button class="pos-item-card ${outClass}" data-id="${p.id}">
        <div>
          <h3>${p.nombre}</h3>
        </div>
        <div class="pos-item-meta">
          <strong>${money(p.precio)}</strong>
          <span class="stock-tag ${lowClass}">Stock: ${stock} ${p.unidad || ""}</span>
        </div>
      </button>
    `;
  }).join("");

  container.querySelectorAll(".pos-item-card").forEach((card) => {
    card.addEventListener("click", () => addToTicket(card.dataset.id));
  });
}

function addToTicket(id) {
  const prod = state.productos.find((p) => String(p.id) === String(id));
  if (!prod) return;
  const existing = state.ticket.find((t) => String(t.id) === String(id));
  if (existing) {
    if (existing.qty >= Number(prod.stock)) {
      showToast("Stock insuficiente en inventario.");
      return;
    }
    existing.qty += 1;
  } else {
    state.ticket.push({ id: prod.id, nombre: prod.nombre, precio: Number(prod.precio), qty: 1 });
  }
  renderTicket();
}

function renderTicket() {
  const box = $("ticketItems");
  if (!state.ticket.length) {
    box.innerHTML = `<p class="empty-msg">Toca un producto para agregarlo al ticket.</p>`;
    $("ticketTotal").textContent = "$0 MXN";
    updateChange();
    return;
  }

  let total = 0;
  box.innerHTML = state.ticket.map((item, idx) => {
    const sub = item.precio * item.qty;
    total += sub;
    return `
      <div class="ticket-row">
        <div>
          <strong>${item.nombre}</strong><br>
          <small>${money(item.precio)} c/u</small>
        </div>
        <div class="qty-ctrl">
          <button data-idx="${idx}" data-op="-">-</button>
          <span>${item.qty}</span>
          <button data-idx="${idx}" data-op="+">+</button>
        </div>
        <strong>${money(sub)}</strong>
      </div>
    `;
  }).join("");

  box.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.idx);
      if (btn.dataset.op === "+") state.ticket[idx].qty += 1;
      else state.ticket[idx].qty -= 1;
      if (state.ticket[idx].qty <= 0) state.ticket.splice(idx, 1);
      renderTicket();
    });
  });

  $("ticketTotal").textContent = money(total);
  updateChange();
}

function updateChange() {
  const total = state.ticket.reduce((acc, i) => acc + i.precio * i.qty, 0);
  const received = Number($("cashReceived").value || 0);
  const change = Math.max(0, received - total);
  $("cashChange").textContent = money(change);
}

$("paymentMethod").addEventListener("change", (e) => {
  $("cashReceivedGroup").style.display = e.target.value === "EFECTIVO" ? "block" : "none";
});
$("cashReceived").addEventListener("input", updateChange);
$("clearTicket").addEventListener("click", () => {
  state.ticket = [];
  renderTicket();
});

$("btnCheckoutPOS").addEventListener("click", async () => {
  if (!state.ticket.length) return showToast("Agrega al menos un producto.");
  if (!state.turnoActivo) return showToast("Abre un turno en la pestaña 'Corte y Movimientos' primero.");

  const total = state.ticket.reduce((acc, i) => acc + i.precio * i.qty, 0);
  const resumen = state.ticket.map((i) => `${i.qty}x ${i.nombre}`).join(", ");

  const btn = $("btnCheckoutPOS");
  const prevText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "COBRANDO...";

  const res = await postToSheets({
    action: "registrar_venta",
    id_turno: state.turnoActivo.id_turno,
    origen: $("saleOrigin").value,
    cliente: $("saleClient").value.trim() || "Mostrador",
    items: state.ticket,
    resumen,
    total,
    metodo_pago: $("paymentMethod").value
  });

  btn.disabled = false;
  btn.textContent = prevText;

  if (res.ok) {
    showToast(`Venta cobrada (${res.id_venta || "OK"}) · Stock actualizado`);
    state.ticket = [];
    $("saleClient").value = "";
    $("cashReceived").value = "";
    await window.syncFromSheets();
  } else if (res.error) {
    showToast(`Error al cobrar: ${res.error}`);
  }
});

function renderPendingOrders() {
  const pendientes = state.ventas.filter((v) => v.estado === "PENDIENTE");
  $("pendingCount").textContent = pendientes.length;

  const list = $("ordersList");
  if (!pendientes.length) {
    list.innerHTML = `<p class="empty-msg">No hay pedidos pendientes de cobro.</p>`;
    return;
  }

  list.innerHTML = pendientes.map((v) => `
    <div class="order-card">
      <div class="order-card-head">
        <strong>${v.id_venta} · ${v.cliente}</strong>
        <span class="badge badge-open">${money(v.total)}</span>
      </div>
      <p>${v.resumen}</p>
      <div class="order-card-actions">
        <select id="pay-${v.id_venta}">
          <option value="EFECTIVO">Efectivo</option>
          <option value="TRANSFERENCIA">Transferencia</option>
          <option value="TARJETA">Tarjeta</option>
        </select>
        <button class="btn btn-yellow" data-collect="${v.id_venta}">COBRAR ✓</button>
      </div>
    </div>
  `).join("");

  list.querySelectorAll("[data-collect]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!state.turnoActivo) return showToast("Abre un turno de caja primero.");
      const idVenta = btn.dataset.collect;
      const order = pendientes.find((o) => o.id_venta === idVenta);
      let items = [];
      try { items = JSON.parse(order.items_json || "[]"); } catch (_) {}

      btn.disabled = true;
      const res = await postToSheets({
        action: "cobrar_pendiente",
        id_venta: idVenta,
        id_turno: state.turnoActivo.id_turno,
        metodo_pago: $(`pay-${idVenta}`).value,
        items
      });
      btn.disabled = false;

      if (res.ok) {
        showToast("Pedido cobrado e inventario descontado.");
        await window.syncFromSheets();
      } else if (res.error) {
        showToast(`Error al cobrar pedido: ${res.error}`);
      }
    });
  });
}

function renderTurno() {
  const badge = $("turnoBadge");
  if (!state.turnoActivo) {
    badge.textContent = "TURNO CERRADO";
    badge.className = "badge badge-closed";
    $("turnoOpenForm").style.display = "block";
    $("turnoCloseForm").style.display = "none";
    $("movList").innerHTML = "";
    return;
  }

  badge.textContent = `TURNO ABIERTO (${state.turnoActivo.id_turno})`;
  badge.className = "badge badge-open";
  $("turnoOpenForm").style.display = "none";
  $("turnoCloseForm").style.display = "block";

  const ventasTurno = state.ventas.filter(
    (v) => v.id_turno === state.turnoActivo.id_turno && v.estado === "COBRADO"
  );
  const vEf = ventasTurno.filter((v) => v.metodo_pago === "EFECTIVO").reduce((a, b) => a + Number(b.total || 0), 0);
  const vDig = ventasTurno.filter((v) => v.metodo_pago !== "EFECTIVO").reduce((a, b) => a + Number(b.total || 0), 0);
  const ent = state.movimientos.filter((m) => m.tipo === "ENTRADA").reduce((a, b) => a + Number(b.monto || 0), 0);
  const sal = state.movimientos.filter((m) => m.tipo === "SALIDA").reduce((a, b) => a + Number(b.monto || 0), 0);
  const esperado = Number(state.turnoActivo.fondo_inicial || 0) + vEf + ent - sal;

  $("turnoKpis").innerHTML = `
    <div class="kpi"><small>FONDO INICIAL</small><strong>${money(state.turnoActivo.fondo_inicial)}</strong></div>
    <div class="kpi"><small>VENTAS EFECTIVO</small><strong>${money(vEf)}</strong></div>
    <div class="kpi"><small>TRANSF. / TARJETA</small><strong>${money(vDig)}</strong></div>
    <div class="kpi"><small>EFECTIVO ESPERADO</small><strong>${money(esperado)}</strong></div>
  `;

  $("movList").innerHTML = state.movimientos.map((m) => `
    <div class="mov-item">
      <span><strong>${m.tipo}:</strong> ${m.concepto}</span>
      <strong>${m.tipo === "SALIDA" ? "-" : "+"}${money(m.monto)}</strong>
    </div>
  `).join("") || `<p class="empty-msg">Sin movimientos extra en este turno.</p>`;
}

$("btnOpenTurno").addEventListener("click", async () => {
  const btn = $("btnOpenTurno");
  const prevText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "ABRIENDO TURNO...";

  const res = await postToSheets({
    action: "abrir_turno",
    cajero: $("cashierName").value.trim() || "Caja Principal",
    fondo_inicial: Number($("openingFund").value || 0)
  });

  btn.disabled = false;
  btn.textContent = prevText;

  if (res.ok) {
    showToast("Turno abierto correctamente.");
    await window.syncFromSheets();
  } else if (res.error) {
    showToast(`No se pudo abrir: ${res.error}`);
  }
});

$("btnAddMov").addEventListener("click", async () => {
  if (!state.turnoActivo) return showToast("Abre un turno primero.");
  const concepto = $("movConcept").value.trim();
  const monto = Number($("movAmount").value || 0);
  if (!concepto || monto <= 0) return showToast("Completa concepto y monto.");

  const res = await postToSheets({
    action: "movimiento_efectivo",
    id_turno: state.turnoActivo.id_turno,
    tipo: $("movType").value,
    concepto,
    monto
  });
  if (res.ok) {
    $("movConcept").value = "";
    $("movAmount").value = "";
    showToast("Movimiento guardado.");
    await window.syncFromSheets();
  } else if (res.error) {
    showToast(`Error al guardar: ${res.error}`);
  }
});

$("btnCloseTurno").addEventListener("click", async () => {
  if (!state.turnoActivo) return;
  const contado = Number($("countedCash").value);
  if (Number.isNaN(contado) || $("countedCash").value === "") {
    return showToast("Ingresa el efectivo físico contado en caja.");
  }

  const res = await postToSheets({
    action: "cerrar_turno",
    id_turno: state.turnoActivo.id_turno,
    efectivo_contado: contado
  });

  if (res.ok) {
    const r = res.resumen;
    alert(
      `CORTE DE CAJA CERRADO\n\n` +
      `Fondo inicial: ${money(r.fondo)}\n` +
      `Ventas efectivo: ${money(r.vEfectivo)}\n` +
      `Transferencia: ${money(r.vTransf)} | Tarjeta: ${money(r.vTarjeta)}\n` +
      `Entradas: ${money(r.entradas)} | Salidas: ${money(r.salidas)}\n` +
      `Efectivo esperado: ${money(r.esperado)}\n` +
      `Efectivo contado: ${money(r.contado)}\n` +
      `Diferencia: ${money(r.diferencia)}`
    );
    $("countedCash").value = "";
    await window.syncFromSheets();
  } else if (res.error) {
    showToast(`Error al cerrar turno: ${res.error}`);
  }
});

$("btnSync").addEventListener("click", window.syncFromSheets);

function renderAll() {
  renderProducts();
  renderTicket();
  renderPendingOrders();
  renderTurno();
}

function openManualOrderModal() {
  const sel = $("manProdSelect");
  sel.innerHTML = state.productos
    .map((p) => `<option value="${p.id}">${p.nombre} — ${money(p.precio)}</option>`)
    .join("");
  $("manCliente").value = "";
  $("manCant").value = "1";
  $("manTotalOverride").value = "";
  $("manualOrderModal").style.display = "grid";
}

function closeManualOrderModal() {
  $("manualOrderModal").style.display = "none";
}

$("btnNewManualOrder").addEventListener("click", openManualOrderModal);
$("btnCancelManualOrder").addEventListener("click", closeManualOrderModal);

$("manualOrderModal").addEventListener("click", (e) => {
  if (e.target === $("manualOrderModal")) closeManualOrderModal();
});

$("btnSaveManualOrder").addEventListener("click", async () => {
  const prodId = $("manProdSelect").value;
  const qty = Math.max(1, Number($("manCant").value || 1));
  const prod = state.productos.find((p) => String(p.id) === String(prodId));
  if (!prod) return showToast("Selecciona un producto válido.");

  const customTotal = Number($("manTotalOverride").value || 0);
  const total = customTotal > 0 ? customTotal : Number(prod.precio || 0) * qty;
  const cliente = $("manCliente").value.trim() || "Pedido Manual WA";

  const btn = $("btnSaveManualOrder");
  const prevText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "GUARDANDO...";

  const res = await postToSheets({
    action: "registrar_pedido_web",
    cliente,
    items: [{
      id: prod.id,
      nombre: prod.nombre,
      precio: Number(prod.precio || 0),
      qty
    }],
    resumen: `${qty}x ${prod.nombre}`,
    total
  });

  btn.disabled = false;
  btn.textContent = prevText;

  if (res.ok) {
    closeManualOrderModal();
    showToast("Pedido manual agregado a pendientes.");
    await window.syncFromSheets();
  } else if (res.error) {
    showToast(`No se pudo guardar: ${res.error}`);
  }
});

window.syncFromSheets();
