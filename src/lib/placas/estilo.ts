export type FormatoPlaca = "post" | "historia";

export type EstiloPlaca = {
  /** v1: card con el logo de la marca. v2: el de los posts STOCK, con el nombre abajo y recuadros de año y km. */
  diseno: "v1" | "v2";
  card: "solido" | "glass" | "sin";
  /** Color de la card sólida, en #rrggbb. */
  color: string;
  glass: "clara" | "oscura";
  formato: FormatoPlaca;
  /** Etiqueta en gigante sobre la foto. */
  gigante: boolean;
};

export const BLANCO = "#FFFFFF";
export const ROJO = "#D7141A";
export const NEGRO = "#121212";

export const ESTILO_INICIAL: EstiloPlaca = { diseno: "v1", card: "solido", color: ROJO, glass: "clara", formato: "post", gigante: true };

const CLAVE = "posse:placas:estilo";

/** Lo guardado puede venir de otra versión o estar roto: cada campo inválido vuelve al inicial. */
export function estiloDeTexto(texto: string | null): EstiloPlaca {
  let g: Partial<Record<keyof EstiloPlaca, unknown>> = {};
  try {
    g = JSON.parse(texto ?? "{}") ?? {};
  } catch {
    return ESTILO_INICIAL;
  }
  const i = ESTILO_INICIAL;
  return {
    diseno: g.diseno === "v1" || g.diseno === "v2" ? g.diseno : i.diseno,
    card: g.card === "solido" || g.card === "glass" || g.card === "sin" ? g.card : i.card,
    color: typeof g.color === "string" && /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : i.color,
    glass: g.glass === "clara" || g.glass === "oscura" ? g.glass : i.glass,
    formato: g.formato === "post" || g.formato === "historia" ? g.formato : i.formato,
    gigante: typeof g.gigante === "boolean" ? g.gigante : i.gigante,
  };
}

export function leerEstilo(): EstiloPlaca {
  try {
    return estiloDeTexto(localStorage.getItem(CLAVE));
  } catch {
    return ESTILO_INICIAL; // navegación privada
  }
}

export function guardarEstilo(estilo: EstiloPlaca): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estilo));
  } catch {
    // Sin localStorage se pierde solo el recuerdo del estilo.
  }
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminancia(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste WCAG entre dos colores (1 a 21). */
export function contraste(a: string, b: string): number {
  const [clara, oscura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (clara + 0.05) / (oscura + 0.05);
}

/** Blanco o negro: el que mejor se lee sobre ese fondo. */
export const textoSobre = (fondo: string) => (contraste(fondo, BLANCO) >= contraste(fondo, NEGRO) ? BLANCO : NEGRO);

/** Rojos y naranjas fuertes: ahí el chip rojo y los logos rojos desaparecen. */
export function esRojizo(hex: string): boolean {
  const [r, g, b] = rgb(hex);
  return r > 110 && r - g > 70 && r - b > 70;
}
