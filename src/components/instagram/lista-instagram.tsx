"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Copy, ExternalLink, ImageDown, Search } from "lucide-react";
import { copiar } from "@/lib/copiar";
import { sePuedeOptimizar } from "@/lib/imagen";
import type { EstadoPost } from "@/lib/instagram/cruce";
import { coincide, formatearKm, type AutoPlaca } from "@/lib/placas/datos";
import { armarDescripcion } from "@/lib/placas/descripcion";

/** post null = no se pudieron leer los posts. */
export type AutoEnInstagram = { auto: AutoPlaca; post: EstadoPost | null };

type Filtro = "todos" | EstadoPost["estado"];

const ESTADO: Record<EstadoPost["estado"], { filtro: string; etiqueta: string; clases: string }> = {
  falta: { filtro: "Falta publicar", etiqueta: "Falta publicar", clases: "bg-red-500/15 text-red-300" },
  revisar: { filtro: "Para revisar", etiqueta: "Revisar: puede ser otro", clases: "bg-amber-400/15 text-amber-300" },
  publicado: { filtro: "Publicados", etiqueta: "Publicado", clases: "bg-emerald-500/15 text-emerald-300" },
};
const ORDEN = ["falta", "revisar", "publicado"] as const;

const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Cordoba" });

const BOTON = "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition active:scale-[0.98]";

export function ListaInstagram({ autos }: { autos: AutoEnInstagram[] }) {
  const hayControl = autos.some((a) => a.post);
  const [filtro, setFiltro] = useState<Filtro>(hayControl ? "falta" : "todos");
  const [busqueda, setBusqueda] = useState("");
  const [copiado, setCopiado] = useState<{ id: string; ok: boolean } | null>(null);

  const visibles = autos.filter(({ auto, post }) => (filtro === "todos" || post?.estado === filtro) && coincide(auto, busqueda));
  const filtros: Array<{ valor: Filtro; texto: string; cantidad: number }> = [
    ...ORDEN.map((e) => ({ valor: e, texto: ESTADO[e].filtro, cantidad: autos.filter((a) => a.post?.estado === e).length })),
    { valor: "todos", texto: "Todos", cantidad: autos.length },
  ];

  return (
    <div>
      {hayControl && (
        <div role="group" aria-label="Filtrar por estado" className="mb-4 flex flex-wrap gap-2">
          {filtros.map((f) => (
            <button
              key={f.valor}
              type="button"
              aria-pressed={filtro === f.valor}
              onClick={() => setFiltro(f.valor)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition ${
                filtro === f.valor ? "border-car-gold bg-car-gold/15 text-car-gold" : "border-white/15 text-car-white/75"
              }`}
            >
              {f.texto} ({f.cantidad})
            </button>
          ))}
        </div>
      )}

      <div className="relative mb-4">
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-car-muted" aria-hidden />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Marca, modelo, versión o año"
          aria-label="Buscar auto"
          className="h-12 w-full rounded-lg border border-white/10 bg-car-gray2 pl-11 pr-3 text-base text-car-white outline-none placeholder:text-car-muted focus:border-car-gold"
        />
      </div>

      {visibles.length === 0 ? (
        <p className="py-16 text-center text-car-muted">
          {filtro === "falta" && !busqueda ? "Todo el stock está publicado." : "No hay autos para mostrar."}
        </p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {visibles.map(({ auto, post }) => {
            const suyo = copiado?.id === auto.id ? copiado : null;
            return (
              <li key={auto.id} className="rounded-xl border border-white/10 bg-car-black p-3">
                <div className="flex gap-3">
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-car-gray2">
                    {auto.fotos[0] ? (
                      <Image src={auto.fotos[0]} alt="" fill sizes="80px" unoptimized={!sePuedeOptimizar(auto.fotos[0])} className="object-cover" />
                    ) : (
                      <span className="grid h-full place-items-center text-xs text-car-muted">Sin foto</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-condensed text-lg font-bold leading-tight text-car-white">{auto.nombre}</p>
                    <p className="mt-0.5 text-sm text-car-muted">
                      {auto.anio} · {formatearKm(auto.kilometraje).replace("KM", "km") || auto.kilometraje}
                    </p>
                    {post && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${ESTADO[post.estado].clases}`}>{ESTADO[post.estado].etiqueta}</span>
                        {post.link && (
                          <a href={post.link} target="_blank" rel="noopener noreferrer" className="flex min-h-8 items-center gap-1 text-sm text-car-gold hover:underline">
                            Ver post{post.fecha ? ` del ${fechaCorta(post.fecha)}` : ""} <ExternalLink size={14} />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <Link href={`/admin/instagram/${encodeURIComponent(auto.slug)}`} className={`${BOTON} bg-car-gold text-car-black`}>
                    <ImageDown size={18} /> Placa y fotos
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copiar(armarDescripcion(auto, new Date().getFullYear()));
                      setCopiado({ id: auto.id, ok });
                    }}
                    className={`${BOTON} border border-white/20 text-car-white`}
                  >
                    {suyo?.ok ? <Check size={18} /> : <Copy size={18} />}
                    {suyo ? (suyo.ok ? "Copiada" : "No se pudo copiar") : "Descripción"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
