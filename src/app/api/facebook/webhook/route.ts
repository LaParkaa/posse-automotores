import { crearDepsFacebook } from "@/lib/bot/deps";
import { procesarEventos } from "@/lib/bot/handler";
import { extraerEventos } from "@/lib/facebook/payload";
import { verificarFirmaConAlgunSecret } from "@/lib/instagram/signature";

export const runtime = "nodejs"; // usa node:crypto
export const dynamic = "force-dynamic";
// Tope de duracion de la funcion en Vercel. El maximo permitido depende del plan del proyecto
// (verificarlo en los ajustes de Vercel): si el plan permite menos de 25 s, rige el del plan.
export const maxDuration = 25;

/**
 * Verificacion del webhook: al configurar el producto Messenger en Meta (object "page", con las
 * conversaciones que arrancan desde Marketplace), hace un GET con un desafio (hub.challenge) y
 * espera que se lo devolvamos si el token coincide.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const tokenEsperado = process.env.FB_VERIFY_TOKEN;

  const valido =
    Boolean(tokenEsperado) &&
    params.get("hub.mode") === "subscribe" &&
    params.get("hub.verify_token") === tokenEsperado;

  if (!valido) return new Response("Forbidden", { status: 403 });

  return new Response(params.get("hub.challenge") ?? "", { status: 200 });
}

/** Recibe los mensajes de Facebook (incluidos los de Marketplace). Con firma valida siempre devuelve 200. */
export async function POST(request: Request) {
  // El app secret es el mismo que firma los webhooks de Instagram: es la misma app de Meta.
  const appSecret = process.env.IG_APP_SECRET;
  if (!appSecret || appSecret.split(",").every((s) => s.trim() === "")) {
    console.error("[facebook] Falta la variable de entorno IG_APP_SECRET");
    return new Response("Server misconfigured", { status: 500 });
  }

  const cuerpo = await request.text();
  if (!verificarFirmaConAlgunSecret(cuerpo, request.headers.get("x-hub-signature-256"), appSecret)) {
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(cuerpo);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  try {
    await procesarEventos(extraerEventos(payload), crearDepsFacebook());
  } catch (err) {
    // crearDepsFacebook() puede lanzar si falta la config de Supabase. Se loguea y se responde 200 igual.
    console.error("[facebook] Error inesperado en el webhook:", err);
  }

  return new Response("EVENT_RECEIVED", { status: 200 });
}
