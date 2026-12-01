"use client";
import dynamic from "next/dynamic";

// Sin SSR a propósito (como el resto del asistente): es una ventana muy dinámica (sessionStorage, fetch al
// montar) y renderizarla en el servidor solo produce un marcado que no coincide con el del cliente.
export const MarketplaceChat = dynamic(() => import("./marketplace-chat").then((m) => m.MarketplaceChat), {
  ssr: false,
});
