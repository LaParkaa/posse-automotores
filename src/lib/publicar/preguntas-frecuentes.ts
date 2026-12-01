import type { Negocio } from "../bot/negocio";
import type { EstadoVehiculo, Vehiculo } from "../types";

/** `respuesta` es la respuesta sola (para seguir la charla en Messenger); `respuestaConLink` le suma el link del chat. */
export type PreguntaFrecuente = { pregunta: string; respuesta: string; respuestaConLink: string };

type DatosVehiculo = Pick<Vehiculo, "kilometraje" | "combustible" | "transmision" | "motor" | "estado">;
type DatosNegocio = Pick<Negocio, "financiacion" | "permutas" | "garantia" | "ciudad">;

/** "Sigue disponible?" cambia sola segun el estado: nunca hay que acordarse de pasarla a mano. */
function respuestaDisponible(estado: EstadoVehiculo, link: string): PreguntaFrecuente {
  const pregunta = "¿Sigue disponible?";
  if (estado === "vendido") {
    return {
      pregunta,
      respuesta: "Ese ya se vendió 😕",
      respuestaConLink: `Ese ya se vendió 😕 Te dejo el link por si te interesa ver otros parecidos: ${link}`,
    };
  }
  if (estado === "reservado") {
    return {
      pregunta,
      respuesta: "Por ahora figura como reservado",
      respuestaConLink: `Por ahora figura como reservado, pero te paso el link por si se destraba o buscás uno parecido: ${link}`,
    };
  }
  return {
    pregunta,
    respuesta: "Sí, sigue disponible ✅",
    respuestaConLink: `Sí, sigue disponible ✅ Te dejo el link con fotos, precio y financiación: ${link}`,
  };
}

function item(pregunta: string, respuesta: string, llamado: string, link: string): PreguntaFrecuente {
  return { pregunta, respuesta, respuestaConLink: `${respuesta} ${llamado}: ${link}` };
}

/**
 * Respuestas listas para copiar y pegar a las preguntas que mas se repiten, ya armadas con los datos de ESE
 * auto. Cada una tiene una version sola (para seguir contestando en Messenger) y otra con el link del chat
 * al final (para que la charla siga con el asistente).
 */
export function preguntasFrecuentes(v: DatosVehiculo, negocio: DatosNegocio, link: string): PreguntaFrecuente[] {
  return [
    item("¿Cuántos km tiene?", `Tiene ${v.kilometraje} 🚗`, "Te dejo el link con más fotos y financiación", link),
    item(
      "¿Qué motor/combustible tiene?",
      `Anda a ${v.combustible}${v.motor ? `, motor ${v.motor}` : ""}`,
      "Te paso el link con todos los datos",
      link,
    ),
    item("¿Es manual o automático?", `Es ${v.transmision}`, "Mirá acá todos los datos", link),
    respuestaDisponible(v.estado, link),
    item(
      "¿Aceptan financiación?",
      negocio.financiacion ?? "Sí, trabajamos con financiación.",
      "Simulá tu plan acá",
      link,
    ),
    item(
      "¿Toman un usado como parte de pago?",
      negocio.permutas ?? "Sí, tomamos tu usado como parte de pago.",
      "Contame qué tenés en el chat",
      link,
    ),
    item("¿Dónde están ubicados?", `Estamos en ${negocio.ciudad}`, "Cualquier otra duda, seguimos acá", link),
    item("¿Tiene garantía?", negocio.garantia ?? "Sí, tiene garantía.", "Más info acá", link),
  ];
}
