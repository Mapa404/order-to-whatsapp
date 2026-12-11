/* Boutique de Pizzas · Pedidos por WhatsApp
   JavaScript sin dependencias. La carta vive en js/menu.js */
(function () {
  "use strict";

  const D = window.BOUTIQUE;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------- Utilidades ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const plata = (n) => "$" + Math.round(n).toLocaleString("es-AR");
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };

  // Índices
  const catById = {};
  const itemById = {};
  D.categorias.forEach((c) => {
    catById[c.id] = c;
    c.items.forEach((it) => { itemById[it.id] = { item: it, cat: c }; });
  });
  const pizzas = catById.pizzas.items;

  const gruposDe = (it) => {
    if (!it.grupos) return [];
    return typeof it.grupos === "string" ? D.plantillas[it.grupos] || [] : it.grupos;
  };
  const esConfigurable = (it, cat) => cat.tipo === "pizza" || gruposDe(it).length > 0;
  const nombreCompleto = (it, cat) =>
    (cat.prefijo ? `${cat.prefijo} ${it.nombre.charAt(0).toLowerCase()}${it.nombre.slice(1)}` : it.nombre) +
    (it.unidad === "porción" ? " · porción" : "");
  const etiquetaUnidad = (it) => (it.unidad === "porción" ? "Por porción" : it.unidad === "unidad" ? "Por unidad" : "");

  /* ---------- Estado ---------- */
  // descarta productos guardados que ya no están en la carta
  let pedido = store.get("bp-pedido", []).filter((l) => l && itemById[l.itemId]);
  const guardar = () => store.set("bp-pedido", pedido);

  /* ---------- Horarios ---------- */
  const aMin = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
  function estadoLocal(ahora = new Date()) {
    const dia = ahora.getDay();
    const min = ahora.getHours() * 60 + ahora.getMinutes();
    const abierto = D.horarios.find((h) => h.dias.includes(dia) && min >= aMin(h.desde) && min < aMin(h.hasta));
    if (abierto) return { abierto: true, turno: abierto.turno };
    // próxima apertura
    for (let i = 0; i < 7; i++) {
      const d = (dia + i) % 7;
      const turnos = D.horarios.filter((h) => h.dias.includes(d)).sort((a, b) => aMin(a.desde) - aMin(b.desde));
      const prox = turnos.find((h) => i > 0 || aMin(h.desde) > min);
      if (prox) {
        const hora = prox.desde.replace(":00", "") + " h";
        const cuando = i === 0 ? "hoy" : i === 1 ? "mañana" : ["el domingo", "el lunes", "el martes", "el miércoles", "el jueves", "el viernes", "el sábado"][d];
        return { abierto: false, texto: `Abrimos ${cuando} a las ${hora}` };
      }
    }
    return { abierto: false, texto: "" };
  }
  function pintarEstado() {
    const e = estadoLocal();
    const el = $("#estado");
    el.classList.toggle("abierto", e.abierto);
    el.textContent = e.abierto ? "Abierto" : "Cerrado";
    el.title = e.abierto ? "" : e.texto;
    $("#pedido-nota").textContent = e.abierto
      ? "Todavía no ves precios: te los confirmamos por WhatsApp junto con la demora."
      : `Ahora estamos cerrados. ${e.texto}. Podés mandar el pedido igual y te respondemos apenas abramos.`;
  }

  /* ---------- Precios (opcionales, para cuando se carguen) ---------- */
  function precioLinea(l) {
    const { item, cat } = itemById[l.itemId] || {};
    if (!item) return null;
    if (cat.tipo === "pizza") {
      const tam = l.sel.tam;
      let total = 0;
      for (const s of l.sel.slots) {
        const p = itemById[s.id] && itemById[s.id].item.prices;
        if (!p || p[tam] == null) return null;
        total += p[tam] * s.frac;
      }
      return total * l.qty;
    }
    return item.price != null ? item.price * l.qty : null;
  }
  const totalPedido = () => {
    let t = 0;
    for (const l of pedido) { const p = precioLinea(l); if (p == null) return null; t += p; }
    return t;
  };

  /* ---------- Carta ---------- */
  function cantSimple(id) {
    const l = pedido.find((x) => x.key === id);
    return l ? l.qty : 0;
  }

  function botonItem(it, cat) {
    if (esConfigurable(it, cat)) {
      return `<button type="button" class="mas" data-abrir="${it.id}" aria-label="Elegir ${esc(nombreCompleto(it, cat))}">Elegir</button>`;
    }
    const q = cantSimple(it.id);
    if (!q) return `<button type="button" class="mas" data-sumar="${it.id}" aria-label="Agregar ${esc(nombreCompleto(it, cat))}">+ Agregar</button>`;
    return `<div class="stepper" role="group" aria-label="Cantidad de ${esc(nombreCompleto(it, cat))}">
      <button type="button" data-restar="${it.id}" aria-label="Restar uno">−</button>
      <output aria-live="polite">${q}</output>
      <button type="button" data-sumar="${it.id}" aria-label="Sumar uno">+</button></div>`;
  }

  function pintarItem(it, cat) {
    const tags = [];
    if (it.turno === "mediodia") tags.push('<span class="tag">Mediodía</span>');
    if (it.turno === "noche") tags.push('<span class="tag">Noche</span>');
    if (it.comen) tags.push(`<span class="tag tag--neutro">Comen ${esc(it.comen)}</span>`);
    if (it.nuevo) tags.push('<span class="tag">Nueva</span>');
    if (it.unidad) tags.push(`<span class="tag tag--neutro">${etiquetaUnidad(it)}</span>`);
    const precio = it.price != null ? `<p class="item__precio">${plata(it.price)}</p>` : "";
    return `<li class="item" data-item="${it.id}" data-buscar="${esc(norm(it.nombre + " " + (it.desc || "") + " " + cat.nombre))}">
      <div class="item__txt">
        <h3 class="item__nombre">${esc(it.nombre)}</h3>
        ${it.desc ? `<p class="item__desc">${esc(it.desc)}</p>` : ""}
        ${tags.length ? `<p class="item__meta">${tags.join("")}</p>` : ""}
        ${precio}
      </div>
      <div class="item__accion">${botonItem(it, cat)}</div>
    </li>`;
  }

  // Muestra primero las promos del turno que corresponde (mediodía hasta las 16 h, después noche)
  function ordenarPromos() {
    const turno = new Date().getHours() < 16 ? "mediodia" : "noche";
    catById.promos.items.sort((a, b) => (a.turno === turno ? 0 : 1) - (b.turno === turno ? 0 : 1));
  }

  function pintarCarta() {
    ordenarPromos();
    $("#cats").innerHTML = D.categorias.map((c) => `<li><a href="#cat-${c.id}" data-cat="${c.id}">${esc(c.nombre)}</a></li>`).join("");
    $("#carta").innerHTML = D.categorias.map((c) => `
      <section class="seccion" id="cat-${c.id}" aria-labelledby="t-${c.id}">
        <h2 id="t-${c.id}">${esc(c.nombre)}</h2>
        ${c.nota ? `<p class="seccion__nota">${esc(c.nota)}</p>` : ""}
        <ul class="items">${c.items.map((it) => pintarItem(it, c)).join("")}</ul>
      </section>`).join("");
  }

  function refrescarItem(id) {
    const li = $(`.item[data-item="${id}"]`);
    if (!li) return;
    const { item, cat } = itemById[id];
    const tenia = li.contains(document.activeElement);
    const accion = $(".item__accion", li);
    accion.innerHTML = botonItem(item, cat);
    if (tenia) { const b = $("[data-sumar], [data-abrir]", accion); if (b) b.focus(); }
  }

  // Chip activo según la sección visible.
  // Toma la última sección cuyo título ya pasó por debajo de la barra fija,
  // así siempre hay una categoría encendida mientras se scrollea.
  let spyActual = null;
  let spyPendiente = false;
  let spyListo = false;
  function spyMarcar(id) {
    const chips = $$("#cats a");
    const a = chips.find((c) => c.dataset.cat === id);
    if (id === spyActual && a && a.getAttribute("aria-current") === "true") return;
    spyActual = id;
    chips.forEach((c) => c.removeAttribute("aria-current"));
    if (!a) return;
    a.setAttribute("aria-current", "true");
    // mueve solo la fila de categorías, sin tocar el scroll de la página
    const lista = $("#cats");
    const rLista = lista.getBoundingClientRect();
    const rChip = a.getBoundingClientRect();
    const destino = lista.scrollLeft + (rChip.left - rLista.left) - (rLista.width - rChip.width) / 2;
    lista.scrollTo({ left: Math.max(0, destino), behavior: "smooth" });
  }
  function spyRevisar() {
    spyPendiente = false;
    const visibles = $$(".seccion").filter((s) => s.offsetParent !== null); // sin las ocultas por la búsqueda
    if (!visibles.length) return;
    const barra = $(".cats");
    // una sección cuenta como "actual" cuando su título llega al 40% superior de la pantalla
    const corte = Math.max((barra ? barra.getBoundingClientRect().bottom : 0) + 24, window.innerHeight * 0.4);
    let elegida = visibles[0];
    for (const s of visibles) {
      if (s.getBoundingClientRect().top <= corte) elegida = s; else break;
    }
    // al llegar al final de la página, se enciende la última categoría
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) elegida = visibles[visibles.length - 1];
    spyMarcar(elegida.id.replace("cat-", ""));
  }
  // Chip activo según la sección visible: la última sección cuyo título
  // ya pasó por debajo de la barra fija, así siempre hay una categoría encendida.
  function observarSecciones() {
    spyActual = null;
    if (!spyListo) {
      spyListo = true;
      window.addEventListener("scroll", () => {
        if (!spyPendiente) { spyPendiente = true; requestAnimationFrame(spyRevisar); }
      }, { passive: true });
      window.addEventListener("resize", spyRevisar);
    }
    spyRevisar();
  }

  // La barra de categorías se pone negra cuando queda fija arriba
  function observarBarra() {
    const marca = $("#cats-marca");
    if (!marca || !("IntersectionObserver" in window)) return;
    const ioBarra = new IntersectionObserver(([e]) => {
      $(".cats").classList.toggle("fija", !e.isIntersecting && e.boundingClientRect.top < 0);
    });
    ioBarra.observe(marca);
  }

  // Buscador
  function buscar(q) {
    const t = norm(q.trim());
    let hay = 0;
    $$(".seccion").forEach((sec) => {
      let visibles = 0;
      $$(".item", sec).forEach((li) => {
        const ok = !t || li.dataset.buscar.includes(t);
        li.hidden = !ok;
        if (ok) visibles++;
      });
      sec.hidden = visibles === 0;
      hay += visibles;
    });
    $("#sin-resultados").hidden = hay > 0;
  }

  /* ---------- Pedido: líneas ---------- */
  function sumarSimple(id, delta) {
    const { item, cat } = itemById[id];
    let l = pedido.find((x) => x.key === id);
    if (!l && delta > 0) {
      l = { key: id, itemId: id, nombre: nombreCompleto(item, cat), detalles: [], qty: 0, sel: null };
      pedido.push(l);
    }
    if (!l) return;
    l.qty += delta;
    if (l.qty <= 0) pedido = pedido.filter((x) => x !== l);
    guardar();
    refrescarItem(id);
    pintarBarra(delta > 0);
  }

  function pintarBarra(pop) {
    const n = pedido.reduce((a, l) => a + l.qty, 0);
    const barra = $("#barra");
    barra.hidden = n === 0;
    document.body.classList.toggle("con-pedido", n > 0);
    $("#barra-cant").textContent = n;
    $("#abrir-pedido").setAttribute("aria-label", `Ver mi pedido, ${n} ${n === 1 ? "producto" : "productos"}`);
    if (pop) { barra.classList.remove("pop"); void barra.offsetWidth; barra.classList.add("pop"); }
  }

  /* ---------- Hoja de producto ---------- */
  const hoja = $("#hoja");
  let hojaCtx = null; // { item, cat, editIdx, qty }

  const DIVISIONES = {
    entera: { label: "Entera", slots: [1] },
    mitad: { label: "Mitad y mitad", slots: [0.5, 0.5] },
    tres: { label: "3 gustos", ayuda: "½ + ¼ + ¼", slots: [0.5, 0.25, 0.25] },
    cuatro: { label: "4 gustos", ayuda: "¼ cada uno", slots: [0.25, 0.25, 0.25, 0.25] }
  };
  const TAMANIOS = {
    G: { label: "Gigante", ayuda: "10 porciones · hasta 4 gustos", divs: ["entera", "mitad", "tres", "cuatro"] },
    CH: { label: "Chica", ayuda: "6 porciones · hasta 2 gustos", divs: ["entera", "mitad"] }
  };
  const COLORES = ["#131313", "#7d7344", "#4a4945", "#a0955c"];
  const FRAC = { 1: "Entera", 0.5: "½", 0.25: "¼" };

  function pathsPizza(div) {
    const c = 75, r = 70;
    const P = {
      izq: `M${c} ${c} L${c} ${c - r} A${r} ${r} 0 0 0 ${c} ${c + r} Z`,
      der: `M${c} ${c} L${c} ${c - r} A${r} ${r} 0 0 1 ${c} ${c + r} Z`,
      ti: `M${c} ${c} L${c - r} ${c} A${r} ${r} 0 0 1 ${c} ${c - r} Z`,
      td: `M${c} ${c} L${c} ${c - r} A${r} ${r} 0 0 1 ${c + r} ${c} Z`,
      bd: `M${c} ${c} L${c + r} ${c} A${r} ${r} 0 0 1 ${c} ${c + r} Z`,
      bi: `M${c} ${c} L${c} ${c + r} A${r} ${r} 0 0 1 ${c - r} ${c} Z`
    };
    const L = { izq: [38, 80], der: [112, 80], ti: [48, 54], td: [102, 54], bd: [102, 106], bi: [48, 106] };
    const orden = { entera: [null], mitad: ["izq", "der"], tres: ["izq", "td", "bd"], cuatro: ["ti", "td", "bd", "bi"] }[div];
    return orden.map((k) => (k ? { d: P[k], lx: L[k][0], ly: L[k][1] } : { circle: true, lx: 75, ly: 80 }));
  }

  function svgPizza(div, chico) {
    const s = chico ? 'width="44" height="44"' : 'class="pizza-svg"';
    const partes = pathsPizza(div).map((p, i) => {
      const fill = chico ? (i % 2 ? "#cfc6a0" : "#948a54") : COLORES[i];
      const forma = p.circle ? `<circle cx="75" cy="75" r="70" fill="${fill}"/>` : `<path d="${p.d}" fill="${fill}" stroke="#fff" stroke-width="${chico ? 6 : 3}" stroke-linejoin="round"/>`;
      const txt = chico ? "" : `<text x="${p.lx}" y="${p.ly}" text-anchor="middle">${i + 1}</text>`;
      return forma + txt;
    }).join("");
    return `<svg ${s} viewBox="0 0 150 150" aria-hidden="true">${partes}</svg>`;
  }

  function htmlGrupo(g) {
    const req = g.requerido ? '<span class="grupo__req" data-req>Obligatorio</span>' : '<span class="grupo__req">Opcional</span>';
    if (g.tipo === "radio" || g.tipo === "check") {
      const ops = g.desdeCategoria ? catById[g.desdeCategoria].items.map((x) => x.nombre) : g.opciones;
      const type = g.tipo === "radio" ? "radio" : "checkbox";
      return `<fieldset class="grupo" data-grupo="${g.id}" data-tipo="${g.tipo}" ${g.requerido ? "data-requerido" : ""}>
        <legend>${esc(g.label)} ${req}</legend>
        <div class="opciones${ops.length === 3 && ops.every((o) => o.length < 8) ? " opciones--3" : ops.length <= 4 && ops.every((o) => o.length < 22) ? " opciones--2" : ""}">
          ${ops.map((o) => `<label class="opcion"><input type="${type}" name="g-${g.id}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join("")}
        </div>
        <p class="error" data-error></p>
      </fieldset>`;
    }
    if (g.tipo === "select") {
      return `<div class="grupo" data-grupo="${g.id}" data-tipo="select" ${g.requerido ? "data-requerido" : ""}>
        <label class="grupo__label" for="g-${g.id}">${esc(g.label)} ${req}</label>
        <select id="g-${g.id}"><option value="">Elegí una opción</option>${g.opciones.map((o) => `<option>${esc(o)}</option>`).join("")}</select>
        <p class="error" data-error></p>
      </div>`;
    }
    if (g.tipo === "texto") {
      return `<div class="grupo" data-grupo="${g.id}" data-tipo="texto" ${g.requerido ? "data-requerido" : ""}>
        <label class="grupo__label" for="g-${g.id}">${esc(g.label)} ${req}</label>
        <input class="texto-libre" id="g-${g.id}" placeholder="${esc(g.placeholder || "")}">
        <p class="error" data-error></p>
      </div>`;
    }
    if (g.tipo === "cantidad") {
      const filas = g.desdeCategorias.map((cid) => {
        const c = catById[cid];
        return `<li class="sub">${esc(c.nombre)}</li>` + c.items.map((x) => `
          <li><span class="n">${esc(x.nombre)}</span>
            <div class="stepper" role="group" aria-label="${esc(nombreCompleto(x, c))}">
              <button type="button" data-cmenos="${x.id}" aria-label="Restar ${esc(nombreCompleto(x, c))}">−</button>
              <output data-cant="${x.id}">0</output>
              <button type="button" data-cmas="${x.id}" aria-label="Sumar ${esc(nombreCompleto(x, c))}">+</button>
            </div></li>`).join("");
      }).join("");
      return `<div class="grupo" data-grupo="${g.id}" data-tipo="cantidad" data-total="${g.total}">
        <p class="grupo__label">${esc(g.label)} <span class="grupo__req" data-req>Obligatorio</span></p>
        <p class="contador" aria-live="polite">Elegiste <b data-suma>0</b> de ${g.total}</p>
        <ul class="cant-lista">${filas}</ul>
        <p class="error" data-error></p>
      </div>`;
    }
    return "";
  }

  function htmlPizza(sel) {
    const tamanios = Object.entries(TAMANIOS).map(([k, t]) => `
      <label class="opcion"><input type="radio" name="tam" value="${k}" ${sel.tam === k ? "checked" : ""}>
      <span>${t.label}<small>${t.ayuda}</small></span></label>`).join("");
    return `
      <fieldset class="grupo"><legend>Tamaño</legend><div class="opciones opciones--2">${tamanios}</div></fieldset>
      <fieldset class="grupo"><legend>¿Cuántos gustos?</legend><div class="division" id="divisiones"></div></fieldset>
      <div class="pizza-armado"><div id="pizza-dibujo"></div><div class="slots" id="slots"></div></div>
      <p class="error" id="error-pizza"></p>`;
  }

  function pintarDivisiones(sel) {
    const t = TAMANIOS[sel.tam];
    if (!t.divs.includes(sel.div)) sel.div = "mitad";
    $("#divisiones").innerHTML = t.divs.map((k) => {
      const d = DIVISIONES[k];
      return `<label class="opcion"><input type="radio" name="div" value="${k}" ${sel.div === k ? "checked" : ""}>
        <span>${svgPizza(k, true)}${d.label}${d.ayuda ? `<small>${d.ayuda}</small>` : ""}</span></label>`;
    }).join("");
  }

  function pintarSlots(sel) {
    const fr = DIVISIONES[sel.div].slots;
    // ajusta la cantidad de gustos conservando los ya elegidos
    sel.gustos = fr.map((_, i) => sel.gustos[i] || "");
    $("#pizza-dibujo").innerHTML = svgPizza(sel.div, false);
    const opciones = pizzas.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join("");
    $("#slots").innerHTML = fr.map((f, i) => `
      <div class="slot">
        <label for="slot-${i}"><span class="slot__punto" style="background:${COLORES[i]}" aria-hidden="true">${i + 1}</span>
          ${fr.length === 1 ? "Gusto" : `Gusto ${i + 1} · ${FRAC[f]}`}</label>
        <select id="slot-${i}" data-slot="${i}"><option value="">Elegí un gusto</option>${opciones}</select>
      </div>`).join("");
    sel.gustos.forEach((g, i) => { $(`#slot-${i}`).value = g; });
  }

  function abrirHoja(id, editIdx) {
    const { item, cat } = itemById[id];
    const linea = editIdx != null ? pedido[editIdx] : null;
    hojaCtx = { item, cat, editIdx, qty: linea ? linea.qty : 1, sel: null };

    $("#hoja-cat").textContent = cat.tipo === "pizza" ? "Pizza" : cat.nombre;
    $("#hoja-titulo").textContent = cat.tipo === "pizza" ? "Armá tu pizza" : nombreCompleto(item, cat);
    $("#hoja-desc").textContent = cat.tipo === "pizza" ? "" : item.desc || "";
    $("#hoja-ok").textContent = linea ? "Guardar cambios" : "Agregar al pedido";
    $("#hoja-cant").textContent = hojaCtx.qty;

    let html;
    if (cat.tipo === "pizza") {
      const sel = linea ? JSON.parse(JSON.stringify(linea.sel.raw)) : { tam: "G", div: "entera", gustos: [item.id] };
      hojaCtx.sel = sel;
      html = htmlPizza(sel);
    } else {
      html = gruposDe(item).map(htmlGrupo).join("");
    }
    html += `<div class="grupo"><label class="grupo__label" for="g-nota">¿Alguna aclaración? <span class="grupo__req">Opcional</span></label>
      <input class="texto-libre" id="g-nota" placeholder="${cat.tipo === "pizza" ? "Ej.: bien cocida, sin aceitunas" : cat.id === "bebidas" ? "Ej.: bien fría" : cat.id === "postres" ? "Ej.: con cuchara aparte" : "Ej.: sin cebolla"}"></div>`;
    $("#hoja-body").innerHTML = html;

    if (cat.tipo === "pizza") { pintarDivisiones(hojaCtx.sel); pintarSlots(hojaCtx.sel); }
    if (linea) restaurarSel(linea);

    hoja.showModal();
    $("#hoja-body").scrollTop = 0;
  }

  function restaurarSel(l) {
    const raw = l.sel.raw;
    $("#g-nota").value = l.sel.nota || "";
    if (hojaCtx.cat.tipo === "pizza") return;
    Object.entries(raw).forEach(([gid, v]) => {
      const g = $(`[data-grupo="${gid}"]`);
      if (!g) return;
      if (g.dataset.tipo === "texto") $("input", g).value = v;
      else if (g.dataset.tipo === "select") $("select", g).value = v;
      else if (g.dataset.tipo === "cantidad") Object.entries(v).forEach(([iid, n]) => { const o = $(`[data-cant="${iid}"]`, g); if (o) o.textContent = n; });
      else $$("input", g).forEach((i) => { i.checked = Array.isArray(v) ? v.includes(i.value) : i.value === v; });
    });
    $$('[data-tipo="cantidad"]').forEach(actualizarContador);
  }

  function actualizarContador(g) {
    const total = +g.dataset.total;
    const suma = $$("[data-cant]", g).reduce((a, o) => a + +o.textContent, 0);
    $("[data-suma]", g).textContent = suma;
    $$("[data-cmas]", g).forEach((b) => { b.disabled = suma >= total; });
    $$("[data-cmenos]", g).forEach((b) => { b.disabled = +$(`[data-cant="${b.dataset.cmenos}"]`, g).textContent === 0; });
    const req = $("[data-req]", g);
    req.textContent = suma === total ? "Listo" : "Obligatorio";
    req.classList.toggle("ok", suma === total);
    if (suma === total) $("[data-error]", g).textContent = "";
  }

  // Lee y valida la hoja. Devuelve la línea o null.
  function leerHoja() {
    const { item, cat } = hojaCtx;
    const nota = $("#g-nota").value.trim();
    let primerError = null;
    const marcarError = (el, msg) => { el.textContent = msg; if (!primerError) primerError = el; };

    if (cat.tipo === "pizza") {
      const sel = hojaCtx.sel;
      const fr = DIVISIONES[sel.div].slots;
      const err = $("#error-pizza");
      err.textContent = "";
      const faltan = sel.gustos.findIndex((g) => !g);
      if (faltan >= 0) {
        marcarError(err, fr.length === 1 ? "Elegí el gusto de la pizza." : `Falta elegir el gusto ${faltan + 1}.`);
        $(`#slot-${faltan}`).focus();
        return null;
      }
      const tamNombre = TAMANIOS[sel.tam].label.toLowerCase();
      const nombres = sel.gustos.map((g) => itemById[g].item.nombre);
      // agrupa gustos repetidos (ej.: ¼ + ¼ de muzza = ½ muzza)
      const partes = [];
      sel.gustos.forEach((g, i) => {
        const p = partes.find((x) => x.id === g);
        if (p) p.frac += fr[i]; else partes.push({ id: g, frac: fr[i] });
      });
      let nombre, detalles;
      if (partes.length === 1) { nombre = `Pizza ${tamNombre} de ${nombres[0].toLowerCase()}`; detalles = []; }
      else {
        nombre = `Pizza ${tamNombre} · ${partes.length === 2 && partes.every((p) => p.frac === 0.5) ? "mitad y mitad" : partes.length + " gustos"}`;
        detalles = partes.map((p) => `${FRAC[p.frac] || "¾"} ${itemById[p.id].item.nombre}`);
      }
      if (nota) detalles.push(`Aclaración: ${nota}`);
      return { itemId: item.id, nombre, detalles, sel: { raw: JSON.parse(JSON.stringify(sel)), tam: sel.tam, slots: partes, nota } };
    }

    const raw = {};
    const detalles = [];
    let sufijo = "";
    $$("[data-grupo]", $("#hoja-body")).forEach((g) => {
      const tipo = g.dataset.tipo;
      const gid = g.dataset.grupo;
      const def = gruposDe(item).find((x) => x.id === gid);
      const errEl = $("[data-error]", g);
      if (errEl) errEl.textContent = "";
      if (tipo === "radio") {
        const v = ($("input:checked", g) || {}).value;
        if (!v && g.hasAttribute("data-requerido")) marcarError(errEl, "Elegí una opción.");
        if (v) { raw[gid] = v; if (def.enNombre) sufijo += ` · ${v}`; else detalles.push(`${def.msg || def.label.replace(/^¿|\?$/g, "")}: ${v}`); }
      } else if (tipo === "check") {
        const vs = $$("input:checked", g).map((i) => i.value);
        if (vs.length) { raw[gid] = vs; detalles.push(`${vs.length > 1 ? "Extras" : "Extra"}: ${vs.join(", ")}`); }
      } else if (tipo === "select") {
        const v = $("select", g).value;
        if (!v && g.hasAttribute("data-requerido")) marcarError(errEl, "Falta elegir una opción de la lista.");
        if (v) { raw[gid] = v; detalles.push(`${def.msg || def.label}: ${v}`); }
      } else if (tipo === "texto") {
        const v = $("input", g).value.trim();
        if (!v && g.hasAttribute("data-requerido")) marcarError(errEl, "Completá este dato.");
        if (v) { raw[gid] = v; detalles.push(`${def.msg || def.label.replace(/^¿|\?$/g, "")}: ${v}`); }
      } else if (tipo === "cantidad") {
        const total = +g.dataset.total;
        const cants = {};
        let suma = 0;
        $$("[data-cant]", g).forEach((o) => { const n = +o.textContent; if (n) { cants[o.dataset.cant] = n; suma += n; } });
        if (suma !== total) marcarError(errEl, suma < total ? `Te faltan elegir ${total - suma}.` : `Elegiste ${suma - total} de más.`);
        raw[gid] = cants;
        Object.entries(cants).forEach(([iid, n]) => {
          const { item: it, cat: c } = itemById[iid];
          detalles.push(`${n} × ${nombreCompleto(it, c)}`);
        });
      }
    });
    // Limpia el texto de las etiquetas de radio ("Tamaño: Gigante (10 porciones)" queda bien así)
    if (primerError) {
      primerError.closest(".grupo").scrollIntoView({ behavior: "smooth", block: "center" });
      return null;
    }
    if (nota) detalles.push(`Aclaración: ${nota}`);
    return { itemId: item.id, nombre: nombreCompleto(item, cat) + sufijo, detalles, sel: { raw, nota } };
  }

  hoja.addEventListener("change", (e) => {
    if (!hojaCtx || hojaCtx.cat.tipo !== "pizza") return;
    const sel = hojaCtx.sel;
    if (e.target.name === "tam") { sel.tam = e.target.value; pintarDivisiones(sel); pintarSlots(sel); }
    else if (e.target.name === "div") { sel.div = e.target.value; pintarSlots(sel); }
    else if (e.target.dataset.slot != null) {
      sel.gustos[+e.target.dataset.slot] = e.target.value;
      if (e.target.value) $("#error-pizza").textContent = "";
    }
  });

  hoja.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (e.target === hoja) { hoja.close(); return; }
    if (!t) return;
    if (t.hasAttribute("data-cerrar")) { hoja.close(); return; }
    if (t.dataset.paso) {
      hojaCtx.qty = Math.max(1, Math.min(50, hojaCtx.qty + +t.dataset.paso));
      $("#hoja-cant").textContent = hojaCtx.qty;
      return;
    }
    const mas = t.dataset.cmas, menos = t.dataset.cmenos;
    if (mas || menos) {
      const g = t.closest('[data-tipo="cantidad"]');
      const o = $(`[data-cant="${mas || menos}"]`, g);
      o.textContent = Math.max(0, +o.textContent + (mas ? 1 : -1));
      actualizarContador(g);
    }
  });

  $("#hoja-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const l = leerHoja();
    if (!l) return;
    l.qty = hojaCtx.qty;
    l.key = l.itemId + "|" + JSON.stringify(l.sel);
    if (hojaCtx.editIdx != null) {
      pedido[hojaCtx.editIdx] = l;
    } else {
      const igual = pedido.find((x) => x.key === l.key);
      if (igual) igual.qty += l.qty; else pedido.push(l);
    }
    guardar();
    hoja.close();
    pintarBarra(true);
    if (pedidoDlg.open) { pintarLista(); pintarSugeridos(); }
    aviso(hojaCtx.editIdx != null ? "Cambios guardados" : "Agregado a tu pedido");
  });

  /* ---------- Diálogo del pedido ---------- */
  const pedidoDlg = $("#pedido");

  function pintarLista() {
    const ul = $("#lista");
    if (!pedido.length) {
      ul.innerHTML = '<li class="lista-vacia">Tu pedido está vacío.</li>';
      return;
    }
    ul.innerHTML = pedido.map((l, i) => {
      const p = precioLinea(l);
      const config = l.sel != null;
      return `<li>
        <div class="lista__txt">
          <p class="lista__nombre">${esc(l.nombre)}</p>
          ${l.detalles.length ? `<ul class="lista__det">${l.detalles.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}
          ${p != null ? `<p class="lista__det">${plata(p)}</p>` : ""}
        </div>
        <div class="lista__acc">
          <div class="stepper" role="group" aria-label="Cantidad de ${esc(l.nombre)}">
            <button type="button" data-lmenos="${i}" aria-label="${l.qty === 1 ? "Quitar" : "Restar uno"}">${l.qty === 1 ? '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 12H7L6 9Z" fill="currentColor"/></svg>' : "−"}</button>
            <output>${l.qty}</output>
            <button type="button" data-lmas="${i}" aria-label="Sumar uno">+</button>
          </div>
          ${config ? `<button type="button" class="lista__editar" data-leditar="${i}">Editar</button>` : ""}
        </div>
      </li>`;
    }).join("");
    const t = totalPedido();
    if (t != null && pedido.length) ul.insertAdjacentHTML("beforeend", `<li><strong class="lista__txt">Total estimado</strong><strong>${plata(t)}</strong></li>`);
  }

  /* ---------- Sugeridos: bebidas y postres ---------- */
  const ICONOS = {
    gaseosa: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 6h12l-1 5 3 6v24a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V17l3-6-1-5Z" fill="currentColor" opacity=".9"/><rect x="16" y="22" width="16" height="9" fill="#fff" opacity=".85"/></svg>',
    cerveza: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 12h20v28a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V12Z" fill="currentColor" opacity=".9"/><path d="M32 17h4a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M10 13c0-4 4-6 7-5 2-3 7-3 9 0 3-1 7 1 7 5H10Z" fill="#fff" stroke="currentColor" stroke-width="2"/></svg>',
    postre: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 30 40 16v18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-4Z" fill="currentColor" opacity=".9"/><path d="M6 30 40 16" stroke="#fff" stroke-width="2"/><path d="M6 34h34" stroke="#fff" stroke-width="2" opacity=".7"/><circle cx="36" cy="12" r="4" fill="currentColor"/></svg>'
  };
  function tipoSugerido(it, cat) {
    if (cat.id === "postres") return { tipo: "postre", label: "Postre" };
    if (/cerveza/i.test(it.nombre)) return { tipo: "cerveza", label: "Cerveza" };
    return { tipo: "gaseosa", label: "Para tomar" };
  }
  function pintarSugeridos() {
    const ids = (D.sugeridos || []).filter((id) => itemById[id]);
    const cont = $("#sugeridos");
    if (!ids.length) { cont.hidden = true; return; }
    cont.hidden = false;
    $(".sug__fila", cont).innerHTML = ids.map((id) => {
      const { item, cat } = itemById[id];
      const t = tipoSugerido(item, cat);
      const q = cantSimple(id);
      const nombre = nombreCompleto(item, cat);
      const accion = esConfigurable(item, cat)
        ? `<button type="button" class="mas" data-sabrir="${id}" aria-label="Elegir ${esc(nombre)}">Elegir</button>`
        : q
          ? `<div class="stepper" role="group" aria-label="Cantidad de ${esc(nombre)}">
              <button type="button" data-smenos="${id}" aria-label="Restar uno">−</button><output>${q}</output>
              <button type="button" data-smas="${id}" aria-label="Sumar uno">+</button></div>`
          : `<button type="button" class="mas" data-smas="${id}" aria-label="Agregar ${esc(nombre)}">+ Agregar</button>`;
      return `<li class="sug sug--${t.tipo}">
        <span class="sug__icono">${ICONOS[t.tipo]}</span>
        <span class="sug__tipo">${t.label}${item.unidad ? ` · ${item.unidad}` : ""}</span>
        <p class="sug__nombre">${esc(item.nombre.replace(/^Cerveza /, ""))}</p>
        ${accion}
      </li>`;
    }).join("");
  }

  function abrirPedido() {
    pintarEstado();
    pintarLista();
    pintarSugeridos();
    cargarDatos();
    pedidoDlg.showModal();
  }

  pedidoDlg.addEventListener("click", (e) => {
    if (e.target === pedidoDlg) { pedidoDlg.close(); return; }
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-cerrar")) { pedidoDlg.close(); return; }
    if (b.dataset.sabrir) { abrirHoja(b.dataset.sabrir); return; }
    if (b.dataset.smas || b.dataset.smenos) {
      const id = b.dataset.smas || b.dataset.smenos;
      sumarSimple(id, b.dataset.smas ? 1 : -1);
      pintarLista();
      pintarSugeridos();
      const foco = $(`[data-smas="${id}"]`, $("#sugeridos"));
      if (foco) foco.focus();
      if (b.dataset.smas) aviso("Agregado a tu pedido");
      return;
    }
    const i = +(b.dataset.lmas ?? b.dataset.lmenos ?? b.dataset.leditar);
    if (b.dataset.leditar != null) { abrirHoja(pedido[i].itemId, i); return; }
    if (b.dataset.lmas != null || b.dataset.lmenos != null) {
      const l = pedido[i];
      l.qty += b.dataset.lmas != null ? 1 : -1;
      if (l.qty <= 0) { pedido.splice(i, 1); aviso(`Quitamos ${l.nombre}`); }
      guardar();
      pintarLista();
      pintarSugeridos();
      pintarBarra();
      if (!l.sel) refrescarItem(l.itemId);
      const foco = $(`[data-lmenos="${i}"]`) || $(`[data-lmas="${i}"]`) || $("#lista");
      if (foco && foco.focus) foco.focus();
    }
  });
  pedidoDlg.addEventListener("close", () => {
    // sincroniza los botones de la carta
    D.categorias.forEach((c) => c.items.forEach((it) => { if (!esConfigurable(it, c)) refrescarItem(it.id); }));
  });

  /* ---------- Datos del cliente ---------- */
  const form = $("#datos");
  $("#f-pago").innerHTML = D.pagos.map((p) => `<option>${esc(p)}</option>`).join("");

  function cargarDatos() {
    const d = store.get("bp-cliente", null);
    if (!d) return;
    ["nombre", "telefono", "direccion", "depto", "barrio", "referencia", "pago"].forEach((k) => {
      if (d[k] && form.elements[k]) form.elements[k].value = d[k];
    });
    if (d.entrega) { const r = $(`input[name="entrega"][value="${d.entrega}"]`); if (r) r.checked = true; }
    toggleEntrega();
  }
  function toggleEntrega() {
    const delivery = form.elements.entrega.value === "Delivery";
    $("#bloque-direccion").hidden = !delivery;
    $("#aviso-retiro").hidden = delivery;
    $("#f-dir").required = delivery;
  }
  form.addEventListener("change", (e) => { if (e.target.name === "entrega") toggleEntrega(); });
  form.addEventListener("input", (e) => {
    if (e.target.getAttribute("aria-invalid") === "true") {
      e.target.removeAttribute("aria-invalid");
      const err = $("#" + e.target.getAttribute("aria-describedby"));
      if (err) err.textContent = "";
    }
  });

  function validar() {
    const reglas = [
      ["f-nombre", "e-nombre", (v) => v.length >= 2, "Contanos tu nombre."],
      ["f-tel", "e-tel", (v) => v.replace(/\D/g, "").length >= 8, "Revisá el teléfono: tiene que tener al menos 8 números."],
      ["f-dir", "e-dir", (v) => !$("#f-dir").required || v.length >= 4, "Necesitamos la dirección para el delivery."]
    ];
    let primero = null;
    reglas.forEach(([id, eid, ok, msg]) => {
      const el = $("#" + id);
      const valido = ok(el.value.trim());
      el.setAttribute("aria-describedby", eid);
      if (valido) { el.removeAttribute("aria-invalid"); $("#" + eid).textContent = ""; }
      else { el.setAttribute("aria-invalid", "true"); $("#" + eid).textContent = msg; if (!primero) primero = el; }
    });
    if (primero) { primero.focus(); primero.scrollIntoView({ behavior: "smooth", block: "center" }); }
    return !primero;
  }

  /* ---------- Mensaje de WhatsApp ---------- */
  function armarMensaje(d) {
    const ahora = new Date();
    const dos = (n) => String(n).padStart(2, "0");
    const fecha = `${["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][ahora.getDay()]} ${dos(ahora.getDate())}/${dos(ahora.getMonth() + 1)}`;
    const hora = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`;
    const nro = String(ahora.getTime()).slice(-4);
    const L = [];
    L.push(`*NUEVO PEDIDO · Boutique de Pizzas*`);
    L.push(`Pedido N.º ${nro} · ${fecha} ${hora} h`);
    L.push("");

    // agrupado por categoría, en el orden de la carta
    D.categorias.forEach((c) => {
      const lineas = pedido.filter((l) => itemById[l.itemId].cat.id === c.id);
      if (!lineas.length) return;
      L.push(`*${c.nombre.toUpperCase()}*`);
      lineas.forEach((l) => {
        L.push(`• *${l.qty} × ${l.nombre}*`);
        l.detalles.forEach((x) => L.push(x.startsWith("Aclaración:") ? `    _${x}_` : `    - ${x}`));
      });
      L.push("");
    });

    const unidades = pedido.reduce((a, l) => a + l.qty, 0);
    L.push(`_${unidades} ${unidades === 1 ? "producto" : "productos"} en total_`);
    const t = totalPedido();
    if (t != null) L.push(`*Total estimado:* ${plata(t)}`);
    L.push("");
    L.push(`*ENTREGA:* ${d.entrega}`);
    L.push(`*Nombre:* ${d.nombre}`);
    L.push(`*Teléfono:* ${d.telefono}`);
    if (d.entrega === "Delivery") {
      L.push(`*Dirección:* ${d.direccion}${d.depto ? ", " + d.depto : ""}${d.barrio ? " (" + d.barrio + ")" : ""}`);
      if (d.referencia) L.push(`*Referencia:* ${d.referencia}`);
    }
    L.push(`*Pago:* ${d.pago}`);
    if (d.aclaraciones) L.push(`*Aclaraciones:* ${d.aclaraciones}`);
    L.push("");
    L.push("Quedo a la espera del precio y la demora. ¡Gracias!");
    return L.join("\n");
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!pedido.length) { aviso("Tu pedido está vacío. Sumá algo de la carta."); return; }
    if (!validar()) return;
    const fd = new FormData(form);
    const d = Object.fromEntries(Array.from(fd.entries()).map(([k, v]) => [k, String(v).trim()]));
    store.set("bp-cliente", d);
    const url = `https://wa.me/${D.whatsapp}?text=${encodeURIComponent(armarMensaje(d))}`;
    $("#reabrir").href = url;
    const w = window.open(url, "_blank");
    pedidoDlg.close();
    $("#listo").showModal();
    if (!w) setTimeout(() => { window.location.href = url; }, 300);
  });

  $("#nuevo").addEventListener("click", () => {
    pedido = [];
    guardar();
    $("#listo").close();
    pintarCarta();
    observarSecciones();
    pintarBarra();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("#listo").addEventListener("click", (e) => { if (e.target.id === "listo") e.target.close(); });

  /* ---------- Avisos ---------- */
  let tAviso;
  function aviso(txt) {
    const t = $("#toast");
    t.textContent = txt;
    t.classList.add("ver");
    clearTimeout(tAviso);
    tAviso = setTimeout(() => t.classList.remove("ver"), 2200);
  }

  /* ---------- Eventos de la carta ---------- */
  $("#carta").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.abrir) abrirHoja(b.dataset.abrir);
    else if (b.dataset.sumar) sumarSimple(b.dataset.sumar, 1);
    else if (b.dataset.restar) sumarSimple(b.dataset.restar, -1);
  });
  $("#abrir-pedido").addEventListener("click", abrirPedido);
  $("#buscar").addEventListener("input", (e) => buscar(e.target.value));
  $("#cats").addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    if ($("#buscar").value) { $("#buscar").value = ""; buscar(""); }
  });

  /* ---------- Volver arriba ---------- */
  const btnArriba = $("#arriba");
  let tickArriba = false;
  window.addEventListener("scroll", () => {
    if (tickArriba) return;
    tickArriba = true;
    requestAnimationFrame(() => { const ver = window.scrollY >= 700; btnArriba.hidden = !ver; document.body.classList.toggle("arriba-on", ver); tickArriba = false; });
  }, { passive: true });
  btnArriba.addEventListener("click", () => {
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: suave ? "smooth" : "auto" });
    $("#intro-titulo").focus({ preventScroll: true });
  });

  /* ---------- Inicio ---------- */
  pintarCarta();
  pintarEstado();
  pintarBarra();
  observarSecciones();
  observarBarra();
  setInterval(pintarEstado, 60000);
  // Abre directo el pedido si llegan con #pedido (por ejemplo, desde un recordatorio)
  if (location.hash === "#pedido" && pedido.length) abrirPedido();
})();
