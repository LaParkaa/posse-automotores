"use client";
import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, Search, Star, X } from "lucide-react";
import { sePuedeOptimizar } from "@/lib/imagen";
import { coincide, esNuevoIngreso, formatearKm, type AutoPlaca } from "@/lib/placas/datos";

// Solo en el navegador: dibuja en un canvas y arranca con el estilo guardado en localStorage.
const EditorPlaca = dynamic(() => import("./editor-placa").then((m) => m.EditorPlaca), {
  ssr: false,
  loading: () => <p className="py-20 text-center text-car-muted">Abriendo el editor…</p>,
});

const RUTA = "/panel/placas";

export function PlacasView({ autos }: { autos: AutoPlaca[] }) {
  const [busqueda, setBusqueda] = useState("");
  const [soloNuevos, setSoloNuevos] = useState(false);
  // El auto elegido vive en la dirección: así el botón "atrás" del celular vuelve a la grilla.
  const slug = useSearchParams().get("auto");
  const abierto = useMemo(() => autos.find((a) => a.slug === slug) ?? null, [autos, slug]);
  const vinoDeLaGrilla = useRef(false);

  const visibles = useMemo(
    () => autos.filter((a) => (!soloNuevos || esNuevoIngreso(a)) && coincide(a, busqueda)),
    [autos, busqueda, soloNuevos],
  );

  function abrir(auto: AutoPlaca) {
    vinoDeLaGrilla.current = true;
    window.history.pushState(null, "", `${RUTA}?auto=${encodeURIComponent(auto.slug)}`);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function volver() {
    if (vinoDeLaGrilla.current) window.history.back();
    else window.history.replaceState(null, "", RUTA);
    vinoDeLaGrilla.current = false;
  }

  const botonVolver = "-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-car-white active:bg-white/10";

  return (
    <div className="mx-auto min-h-screen max-w-lg lg:max-w-5xl">
      <header
        className="sticky top-0 z-30 flex items-center gap-2 border-b border-white/10 bg-car-black/95 px-4 pb-2 backdrop-blur lg:px-6"
        style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}
      >
        {abierto ? (
          <button type="button" onClick={volver} aria-label="Volver a los autos" className={botonVolver}>
            <ChevronLeft size={24} />
          </button>
        ) : (
          <Link href="/panel" aria-label="Volver al panel" className={botonVolver}>
            <ChevronLeft size={24} />
          </Link>
        )}
        <h1 className="min-w-0 truncate font-condensed text-xl font-black italic uppercase tracking-wide lg:text-2xl">
          {abierto ? abierto.nombre : "Placas para Instagram"}
        </h1>
      </header>

      {abierto ? (
        <EditorPlaca key={abierto.id} auto={abierto} />
      ) : (
        <main className="px-4 pb-16 pt-4 lg:px-6">
          <div className="relative">
            <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-car-muted" aria-hidden />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Marca, modelo, versión o año"
              aria-label="Buscar auto"
              autoComplete="off"
              className="h-12 w-full rounded-xl border border-white/10 bg-car-gray2 pl-12 pr-12 text-base outline-none placeholder:text-car-muted focus:border-car-gold [&::-webkit-search-cancel-button]:hidden"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda("")}
                aria-label="Borrar la búsqueda"
                className="absolute right-0.5 top-0.5 flex size-11 items-center justify-center text-car-muted"
              >
                <X size={18} />
              </button>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <button
              type="button"
              aria-pressed={soloNuevos}
              onClick={() => setSoloNuevos((v) => !v)}
              className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition active:scale-95 ${
                soloNuevos ? "border-car-gold bg-car-gold/15 text-car-gold" : "border-white/15 bg-car-gray text-car-white/80"
              }`}
            >
              <Star size={16} fill={soloNuevos ? "currentColor" : "none"} /> Nuevo ingreso
            </button>
            <p className="text-sm text-car-muted" aria-live="polite">
              {visibles.length} {visibles.length === 1 ? "auto" : "autos"}
            </p>
          </div>

          {visibles.length === 0 ? (
            <p className="py-16 text-center text-car-muted">
              {soloNuevos && !busqueda ? "No hay autos marcados como nuevo ingreso." : "Ningún auto coincide con la búsqueda."}
            </p>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {visibles.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => abrir(a)}
                    className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-car-gray text-left transition active:scale-[0.97] hover:border-car-gold/40"
                  >
                    <span className="relative block aspect-[4/5] w-full bg-car-gray2">
                      {a.fotos[0] ? (
                        <Image
                          src={a.fotos[0]}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 230px, (min-width: 640px) 30vw, 46vw"
                          unoptimized={!sePuedeOptimizar(a.fotos[0])}
                          className="object-cover"
                        />
                      ) : (
                        <span className="grid h-full place-items-center text-sm text-car-muted">Sin foto</span>
                      )}
                      {esNuevoIngreso(a) && (
                        <span className="absolute left-2 top-2 rounded-full bg-[#D7141A] px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                          Nuevo
                        </span>
                      )}
                    </span>
                    <span className="block p-3">
                      <span className="block font-condensed text-lg font-bold leading-tight">{a.nombre}</span>
                      <span className="mt-1 block text-sm text-car-muted">
                        {a.anio} · {formatearKm(a.kilometraje).replace("KM", "km") || a.kilometraje}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </main>
      )}
    </div>
  );
}
