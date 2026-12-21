import type { Metadata } from "next";
import { PlacasView } from "@/components/panel/placas/placas-view";
import { requireAdminSession } from "@/lib/auth";
import { getVehiculosDisponibles } from "@/lib/data";
import { aAutoPlaca } from "@/lib/placas/datos";

export const metadata: Metadata = { title: "Placas para Instagram · Posse Automotores" };

export const dynamic = "force-dynamic";

export default async function PlacasPage() {
  await requireAdminSession();
  const vehiculos = await getVehiculosDisponibles();
  return <PlacasView autos={vehiculos.map(aAutoPlaca)} />;
}
