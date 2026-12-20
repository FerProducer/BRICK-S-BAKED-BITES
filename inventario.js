const INV_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwWr9Sd6JgqsVoZ9FbnZwIw8crIsx6Cg_DbWvLGtMVMvKoISuksk0w5chFoAKDOvPKv/exec";
const INV_CACHE_KEY = "bricks_inv_snapshot_v1";

const FALLBACK_INV_PRODUCTOS = [
  { id_producto: "chip", nombre: "BRICK’S MEGA BITE (500 g)", tipo: "bote", precio_venta: 199, stock_actual: 0, unidad: "botes", stock_minimo: 2, activo: true },
  { id_producto: "double", nombre: "Double Chocolate", tipo: "pieza", precio_venta: 40, stock_actual: 0, unidad: "piezas", stock_minimo: 5, activo: true },
  { id_producto: "caramel", nombre: "Chunky Caramel", tipo: "pieza", precio_venta: 45, stock_actual: 0, unidad: "piezas", stock_minimo: 5, activo: true },
  { id_producto: "box6", nombre: "BRICK’S BITE PACK (~20 pzas)", tipo: "caja", precio_venta: 60, stock_actual: 0, unidad: "cajas", stock_minimo: 5, activo: true },
  { id_producto: "masa_b2b", nombre: "Masa Cruda Chocolate Chip (1 kg)", tipo: "masa_b2b", precio_venta: 415, stock_actual: 0, unidad: "kg", stock_minimo: 2, activo: true }
];

const FALLBACK_INV_INSUMOS = [
  { id_insumo: "mantequilla", nombre: "Mantequilla", categoria: "materia_prima", unidad_base: "g", stock_actual: 630, punto_reorden: 270, costo_unitario: 0.22 },
  { id_insumo: "azucar_morena", nombre: "Azúcar Morena", categoria: "materia_prima", unidad_base: "g", stock_actual: 2660, punto_reorden: 500, costo_unitario: 0.03 },
  { id_insumo: "azucar_mascabado", nombre: "Azúcar Mascabado", categoria: "materia_prima", unidad_base: "g", stock_actual: 1578, punto_reorden: 1000, costo_unitario: 0.04 },
  { id_insumo: "huevo", nombre: "Huevo", categoria: "materia_prima", unidad_base: "pieza", stock_actual: 121, punto_reorden: 30, costo_unitario: 1.5 },
  { id_insumo: "vainilla", nombre: "Vainilla", categoria: "materia_prima", unidad_base: "ml", stock_actual: 200.6, punto_reorden: 500, costo_unitario: 0.04 },
  { id_insumo: "bicarbonato", nombre: "Bicarbonato", categoria: "materia_prima", unidad_base: "g", stock_actual: 29, punto_reorden: 100, costo_unitario: 0.2 },
  { id_insumo: "harina", nombre: "Harina", categoria: "materia_prima", unidad_base: "g", stock_actual: 13880, punto_reorden: 2000, costo_unitario: 0.02 },
  { id_insumo: "chispas_chocolate", nombre: "Chispas de Chocolate", categoria: "materia_prima", unidad_base: "g", stock_actual: 500, punto_reorden: 350, costo_unitario: 0.21 },
  { id_insumo: "chocolate_hersheys", nombre: "Chocolate Hersheys Líquido", categoria: "materia_prima", unidad_base: "g", stock_actual: 0, punto_reorden: 500, costo_unitario: 0 },
  { id_insumo: "bisagra_9x9x6", nombre: "Bisagra 9x9x6 cm", categoria: "empaque", unidad_base: "pieza", stock_actual: 36, punto_reorden: 50, costo_unitario: 2.2 },
  { id_insumo: "etiqueta", nombre: "Etiqueta", categoria: "empaque", unidad_base: "pieza", stock_actual: 200, punto_reorden: 50, costo_unitario: 0.5 },
  { id_insumo: "toping", nombre: "Toping", categoria: "empaque", unidad_base: "pieza", stock_actual: 50, punto_reorden: 20, costo_unitario: 2.3 },
  { id_insumo: "tapa_toping", nombre: "Tapa Toping", categoria: "empaque", unidad_base: "pieza", stock_actual: 50, punto_reorden: 20, costo_unitario: 1.6 }
];

let invState = {
  insumos: [...FALLBACK_INV_INSUMOS],
  recetas: [],
  productos: [...FALLBACK_INV_PRODUCTOS],
  movimientos: []
};

