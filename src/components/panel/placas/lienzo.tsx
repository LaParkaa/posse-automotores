"use client";
import { useEffect, useRef, type RefObject } from "react";
import { MEDIDAS, acotarEncuadre, conZoom, type Encuadre, type Tamano } from "@/lib/placas/encuadre";
import type { FormatoPlaca } from "@/lib/placas/estilo";

/** Vista previa de la placa. Un dedo (o el mouse) mueve la foto; dos dedos o la rueda acercan y alejan. */
export function Lienzo({
  canvasRef,
  formato,
  foto,
  encuadre,
  onEncuadre,
  className,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  formato: FormatoPlaca;
  /** null mientras la foto no cargó: todavía no se puede mover. */
  foto: Tamano | null;
  encuadre: Encuadre;
  onEncuadre: (e: Encuadre) => void;
  className: string;
}) {
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  // Los gestos llegan más rápido que los renders: se acumula sobre el último valor y no sobre el de la pantalla.
  const actual = useRef({ foto, formato, encuadre, onEncuadre });
  useEffect(() => {
    actual.current = { foto, formato, encuadre, onEncuadre };
  });

  // React registra la rueda como pasiva y no deja frenar el scroll de la página.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rueda = (ev: WheelEvent) => {
      const a = actual.current;
      if (!a.foto) return;
      ev.preventDefault();
      a.encuadre = conZoom(a.foto, a.formato, a.encuadre, a.encuadre.zoom * Math.exp(-ev.deltaY * 0.0015));
      a.onEncuadre(a.encuadre);
    };
    canvas.addEventListener("wheel", rueda, { passive: false });
    return () => canvas.removeEventListener("wheel", rueda);
  }, [canvasRef]);

  const medir = () => {
    const [a, b] = [...dedos.current.values()];
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distancia: Math.hypot(a.x - b.x, a.y - b.y) }
      : { x: a.x, y: a.y, distancia: 0 };
  };

  function mover(ev: React.PointerEvent<HTMLCanvasElement>) {
    const a = actual.current;
    if (!a.foto || !dedos.current.has(ev.pointerId)) return;
    const antes = medir();
    dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const ahora = medir();
    const { width, height } = ev.currentTarget.getBoundingClientRect();
    const factor = antes.distancia > 0 ? ahora.distancia / antes.distancia : 1;
    const e = conZoom(a.foto, a.formato, a.encuadre, a.encuadre.zoom * factor);
    a.encuadre = acotarEncuadre(a.foto, a.formato, {
      zoom: e.zoom,
      x: e.x + (ahora.x - antes.x) / width,
      y: e.y + (ahora.y - antes.y) / height,
    });
    a.onEncuadre(a.encuadre);
  }

  const soltar = (ev: React.PointerEvent) => void dedos.current.delete(ev.pointerId);

  // Sin width ni height: los pone renderPlaca, y cambiarlos desde React borraría el dibujo.
  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Vista previa de la placa. Arrastrá para mover la foto."
      style={{ aspectRatio: `${MEDIDAS[formato].ancho} / ${MEDIDAS[formato].alto}` }}
      onPointerDown={(ev) => {
        ev.currentTarget.setPointerCapture(ev.pointerId);
        dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      }}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      className={`touch-none select-none ${className}`}
    />
  );
}
