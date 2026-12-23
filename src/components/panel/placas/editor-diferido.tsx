"use client";
import dynamic from "next/dynamic";

/** Solo en el navegador: dibuja en un canvas y arranca con el estilo guardado en localStorage. */
export const EditorPlacaDiferido = dynamic(() => import("./editor-placa").then((m) => m.EditorPlaca), {
  ssr: false,
  loading: () => <p className="py-20 text-center text-car-muted">Abriendo el editor…</p>,
});
