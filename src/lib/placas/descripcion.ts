import { claveLogo, normalizar, type AutoPlaca } from "./datos";

export type AutoDescripcion = Pick<AutoPlaca, "nombre" | "marca" | "anio" | "kilometraje" | "motor" | "combustible">;

/**
 * Negrita cursiva de los posts del local (letras Unicode, porque Instagram no tiene formato). Los acentos quedan
 * como marca aparte sobre la letra: esas letras no existen acentuadas.
 */
export function negritaCursiva(texto: string): string {
  return [...texto.normalize("NFD")]
    .map((c) => {
      if (c >= "A" && c <= "Z") return String.fromCodePoint(0x1d63c + c.charCodeAt(0) - 65);
      if (c >= "a" && c <= "z") return String.fromCodePoint(0x1d656 + c.charCodeAt(0) - 97);
      return c;
    })
    .join("");
}

/** Nombre completo con la marca adelante: en el catálogo hay autos cargados sin ella ("Clio 1.2 Confort"). */
export function nombreConMarca(a: Pick<AutoPlaca, "nombre" | "marca">): string {
  const nombre = a.nombre.trim().replace(/\s+/g, " ");
  const primera = normalizar(nombre).split(" ")[0];
  if (primera === "vw") return `Volkswagen${nombre.slice(2)}`;
  const marca = a.marca.trim();
  const yaEsta = primera === normalizar(marca).split(" ")[0] || (claveLogo(marca) !== null && claveLogo(marca) === claveLogo(primera));
  return yaEsta ? nombre : `${marca} ${nombre}`;
}

/** "113.000 km" → 113000; "Consultá km" → null. */
export function kmNumerico(kilometraje: string): number | null {
  const limpio = normalizar(kilometraje).replace(/\s*(kms?|kilometros)\.?$/, "").replace(/[.,\s]/g, "");
  return /^\d+$/.test(limpio) ? Number(limpio) : null;
}

const conPuntos = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");

function lineaKm(a: AutoDescripcion, anioActual: number): string | null {
  const km = kmNumerico(a.kilometraje);
  if (km === null) return null;
  if (km === 0) return "0 km";
  // Como lo escribe el local: un auto del año con menos de 1.000 km se ofrece como 0 km.
  return `${conPuntos(km)} kilómetros${km < 1000 && a.anio >= anioActual ? " = 0 km" : ""}`;
}

/** El motor cargado en la ficha o, si falta, la cilindrada que figura en el nombre con el combustible. */
function lineaMotor(a: AutoDescripcion): string | null {
  const motor = (a.motor ?? "").trim();
  if (motor) return motor.replace(/\.$/, "");
  const cilindrada = a.nombre.match(/(?:^|\s)(\d\.\d)(?=\s|$)/)?.[1];
  if (!cilindrada) return null;
  const combustible = (a.combustible ?? "").trim().toLowerCase();
  return combustible && !combustible.startsWith("consult") ? `${cilindrada} ${combustible}` : cilindrada;
}

export function armarDescripcion(a: AutoDescripcion, anioActual: number): string {
  const km = lineaKm(a, anioActual);
  const motor = lineaMotor(a);
  return [
    `${negritaCursiva("DISPONIBLE")} ⚡️`,
    `➜ ${nombreConMarca(a)}`,
    `➜ Modelo: ${a.anio}`,
    km && `➜ ${km}`,
    motor && `➜ Motor: ${motor}`,
    `${negritaCursiva("Contactanos para más información, fotos o coordinar una visita.")} ✔️`,
    `${negritaCursiva("No dejes pasar esta oportunidad.")} ‼️`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Lo que falta en la ficha y deja la descripción incompleta. */
export function faltaEnDescripcion(a: AutoDescripcion): string[] {
  return [kmNumerico(a.kilometraje) === null && "los km", !(a.motor ?? "").trim() && "el motor"].filter((x): x is string => Boolean(x));
}
