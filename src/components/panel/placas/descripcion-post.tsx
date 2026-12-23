"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copiar } from "@/lib/copiar";
import type { AutoPlaca } from "@/lib/placas/datos";
import { armarDescripcion, faltaEnDescripcion } from "@/lib/placas/descripcion";

/** La descripción del post ya armada con los datos de la ficha. Se puede retocar antes de copiarla. */
export function DescripcionPost({ auto }: { auto: AutoPlaca }) {
  const [texto, setTexto] = useState(() => armarDescripcion(auto, new Date().getFullYear()));
  const [resultado, setResultado] = useState<"copiada" | "error" | null>(null);
  const faltan = faltaEnDescripcion(auto);

  return (
    <div>
      {faltan.length > 0 && (
        <p className="mb-3 text-sm text-amber-300">
          En la ficha falta{faltan.length > 1 ? "n" : ""} {faltan.join(" y ")}: completalo acá o en Vehículos.
        </p>
      )}
      <textarea
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setResultado(null);
        }}
        aria-label="Descripción del post"
        rows={15}
        className="w-full rounded-xl border border-white/10 bg-car-gray2 p-3 text-base leading-6 text-car-white outline-none focus:border-car-gold"
      />
      <button
        type="button"
        onClick={async () => setResultado((await copiar(texto)) ? "copiada" : "error")}
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-car-gold font-bold text-car-gold transition active:scale-[0.98]"
      >
        {resultado === "copiada" ? <Check size={20} /> : <Copy size={20} />}
        {resultado === "copiada" ? "Descripción copiada" : "Copiar descripción"}
      </button>
      {resultado === "error" && (
        <p role="alert" className="mt-2 text-sm text-red-400">No se pudo copiar. Mantené apretado el texto y copialo a mano.</p>
      )}
    </div>
  );
}