const $inv = (id) => document.getElementById(id);

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toastInv(msg) {
  const el = $inv("invToast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function loadCachedInvSnapshot() {
  try {
    const raw = localStorage.getItem(INV_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.data ? parsed : null;
  } catch (_) {
    return null;
  }
}

function saveCachedInvSnapshot(data) {
  try {
    localStorage.setItem(INV_CACHE_KEY, JSON.stringify({
      savedAt: new Date().toISOString(),
      data
    }));
  } catch (_) {}
}

document.querySelectorAll(".inv-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".inv-tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".inv-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $inv(`panel-${btn.dataset.tab}`).classList.add("active");
  });
});

window.syncInventory = async function syncInventory() {
  if (!INV_SCRIPT_URL.startsWith("http")) {
    $inv("invSyncText").textContent = "Configura INV_SCRIPT_URL en inventario.js";
    renderInventoryUI();
    return;
  }
  $inv("invSyncText").textContent = "Sincronizando...";
  try {
    const res = await fetch(`${INV_SCRIPT_URL}?action=sync_inv`, { cache: "no-store" });
    const data = await res.json();
    if (data && data.ok) {
      invState.insumos = (data.insumos && data.insumos.length) ? data.insumos : [...FALLBACK_INV_INSUMOS];
      invState.recetas = data.recetas || [];
      invState.productos = (data.productos && data.productos.length) ? data.productos : [...FALLBACK_INV_PRODUCTOS];
      invState.movimientos = data.movimientos || [];
      saveCachedInvSnapshot(invState);
      $inv("invSyncText").textContent = `Actualizado · ${new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`;
    } else {
      $inv("invSyncText").textContent = (data && data.error) || "Error al sincronizar";
    }
  } catch (err) {
    console.error("Error GET Inventario:", err);
    const snap = loadCachedInvSnapshot();
    if (snap && snap.data) {
      invState = {
        insumos: snap.data.insumos || invState.insumos,
        recetas: snap.data.recetas || invState.recetas,
        productos: snap.data.productos || invState.productos,
        movimientos: snap.data.movimientos || invState.movimientos
      };
      const hora = new Date(snap.savedAt).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
      $inv("invSyncText").textContent = `Respaldo local · ${hora}`;
    } else {
      $inv("invSyncText").textContent = "Error de conexión (respaldo activo)";
    }
  }
  renderInventoryUI();
};

async function postInventory(payload) {
  if (!INV_SCRIPT_URL.startsWith("http")) {
    toastInv("Falta configurar INV_SCRIPT_URL");
    return { ok: false };
  }
  try {
    await fetch(INV_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload)
    });
    await new Promise((r) => setTimeout(r, 900));
    return { ok: true };
  } catch (err) {
    console.error("Error POST Inventario:", err);
    toastInv(`Error de conexión: ${err.message || err}`);
    return { ok: false, error: String(err) };
  }
}

async function runLockedButton(btn, busyText, fn) {
  if (!btn || btn.disabled) return;
  const prev = btn.textContent;
  btn.disabled = true;
  btn.textContent = busyText;
  try {
    return await fn();
  } finally {
    btn.disabled = false;
    btn.textContent = prev;
  }
}

function getStockAlertsSummary() {
  const lowIns = invState.insumos.filter((i) => Number(i.stock_actual || 0) <= Number(i.punto_reorden || 0));
  const lowProd = invState.productos.filter((p) => Number(p.stock_actual || 0) <= Number(p.stock_minimo || 0));
  const msgs = [];
  if (lowIns.length) msgs.push(`Insumos/empaques en reorden: ${lowIns.map((x) => `${x.nombre} (${x.stock_actual} ${x.unidad_base})`).join(", ")}`);
  if (lowProd.length) msgs.push(`Productos/masa en mínimo: ${lowProd.map((x) => `${x.nombre} (${x.stock_actual} ${x.unidad})`).join(", ")}`);
  return { lowIns, lowProd, msgs };
}

function renderAlerts() {
  const { msgs } = getStockAlertsSummary();
  const bar = $inv("alertsBar");
  if (!bar) return;

  if (!msgs.length) {
    bar.style.display = "none";
    return;
  }
  bar.style.display = "block";
  bar.textContent = `⚠ ALERTA DE STOCK: ${msgs.join(" · ")}`;
}

