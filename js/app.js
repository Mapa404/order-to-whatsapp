/* Boutique de Pizzas · Pedidos por WhatsApp
   JavaScript sin dependencias.
   - La carta vive en js/menu.js
   - Los textos en español e inglés viven en js/i18n.js
   - El mensaje de WhatsApp sale siempre en español */
(function () {
  "use strict";

  const D = window.BOUTIQUE;
  const I = window.I18N;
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

  /* ---------- Idioma ---------- */
  let lang = store.get("bp-idioma", null) || ((navigator.language || "es").toLowerCase().startsWith("en") ? "en" : "es");
  // Texto de la interfaz, con variables {x}
  const t = (k, vars, lg = lang) => {
    let s = (I.ui[lg] && I.ui[lg][k]) ?? I.ui.es[k] ?? k;
    if (vars) Object.entries(vars).forEach(([a, b]) => { s = s.split(`{${a}}`).join(b); });
    return s;
  };
  // Texto de la carta: en español queda igual; en inglés usa la traducción si existe
  const tr = (s, lg = lang) => (lg === "en" && s != null ? I.carta[s] ?? s : s);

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
  const sinPregunta = (s) => s.replace(/^¿|\?$/g, "");

  function nombreCompleto(it, cat, lg = lang) {
    let n;
    if (lg === "en" && I.sufijoEn[cat.id]) n = `${tr(it.nombre, lg)} ${I.sufijoEn[cat.id]}`;
    else if (cat.prefijo && lg === "es") n = `${cat.prefijo} ${it.nombre.charAt(0).toLowerCase()}${it.nombre.slice(1)}`;
    else n = tr(it.nombre, lg);
    return n + (it.unidad === "porción" ? t("sufijo.porcion", null, lg) : "");
  }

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
    if (abierto) return { abierto: true };
    for (let i = 0; i < 7; i++) {
      const d = (dia + i) % 7;
      const turnos = D.horarios.filter((h) => h.dias.includes(d)).sort((a, b) => aMin(a.desde) - aMin(b.desde));
      const prox = turnos.find((h) => i > 0 || aMin(h.desde) > min);
      if (prox) {
        const [hh, mm] = prox.desde.split(":").map(Number);
        const hora = lang === "en" ? `${hh % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${hh < 12 ? "am" : "pm"}` : `${hh}${mm ? ":" + mm : ""} h`;
        const cuando = i === 0 ? t("dia.hoy") : i === 1 ? t("dia.manana") : t("dias")[d];
        return { abierto: false, texto: t("estado.abre", { cuando, hora }) };
      }
    }
    return { abierto: false, texto: "" };
  }
  function pintarEstado() {
    const e = estadoLocal();
    const el = $("#estado");
    el.classList.toggle("abierto", e.abierto);
    el.textContent = e.abierto ? t("estado.abierto") : `${t("estado.cerrado")}${e.texto ? " · " + e.texto : ""}`;
    $("#pedido-nota").textContent = e.abierto ? t("nota.abierto") : t("nota.cerrado", { texto: e.texto });
  }

  /* ---------- Descripción de cada línea del pedido ---------- */
  const DIVISIONES = {
    entera: { slots: [1] },
    mitad: { slots: [0.5, 0.5] },
    tres: { slots: [0.5, 0.25, 0.25], ayuda: true },
    cuatro: { slots: [0.25, 0.25, 0.25, 0.25], ayuda: true }
  };
  const TAMANIOS = { G: { divs: ["entera", "mitad", "tres", "cuatro"] }, CH: { divs: ["entera", "mitad"] } };
  const COLORES = ["#131313", "#7d7344", "#4a4945", "#a0955c"];
  const FRAC = { 1: "1", 0.5: "½", 0.25: "¼", 0.75: "¾" };

  // Agrupa gustos repetidos (¼ + ¼ de muzza = ½ muzza)
  function partesPizza(raw) {
    const fr = DIVISIONES[raw.div].slots;
    const partes = [];
    raw.gustos.forEach((g, i) => {
      const p = partes.find((x) => x.id === g);
      if (p) p.frac += fr[i]; else partes.push({ id: g, frac: fr[i] });
    });
    return partes;
  }

  // Arma nombre y detalles de una línea en el idioma pedido (la carta usa "es" para WhatsApp)
  function describir(l, lg = lang) {
    const { item, cat } = itemById[l.itemId];
    const detalles = [];
    const nota = l.sel && l.sel.nota;
    let nombre;
    if (cat.tipo === "pizza") {
      const raw = l.sel.raw;
      const tam = t(`tam.${raw.tam}`, null, lg);
      const tamTxt = lg === "es" ? tam.toLowerCase() : tam;
      const partes = partesPizza(raw);
      if (partes.length === 1) {
        const g = tr(itemById[partes[0].id].item.nombre, lg);
        nombre = t("pizza.de", { tam: tamTxt, x: lg === "es" ? g.toLowerCase() : g }, lg);
      } else {
        const mitad = partes.length === 2 && partes.every((p) => p.frac === 0.5);
        nombre = mitad ? t("pizza.mitad", { tam: tamTxt }, lg) : t("pizza.gustos", { tam: tamTxt, n: partes.length }, lg);
        partes.forEach((p) => detalles.push(`${FRAC[p.frac]} ${tr(itemById[p.id].item.nombre, lg)}`));
      }
    } else {
      nombre = nombreCompleto(item, cat, lg);
      const raw = (l.sel && l.sel.raw) || {};
      gruposDe(item).forEach((g) => {
        const v = raw[g.id];
        if (v == null || (Array.isArray(v) && !v.length)) return;
        const etiqueta = tr(g.msg || sinPregunta(g.label), lg);
        if (g.tipo === "radio" || g.tipo === "select") {
          if (g.enNombre) nombre += ` · ${tr(v, lg)}`;
          else detalles.push(`${etiqueta}: ${tr(v, lg)}`);
        } else if (g.tipo === "check") {
          detalles.push(`${t(v.length > 1 ? "linea.extras" : "linea.extra", null, lg)}: ${v.map((x) => tr(x, lg)).join(", ")}`);
        } else if (g.tipo === "texto") {
          detalles.push(`${etiqueta}: ${v}`);
        } else if (g.tipo === "cantidad") {
          Object.entries(v).forEach(([iid, n]) => {
            if (!itemById[iid]) return;
            const { item: it, cat: c } = itemById[iid];
            detalles.push(`${n} × ${nombreCompleto(it, c, lg)}`);
          });
        }
      });
    }
    return { nombre, detalles, nota: nota ? t("linea.nota", { x: nota }, lg) : "" };
  }

  /* ---------- Precios (opcionales, para cuando se carguen) ---------- */
  function precioLinea(l) {
    const { item, cat } = itemById[l.itemId] || {};
    if (!item) return null;
    if (cat.tipo === "pizza") {
      let total = 0;
      for (const s of partesPizza(l.sel.raw)) {
        const p = itemById[s.id] && itemById[s.id].item.prices;
        if (!p || p[l.sel.raw.tam] == null) return null;
        total += p[l.sel.raw.tam] * s.frac;
      }
      return total * l.qty;
    }
    return item.price != null ? item.price * l.qty : null;
  }
  const totalPedido = () => {
    let total = 0;
    for (const l of pedido) { const p = precioLinea(l); if (p == null) return null; total += p; }
    return total;
  };

  /* ---------- Textos fijos del HTML ---------- */
  function aplicarIdioma() {
    document.documentElement.lang = lang === "en" ? "en" : "es-AR";
    document.title = t("meta.title");
    const md = $('meta[name="description"]');
    if (md) md.setAttribute("content", t("meta.desc"));
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach((el) => { el.setAttribute("placeholder", t(el.dataset.i18nPh)); });
    $$("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
    // Medios de pago: el valor queda en español para el mensaje
    const pago = $("#f-pago");
    const actual = pago.value;
    pago.innerHTML = D.pagos.map((p) => `<option value="${esc(p)}">${esc(tr(p))}</option>`).join("");
    if (actual) pago.value = actual;
  }

  function cambiarIdioma(lg) {
    if (lg === lang) return;
    lang = lg;
    store.set("bp-idioma", lg);
    aplicarIdioma();
    pintarCarta();
    pintarEstado();
    pintarBarra();
    const q = $("#buscar").value;
    if (q) buscar(q);
    if (pedidoDlg.open) { pintarLista(); pintarSugeridos(); }
  }

  /* ---------- Carta ---------- */
  function cantSimple(id) {
    const l = pedido.find((x) => x.key === id);
    return l ? l.qty : 0;
  }

  function stepperHtml(attrMenos, attrMas, id, q, nombre) {
    return `<div class="stepper" role="group" aria-label="${esc(t("aria.cantidad", { x: nombre }))}">
      <button type="button" ${attrMenos}="${id}" aria-label="${esc(t("aria.restar"))}">−</button>
      <output aria-live="polite">${q}</output>
      <button type="button" ${attrMas}="${id}" aria-label="${esc(t("aria.sumar"))}">+</button></div>`;
  }

  function botonItem(it, cat) {
    const nombre = nombreCompleto(it, cat);
    if (esConfigurable(it, cat)) {
      return `<button type="button" class="mas" data-abrir="${it.id}" aria-label="${esc(t("aria.elegir", { x: nombre }))}">${t("btn.elegir")}</button>`;
    }
    const q = cantSimple(it.id);
    if (!q) return `<button type="button" class="mas" data-sumar="${it.id}" aria-label="${esc(t("aria.agregar", { x: nombre }))}">${t("btn.agregar")}</button>`;
    return stepperHtml("data-restar", "data-sumar", it.id, q, nombre);
  }

  function pintarItem(it, cat) {
    const tags = [];
    if (it.turno === "mediodia") tags.push(`<span class="tag">${t("tag.mediodia")}</span>`);
    if (it.turno === "noche") tags.push(`<span class="tag">${t("tag.noche")}</span>`);
    if (it.comen) tags.push(`<span class="tag tag--neutro">${esc(t("tag.comen", { x: it.comen.replace(" a ", lang === "en" ? " to " : " a ") }))}</span>`);
    if (it.nuevo) tags.push(`<span class="tag">${t("tag.nueva")}</span>`);
    if (it.unidad) tags.push(`<span class="tag tag--neutro">${t(it.unidad === "porción" ? "tag.porcion" : "tag.unidad")}</span>`);
    const precio = it.price != null ? `<p class="item__precio">${plata(it.price)}</p>` : "";
    // se busca en los dos idiomas
    const buscable = [it.nombre, it.desc, cat.nombre, tr(it.nombre, "en"), tr(it.desc, "en"), tr(cat.nombre, "en")].filter(Boolean).join(" ");
    return `<li class="item" data-item="${it.id}" data-buscar="${esc(norm(buscable))}">
      <div class="item__txt">
        <h3 class="item__nombre">${esc(tr(it.nombre))}</h3>
        ${it.desc ? `<p class="item__desc">${esc(tr(it.desc))}</p>` : ""}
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
    $("#cats").innerHTML = D.categorias.map((c) => `<li><a href="#cat-${c.id}" data-cat="${c.id}">${esc(tr(c.nombre))}</a></li>`).join("");
    $("#carta").innerHTML = D.categorias.map((c) => `
      <section class="seccion" id="cat-${c.id}" aria-labelledby="t-${c.id}">
        <h2 id="t-${c.id}">${esc(tr(c.nombre))}</h2>
        ${c.nota ? `<p class="seccion__nota">${esc(tr(c.nota))}</p>` : ""}
        <ul class="items">${c.items.map((it) => pintarItem(it, c)).join("")}</ul>
      </section>`).join("");
    observarSecciones();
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

  // Chip activo según la sección visible
  let ioSecciones = null;
  function observarSecciones() {
    if (!("IntersectionObserver" in window)) return;
    if (ioSecciones) ioSecciones.disconnect();
    const chips = {};
    $$("#cats a").forEach((a) => { chips[a.dataset.cat] = a; });
    ioSecciones = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const id = e.target.id.replace("cat-", "");
        Object.values(chips).forEach((a) => a.removeAttribute("aria-current"));
        const a = chips[id];
        if (!a) return;
        a.setAttribute("aria-current", "true");
        // centra el chip moviendo solo la fila (medido en pantalla, sirve en celu y escritorio)
        const lista = $("#cats");
        const ra = a.getBoundingClientRect();
        const rl = lista.getBoundingClientRect();
        const destino = lista.scrollLeft + (ra.left - rl.left) - (rl.width - ra.width) / 2;
        lista.scrollTo({ left: Math.max(0, destino), behavior: "smooth" });
      });
    }, { rootMargin: "-140px 0px -60% 0px" });
    $$(".seccion").forEach((s) => ioSecciones.observe(s));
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
    const txt = norm(q.trim());
    let hay = 0;
    $$(".seccion").forEach((sec) => {
      let visibles = 0;
      $$(".item", sec).forEach((li) => {
        const ok = !txt || li.dataset.buscar.includes(txt);
        li.hidden = !ok;
        if (ok) visibles++;
      });
      sec.hidden = visibles === 0;
      hay += visibles;
    });
    $("#sin-resultados").hidden = hay > 0;
  }

  /* ---------- Pedido: líneas simples ---------- */
  function sumarSimple(id, delta) {
    let l = pedido.find((x) => x.key === id);
    if (!l && delta > 0) {
      l = { key: id, itemId: id, qty: 0, sel: null };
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
    $("#abrir-pedido").setAttribute("aria-label", t("barra.aria", { n, prod: t(n === 1 ? "producto" : "productos") }));
    if (pop) { barra.classList.remove("pop"); void barra.offsetWidth; barra.classList.add("pop"); }
  }

  /* ---------- Hoja de producto ---------- */
  const hoja = $("#hoja");
  let hojaCtx = null; // { item, cat, editIdx, qty, sel }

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
    const req = g.requerido ? `<span class="grupo__req" data-req>${t("req")}</span>` : `<span class="grupo__req">${t("opc")}</span>`;
    const label = esc(tr(g.label));
    if (g.tipo === "radio" || g.tipo === "check") {
      const ops = g.desdeCategoria ? catById[g.desdeCategoria].items.map((x) => x.nombre) : g.opciones;
      const vis = ops.map((o) => tr(o));
      const type = g.tipo === "radio" ? "radio" : "checkbox";
      const cols = ops.length === 3 && vis.every((o) => o.length < 8) ? " opciones--3" : ops.length <= 4 && vis.every((o) => o.length < 22) ? " opciones--2" : "";
      return `<fieldset class="grupo" data-grupo="${g.id}" data-tipo="${g.tipo}" ${g.requerido ? "data-requerido" : ""}>
        <legend>${label} ${req}</legend>
        <div class="opciones${cols}">
          ${ops.map((o, i) => `<label class="opcion"><input type="${type}" name="g-${g.id}" value="${esc(o)}"><span>${esc(vis[i])}</span></label>`).join("")}
        </div>
        <p class="error" data-error></p>
      </fieldset>`;
    }
    if (g.tipo === "select") {
      return `<div class="grupo" data-grupo="${g.id}" data-tipo="select" ${g.requerido ? "data-requerido" : ""}>
        <label class="grupo__label" for="g-${g.id}">${label} ${req}</label>
        <select id="g-${g.id}" aria-describedby="err-${g.id}"><option value="">${t("elegiUna")}</option>${g.opciones.map((o) => `<option value="${esc(o)}">${esc(tr(o))}</option>`).join("")}</select>
        <p class="error" id="err-${g.id}" data-error></p>
      </div>`;
    }
    if (g.tipo === "texto") {
      return `<div class="grupo" data-grupo="${g.id}" data-tipo="texto" ${g.requerido ? "data-requerido" : ""}>
        <label class="grupo__label" for="g-${g.id}">${label} ${req}</label>
        <input class="texto-libre" id="g-${g.id}" aria-describedby="err-${g.id}" placeholder="${esc(g.placeholder || "")}">
        <p class="error" id="err-${g.id}" data-error></p>
      </div>`;
    }
    if (g.tipo === "cantidad") {
      const filas = g.desdeCategorias.map((cid) => {
        const c = catById[cid];
        return `<li class="sub">${esc(tr(c.nombre))}</li>` + c.items.map((x) => {
          const n = nombreCompleto(x, c);
          return `
          <li><span class="n">${esc(tr(x.nombre))}</span>
            <div class="stepper" role="group" aria-label="${esc(n)}">
              <button type="button" data-cmenos="${x.id}" aria-label="${esc(t("aria.restarX", { x: n }))}">−</button>
              <output data-cant="${x.id}">0</output>
              <button type="button" data-cmas="${x.id}" aria-label="${esc(t("aria.sumarX", { x: n }))}">+</button>
            </div></li>`;
        }).join("");
      }).join("");
      return `<div class="grupo" data-grupo="${g.id}" data-tipo="cantidad" data-total="${g.total}">
        <p class="grupo__label">${label} <span class="grupo__req" data-req>${t("req")}</span></p>
        <p class="contador" aria-live="polite" data-contador></p>
        <ul class="cant-lista">${filas}</ul>
        <p class="error" data-error role="alert"></p>
      </div>`;
    }
    return "";
  }

  function htmlPizza(sel) {
    const tamanios = Object.keys(TAMANIOS).map((k) => `
      <label class="opcion"><input type="radio" name="tam" value="${k}" ${sel.tam === k ? "checked" : ""}>
      <span>${t(`tam.${k}`)}<small>${t(`tam.${k}.ayuda`)}</small></span></label>`).join("");
    return `
      <fieldset class="grupo"><legend>${t("hoja.tamanio")}</legend><div class="opciones opciones--2">${tamanios}</div></fieldset>
      <fieldset class="grupo"><legend>${t("hoja.cuantos")}</legend><div class="division" id="divisiones"></div></fieldset>
      <div class="pizza-armado"><div id="pizza-dibujo"></div><div class="slots" id="slots"></div></div>
      <p class="error" id="error-pizza" role="alert"></p>`;
  }

  function pintarDivisiones(sel) {
    const tm = TAMANIOS[sel.tam];
    if (!tm.divs.includes(sel.div)) sel.div = "mitad";
    $("#divisiones").innerHTML = tm.divs.map((k) => {
      const ayuda = DIVISIONES[k].ayuda ? `<small>${t(`div.${k}.ayuda`)}</small>` : "";
      return `<label class="opcion"><input type="radio" name="div" value="${k}" ${sel.div === k ? "checked" : ""}>
        <span>${svgPizza(k, true)}${t(`div.${k}`)}${ayuda}</span></label>`;
    }).join("");
  }

  function pintarSlots(sel) {
    const fr = DIVISIONES[sel.div].slots;
    // ajusta la cantidad de gustos conservando los ya elegidos
    sel.gustos = fr.map((_, i) => sel.gustos[i] || "");
    $("#pizza-dibujo").innerHTML = svgPizza(sel.div, false);
    const opciones = pizzas.map((p) => `<option value="${p.id}">${esc(tr(p.nombre))}</option>`).join("");
    $("#slots").innerHTML = fr.map((f, i) => `
      <div class="slot">
        <label for="slot-${i}"><span class="slot__punto" style="background:${COLORES[i]}" aria-hidden="true">${i + 1}</span>
          ${fr.length === 1 ? t("hoja.gusto") : t("hoja.gustoN", { n: i + 1, f: FRAC[f] })}</label>
        <select id="slot-${i}" data-slot="${i}" aria-describedby="error-pizza"><option value="">${t("hoja.elegiGusto")}</option>${opciones}</select>
      </div>`).join("");
    sel.gustos.forEach((g, i) => { $(`#slot-${i}`).value = g; });
  }

  function placeholderNota(cat) {
    if (cat.tipo === "pizza") return t("ph.pizza");
    if (cat.id === "bebidas") return t("ph.bebida");
    if (cat.id === "postres") return t("ph.postre");
    return t("ph.otro");
  }

  function abrirHoja(id, editIdx) {
    const { item, cat } = itemById[id];
    const linea = editIdx != null ? pedido[editIdx] : null;
    hojaCtx = { item, cat, editIdx, qty: linea ? linea.qty : 1, sel: null };

    $("#hoja-cat").textContent = cat.tipo === "pizza" ? t("hoja.pizza") : tr(cat.nombre);
    $("#hoja-titulo").textContent = cat.tipo === "pizza" ? t("hoja.armaPizza") : nombreCompleto(item, cat);
    $("#hoja-desc").textContent = cat.tipo === "pizza" ? "" : tr(item.desc) || "";
    $("#hoja-ok").textContent = linea ? t("hoja.guardar") : t("hoja.agregar");
    $("#hoja-cant").textContent = hojaCtx.qty;

    let html;
    if (cat.tipo === "pizza") {
      const sel = linea ? JSON.parse(JSON.stringify(linea.sel.raw)) : { tam: "G", div: "entera", gustos: [item.id] };
      hojaCtx.sel = sel;
      html = htmlPizza(sel);
    } else {
      html = gruposDe(item).map(htmlGrupo).join("");
    }
    html += `<div class="grupo"><label class="grupo__label" for="g-nota">${t("hoja.nota")} <span class="grupo__req">${t("opc")}</span></label>
      <input class="texto-libre" id="g-nota" placeholder="${esc(placeholderNota(cat))}"></div>`;
    $("#hoja-body").innerHTML = html;

    if (cat.tipo === "pizza") { pintarDivisiones(hojaCtx.sel); pintarSlots(hojaCtx.sel); }
    $$('[data-tipo="cantidad"]', $("#hoja-body")).forEach(actualizarContador);
    if (linea) restaurarSel(linea);

    hoja.showModal();
    $("#hoja-body").scrollTop = 0;
  }

  function restaurarSel(l) {
    $("#g-nota").value = l.sel.nota || "";
    if (hojaCtx.cat.tipo === "pizza") return;
    Object.entries(l.sel.raw || {}).forEach(([gid, v]) => {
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
    $("[data-contador]", g).textContent = t("contador", { n: suma, t: total });
    $$("[data-cmas]", g).forEach((b) => { b.disabled = suma >= total; });
    $$("[data-cmenos]", g).forEach((b) => { b.disabled = +$(`[data-cant="${b.dataset.cmenos}"]`, g).textContent === 0; });
    const req = $("[data-req]", g);
    req.textContent = suma === total ? t("listo") : t("req");
    req.classList.toggle("ok", suma === total);
    if (suma === total) $("[data-error]", g).textContent = "";
  }

  // Lee y valida la hoja. Devuelve { itemId, sel } o null.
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
      const falta = sel.gustos.findIndex((g) => !g);
      if (falta >= 0) {
        marcarError(err, fr.length === 1 ? t("err.gustoPizza") : t("err.gustoN", { n: falta + 1 }));
        $(`#slot-${falta}`).focus();
        return null;
      }
      return { itemId: item.id, sel: { raw: JSON.parse(JSON.stringify(sel)), nota } };
    }

    const raw = {};
    $$("[data-grupo]", $("#hoja-body")).forEach((g) => {
      const tipo = g.dataset.tipo;
      const gid = g.dataset.grupo;
      const errEl = $("[data-error]", g);
      if (errEl) errEl.textContent = "";
      if (tipo === "radio") {
        const v = ($("input:checked", g) || {}).value;
        if (!v && g.hasAttribute("data-requerido")) marcarError(errEl, t("err.opcion"));
        if (v) raw[gid] = v;
      } else if (tipo === "check") {
        const vs = $$("input:checked", g).map((i) => i.value);
        if (vs.length) raw[gid] = vs;
      } else if (tipo === "select") {
        const v = $("select", g).value;
        if (!v && g.hasAttribute("data-requerido")) marcarError(errEl, t("err.lista"));
        if (v) raw[gid] = v;
      } else if (tipo === "texto") {
        const v = $("input", g).value.trim();
        if (!v && g.hasAttribute("data-requerido")) marcarError(errEl, t("err.dato"));
        if (v) raw[gid] = v;
      } else if (tipo === "cantidad") {
        const total = +g.dataset.total;
        const cants = {};
        let suma = 0;
        $$("[data-cant]", g).forEach((o) => { const n = +o.textContent; if (n) { cants[o.dataset.cant] = n; suma += n; } });
        if (suma !== total) marcarError(errEl, suma < total ? t("err.faltan", { n: total - suma }) : t("err.demas", { n: suma - total }));
        raw[gid] = cants;
      }
    });
    if (primerError) {
      primerError.closest(".grupo").scrollIntoView({ behavior: "smooth", block: "center" });
      return null;
    }
    return { itemId: item.id, sel: { raw, nota } };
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
    const b = e.target.closest("button");
    if (e.target === hoja) { hoja.close(); return; }
    if (!b) return;
    if (b.hasAttribute("data-cerrar")) { hoja.close(); return; }
    if (b.dataset.paso) {
      hojaCtx.qty = Math.max(1, Math.min(50, hojaCtx.qty + +b.dataset.paso));
      $("#hoja-cant").textContent = hojaCtx.qty;
      return;
    }
    const mas = b.dataset.cmas, menos = b.dataset.cmenos;
    if (mas || menos) {
      const g = b.closest('[data-tipo="cantidad"]');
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
    aviso(hojaCtx.editIdx != null ? t("toast.guardado") : t("toast.agregado"));
  });

  /* ---------- Diálogo del pedido ---------- */
  const pedidoDlg = $("#pedido");
  const ICONO_TACHO = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 12H7L6 9Z" fill="currentColor"/></svg>';

  function pintarLista() {
    const ul = $("#lista");
    if (!pedido.length) {
      ul.innerHTML = `<li class="lista-vacia">${t("pedido.vacio")}</li>`;
      return;
    }
    ul.innerHTML = pedido.map((l, i) => {
      const p = precioLinea(l);
      const d = describir(l);
      const det = d.nota ? [...d.detalles, d.nota] : d.detalles;
      return `<li>
        <div class="lista__txt">
          <p class="lista__nombre">${esc(d.nombre)}</p>
          ${det.length ? `<ul class="lista__det">${det.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
          ${p != null ? `<p class="lista__det">${plata(p)}</p>` : ""}
        </div>
        <div class="lista__acc">
          <div class="stepper" role="group" aria-label="${esc(t("aria.cantidad", { x: d.nombre }))}">
            <button type="button" data-lmenos="${i}" aria-label="${esc(l.qty === 1 ? t("aria.quitar") : t("aria.restar"))}">${l.qty === 1 ? ICONO_TACHO : "−"}</button>
            <output>${l.qty}</output>
            <button type="button" data-lmas="${i}" aria-label="${esc(t("aria.sumar"))}">+</button>
          </div>
          ${l.sel ? `<button type="button" class="lista__editar" data-leditar="${i}">${t("pedido.editar")}<span class="sr-only"> ${esc(d.nombre)}</span></button>` : ""}
        </div>
      </li>`;
    }).join("");
    const total = totalPedido();
    if (total != null && pedido.length) ul.insertAdjacentHTML("beforeend", `<li><strong class="lista__txt">${t("pedido.total")}</strong><strong>${plata(total)}</strong></li>`);
  }

  /* ---------- Sugeridos: bebidas y postres ---------- */
  const ICONOS = {
    gaseosa: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 6h12l-1 5 3 6v24a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V17l3-6-1-5Z" fill="currentColor" opacity=".9"/><rect x="16" y="22" width="16" height="9" fill="#fff" opacity=".85"/></svg>',
    cerveza: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 12h20v28a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V12Z" fill="currentColor" opacity=".9"/><path d="M32 17h4a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M10 13c0-4 4-6 7-5 2-3 7-3 9 0 3-1 7 1 7 5H10Z" fill="#fff" stroke="currentColor" stroke-width="2"/></svg>',
    postre: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 30 40 16v18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-4Z" fill="currentColor" opacity=".9"/><path d="M6 30 40 16" stroke="#fff" stroke-width="2"/><path d="M6 34h34" stroke="#fff" stroke-width="2" opacity=".7"/><circle cx="36" cy="12" r="4" fill="currentColor"/></svg>'
  };
  function tipoSugerido(it, cat) {
    if (cat.id === "postres") return { tipo: "postre", label: t("sug.postre") };
    if (/cerveza/i.test(it.nombre)) return { tipo: "cerveza", label: t("sug.cerveza") };
    return { tipo: "gaseosa", label: t("sug.tomar") };
  }
  function pintarSugeridos() {
    const ids = (D.sugeridos || []).filter((id) => itemById[id]);
    const cont = $("#sugeridos");
    if (!ids.length) { cont.hidden = true; return; }
    cont.hidden = false;
    $(".sug__fila", cont).innerHTML = ids.map((id) => {
      const { item, cat } = itemById[id];
      const tp = tipoSugerido(item, cat);
      const q = cantSimple(id);
      const nombre = nombreCompleto(item, cat);
      const visible = tr(item.nombre).replace(/^Cerveza | beer$/g, "");
      const accion = esConfigurable(item, cat)
        ? `<button type="button" class="mas" data-sabrir="${id}" aria-label="${esc(t("aria.elegir", { x: nombre }))}">${t("btn.elegir")}</button>`
        : q
          ? stepperHtml("data-smenos", "data-smas", id, q, nombre)
          : `<button type="button" class="mas" data-smas="${id}" aria-label="${esc(t("aria.agregar", { x: nombre }))}">${t("btn.agregar")}</button>`;
      const unidad = item.unidad ? ` · ${t(item.unidad === "porción" ? "sug.porcion" : "sug.unidad")}` : "";
      return `<li class="sug sug--${tp.tipo}">
        <span class="sug__icono">${ICONOS[tp.tipo]}</span>
        <span class="sug__tipo">${tp.label}${unidad}</span>
        <p class="sug__nombre">${esc(visible)}</p>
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
      if (b.dataset.smas) aviso(t("toast.agregado"));
      return;
    }
    const i = +(b.dataset.lmas ?? b.dataset.lmenos ?? b.dataset.leditar);
    if (b.dataset.leditar != null) { abrirHoja(pedido[i].itemId, i); return; }
    if (b.dataset.lmas != null || b.dataset.lmenos != null) {
      const l = pedido[i];
      l.qty += b.dataset.lmas != null ? 1 : -1;
      if (l.qty <= 0) { pedido.splice(i, 1); aviso(t("toast.quitado", { x: describir(l).nombre })); }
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

  function cargarDatos() {
    const d = store.get("bp-cliente", null);
    if (!d) { toggleEntrega(); return; }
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
      const err = $("#" + e.target.dataset.error);
      if (err) err.textContent = "";
    }
  });

  function validar() {
    const reglas = [
      ["f-nombre", "e-nombre", (v) => v.length >= 2, "err.nombre"],
      ["f-tel", "e-tel", (v) => v.replace(/\D/g, "").length >= 8, "err.tel"],
      ["f-dir", "e-dir", (v) => !$("#f-dir").required || v.length >= 4, "err.dir"]
    ];
    let primero = null;
    reglas.forEach(([id, eid, ok, msg]) => {
      const el = $("#" + id);
      el.dataset.error = eid;
      if (ok(el.value.trim())) { el.removeAttribute("aria-invalid"); $("#" + eid).textContent = ""; }
      else { el.setAttribute("aria-invalid", "true"); $("#" + eid).textContent = t(msg); if (!primero) primero = el; }
    });
    if (primero) { primero.focus(); primero.scrollIntoView({ behavior: "smooth", block: "center" }); }
    return !primero;
  }

  /* ---------- Mensaje de WhatsApp (siempre en español) ---------- */
  function armarMensaje(d) {
    const ahora = new Date();
    const dos = (n) => String(n).padStart(2, "0");
    const fecha = `${["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][ahora.getDay()]} ${dos(ahora.getDate())}/${dos(ahora.getMonth() + 1)}`;
    const hora = `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`;
    const nro = String(ahora.getTime()).slice(-4);
    const L = [];
    L.push("*NUEVO PEDIDO · Boutique de Pizzas*");
    L.push(`Pedido N.º ${nro} · ${fecha} ${hora} h`);
    if (lang === "en") L.push("_El cliente usó la web en inglés: conviene responderle en inglés._");
    L.push("");

    // agrupado por categoría, en el orden de la carta
    D.categorias.forEach((c) => {
      const lineas = pedido.filter((l) => itemById[l.itemId].cat.id === c.id);
      if (!lineas.length) return;
      L.push(`*${c.nombre.toUpperCase()}*`);
      lineas.forEach((l) => {
        const x = describir(l, "es");
        L.push(`• *${l.qty} × ${x.nombre}*`);
        x.detalles.forEach((det) => L.push(`    - ${det}`));
        if (x.nota) L.push(`    _${x.nota}_`);
      });
      L.push("");
    });

    const unidades = pedido.reduce((a, l) => a + l.qty, 0);
    L.push(`_${unidades} ${unidades === 1 ? "producto" : "productos"} en total_`);
    const total = totalPedido();
    if (total != null) L.push(`*Total estimado:* ${plata(total)}`);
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
    if (!pedido.length) { aviso(t("toast.vacio")); return; }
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
    pintarBarra();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("#listo").addEventListener("click", (e) => { if (e.target.id === "listo") e.target.close(); });

  /* ---------- Avisos ---------- */
  let tAviso;
  function aviso(txt) {
    const el = $("#toast");
    el.textContent = txt;
    el.classList.add("ver");
    clearTimeout(tAviso);
    tAviso = setTimeout(() => el.classList.remove("ver"), 2200);
  }

  /* ---------- Eventos ---------- */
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
    if (!e.target.closest("a")) return;
    if ($("#buscar").value) { $("#buscar").value = ""; buscar(""); }
  });
  $$("[data-lang]").forEach((b) => b.addEventListener("click", () => cambiarIdioma(b.dataset.lang)));

  /* ---------- Volver arriba ---------- */
  const btnArriba = $("#arriba");
  let tickArriba = false;
  window.addEventListener("scroll", () => {
    if (tickArriba) return;
    tickArriba = true;
    requestAnimationFrame(() => {
      const ver = window.scrollY >= 700;
      btnArriba.hidden = !ver;
      document.body.classList.toggle("arriba-on", ver);
      tickArriba = false;
    });
  }, { passive: true });
  btnArriba.addEventListener("click", () => {
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: suave ? "smooth" : "auto" });
    $("#intro-titulo").focus({ preventScroll: true });
  });

  /* ---------- Inicio ---------- */
  aplicarIdioma();
  pintarCarta();
  pintarEstado();
  pintarBarra();
  observarBarra();
  setInterval(pintarEstado, 60000);
  // Abre directo el pedido si llegan con #pedido (por ejemplo, desde un recordatorio)
  if (location.hash === "#pedido" && pedido.length) abrirPedido();
})();
