const API_URL = "https://script.google.com/macros/s/AKfycbysZTxg0946h0E2L9e4EnSFP-Tw_kYd8jCGsVuvbrdDXGIGj6Q07F84wbKUzAMoiILK/exec";
let todosLosClientes = [];

function mostrarTab(tab) {
  document.getElementById("btnTabForm").classList.toggle("active", tab === "form");
  document.getElementById("btnTabLista").classList.toggle("active", tab === "lista");
  document.getElementById("tab-form").classList.toggle("hidden", tab !== "form");
  document.getElementById("tab-lista").classList.toggle("hidden", tab !== "lista");

  if (tab === "lista") {
    cargarClientes();
  }
}

function capturarGPS() {
  const input = document.getElementById("gps");
  if (!navigator.geolocation) {
    alert("Tu navegador no soporta GPS.");
    return;
  }
  input.value = "Obteniendo ubicación...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      input.value = `https://maps.google.com/?q=${lat},${lng}`;
    },
    () => {
      input.value = "";
      alert("No se pudo obtener el GPS. Revisa los permisos de ubicación.");
    }
  );
}

document.getElementById("clienteForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("btnGuardar");
  const msg = document.getElementById("statusMsg");

  btn.disabled = true;
  msg.textContent = "Guardando en Google Sheets...";

  const payload = {
    negocio: document.getElementById("negocio").value.trim(),
    encargado: document.getElementById("encargado").value.trim(),
    whatsapp: document.getElementById("whatsapp").value.trim(),
    tipo: document.getElementById("tipo").value,
    estatus: document.getElementById("estatus").value,
    direccion: document.getElementById("direccion").value.trim(),
    pedidoInicial: Number(document.getElementById("pedidoInicial").value) || 0,
    diaResurtido: document.getElementById("diaResurtido").value,
    gps: document.getElementById("gps").value.trim(),
    notas: document.getElementById("notas").value.trim()
  };

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    const json = await res.json();

    if (json.status === "ok") {
      msg.textContent = `Guardado como ${json.id}`;
      document.getElementById("clienteForm").reset();
    } else {
      msg.textContent = `Error al guardar: ${json.message}`;
    }
  } catch (err) {
    msg.textContent = "Error de conexión con Google Apps Script.";
  } finally {
    btn.disabled = false;
  }
});

async function cargarClientes() {
  const cont = document.getElementById("contenedorLista");
  cont.innerHTML = "<p style='text-align:center'>Cargando clientes...</p>";

  try {
    const res = await fetch(API_URL);
    todosLosClientes = await res.json();
    renderizarLista(todosLosClientes);
  } catch (err) {
    cont.innerHTML = "<p style='text-align:center'>Error al cargar la lista.</p>";
  }
}

function renderizarLista(lista) {
  const cont = document.getElementById("contenedorLista");
  if (!lista.length) {
    cont.innerHTML = "<p style='text-align:center'>Sin clientes registrados aún.</p>";
    return;
  }

  cont.innerHTML = lista
    .map((c) => {
      const tel = String(c.WhatsApp || "").replace(/\D/g, "");
      const waLink = tel
        ? `https://wa.me/52${tel}?text=${encodeURIComponent(
            `Hola ${c.Encargado || ""}, te saludo de Brick's Baked Bites.`
          )}`
        : "";
      const mapLink = c.Ubicacion_GPS || "";

      return `
        <article class="cliente-item">
          <div class="cliente-header">
            <strong>${c.Negocio || "Sin nombre"}</strong>
            <span class="badge">${c.Estatus || ""}</span>
          </div>
          <div class="cliente-meta">
            ${c.Tipo || ""} • Resurtido: <b>${c.Dia_Resurtido || "N/A"}</b><br>
            ${c.Encargado ? `Encargado: ${c.Encargado}<br>` : ""}
            ${c.Direccion || ""}
            ${c.Notas ? `<br><i>"${c.Notas}"</i>` : ""}
          </div>
          <div class="acciones">
            ${tel ? `<a class="wa" href="${waLink}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
            ${mapLink ? `<a href="${mapLink}" target="_blank" rel="noopener">Ver Mapa</a>` : ""}
          </div>
        </article>
      `;
    })
    .join("");
}

function filtrarLista() {
  const q = document.getElementById("buscador").value.toLowerCase();
  const filtrados = todosLosClientes.filter((c) =>
    JSON.stringify(c).toLowerCase().includes(q)
  );
  renderizarLista(filtrados);
}
