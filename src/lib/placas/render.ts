import { canvasRGB, imageDataRGB } from "stackblur-canvas";
import { claveLogo, type DatosPlaca } from "./datos";
import { MEDIDAS, rectFoto, type Encuadre, type Tamano } from "./encuadre";
import { BLANCO, NEGRO, ROJO, contraste, esRojizo, textoSobre, type EstiloPlaca, type FormatoPlaca } from "./estilo";

export type OpcionesPlaca = EstiloPlaca & {
  foto: string;
  encuadre: Encuadre;
  /** Cuánto baja la etiqueta gigante desde su lugar, en fracción del alto. */
  bajarGigante: number;
  fuentes: { anton: string; inter: string; ancha: string; fina: string };
  /** Si mientras cargaba la foto se pidió otro dibujo, este se descarta. */
  vigente?: () => boolean;
};

type Ctx = CanvasRenderingContext2D;
type Caja = { x: number; y: number; ancho: number; alto: number };

const USUARIO = "@POSSE_AUTOMOTORES";
const MARGEN = 60;
const RADIO_CARD = 40;
const DESENFOQUE = 28;
// En la historia, Instagram tapa arriba (nombre de la cuenta) y abajo (responder): ahí no va nada.
const ZONA: Record<FormatoPlaca, { arriba: number; abajo: number }> = {
  post: { arriba: 60, abajo: 40 },
  historia: { arriba: 230, abajo: 250 },
};
// Logos de un solo color que se pierden sobre una card roja o naranja: llevan fondo blanco.
const LOGOS_ROJOS = new Set(["honda", "toyota", "ktm"]);
// El de Renault trae el nombre en blanco debajo, que sobre una card clara no se ve: se usa solo el rombo.
const RECORTE_LOGO: Record<string, Caja> = { renault: { x: 73, y: 0, ancho: 108, alto: 126 } };

/* ---------- Carga ---------- */

const LADO_MAX = 3000; // Fotos más grandes se achican una vez: el celular no aguanta varias de 12 MP en memoria.
const fotos = new Map<string, Promise<HTMLCanvasElement | HTMLImageElement>>();
const logos = new Map<string, Promise<HTMLImageElement | null>>();

function cargarImagen(url: string): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const img = new Image();
    // Supabase contesta con Access-Control-Allow-Origin: *, así el canvas se puede exportar.
    img.crossOrigin = "anonymous";
    img.onload = () => resolver(img);
    img.onerror = () => rechazar(new Error(`No se pudo cargar ${url}`));
    img.src = url;
  });
}

function nuevoCanvas(ancho: number, alto: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(ancho));
  canvas.height = Math.max(1, Math.round(alto));
  return [canvas, contexto(canvas)];
}

function contexto(canvas: HTMLCanvasElement): Ctx {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador no puede dibujar la placa");
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

export function cargarFoto(url: string): Promise<HTMLCanvasElement | HTMLImageElement> {
  const guardada = fotos.get(url);
  if (guardada) return guardada;
  const pedido = cargarImagen(url).then((img) => {
    const escala = LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight);
    if (escala >= 1) return img;
    const [chica, ctx] = nuevoCanvas(img.naturalWidth * escala, img.naturalHeight * escala);
    ctx.drawImage(img, 0, 0, chica.width, chica.height);
    return chica;
  });
  fotos.set(url, pedido);
  pedido.catch(() => fotos.delete(url)); // Así se puede reintentar.
  if (fotos.size > 4) fotos.delete(fotos.keys().next().value!);
  return pedido;
}

export const tamanoFoto = (f: HTMLCanvasElement | HTMLImageElement): Tamano =>
  f instanceof HTMLImageElement ? { ancho: f.naturalWidth, alto: f.naturalHeight } : { ancho: f.width, alto: f.height };

function cargarLogo(marca: string): Promise<HTMLImageElement | null> {
  const clave = claveLogo(marca);
  if (!clave) return Promise.resolve(null);
  let pedido = logos.get(clave);
  if (!pedido) {
    pedido = cargarImagen(`/marcas/${clave}.png`).catch(() => {
      logos.delete(clave);
      return null; // Sin logo va el nombre en texto.
    });
    logos.set(clave, pedido);
  }
  return pedido;
}

