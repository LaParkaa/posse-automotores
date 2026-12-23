import type { EstiloPlaca, FormatoPlaca } from "./estilo";

export const MEDIDAS: Record<FormatoPlaca, { ancho: number; alto: number }> = {
  post: { ancho: 1080, alto: 1350 },
  historia: { ancho: 1080, alto: 1920 },
};

/**
 * Cómo se ubica la foto. zoom 1 = cubre justo la placa; x e y = corrimiento del centro de la foto respecto del centro
 * de la placa, en fracción del ancho y del alto.
 */
export type Encuadre = { zoom: number; x: number; y: number };
export type Tamano = { ancho: number; alto: number };

export const ZOOM_MAX = 3;

// Cuánto se deja entrar el borde de la foto en la placa.
const HOLGURA = 0.2;

const acotar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function escalaCubrir(foto: Tamano, formato: FormatoPlaca) {
  const { ancho, alto } = MEDIDAS[formato];
  return Math.max(ancho / foto.ancho, alto / foto.alto);
}

/** Zoom con el que la foto se ve entera (nunca más de 1). */
export function zoomMinimo(foto: Tamano, formato: FormatoPlaca): number {
  const { ancho, alto } = MEDIDAS[formato];
  return Math.min(ancho / foto.ancho, alto / foto.alto) / escalaCubrir(foto, formato);
}

/** Rectángulo que ocupa la foto en la placa, en píxeles. */
export function rectFoto(foto: Tamano, formato: FormatoPlaca, e: Encuadre) {
  const { ancho: W, alto: H } = MEDIDAS[formato];
  const escala = escalaCubrir(foto, formato) * e.zoom;
  const ancho = foto.ancho * escala;
  const alto = foto.alto * escala;
  return { x: W / 2 + e.x * W - ancho / 2, y: H / 2 + e.y * H - alto / 2, ancho, alto };
}

export function acotarEncuadre(foto: Tamano, formato: FormatoPlaca, e: Encuadre): Encuadre {
  const zoom = acotar(e.zoom, zoomMinimo(foto, formato), ZOOM_MAX);
  const { ancho: W, alto: H } = MEDIDAS[formato];
  const r = rectFoto(foto, formato, { zoom, x: 0, y: 0 });
  const maxX = Math.abs(r.ancho / W - 1) / 2 + HOLGURA;
  const maxY = Math.abs(r.alto / H - 1) / 2 + HOLGURA;
  return { zoom, x: acotar(e.x, -maxX, maxX), y: acotar(e.y, -maxY, maxY) };
}

/**
 * Encuadre de arranque, tomado de las placas que ya usaba el local: el auto grande y las ruedas justo arriba de la
 * card. En las fotos verticales del local (3:4) el auto termina cerca del 82% del alto.
 * El post v2 no tiene card que esquivar: va la foto sin acercar y desde arriba, para que la etiqueta no tape el auto.
 */
export function encuadreInicial(foto: Tamano, formato: FormatoPlaca, diseno: EstiloPlaca["diseno"] = "v1"): Encuadre {
  if (diseno === "v2" && formato === "post") {
    const alto = rectFoto(foto, formato, { zoom: 1, x: 0, y: 0 }).alto / MEDIDAS[formato].alto;
    return acotarEncuadre(foto, formato, { zoom: 1, x: 0, y: (alto - 1) / 2 });
  }
  const vertical = foto.alto > foto.ancho;
  const zoom = formato === "post" && vertical ? 1.15 : 1;
  // Hasta dónde se sube el borde de abajo de la foto (fracción del alto). El hueco lo tapan la card y el relleno.
  const subida = formato === "historia" ? 0.1 : vertical ? 0.02 : 0.05;
  const altoFoto = rectFoto(foto, formato, { zoom, x: 0, y: 0 }).alto / MEDIDAS[formato].alto;
  return acotarEncuadre(foto, formato, { zoom, x: 0, y: 0.5 - subida - altoFoto / 2 });
}

/** Acerca o aleja dejando quieto el centro de la placa. */
export function conZoom(foto: Tamano, formato: FormatoPlaca, e: Encuadre, zoom: number): Encuadre {
  const z = acotar(zoom, zoomMinimo(foto, formato), ZOOM_MAX);
  return acotarEncuadre(foto, formato, { zoom: z, x: (e.x * z) / e.zoom, y: (e.y * z) / e.zoom });
}
