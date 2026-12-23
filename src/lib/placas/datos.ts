import type { Vehiculo } from "@/lib/types";

/** Lo único del auto que viaja al navegador para armar la placa (ni patente ni precio interno). */
export type AutoPlaca = Pick<
  Vehiculo,
  "id" | "slug" | "nombre" | "marca" | "modelo" | "anio" | "kilometraje" | "transmision" | "combustible" | "motor" | "precio_texto" | "badge"
> & { fotos: string[] };

/** Textos que se dibujan en la placa. Un campo vacío no se dibuja. */
export type DatosPlaca = {
  marca: string;
  modelo: string;
  version: string;
  anio: string;
  km: string;
  caja: string;
  precio: string;
  etiqueta: string;
};

export const ETIQUETAS = ["NUEVO INGRESO", "STOCK", "DISPONIBLE", "0 KM"] as const;

/** Minúsculas, sin acentos y con un solo espacio: para comparar lo que se carga a mano. */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

const LOGOS = new Set([
  "audi", "bmw", "chevrolet", "fiat", "ford", "honda", "ktm", "mini", "peugeot", "renault", "toyota", "volkswagen",
]);

/** Clave del logo en /public/marcas, o null si esa marca no tiene. */
export function claveLogo(marca: string): string | null {
  const primera = normalizar(marca).split(" ")[0];
  const clave = primera === "vw" ? "volkswagen" : primera;
  return LOGOS.has(clave) ? clave : null;
}

export function aAutoPlaca(v: Vehiculo): AutoPlaca {
  const fotos = [v.cover_image_url, ...(v.imagenes ?? [])].filter((f): f is string => Boolean(f));
  return {
    id: v.id,
    slug: v.slug,
    nombre: v.nombre.trim().replace(/\s+/g, " "),
    marca: v.marca.trim(),
    modelo: v.modelo.trim(),
    anio: v.anio,
    kilometraje: v.kilometraje,
    transmision: v.transmision,
    combustible: v.combustible,
    motor: v.motor,
    precio_texto: v.precio_texto,
    badge: v.badge,
    fotos: [...new Set(fotos)],
  };
}

export const esNuevoIngreso = (a: Pick<AutoPlaca, "badge">) => normalizar(a.badge ?? "").includes("nuevo ingreso");

/** Todas las palabras buscadas tienen que estar en la marca, el modelo, la versión o el año. */
export function coincide(a: AutoPlaca, busqueda: string): boolean {
  const alias = claveLogo(a.marca) === "volkswagen" ? "vw" : "";
  const texto = normalizar(`${a.marca} ${alias} ${a.nombre} ${a.modelo} ${a.anio}`);
  return normalizar(busqueda).split(" ").every((palabra) => texto.includes(palabra));
}

/** "170.000" → "170.000 KM"; "0km" → "0 KM"; "Consultá km" → "" (sin chip). */
export function formatearKm(kilometraje: string): string {
  const numero = normalizar(kilometraje).replace(/\s*(kms?|kilometros)\.?$/, "").replace(/[.,\s]/g, "");
  if (!/^\d+$/.test(numero)) return "";
  return `${String(Number(numero)).replace(/\B(?=(\d{3})+$)/g, ".")} KM`;
}

/** El título manda: en la base hay autos "AT" cargados como manuales. */
export function cajaDe(a: Pick<AutoPlaca, "nombre" | "modelo" | "transmision">): string {
  if (/\b(at|automatic[ao]|dsg)\b/.test(normalizar(`${a.nombre} ${a.modelo}`))) return "AUTOMÁTICA";
  const caja = normalizar(a.transmision ?? "");
  if (caja.startsWith("autom")) return "AUTOMÁTICA";
  return (a.transmision ?? "").trim().toUpperCase();
}

// Modelos de más de una palabra: sin esto "The Beetle" quedaría como modelo "The" y versión "Beetle".
const MODELOS_COMPUESTOS =
  /^(the beetle|eco sport|c4 lounge|c4 cactus|c3 aircross|c4 picasso|corolla cross|grand siena|santa fe|land cruiser|t cross|clase [a-z]|serie \d|tornado xr|xr \d+\w*)(?= |$)/;
const SIGLAS = new Set(["at", "mt", "dsg", "se", "sel", "s", "gnc", "tsi", "tdi", "tfsi", "dx"]);

/** Parte el título del catálogo ("Volkswagen Amarok Comfortline AT") en modelo y versión, sin la marca. */
export function separarNombre(nombre: string, marca: string): { modelo: string; version: string } {
  let palabras = nombre.trim().split(/\s+/);
  const marcas = [normalizar(marca), claveLogo(marca) === "volkswagen" ? "vw" : ""];
  if (palabras.length > 1 && marcas.includes(normalizar(palabras[0]))) palabras = palabras.slice(1);
  // Se normaliza palabra por palabra, así la cantidad de palabras no cambia.
  const compuesto = palabras.map(normalizar).join(" ").match(MODELOS_COMPUESTOS);
  const largo = compuesto ? compuesto[0].split(" ").length : 1;
  return {
    modelo: palabras.slice(0, largo).join(" ").toUpperCase(),
    version: palabras
      .slice(largo)
      .map((p) => (SIGLAS.has(p.toLowerCase()) ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1)))
      .join(" "),
  };
}

export function datosIniciales(a: AutoPlaca): DatosPlaca {
  const km = formatearKm(a.kilometraje);
  return {
    marca: claveLogo(a.marca) === "volkswagen" ? "VW" : a.marca.toUpperCase(),
    ...separarNombre(a.nombre, a.marca),
    anio: String(a.anio),
    km,
    caja: cajaDe(a),
    // "Consultá precio" no es un precio.
    precio: /\d/.test(a.precio_texto ?? "") ? a.precio_texto.trim().replace(/^(?=\d)/, "$") : "",
    etiqueta: esNuevoIngreso(a) ? "NUEVO INGRESO" : km === "0 KM" ? "0 KM" : "STOCK",
  };
}

export function nombreArchivo(d: DatosPlaca): string {
  const base = normalizar(`${d.marca} ${d.modelo} ${d.version} ${d.anio}`).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `placa-${base || "auto"}.png`;
}