async function esperarFuentes({ anton, inter, ancha, fina }: OpcionesPlaca["fuentes"]): Promise<void> {
  const muestra = "AÁÉÑ@0·";
  await Promise.all([`400 40px ${anton}`, `500 40px ${inter}`, `800 40px ${inter}`, `900 expanded 40px ${ancha}`, `400 40px ${fina}`].map((f) => document.fonts.load(f, muestra)));
}

/* ---------- Herramientas de dibujo ---------- */

function trazarCaja(ctx: Ctx, { x, y, ancho, alto }: Caja, radio: number) {
  const r = Math.min(radio, ancho / 2, alto / 2);
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + ancho, y, x + ancho, y + alto, r);
  ctx.arcTo(x + ancho, y + alto, x, y + alto, r);
  ctx.arcTo(x, y + alto, x, y, r);
  ctx.arcTo(x, y, x + ancho, y, r);
  ctx.closePath();
}

function llenarCaja(ctx: Ctx, caja: Caja, radio: number, relleno: string | CanvasGradient) {
  ctx.beginPath();
  trazarCaja(ctx, caja, radio);
  ctx.fillStyle = relleno;
  ctx.fill();
}

function conSombra(ctx: Ctx, color: string, difusion: number, bajada: number, dibujar: () => void) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = difusion;
  ctx.shadowOffsetY = bajada;
  dibujar();
  ctx.restore();
}

function degrade(ctx: Ctx, y0: number, y1: number, pasos: Array<[number, string]>): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [pos, color] of pasos) g.addColorStop(pos, color);
  return g;
}

/** Tamaño de letra con el que las mayúsculas miden `alto` px. */
function tamanoPorAltura(ctx: Ctx, fuente: string, alto: number): number {
  ctx.font = `400 100px ${fuente}`;
  return (alto * 100) / ctx.measureText("H").actualBoundingBoxAscent;
}

/** Pone la fuente y la achica si el texto no entra. Devuelve el tamaño usado. */
function ajustarFuente(ctx: Ctx, texto: string, peso: number, fuente: string, tamano: number, anchoMax: number): number {
  ctx.font = `${peso} ${tamano}px ${fuente}`;
  const ancho = ctx.measureText(texto).width;
  const final = ancho > anchoMax ? (tamano * anchoMax) / ancho : tamano;
  ctx.font = `${peso} ${final}px ${fuente}`;
  return final;
}

function estrella(ctx: Ctx, cx: number, cy: number, radio: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radio : radio * 0.48;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = "#FFC21A";
  ctx.lineJoin = "round";
  ctx.lineWidth = radio * 0.22;
  ctx.fill();
  ctx.stroke();
}

/* ---------- Foto ---------- */

/** Foto espejada hacia los cuatro lados y desenfocada: rellena lo que la foto no llega a cubrir. */
function rellenoDesenfocado(foto: CanvasImageSource, r: Caja, W: number, H: number): HTMLCanvasElement {
  const E = 0.1;
  const [chico, ctx] = nuevoCanvas(W * E, H * E);
  ctx.scale(E, E);
  for (const i of [-1, 0, 1]) {
    for (const j of [-1, 0, 1]) {
      ctx.save();
      ctx.translate(r.x + r.ancho / 2 + i * r.ancho, r.y + r.alto / 2 + j * r.alto);
      ctx.scale(i ? -1 : 1, j ? -1 : 1);
      ctx.drawImage(foto, -r.ancho / 2, -r.alto / 2, r.ancho, r.alto);
      ctx.restore();
    }
  }
  canvasRGB(chico, 0, 0, chico.width, chico.height, 9);
  return chico;
}

