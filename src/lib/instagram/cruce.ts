import { normalizar, separarNombre, type AutoPlaca } from "../placas/datos";
import { kmNumerico } from "../placas/descripcion";
import type { Publicacion } from "./publicaciones";

/** "publicado": coincide modelo con año o km. "revisar": nombra el modelo pero no alcanza para asegurarlo. */
export type EstadoPost = { estado: "publicado" | "revisar" | "falta"; link: string | null; fecha: string | null };

type AutoCruce = Pick<AutoPlaca, "nombre" | "marca" | "anio" | "kilometraje">;

/** Texto comparable: sin negritas Unicode, sin acentos y con las variantes que se escriben en el local unificadas. */
function limpiar(texto: string): string {
  return normalizar(texto.normalize("NFKC"))
    .replace(/eco[\s-]+sport/g, "ecosport")
    .replace(/\blonge\b/g, "lounge")
    .replace(/\bthe beetle\b/g, "beetle")
    .replace(/\btornado xr\b/g, "xr");
}

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contiene = (texto: string, palabras: string) =>
  new RegExp(`(^|[^a-z0-9])${escapar(palabras).replace(/ /g, "[\\s-]*")}($|[^a-z0-9])`).test(texto);

function kmDelTexto(texto: string): number[] {
  return [...texto.matchAll(/(\d[\d.,]*)\s*(?:km|kil[oó]metro)/g)].map((m) => Number(m[1].replace(/\D/g, "")));
}

/** El año declarado ("Modelo: 2019"). Sin eso, cualquier año suelto que no sea el modelo (Peugeot 2008). */
function aniosDelTexto(texto: string, modelo: string): number[] {
  const declarados = [...texto.matchAll(/(?:modelo|mod|ano)\s*[:.]?\s*((?:19|20)\d\d)\b/g)].map((m) => Number(m[1]));
  if (declarados.length > 0) return declarados;
  return [...texto.matchAll(/\b(?:19|20)\d\d\b/g)].map((m) => m[0]).filter((a) => a !== modelo).map(Number);
}

/** Los km se actualizan entre el post y la ficha: se acepta una diferencia chica. */
const kmParecidos = (a: number, b: number) => Math.abs(a - b) <= Math.max(3000, a * 0.05);

export function compararPost(auto: AutoCruce, textoPost: string): EstadoPost["estado"] {
  const texto = limpiar(textoPost);
  const modelo = separarNombre(limpiar(auto.nombre), normalizar(auto.marca)).modelo.toLowerCase();
  const nombraModelo = contiene(texto, modelo);
  const nombraMarca = contiene(texto, normalizar(auto.marca).split(" ")[0]);
  if (!nombraModelo && !nombraMarca) return "falta";

  const anios = aniosDelTexto(texto, modelo);
  const mismoAnio = anios.includes(auto.anio);
  const km = kmNumerico(auto.kilometraje);
  const kms = kmDelTexto(texto);
  const comparables = km !== null && kms.length > 0;
  const mismosKm = comparables && kms.some((k) => kmParecidos(km, k));
  // Los 0 km se repiten entre unidades: solos no identifican a ninguna.
  const kmIguales = comparables && km >= 1000 && kms.includes(km);

  if (!nombraModelo) return mismoAnio && kmIguales ? "publicado" : "falta"; // Ej.: "KTM 350" por la 390.
  if (kmIguales) return "publicado";
  if (mismoAnio) return comparables && !mismosKm ? "revisar" : "publicado";
  if (anios.length > 0) return "falta"; // Es otro auto del mismo modelo.
  if (comparables && !mismosKm) return "falta";
  return "revisar";
}

/** Busca el post de un auto. Las publicaciones vienen de la más nueva a la más vieja y gana la más nueva. */
export function buscarPost(auto: AutoCruce, publicaciones: Publicacion[]): EstadoPost {
  let dudoso: Publicacion | null = null;
  for (const p of publicaciones) {
    const estado = compararPost(auto, p.texto);
    if (estado === "publicado") return { estado, link: p.link, fecha: p.fecha };
    if (estado === "revisar") dudoso ??= p;
  }
  return dudoso ? { estado: "revisar", link: dudoso.link, fecha: dudoso.fecha } : { estado: "falta", link: null, fecha: null };
}
