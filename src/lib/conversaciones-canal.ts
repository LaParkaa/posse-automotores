import type { MensajeWebFila } from "./bot/web/estadisticas";
import { FILTROS, type ConversacionResumen, type FiltroConversaciones, type MensajeIg } from "./conversaciones";

/**
 * Lo que comparten las pantallas de conversaciones del admin entre los dos canales (Instagram y la página web):
 * cómo se arman las direcciones y cómo se adaptan las filas del chat web para reutilizar `ChatConversacion`.
 * Código puro, para poder probarlo.
 */

export type Canal = "instagram" | "web" | "facebook";

/** `?canal=web` es la página, `?canal=facebook` es Facebook; cualquier otra cosa (o nada) es Instagram, como siempre. */
export function canalDeUrl(valor: string | undefined): Canal {
  return valor === "web" ? "web" : valor === "facebook" ? "facebook" : "instagram";
}

/**
 * Los filtros que tiene cada canal. "Postulaciones" es solo del bot (Instagram y Facebook comparten el mismo
 * motor); la página no tiene postulaciones.
 */
export function filtrosDelCanal(canal: Canal): Array<{ valor: FiltroConversaciones; texto: string }> {
  if (canal !== "web") return FILTROS;
  return FILTROS.filter((f) => f.valor !== "postulaciones").map((f) =>
    f.valor === "fallas" ? { ...f, texto: "Con fallas del asistente" } : f,
  );
}

/** El filtro pedido en la URL, o "todas" si ese canal no lo tiene. */
export function filtroParaCanal(filtro: FiltroConversaciones, canal: Canal): FiltroConversaciones {
  return filtrosDelCanal(canal).some((f) => f.valor === filtro) ? filtro : "todas";
}

/** Deja solo las conversaciones web que cumplen el filtro (el de Instagram lo aplica `armarConversaciones`). */
export function filtrarConversacionesWeb(filas: ConversacionResumen[], filtro: FiltroConversaciones): ConversacionResumen[] {
  if (filtro === "fallas") return filas.filter((f) => f.noEntendidos > 0);
  if (filtro === "datos") return filas.filter((f) => f.dejoDatos);
  return filas;
}

/** Dirección de la lista de conversaciones; Instagram queda igual que antes (sin `canal`). */
export function hrefConversaciones(a: { dias: number; filtro: FiltroConversaciones; canal?: Canal }): string {
  return `/admin/conversaciones?dias=${a.dias}&filtro=${a.filtro}${a.canal && a.canal !== "instagram" ? `&canal=${a.canal}` : ""}`;
}

/** Dirección del detalle de una conversación. */
export function hrefDetalle(id: string, canal: Canal = "instagram"): string {
  return `/admin/conversaciones/${encodeURIComponent(id)}${canal !== "instagram" ? `?canal=${canal}` : ""}`;
}

/** Cómo se llama cada lado de la charla en cada canal. */
export const ETIQUETAS_CANAL: Record<Canal, { cliente: string; bot: string }> = {
  instagram: { cliente: "Cliente", bot: "Bot" },
  web: { cliente: "Visitante", bot: "Asistente" },
  facebook: { cliente: "Cliente", bot: "Bot" },
};

/** Las filas del chat web con la forma que espera `ChatConversacion` (el id del visitante hace de id de la persona). */
export function mensajesWebComoIg(filas: MensajeWebFila[]): MensajeIg[] {
  return filas.map((m) => ({ ig_user_id: m.visitante, role: m.role, content: m.content, created_at: m.created_at, nota: m.nota }));
}

/** El último auto que quedó asociado a la charla (el que miraba o el que se mencionó), o null. */
export function ultimoAutoConsultado(filas: MensajeWebFila[]): string | null {
  for (let i = filas.length - 1; i >= 0; i--) {
    if (filas[i].vehiculo_slug) return filas[i].vehiculo_slug;
  }
  return null;
}

// El id de visitante lo genera el navegador (UUID o parecido): letras, números y guiones.
const ID_VISITANTE = /^[A-Za-z0-9-]{8,64}$/;
export const esIdVisitante = (id: string) => ID_VISITANTE.test(id);