function dibujarFoto(ctx: Ctx, foto: HTMLCanvasElement | HTMLImageElement, r: Caja, W: number, H: number) {
  const huecos = { izq: r.x > 0, der: r.x + r.ancho < W, arriba: r.y > 0, abajo: r.y + r.alto < H };
  if (!Object.values(huecos).some(Boolean)) {
    ctx.drawImage(foto, r.x, r.y, r.ancho, r.alto);
    return;
  }

  ctx.drawImage(rellenoDesenfocado(foto, r, W, H), 0, 0, W, H);
  // Los bordes que quedan a la vista se funden con el relleno, para que no se note el corte.
  const [capa, c] = nuevoCanvas(W, H);
  c.drawImage(foto, r.x, r.y, r.ancho, r.alto);
  c.globalCompositeOperation = "destination-out";
  const F = 90;
  const fundir = (x0: number, y0: number, x1: number, y1: number) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  };
  if (huecos.izq) fundir(r.x, 0, r.x + F, 0);
  if (huecos.der) fundir(r.x + r.ancho, 0, r.x + r.ancho - F, 0);
  if (huecos.arriba) fundir(0, r.y, 0, r.y + F);
  if (huecos.abajo) fundir(0, r.y + r.alto, 0, r.y + r.alto - F);
  ctx.drawImage(capa, 0, 0);
}

/* ---------- Liquid Glass ---------- */

/** El fondo que queda detrás de la card, desenfocado y con más color. */
function vidrioDesenfocado(ctx: Ctx, caja: Caja) {
  const fondo = ctx.canvas;
  if (typeof ctx.filter === "string") {
    // Hay que copiar el fondo antes: dibujar un canvas sobre sí mismo con filtro no es confiable en todos lados.
    const [copia, c] = nuevoCanvas(fondo.width, fondo.height);
    c.drawImage(fondo, 0, 0);
    ctx.filter = `blur(${DESENFOQUE}px) saturate(160%)`;
    ctx.drawImage(copia, 0, 0);
    ctx.filter = "none";
    return;
  }

  // Safari no tiene ctx.filter: mismo efecto a un cuarto de tamaño, con margen para que el borde no se aclare.
  const E = 0.25;
  const M = DESENFOQUE * 3;
  const x = Math.max(0, caja.x - M);
  const y = Math.max(0, caja.y - M);
  const ancho = Math.min(fondo.width, caja.x + caja.ancho + M) - x;
  const alto = Math.min(fondo.height, caja.y + caja.alto + M) - y;
  const [chico, c] = nuevoCanvas(ancho * E, alto * E);
  c.drawImage(fondo, x, y, ancho, alto, 0, 0, chico.width, chico.height);
  const pixeles = c.getImageData(0, 0, chico.width, chico.height);
  // Un radio r de stackblur equivale a un blur gaussiano de r / √6.
  imageDataRGB(pixeles, 0, 0, chico.width, chico.height, Math.round(DESENFOQUE * E * Math.sqrt(6)));
  const d = pixeles.data;
  for (let i = 0; i < d.length; i += 4) {
    const gris = 0.213 * d[i] + 0.715 * d[i + 1] + 0.072 * d[i + 2];
    for (let k = 0; k < 3; k++) d[i + k] = gris + (d[i + k] - gris) * 1.6;
  }
  c.putImageData(pixeles, 0, 0);
  ctx.drawImage(chico, x, y, ancho, alto);
}

function dibujarGlass(ctx: Ctx, caja: Caja, variante: EstiloPlaca["glass"]) {
  // La sombra va solo por fuera: por dentro ensuciaría el vidrio.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
  trazarCaja(ctx, caja, RADIO_CARD);
  ctx.clip("evenodd");
  conSombra(ctx, "rgba(0,0,0,0.35)", 44, 14, () => llenarCaja(ctx, caja, RADIO_CARD, "#000"));
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  trazarCaja(ctx, caja, RADIO_CARD);
  ctx.clip();
  vidrioDesenfocado(ctx, caja);
  const { x, y, ancho, alto } = caja;
  ctx.fillStyle = variante === "clara" ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.25)";
  ctx.fillRect(x, y, ancho, alto);
  ctx.fillStyle = degrade(ctx, y, y + alto * 0.5, [
    [0, `rgba(255,255,255,${variante === "clara" ? 0.32 : 0.2})`],
    [1, "rgba(255,255,255,0)"],
  ]);
  ctx.fillRect(x, y, ancho, alto);
  ctx.restore();

  const borde = ctx.createLinearGradient(x, y, x + ancho, y + alto);
  borde.addColorStop(0, "rgba(255,255,255,0.85)");
  borde.addColorStop(0.45, "rgba(255,255,255,0.18)");
  borde.addColorStop(1, "rgba(255,255,255,0.6)");
  ctx.beginPath();
  trazarCaja(ctx, { x: x + 1, y: y + 1, ancho: ancho - 2, alto: alto - 2 }, RADIO_CARD - 1);
  ctx.strokeStyle = borde;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/* ---------- Card ---------- */

