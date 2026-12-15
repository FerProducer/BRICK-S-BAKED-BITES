const INV_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwWr9Sd6JgqsVoZ9FbnZwIw8crIsx6Cg_DbWvLGtMVMvKoISuksk0w5chFoAKDOvPKv/exec";

let invState = {
  insumos: [],
  recetas: [],
  productos: [],
  movimientos: []
};

const $inv = (id) => document.getElementById(id);

function toastInv(msg) {
  const el = $inv("invToast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

document.querySelectorAll(".inv-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".inv-tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".inv-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $inv(`panel-${btn.dataset.tab}`).classList.add("active");
  });
});

async function syncInventory() {
  if (!INV_SCRIPT_URL.startsWith("http")) {
    $inv("invSyncText").textContent = "Configura INV_SCRIPT_URL en inventario.js";
    return;
  }
  $inv("invSyncText").textContent = "Sincronizando...";
  try {
    const res = await fetch(`${INV_SCRIPT_URL}?action=sync_inv`);
    const data = await res.json();
    if (data.ok) {
      invState.insumos = data.insumos || [];
      invState.recetas = data.recetas || [];
      invState.productos = data.productos || [];
      invState.movimientos = data.movimientos || [];
      $inv("invSyncText").textContent = `Actualizado · ${new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`;
      renderInventoryUI();
    }
  } catch (err) {
    $inv("invSyncText").textContent = "Error de conexión";
  }
}

async function postInventory(payload) {
  if (!INV_SCRIPT_URL.startsWith("http")) {
    toastInv("Falta configurar INV_SCRIPT_URL");
    return { ok: false };
  }
  const res = await fetch(INV_SCRIPT_URL, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return res.json();
}

function renderAlerts() {
  const lowIns = invState.insumos.filter((i) => Number(i.stock_actual || 0) <= Number(i.punto_reorden || 0));
  const lowProd = invState.productos.filter((p) => Number(p.stock_actual || 0) <= Number(p.stock_minimo || 0));
  const bar = $inv("alertsBar");

  const msgs = [];
  if (lowIns.length) msgs.push(`Insumos/empaques en reorden: ${lowIns.map((x) => `${x.nombre} (${x.stock_actual} ${x.unidad_base})`).join(", ")}`);
  if (lowProd.length) msgs.push(`Productos/masa en mínimo: ${lowProd.map((x) => `${x.nombre} (${x.stock_actual} ${x.unidad})`).join(", ")}`);

  if (!msgs.length) {
    bar.style.display = "none";
    return;
  }
  bar.style.display = "block";
  bar.textContent = `⚠ ALERTA DE STOCK: ${msgs.join(" · ")}`;
}

function renderSelectsAndPreview() {
  const prodOpts = invState.productos
    .map((p) => `<option value="${p.id_producto}">${p.nombre} (${p.stock_actual} ${p.unidad})</option>`)
    .join("");
  $inv("prodSalida").innerHTML = prodOpts;
  $inv("outProdSelect").innerHTML = prodOpts;

  const insOpts = invState.insumos
    .map((i) => `<option value="${i.id_insumo}">${i.nombre} (${i.stock_actual} ${i.unidad_base})</option>`)
    .join("");
  $inv("insSelect").innerHTML = insOpts;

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
    return `<div class="recipe-row"><span>${name}</span><strong>-${desc} ${unit}</strong></div>`;
  }).join("");
}

function renderTables() {
  $inv("finishedStockList").innerHTML = `
    <table>
      <thead><tr><th>Producto / Masa</th><th>Tipo</th><th>Stock</th><th>Precio</th></tr></thead>
      <tbody>
        ${invState.productos.map((p) => {
          const low = Number(p.stock_actual || 0) <= Number(p.stock_minimo || 0);
          return `<tr class="${low ? "low-stock" : ""}">
            <td>${p.nombre}</td>
            <td>${p.tipo}</td>
            <td>${p.stock_actual} ${p.unidad}</td>
            <td>$${Number(p.precio_venta || 0)}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
  `;

  $inv("insumosTable").innerHTML = `
    <table>
      <thead><tr><th>Insumo / Empaque</th><th>Categoría</th><th>Stock</th><th>Reorden</th></tr></thead>
      <tbody>
        ${invState.insumos.map((i) => {
          const low = Number(i.stock_actual || 0) <= Number(i.punto_reorden || 0);
          return `<tr class="${low ? "low-stock" : ""}">
            <td>${i.nombre}</td>
            <td>${i.categoria}</td>
            <td>${i.stock_actual} ${i.unidad_base}</td>
            <td>${i.punto_reorden}</td>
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
            <td>${String(m.fecha_hora || "").slice(0, 16).replace("T", " ")}</td>
            <td>${m.tipo_mov}</td>
            <td>${m.origen_destino}</td>
            <td>${m.detalle}</td>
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

$inv("prodSalida").addEventListener("change", renderRecipePreview);
$inv("prodLotes").addEventListener("input", renderRecipePreview);

$inv("btnRegistrarLote").addEventListener("click", async () => {
  const id_producto = $inv("prodSalida").value;
  const lotes = Number($inv("prodLotes").value || 0);
  if (!id_producto || lotes <= 0) return toastInv("Indica un lote válido.");

  const overrideVal = Number($inv("prodUnidadesOverride").value || 0);
  const res = await postInventory({
    action: "producir_lote",
    id_producto,
    lotes,
    unidades_producidas: overrideVal > 0 ? overrideVal : 0,
    detalle: $inv("prodNota").value.trim()
  });

  if (res.ok) {
    toastInv(`Lote registrado (+${res.salida} salida) · Insumos descontados`);
    $inv("prodNota").value = "";
    $inv("prodUnidadesOverride").value = "";
    await syncInventory();
  } else {
    toastInv(res.error || "No se pudo registrar el lote");
  }
});

$inv("btnSaveProdMov").addEventListener("click", async () => {
  const id_producto = $inv("outProdSelect").value;
  const cantidad = Number($inv("outProdCant").value || 0);
  if (!id_producto || cantidad <= 0) return toastInv("Indica cantidad válida.");

  const res = await postInventory({
    action: "salida_producto",
    id_producto,
    tipo_mov: $inv("outProdTipo").value,
    cantidad,
    detalle: $inv("outProdDetalle").value.trim()
  });

  if (res.ok) {
    toastInv("Stock de producto actualizado");
    $inv("outProdCant").value = "";
    $inv("outProdDetalle").value = "";
    await syncInventory();
  }
});

$inv("btnSaveInsMov").addEventListener("click", async () => {
  const id_insumo = $inv("insSelect").value;
  const cantidad = Number($inv("insCant").value || 0);
  if (!id_insumo || cantidad <= 0) return toastInv("Indica cantidad válida.");

  const res = await postInventory({
    action: "mov_insumo",
    id_insumo,
    tipo_mov: $inv("insTipo").value,
    cantidad,
    detalle: $inv("insDetalle").value.trim()
  });

  if (res.ok) {
    toastInv("Insumo actualizado");
    $inv("insCant").value = "";
    $inv("insDetalle").value = "";
    await syncInventory();
  }
});

$inv("btnRefreshInv").addEventListener("click", syncInventory);
syncInventory();
