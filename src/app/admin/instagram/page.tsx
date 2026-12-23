import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin-shell";
import { ListaInstagram } from "@/components/instagram/lista-instagram";
import { requireAdminSession } from "@/lib/auth";
import { getVehiculosDisponibles } from "@/lib/data";
import { buscarPost } from "@/lib/instagram/cruce";
import { leerPublicaciones, type ResultadoPublicaciones } from "@/lib/instagram/publicaciones";
import { aAutoPlaca, type AutoPlaca } from "@/lib/placas/datos";

export const metadata: Metadata = { title: "Instagram · Posse Automotores" };

export const dynamic = "force-dynamic";

const AVISOS: Record<Extract<ResultadoPublicaciones, { ok: false }>["motivo"], string> = {
  "sin-clave": "Este sitio no tiene cargada la clave de Instagram (PAGE_ACCESS_TOKEN), así que no puede leer los posts.",
  "sin-permiso": "La clave de Instagram sirve para el bot pero no tiene permiso para leer los posts. Hay que sumarle ese permiso en Meta y generar la clave de nuevo.",
  vencida: "La clave de Instagram venció. Hay que generar una nueva en Meta y cargarla en Vercel; el bot también la necesita.",
  error: "Instagram no respondió. Probá de nuevo en un rato.",
};

async function StockEnInstagram({ autos }: { autos: AutoPlaca[] }) {
  const resultado = await leerPublicaciones();
  if (!resultado.ok) {
    return (
      <>
        <div className="mb-5 rounded-lg border border-car-gold/40 bg-car-gold/10 p-4 text-sm leading-6 text-car-white/90">
          <p className="font-semibold text-car-gold">No se puede controlar qué falta publicar</p>
          <p className="mt-1">{AVISOS[resultado.motivo]} Las placas y las descripciones funcionan igual.</p>
        </div>
        <ListaInstagram autos={autos.map((auto) => ({ auto, post: null }))} />
      </>
    );
  }
  return <ListaInstagram autos={autos.map((auto) => ({ auto, post: buscarPost(auto, resultado.publicaciones) }))} />;
}

export default async function InstagramPage() {
  await requireAdminSession();
  const vehiculos = await getVehiculosDisponibles();
  const autos = vehiculos.filter((v) => v.estado === "disponible").map(aAutoPlaca);

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="font-condensed text-3xl font-black italic text-car-white">Instagram</h1>
        <p className="mt-1 text-sm text-car-muted">Qué autos faltan publicar, con la placa, las fotos y la descripción de cada uno</p>
      </div>
      <Suspense fallback={<p className="py-16 text-center text-car-muted">Revisando los posts de Instagram…</p>}>
        <StockEnInstagram autos={autos} />
      </Suspense>
    </AdminShell>
  );
}
