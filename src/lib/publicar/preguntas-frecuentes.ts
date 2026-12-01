import type { Negocio } from "../bot/negocio";
import type { EstadoVehiculo, Vehiculo } from "../types";

export type PreguntaFrecuente = { pregunta: string; respuesta: string };

type DatosVehiculo = Pick<Vehiculo, "kilometraje" | "combustible" | "transmision" | "motor" | "estado">;
type DatosNegocio = Pick<Negocio, "financiacion" | "permutas" | "garantia" | "ciudad">;

/** "Sigue disponible?" cambia sola segun el estado: nunca hay que acordarse de pasarla a mano. */
function respuestaDisponible(estado: EstadoVehiculo, link: string): string {
  if (estado === "vendido") return `Ese ya se vendió 😕 Te dejo el link por si te interesa ver otros parecidos: ${link}`;
  if (estado === "reservado") {
    return `Por ahora figura como reservado, pero te paso el link por si se destraba o buscás uno parecido: ${link}`;
  }
  return `Sí, sigue disponible ✅ Te dejo el link con fotos, precio y financiación: ${link}`;
}

/**
 * Respuestas listas para copiar y pegar a las preguntas que mas se repiten, ya armadas con los datos de ESE
 * auto y terminando siempre con el link del chat: asi la charla, aunque arranque con una respuesta puntual,
 * sigue con el asistente.
 */
export function preguntasFrecuentes(v: DatosVehiculo, negocio: DatosNegocio, link: string): PreguntaFrecuente[] {
  return [
    {
      pregunta: "¿Cuántos km tiene?",
      respuesta: `Tiene ${v.kilometraje} 🚗 Te dejo el link con más fotos y financiación: ${link}`,
    },
    {
      pregunta: "¿Qué motor/combustible tiene?",
      respuesta: `Anda a ${v.combustible}${v.motor ? `, motor ${v.motor}` : ""}. Te paso el link con todos los datos: ${link}`,
    },
    {
      pregunta: "¿Es manual o automático?",
      respuesta: `Es ${v.transmision}. Mirá acá todos los datos: ${link}`,
    },
    {
      pregunta: "¿Sigue disponible?",
      respuesta: respuestaDisponible(v.estado, link),
    },
    {
      pregunta: "¿Aceptan financiación?",
      respuesta: `${negocio.financiacion ?? "Sí, trabajamos con financiación."} Simulá tu plan acá: ${link}`,
    },
    {
      pregunta: "¿Toman un usado como parte de pago?",
      respuesta: `${negocio.permutas ?? "Sí, tomamos tu usado como parte de pago."} Contame qué tenés en el chat: ${link}`,
    },
    {
      pregunta: "¿Dónde están ubicados?",
      respuesta: `Estamos en ${negocio.ciudad}. Cualquier otra duda, seguimos acá: ${link}`,
    },
    {
      pregunta: "¿Tiene garantía?",
      respuesta: `${negocio.garantia ?? "Sí, tiene garantía."} Más info acá: ${link}`,
    },
  ];
}
