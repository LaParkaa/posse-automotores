import { extraerEventosDe, type EventoEntrante } from "../instagram/payload";

export type { EventoEntrante };

/**
 * Saca los eventos de un payload de webhook de Facebook (Messenger, incluidos los mensajes que
 * llegan desde Marketplace): mismo formato que el de Instagram, pero con "object": "page".
 */
export function extraerEventos(body: unknown): EventoEntrante[] {
  return extraerEventosDe(body, "page");
}