function dibujarLogo(ctx: Ctx, marca: string, logo: HTMLImageElement | null, caja: Caja, color: string, sobreRojo: boolean, anton: string) {
  const cx = caja.x + caja.ancho / 2;
  const cy = caja.y + caja.alto / 2;
  if (!logo) {
    ajustarFuente(ctx, marca, 400, anton, 40, caja.ancho);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(marca, cx, cy);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    return;
  }
  const clave = claveLogo(marca)!;
  const placa = sobreRojo && LOGOS_ROJOS.has(clave);
  if (placa) llenarCaja(ctx, caja, 22, BLANCO);
  const r = RECORTE_LOGO[clave] ?? { x: 0, y: 0, ancho: logo.naturalWidth, alto: logo.naturalHeight };
  const aire = placa ? 14 : 0;
  const escala = Math.min((caja.ancho - aire * 2) / r.ancho, (caja.alto - aire * 2) / r.alto);
  const w = r.ancho * escala;
  const h = r.alto * escala;
  ctx.drawImage(logo, r.x, r.y, r.ancho, r.alto, cx - w / 2, cy - h / 2, w, h);
}

type Chip = { texto: string; fondo: string; color: string; borde?: string };

function dibujarChips(ctx: Ctx, chips: Chip[], x: number, y: number, alto: number, anchoMax: number, anton: string) {
  const AIRE = 26;
  const SEPARACION = 16;
  let letra = tamanoPorAltura(ctx, anton, alto * 0.52);
  ctx.font = `400 ${letra}px ${anton}`;
  const fijo = chips.length * AIRE * 2 + (chips.length - 1) * SEPARACION;
  const textos = chips.reduce((suma, c) => suma + ctx.measureText(c.texto).width, 0);
  // Con precio y 4 chips puede no entrar: se achica la letra de todos por igual.
  if (textos + fijo > anchoMax) letra *= (anchoMax - fijo) / textos;
  ctx.font = `400 ${letra}px ${anton}`;
  const mayuscula = ctx.measureText("H").actualBoundingBoxAscent;
  for (const chip of chips) {
    const ancho = ctx.measureText(chip.texto).width + AIRE * 2;
    llenarCaja(ctx, { x, y, ancho, alto }, 20, chip.fondo);
    if (chip.borde) {
      ctx.beginPath();
      trazarCaja(ctx, { x: x + 1.5, y: y + 1.5, ancho: ancho - 3, alto: alto - 3 }, 18.5);
      ctx.strokeStyle = chip.borde;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = chip.color;
    ctx.fillText(chip.texto, x + AIRE, y + (alto + mayuscula) / 2);
    x += ancho + SEPARACION;
  }
}

function dibujarPastilla(ctx: Ctx, texto: string, x: number, y: number, clara: boolean, color: string, anton: string) {
  const alto = 58;
  const letra = tamanoPorAltura(ctx, anton, 28);
  ctx.font = `400 ${letra}px ${anton}`;
  const ancho = Math.min(ctx.measureText(texto).width, 760) + 96;
  conSombra(ctx, "rgba(0,0,0,0.22)", 16, 5, () => llenarCaja(ctx, { x, y, ancho, alto }, alto / 2, clara ? BLANCO : ROJO));
  estrella(ctx, x + 40, y + alto / 2 + 1, 14);
  ajustarFuente(ctx, texto, 400, anton, letra, 760);
  ctx.fillStyle = clara ? color : BLANCO;
  ctx.fillText(texto, x + 68, y + (alto + ctx.measureText("H").actualBoundingBoxAscent) / 2);
}

function dibujarCard(ctx: Ctx, datos: DatosPlaca, o: OpcionesPlaca, logo: HTMLImageElement | null, W: number, H: number) {
  const { anton, inter } = o.fuentes;
  const TITULO = 62;
  const CHIP = 62;
  const RELLENO = { x: 32, arriba: 42, abajo: 28 };

  const solida = o.card === "solido";
  const rojiza = solida && esRojizo(o.color);
  const texto = solida ? textoSobre(o.color) : BLANCO;
  // Un chip negro sobre una card casi negra no se vería.
  const chipNegro = solida && contraste(o.color, NEGRO) < 1.5 ? "#333338" : NEGRO;

  const chips: Chip[] = [
    { texto: datos.km, fondo: rojiza ? BLANCO : ROJO, color: rojiza ? ROJO : BLANCO },
    { texto: datos.anio, fondo: chipNegro, color: BLANCO },
    { texto: datos.caja, fondo: chipNegro, color: BLANCO },
    { texto: datos.precio, fondo: "rgba(0,0,0,0)", color: texto, borde: texto },
  ].filter((c) => c.texto !== "");

  const altoTextos = TITULO + 48;
  const alto = RELLENO.arriba + altoTextos + (chips.length ? 24 + CHIP : 0) + RELLENO.abajo;
  const caja: Caja = { x: MARGEN, y: H - ZONA[o.formato].abajo - alto, ancho: W - MARGEN * 2, alto };

  if (solida) conSombra(ctx, "rgba(0,0,0,0.35)", 44, 14, () => llenarCaja(ctx, caja, RADIO_CARD, o.color));
  else if (o.card === "glass") dibujarGlass(ctx, caja, o.glass);

  const izquierda = caja.x + RELLENO.x;
  const util = caja.ancho - RELLENO.x * 2;
  const y = caja.y + RELLENO.arriba;

  const contenido = () => {
    const anchoLogo = datos.marca ? 156 : 0;
    if (datos.marca) {
      const cajaLogo = { x: izquierda, y, ancho: anchoLogo, alto: altoTextos };
      dibujarLogo(ctx, datos.marca, logo, cajaLogo, texto, rojiza, anton);
    }
    const x = izquierda + (anchoLogo ? anchoLogo + 30 : 0);
    const disponible = caja.x + caja.ancho - RELLENO.x - x;

    // Sin logo, la marca ya está escrita en su lugar: no se repite en el título.
    const titulo = [logo ? datos.marca : "", datos.modelo].filter(Boolean).join(" ").toUpperCase();
    ajustarFuente(ctx, titulo, 400, anton, tamanoPorAltura(ctx, anton, TITULO), disponible);
    ctx.fillStyle = texto;
    // Si se achicó, queda centrado en el alto que tenía.
    ctx.fillText(titulo, x, y + (TITULO + ctx.measureText("H").actualBoundingBoxAscent) / 2);

    const subtitulo = [datos.version, datos.anio].filter(Boolean).join(" · ");
    ajustarFuente(ctx, subtitulo, 500, inter, 34, disponible);
    ctx.globalAlpha = texto === NEGRO ? 0.65 : 0.92;
    ctx.fillText(subtitulo, x, y + altoTextos - 6);
    ctx.globalAlpha = 1;
  };
  if (solida) contenido();
  else conSombra(ctx, o.card === "sin" ? "rgba(0,0,0,0.6)" : "rgba(0,0,0,0.4)", o.card === "sin" ? 16 : 10, 2, contenido);

  if (chips.length) dibujarChips(ctx, chips, izquierda, y + altoTextos + 24, CHIP, util, anton);
  if (datos.etiqueta) dibujarPastilla(ctx, datos.etiqueta, caja.x + 28, caja.y - 36, rojiza, ROJO, anton);
}

/* ---------- Estilo v2 ---------- */

/** El pie de los posts STOCK: el nombre del auto en letra ancha y, debajo, recuadros finos con el año y los km. */
function dibujarPieV2(ctx: Ctx, datos: DatosPlaca, o: OpcionesPlaca, W: number, H: number) {
  const { ancha, fina } = o.fuentes;
  const X = 116;
  const ANCHO = W - X * 2;
  const RECUADRO = 70;
  const SEPARACION = 16;
  const y = H - (o.formato === "post" ? 98 : ZONA.historia.abajo) - RECUADRO;

  const marca = datos.marca.toUpperCase() === "VW" ? "VOLKSWAGEN" : datos.marca;
  const titulo = [marca, datos.modelo, datos.version].filter(Boolean).join(" ").toUpperCase();
  const fuenteTitulo = (tamano: number) => `900 expanded ${tamano}px ${ancha}`;
  ctx.font = fuenteTitulo(42);
  const medido = ctx.measureText(titulo).width;
  if (medido > ANCHO) ctx.font = fuenteTitulo((42 * ANCHO) / medido);
  ctx.fillStyle = BLANCO;
  conSombra(ctx, "rgba(0,0,0,0.35)", 10, 2, () => ctx.fillText(titulo, X, y - 32));

  const recuadros = [
    { texto: datos.anio && `MODELO: ${datos.anio}`, peso: 0.34 },
    { texto: datos.km.replace(/(?<!^0 )KM$/, "KILÓMETROS"), peso: 0.66 },
    { texto: datos.precio, peso: 0.5 },
  ].filter((r) => r.texto !== "");
  const total = recuadros.reduce((suma, r) => suma + r.peso, 0);
  const util = ANCHO - SEPARACION * (recuadros.length - 1);
  let x = X;
  ctx.strokeStyle = BLANCO;
  ctx.lineWidth = 2;
  ctx.textAlign = "center";
  for (const { texto, peso } of recuadros) {
    const ancho = (util * peso) / total;
    ctx.strokeRect(x + 1, y + 1, ancho - 2, RECUADRO - 2);
    ajustarFuente(ctx, texto, 400, fina, 27, ancho - 32);
    ctx.fillText(texto, x + ancho / 2, y + (RECUADRO + ctx.measureText("H").actualBoundingBoxAscent) / 2);
    x += ancho + SEPARACION;
  }
  ctx.textAlign = "left";
}

/* ---------- Placa ---------- */

/**
 * Dibuja la placa completa en el canvas, a la resolución final. Espera la foto, el logo y las fuentes; si la foto no
 * carga, rechaza.
 */
export async function renderPlaca(canvas: HTMLCanvasElement, datosCrudos: DatosPlaca, o: OpcionesPlaca): Promise<void> {
  const datos = Object.fromEntries(Object.entries(datosCrudos).map(([k, v]) => [k, v.trim()])) as DatosPlaca;
  const [foto, logo] = await Promise.all([cargarFoto(o.foto), cargarLogo(datos.marca), esperarFuentes(o.fuentes)]);
  if (o.vigente && !o.vigente()) return;

  const { ancho: W, alto: H } = MEDIDAS[o.formato];
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = contexto(canvas);
  const { anton, inter } = o.fuentes;

  ctx.fillStyle = NEGRO;
  ctx.fillRect(0, 0, W, H);
  dibujarFoto(ctx, foto, rectFoto(tamanoFoto(foto), o.formato, o.encuadre), W, H);

  // Abajo, el degradé oscuro del diseño; arriba, uno muy leve para que el usuario se lea sobre un cielo claro.
  ctx.fillStyle = degrade(ctx, H * 0.55, H, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.55)"]]);
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
  ctx.fillStyle = degrade(ctx, 0, H * 0.22, [[0, "rgba(0,0,0,0.28)"], [1, "rgba(0,0,0,0)"]]);
  ctx.fillRect(0, 0, W, H * 0.22);

  const v2 = o.diseno === "v2";
  // En el v2 todo arranca más adentro y la etiqueta es más alta, como en los posts del local.
  const arriba = ZONA[o.formato].arriba + (v2 && o.formato === "post" ? 72 : 0);
  conSombra(ctx, "rgba(0,0,0,0.45)", 14, 2, () => {
    ctx.font = `800 36px ${inter}`;
    ctx.fillStyle = BLANCO;
    ctx.fillText(USUARIO, v2 ? 116 : MARGEN, arriba + 28);
  });

  if (o.gigante && datos.etiqueta) {
    conSombra(ctx, "rgba(0,0,0,0.28)", 30, 6, () => {
      ajustarFuente(ctx, datos.etiqueta, 400, anton, tamanoPorAltura(ctx, anton, v2 ? 333 : 275), W - (v2 ? 116 : MARGEN) * 2);
      const mayuscula = ctx.measureText("H").actualBoundingBoxAscent;
      ctx.textAlign = "center";
      ctx.fillStyle = BLANCO;
      ctx.fillText(datos.etiqueta, W / 2, arriba + (v2 ? 74 : 76) + o.bajarGigante * H + mayuscula);
      ctx.textAlign = "left";
    });
  }

  if (v2) dibujarPieV2(ctx, datos, o, W, H);
  else dibujarCard(ctx, datos, o, logo, W, H);
}
