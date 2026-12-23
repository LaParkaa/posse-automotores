import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { EditorPlacaDiferido } from "@/components/panel/placas/editor-diferido";
import { requireAdminSession } from "@/lib/auth";
import { getVehiculoBySlug } from "@/lib/data";
import { aAutoPlaca } from "@/lib/placas/datos";

export const metadata: Metadata = { title: "Post de Instagram · Posse Automotores", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

// Sin el menú del admin: el editor usa la pantalla entera, con la placa fija arriba y los botones abajo.
export default async function PostInstagramPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdminSession();
  const { slug } = await params;
  const vehiculo = await getVehiculoBySlug(slug);
  if (!vehiculo) notFound();
  const auto = aAutoPlaca(vehiculo);

  return (
    <div className="min-h-screen bg-car-black text-car-white">
      <div className="mx-auto max-w-lg lg:max-w-5xl">
        <header
          className="sticky top-0 z-30 flex items-center gap-2 border-b border-white/10 bg-car-black/95 px-4 pb-2 backdrop-blur lg:px-6"
          style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}
        >
          <Link
            href="/admin/instagram"
            aria-label="Volver a Instagram"
            className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full active:bg-white/10"
          >
            <ChevronLeft size={24} />
          </Link>
          <h1 className="min-w-0 truncate font-condensed text-xl font-black italic uppercase tracking-wide lg:text-2xl">
            {auto.nombre} {auto.anio}
          </h1>
        </header>
        <EditorPlacaDiferido auto={auto} />
      </div>
    </div>
  );
}
