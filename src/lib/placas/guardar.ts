/** iPhone o iPad (que se presenta como Mac, pero con pantalla táctil): ahí se guarda en Fotos desde "Compartir". */
const esIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);

const esperar = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo);
  const a = document.createElement("a");
  a.href = url;
  a.download = archivo.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Entrega las imágenes: en iPhone abre "Compartir" (Guardar en Fotos) y en el resto las descarga.
 * Devuelve false si el iPhone pide otro toque: solo deja compartir enseguida después de tocar, y si las fotos
 * tardaron en bajar ese permiso ya venció.
 */
export async function entregar(archivos: File[]): Promise<boolean> {
  if (esIOS() && navigator.canShare?.({ files: archivos })) {
    try {
      await navigator.share({ files: archivos });
      return true;
    } catch (e) {
      const nombre = e instanceof DOMException ? e.name : "";
      if (nombre === "AbortError") return true; // Cerró la hoja de compartir: no es un error.
      if (nombre === "NotAllowedError") return false;
      // Cualquier otra cosa: se intenta como descarga.
    }
  }
  for (const [i, archivo] of archivos.entries()) {
    if (i > 0) await esperar(350); // Todas juntas, el navegador descarta algunas.
    descargar(archivo);
  }
  return true;
}

/** Baja las fotos originales del auto, sin card ni textos. Si una falla, sigue con las demás. */
export async function bajarFotos(urls: string[], nombreBase: string): Promise<File[]> {
  const resultados = await Promise.allSettled(
    urls.map(async (url, i) => {
      const respuesta = await fetch(url);
      if (!respuesta.ok) throw new Error(`${respuesta.status} al bajar la foto ${i + 1}`);
      const blob = await respuesta.blob();
      const tipo = blob.type.startsWith("image/") ? blob.type : "image/jpeg";
      const extension = tipo.split("/")[1].replace("jpeg", "jpg").replace(/\W.*/, "");
      return new File([blob], `${nombreBase}-foto-${i + 1}.${extension}`, { type: tipo });
    }),
  );
  return resultados.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}
