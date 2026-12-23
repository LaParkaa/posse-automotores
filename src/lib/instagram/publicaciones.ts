import { graphBase } from "./graph";

/** Un post o reel de la cuenta. */
export type Publicacion = { id: string; texto: string; link: string; fecha: string };

export type ResultadoPublicaciones =
  | { ok: true; publicaciones: Publicacion[] }
  | { ok: false; motivo: "sin-clave" | "sin-permiso" | "vencida" | "error" };

const TIMEOUT_MS = 8000;
const POR_PAGINA = 100;
// Los últimos 300 alcanzan para todo el stock y son 3 pedidos como mucho.
const MAX_PAGINAS = 3;

class ErrorGraph extends Error {
  constructor(readonly codigo: number, mensaje: string) {
    super(mensaje);
  }
}

async function pedir(ruta: string, token: string): Promise<Record<string, unknown>> {
  // El token va en el header y nunca en la URL, para que no quede en ningún registro.
  const r = await fetch(`${graphBase()}/${ruta}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const datos = (await r.json().catch(() => null)) as Record<string, unknown> | null;
  if (!r.ok || !datos) {
    const e = datos?.error as { code?: number; message?: string } | undefined;
    throw new ErrorGraph(e?.code ?? r.status, e?.message ?? `Graph API ${r.status}`);
  }
  return datos;
}

/** Con Instagram Login "me" es la cuenta; con Facebook Login "me" es la página y hay que pedirle su cuenta. */
async function idCuenta(token: string): Promise<string> {
  if (graphBase().includes("graph.instagram.com")) return "me";
  const id = (process.env.IG_ID ?? "").trim();
  if (id) return id;
  const pagina = await pedir("me?fields=instagram_business_account", token);
  const cuenta = (pagina.instagram_business_account as { id?: string } | undefined)?.id;
  if (!cuenta) throw new ErrorGraph(10, "La página no informa su cuenta de Instagram");
  return cuenta;
}

/** Los últimos posts y reels, del más nuevo al más viejo. Nunca lanza: la pantalla explica qué falta. */
export async function leerPublicaciones(): Promise<ResultadoPublicaciones> {
  const token = process.env.PAGE_ACCESS_TOKEN;
  if (!token) return { ok: false, motivo: "sin-clave" };
  try {
    const cuenta = await idCuenta(token);
    const publicaciones: Publicacion[] = [];
    let despues = "";
    for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
      const cursor = despues ? `&after=${encodeURIComponent(despues)}` : "";
      const datos = await pedir(`${cuenta}/media?fields=id,caption,permalink,timestamp&limit=${POR_PAGINA}${cursor}`, token);
      for (const p of (datos.data ?? []) as Array<Record<string, string | undefined>>) {
        publicaciones.push({ id: p.id ?? "", texto: p.caption ?? "", link: p.permalink ?? "", fecha: p.timestamp ?? "" });
      }
      const paginado = datos.paging as { next?: string; cursors?: { after?: string } } | undefined;
      despues = paginado?.next ? (paginado.cursors?.after ?? "") : "";
      if (!despues) break;
    }
    return { ok: true, publicaciones };
  } catch (e) {
    console.error("[instagram] No se pudieron leer los posts:", e instanceof Error ? e.message : e);
    const codigo = e instanceof ErrorGraph ? e.codigo : 0;
    if (codigo === 190) return { ok: false, motivo: "vencida" };
    // 10 y 200-299 son los errores de permisos de Meta.
    if (codigo === 10 || (codigo >= 200 && codigo < 300)) return { ok: false, motivo: "sin-permiso" };
    return { ok: false, motivo: "error" };
  }
}
