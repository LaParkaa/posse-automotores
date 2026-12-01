import type { SupabaseClient } from "@supabase/supabase-js";
import type { LeadInput } from "./types";

/**
 * Guarda el lead en la tabla que ya lee /admin/leads.
 * Como el modelo no ve sus llamadas a herramientas en el historial, puede volver a
 * llamar a guardar_lead en un mensaje posterior: si el mismo usuario ya dejo ese
 * telefono, no se duplica.
 * Facebook reusa la misma columna `instagram_id` para el id de su usuario (PSID): no hay
 * colision posible con los id de Instagram, y `origen` distingue de donde vino cada lead.
 */
async function guardarLead(
  db: SupabaseClient,
  userId: string,
  lead: LeadInput,
  origen: "instagram" | "facebook",
): Promise<void> {
  const { data: existentes, error: errorBusqueda } = await db
    .from("leads")
    .select("id")
    .eq("instagram_id", userId)
    .eq("telefono", lead.telefono)
    .limit(1);

  if (errorBusqueda) throw new Error(`No se pudo buscar el lead: ${errorBusqueda.message}`);
  if (existentes && existentes.length > 0) return;

  const { error } = await db.from("leads").insert({
    nombre: lead.nombre,
    telefono: lead.telefono,
    vehiculo_interes: lead.vehiculo_interes ?? null,
    mensaje: lead.mensaje ?? null,
    origen,
    instagram_id: userId,
  });

  if (error) throw new Error(`No se pudo guardar el lead: ${error.message}`);
}

export async function guardarLeadInstagram(db: SupabaseClient, igUserId: string, lead: LeadInput): Promise<void> {
  return guardarLead(db, igUserId, lead, "instagram");
}

/** Igual que `guardarLeadInstagram`, para los leads que deja un cliente que escribe por Facebook. */
export async function guardarLeadFacebook(db: SupabaseClient, psid: string, lead: LeadInput): Promise<void> {
  return guardarLead(db, psid, lead, "facebook");
}
