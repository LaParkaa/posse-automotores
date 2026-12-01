import type { Perfil, Tarjeta } from "../bot/types";
import { ErrorEnvioParcial, MAX_BYTES_MENSAJE, partirTexto } from "../instagram/graph";

const GRAPH_BASE = "https://graph.facebook.com/v21.0";

// Corto a proposito, misma razon que en instagram/graph.ts: comparte con el resto del turno la
// ventana de ~20 s de Meta.
const TIMEOUT_MS = 5000;
const TIMEOUT_ACCION_MS = 1500;

export { ErrorEnvioParcial, MAX_BYTES_MENSAJE };

/** POST al endpoint de mensajes de la Pagina de Facebook. Devuelve el message_id si Meta lo informa. */
async function postMensajes(cuerpo: unknown, timeoutMs = TIMEOUT_MS): Promise<string | null> {
  const token = process.env.FB_PAGE_ACCESS_TOKEN;
  if (!token) throw new Error("Falta la variable de entorno FB_PAGE_ACCESS_TOKEN");

  const respuesta = await fetch(`${GRAPH_BASE}/me/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => "");
    throw new Error(`Graph API ${respuesta.status}: ${detalle.slice(0, 300)}`);
  }

  const datos = (await respuesta.json().catch(() => null)) as { message_id?: unknown } | null;
  return typeof datos?.message_id === "string" ? datos.message_id : null;
}

/**
 * Envia un texto por Facebook Messenger (incluidas las charlas que arrancan desde Marketplace).
 * Devuelve los message_id de cada parte, igual que `enviarMensajeInstagram`.
 */
export async function enviarMensajeFacebook(destinatarioId: string, texto: string): Promise<string[]> {
  const ids: string[] = [];

  for (const parte of partirTexto(texto)) {
    try {
      const id = await postMensajes({ recipient: { id: destinatarioId }, message: { text: parte } });
      if (id) ids.push(id);
    } catch (err) {
      if (ids.length === 0) throw err;
      const mensaje = err instanceof Error ? err.message : String(err);
      throw new ErrorEnvioParcial(mensaje, ids, { cause: err });
    }
  }

  return ids;
}

function recortar(texto: string, max: number): string {
  return texto.length <= max ? texto : `${texto.slice(0, max - 1).trimEnd()}…`;
}

/** Tarjetas (plantilla generica): hasta 10 con imagen, titulo, subtitulo y 3 botones de enlace. */
export async function enviarTarjetasFacebook(destinatarioId: string, tarjetas: Tarjeta[]): Promise<string[]> {
  const elementos = tarjetas.slice(0, 10).map((t) => ({
    title: recortar(t.titulo, 80),
    subtitle: recortar(t.subtitulo, 80),
    ...(t.imagenUrl ? { image_url: t.imagenUrl } : {}),
    buttons: t.botones.slice(0, 3).map((b) => ({ type: "web_url", url: b.url, title: recortar(b.titulo, 20) })),
  }));
  if (elementos.length === 0) return [];

  const id = await postMensajes({
    recipient: { id: destinatarioId },
    message: { attachment: { type: "template", payload: { template_type: "generic", elements: elementos } } },
  });
  return id ? [id] : [];
}

/** "Visto" y "escribiendo...": un detalle de trato, nunca deben romper la respuesta. */
export async function enviarAccionFacebook(destinatarioId: string, accion: "mark_seen" | "typing_on"): Promise<boolean> {
  try {
    await postMensajes({ recipient: { id: destinatarioId }, sender_action: accion }, TIMEOUT_ACCION_MS);
    return true;
  } catch {
    return false;
  }
}

/**
 * Nombre del cliente (mejor esfuerzo). Meta restringio los campos de perfil de Messenger: sin el
 * permiso aprobado por Meta, o con cualquier error, el bot sigue sin nombre.
 */
export async function obtenerPerfilFacebook(psid: string): Promise<Perfil | null> {
  const token = process.env.FB_PAGE_ACCESS_TOKEN;
  if (!token) return null;

  try {
    const respuesta = await fetch(
      `${GRAPH_BASE}/${encodeURIComponent(psid)}?fields=first_name,last_name`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(3000) },
    );
    if (!respuesta.ok) return null;

    const datos = (await respuesta.json()) as { first_name?: unknown; last_name?: unknown };
    const nombre = [datos.first_name, datos.last_name].filter((v) => typeof v === "string" && v.trim() !== "").join(" ").trim();
    return nombre ? { nombre } : null;
  } catch {
    return null;
  }
}