function renderSelectsAndPreview() {
  const prevProdSalida = $inv("prodSalida").value;
  const prevOutProd = $inv("outProdSelect").value;
  const prevIns = $inv("insSelect").value;

  const prodOpts = invState.productos
    .map((p) => `<option value="${escapeHtml(p.id_producto)}">${escapeHtml(p.nombre)} (${escapeHtml(p.stock_actual)} ${escapeHtml(p.unidad)})</option>`)
    .join("");
  $inv("prodSalida").innerHTML = prodOpts;
  $inv("outProdSelect").innerHTML = prodOpts;

  if (prevProdSalida && invState.productos.some((p) => String(p.id_producto) === prevProdSalida)) {
    $inv("prodSalida").value = prevProdSalida;
  }
  if (prevOutProd && invState.productos.some((p) => String(p.id_producto) === prevOutProd)) {
    $inv("outProdSelect").value = prevOutProd;
  }

  const insOpts = invState.insumos
    .map((i) => `<option value="${escapeHtml(i.id_insumo)}">${escapeHtml(i.nombre)} (${escapeHtml(i.stock_actual)} ${escapeHtml(i.unidad_base)})</option>`)
    .join("");
  $inv("insSelect").innerHTML = insOpts;
  if (prevIns && invState.insumos.some((i) => String(i.id_insumo) === prevIns)) {
    $inv("insSelect").value = prevIns;
  }

  renderRecipePreview();
}

function renderRecipePreview() {
  const prodId = $inv("prodSalida").value;
  const lotes = Number($inv("prodLotes").value || 1);
  const rows = invState.recetas.filter((r) => String(r.id_producto_salida) === String(prodId));

  if (!rows.length) {
    $inv("recipePreview").innerHTML = `<p class="muted">No hay ingredientes registrados en <strong>Recetas</strong> para este producto.</p>`;
    return;
  }

  $inv("recipePreview").innerHTML = rows.map((r) => {
    const ins = invState.insumos.find((i) => String(i.id_insumo) === String(r.id_insumo));
    const desc = Number(r.cant_por_lote || 0) * lotes;
    const unit = ins ? ins.unidad_base : "";
    const name = ins ? ins.nombre : r.id_insumo;
    return `<div class="recipe-row"><span>${escapeHtml(name)}</span><strong>-${escapeHtml(desc)} ${escapeHtml(unit)}</strong></div>`;
  }).join("");
}

