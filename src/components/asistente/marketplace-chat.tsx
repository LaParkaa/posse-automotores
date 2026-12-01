"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useReducer } from "react";
import type { OpcionId } from "@/lib/bot/web/tipos";
import { ETIQUETAS_OPCION } from "@/lib/bot/web/tipos";
import { buildWhatsAppUrlWeb } from "@/lib/utils";
import {
  cargarChatDeSesion,
  estadoInicial,
  guardarChatEnSesion,
  leerRespuesta,
  necesitaSaludo,
  reducirChat,
  type EstadoChat,
} from "./estado";
import { idAlAzar, idDeVisitanteChat } from "./visitante";
import { Ventana } from "./ventana";

const TOPE_PEDIDO_MS = 15000;
const MAX_TEXTO = 500;

type Cuerpo = { texto: string } | { opcion: OpcionId } | { inicio: true };

/** sessionStorage / localStorage pueden lanzar con solo nombrarlos (cookies bloqueadas). */
function almacen(cual: "localStorage" | "sessionStorage"): Storage | null {
  try {
    return window[cual];
  } catch {
    return null;
  }
}

/** Arranque del chat: retoma la charla de esta pestaña si hay (para que un refresco no vuelva a saludar). */
function estadoDeArranque(): EstadoChat {
  if (typeof window === "undefined") return { ...estadoInicial, abierto: true };
  const s = almacen("sessionStorage");
  const guardado = s ? cargarChatDeSesion(s) : null;
  return guardado ? { ...guardado, abierto: true } : { ...estadoInicial, abierto: true };
}

/**
 * Chat del asistente para el link de Marketplace: a diferencia del botón flotante de la ficha, acá la ventana
 * arranca abierta sola y el saludo (con la tarjeta del auto) sale apenas carga, sin que nadie toque nada.
 */
export function MarketplaceChat({ slug }: { slug: string }) {
  const [estado, despachar] = useReducer(reducirChat, undefined, estadoDeArranque);
  const router = useRouter();
  const visitante = useRef<string | null>(null);
  const enVuelo = useRef(false);
  const listo = useRef(false);

  // Guarda la charla en la pestaña a cada cambio (después del arranque, para no pisarla con el estado inicial).
  useEffect(() => {
    if (!listo.current) return;
    const s = almacen("sessionStorage");
    if (s) guardarChatEnSesion(s, estado);
  }, [estado]);

  const idVisitante = () => {
    visitante.current ??= idDeVisitanteChat({
      local: almacen("localStorage"),
      sesion: almacen("sessionStorage"),
      crear: navigator.doNotTrack !== "1",
      nuevo: () => idAlAzar(),
    });
    return visitante.current;
  };

  const pedir = async (cuerpo: Cuerpo) => {
    enVuelo.current = true;
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), TOPE_PEDIDO_MS);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visitante: idVisitante(), pagina: "ficha", slug, ...cuerpo }),
        signal: corte.signal,
      });
      const respuesta = r.status === 200 ? leerRespuesta(await r.json()) : null;
      if (!respuesta) throw new Error("respuesta inválida");
      despachar({ tipo: "recibir", respuesta });
    } catch {
      despachar({ tipo: "fallo", negocio: { whatsappUrl: buildWhatsAppUrlWeb(null) } });
    } finally {
      clearTimeout(reloj);
      enVuelo.current = false;
    }
  };

  // Apenas monta: si no hace falta retomar un saludo ya mostrado, lo pide solo (sin esperar ningún click).
  useEffect(() => {
    listo.current = true;
    if (necesitaSaludo(estado) && !enVuelo.current) {
      despachar({ tipo: "iniciar" });
      void pedir({ inicio: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enviar = (cuerpo: { texto: string } | { opcion: OpcionId }) => {
    if (enVuelo.current) return;
    const texto = "texto" in cuerpo ? cuerpo.texto.trim().slice(0, MAX_TEXTO) : ETIQUETAS_OPCION[cuerpo.opcion];
    if (texto === "") return;
    despachar({ tipo: "enviar", texto });
    void pedir("texto" in cuerpo ? { texto } : cuerpo);
  };

  return <Ventana id="asistente-marketplace" estado={estado} onCerrar={() => router.push(`/vehiculos/${slug}`)} onEnviar={enviar} />;
}
