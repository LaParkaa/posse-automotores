import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MarketplaceChat } from "@/components/asistente/marketplace-chat-loader";
import { getVehiculoBySlug } from "@/lib/data";
import { sePuedeOptimizar } from "@/lib/imagen";

// Igual que la ficha: se arma en cada visita para que el estado (disponible/reservado) esté siempre al día.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const v = await getVehiculoBySlug(slug);
  if (!v) return { title: "Vehículo no encontrado" };
  return {
    title: `${v.nombre} ${v.anio} | Posse Automotores`,
    description: `Consultá por ${v.nombre} ${v.anio}. ${v.precio_texto}.`,
  };
}

/**
 * Página pensada para el link que se manda desde Marketplace: no hay botón que tocar, el asistente arranca
 * saludando solo, ya sabiendo de qué auto se trata.
 */
export default async function MarketplaceChatPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await getVehiculoBySlug(slug);
  if (!v) notFound();

  return (
    <>
      <main className="relative min-h-dvh bg-car-black">
        {v.cover_image_url && (
          <>
            <Image
              src={v.cover_image_url}
              alt=""
              fill
              priority
              sizes="100vw"
              unoptimized={!sePuedeOptimizar(v.cover_image_url)}
              className="object-cover opacity-40"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-car-black via-car-black/70 to-car-black/30" />
          </>
        )}

        <div className="relative mx-auto flex min-h-dvh max-w-lg flex-col justify-end px-5 pb-10 pt-10">
          <Link href="/" className="mb-auto w-fit">
            <img src="/logo-posse.png" alt="Posse Automotores" className="h-9 w-auto" />
          </Link>

          <div>
            {v.badge && (
              <span className="mb-3 w-fit rounded bg-car-gold px-3 py-1 text-xs font-bold uppercase tracking-wide text-car-black">
                {v.badge}
              </span>
            )}
            <h1 className="font-condensed text-4xl font-black italic text-car-white sm:text-5xl">{v.nombre}</h1>
            <p className="mt-2 text-base text-car-white/70">
              {v.anio} · {v.kilometraje}
            </p>
            <p className="mt-3 font-condensed text-3xl font-black text-car-gold [text-shadow:0_0_20px_rgba(201,162,39,0.4)]">
              {v.precio_texto}
            </p>

            <div className="mt-6 flex items-center gap-2 rounded-xl border border-car-gold/30 bg-car-gray/80 px-4 py-3 text-sm text-car-white/80 backdrop-blur-sm">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#25D366] opacity-75" />
                <span className="relative inline-flex size-2.5 rounded-full bg-[#25D366]" />
              </span>
              Nuestro asistente te está escribiendo…
            </div>

            <Link
              href={`/vehiculos/${v.slug}`}
              className="mt-4 inline-block text-sm font-semibold text-car-white/60 underline-offset-2 hover:text-car-gold hover:underline"
            >
              Ver todos los datos del auto →
            </Link>
          </div>
        </div>
      </main>

      <MarketplaceChat slug={v.slug} />
    </>
  );
}