function renderTables() {
  $inv("finishedStockList").innerHTML = `
    <table>
      <thead><tr><th>Producto / Masa</th><th>Tipo</th><th>Stock</th><th>Mínimo</th><th>Precio</th></tr></thead>
      <tbody>
        ${invState.productos.map((p) => {
          const low = Number(p.stock_actual || 0) <= Number(p.stock_minimo || 0);
          return `<tr class="${low ? "low-stock" : ""}">
            <td>${escapeHtml(p.nombre)}</td>
            <td>${escapeHtml(p.tipo)}</td>
            <td>${escapeHtml(p.stock_actual)} ${escapeHtml(p.unidad)}</td>
            <td>${escapeHtml(p.stock_minimo ?? 0)} ${escapeHtml(p.unidad)}</td>
            <td>$${Number(p.precio_venta || 0)}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
  `;

  $inv("insumosTable").innerHTML = `
    <table>
      <thead><tr><th>Insumo / Empaque</th><th>Categoría</th><th>Stock</th><th>Reorden</th><th>Sugerido</th></tr></thead>
      <tbody>
        ${invState.insumos.map((i) => {
          const stock = Number(i.stock_actual || 0);
          const reorden = Number(i.punto_reorden || 0);
          const low = stock <= reorden;
          const deficit = low ? Math.max(reorden * 2 - stock, reorden - stock) : 0;
          const sugeridoTxt = low
            ? `<span class="badge-print-alert">+${Number(deficit.toFixed(2))} ${escapeHtml(i.unidad_base)}</span>`
            : `<span class="badge-print-ok">OK</span>`;
          return `<tr class="${low ? "low-stock" : ""}">
            <td>${escapeHtml(i.nombre)}</td>
            <td>${escapeHtml(i.categoria)}</td>
            <td>${escapeHtml(i.stock_actual)} ${escapeHtml(i.unidad_base)}</td>
            <td>${escapeHtml(reorden)}</td>
            <td>${sugeridoTxt}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
  `;

  $inv("kardexList").innerHTML = `
    <table>
      <thead><tr><th>Fecha</th><th>Tipo</th><th>Elemento</th><th>Detalle</th></tr></thead>
      <tbody>
        ${invState.movimientos.map((m) => `
          <tr>
            <td>${escapeHtml(String(m.fecha_hora || "").slice(0, 16).replace("T", " "))}</td>
            <td>${escapeHtml(m.tipo_mov)}</td>
            <td>${escapeHtml(m.origen_destino)}</td>
            <td>${escapeHtml(m.detalle)}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderInventoryUI() {
  renderAlerts();
  renderSelectsAndPreview();
  renderTables();
}

function printInventoryReport(mode) {
  const now = new Date();
  const stamp = now.toLocaleString("es-MX", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
  const { lowIns, lowProd, msgs } = getStockAlertsSummary();

  if (mode === "produccion") {
    $inv("printDocTitle").textContent = "BRICK’S BAKED BITES · GUÍA DE PRODUCCIÓN Y STOCK";
    $inv("printDocSubtitle").textContent = "Sección 2: Cajas terminadas, botes y masa cruda B2B";
    $inv("printDocMeta").innerHTML = `<strong>Fecha:</strong> ${escapeHtml(stamp)}<br><strong>Items en mínimo:</strong> ${lowProd.length}`;
  } else {
    $inv("printDocTitle").textContent = "BRICK’S BAKED BITES · LISTA DE COMPRAS E INSUMOS";
    $inv("printDocSubtitle").textContent = "Sección 3: Materias primas y empaques (reorden sugerido)";
    $inv("printDocMeta").innerHTML = `<strong>Fecha:</strong> ${escapeHtml(stamp)}<br><strong>Items en reorden:</strong> ${lowIns.length}`;
  }

  $inv("printDocAlerts").textContent = msgs.length ? `ALERTAS: ${msgs.join(" · ")}` : "";

  document.body.classList.remove("print-mode-produccion", "print-mode-compras");
  document.body.classList.add(mode === "produccion" ? "print-mode-produccion" : "print-mode-compras");

  const cleanup = () => {
    document.body.classList.remove("print-mode-produccion", "print-mode-compras");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

$inv("prodSalida").addEventListener("change", renderRecipePreview);
$inv("prodLotes").addEventListener("input", renderRecipePreview);

$inv("btnPrintProduccion").addEventListener("click", () => printInventoryReport("produccion"));
$inv("btnPrintCompras").addEventListener("click", () => printInventoryReport("compras"));

$inv("btnRegistrarLote").addEventListener("click", async () => {
  const id_producto = $inv("prodSalida").value;
  const lotes = Number($inv("prodLotes").value || 0);
  if (!id_producto || lotes <= 0) return toastInv("Indica un lote válido.");

  const overrideVal = Number($inv("prodUnidadesOverride").value || 0);
  const btn = $inv("btnRegistrarLote");

  const res = await runLockedButton(btn, "REGISTRANDO LOTE...", () =>
    postInventory({
      action: "producir_lote",
      id_producto,
      lotes,
      unidades_producidas: overrideVal > 0 ? overrideVal : 0,
      detalle: $inv("prodNota").value.trim()
    })
  );

  if (res && res.ok) {
    toastInv("Lote registrado · Insumos actualizados");
    $inv("prodNota").value = "";
    $inv("prodUnidadesOverride").value = "";
    await window.syncInventory();
  } else {
    toastInv((res && res.error) || "No se pudo registrar el lote");
  }
});

$inv("btnSaveProdMov").addEventListener("click", async () => {
  const id_producto = $inv("outProdSelect").value;
  const cantidad = Number($inv("outProdCant").value || 0);
  if (!id_producto || cantidad <= 0) return toastInv("Indica cantidad válida.");

  const btn = $inv("btnSaveProdMov");
  const res = await runLockedButton(btn, "APLICANDO...", () =>
    postInventory({
      action: "salida_producto",
      id_producto,
      tipo_mov: $inv("outProdTipo").value,
      cantidad,
      detalle: $inv("outProdDetalle").value.trim()
    })
  );

  if (res && res.ok) {
    toastInv("Stock de producto actualizado");
    $inv("outProdCant").value = "";
    $inv("outProdDetalle").value = "";
    await window.syncInventory();
  }
});

$inv("btnSaveInsMov").addEventListener("click", async () => {
  const id_insumo = $inv("insSelect").value;
  const cantidad = Number($inv("insCant").value || 0);
  if (!id_insumo || cantidad <= 0) return toastInv("Indica cantidad válida.");

  const btn = $inv("btnSaveInsMov");
  const res = await runLockedButton(btn, "GUARDANDO...", () =>
    postInventory({
      action: "mov_insumo",
      id_insumo,
      tipo_mov: $inv("insTipo").value,
      cantidad,
      detalle: $inv("insDetalle").value.trim()
    })
  );

  if (res && res.ok) {
    toastInv("Insumo actualizado");
    $inv("insCant").value = "";
    $inv("insDetalle").value = "";
    await window.syncInventory();
  }
});

$inv("btnRefreshInv").addEventListener("click", window.syncInventory);
renderInventoryUI();
window.syncInventory();
