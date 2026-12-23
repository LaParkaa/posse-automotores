"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Anton, Archivo, Inter, Montserrat } from "next/font/google";
import Image from "next/image";
import { Download, Images, Loader2, RotateCcw } from "lucide-react";
import { sePuedeOptimizar } from "@/lib/imagen";
import { ETIQUETAS, datosIniciales, nombreArchivo, type AutoPlaca, type DatosPlaca } from "@/lib/placas/datos";
import { ZOOM_MAX, conZoom, encuadreInicial, zoomMinimo, type Encuadre, type Tamano } from "@/lib/placas/encuadre";
import { BLANCO, NEGRO, ROJO, guardarEstilo, leerEstilo, type EstiloPlaca } from "@/lib/placas/estilo";
import { bajarFotos, entregar } from "@/lib/placas/guardar";
import { cargarFoto, renderPlaca, tamanoFoto } from "@/lib/placas/render";
import { DescripcionPost } from "./descripcion-post";
import { Lienzo } from "./lienzo";

const anton = Anton({ subsets: ["latin"], weight: "400" });
const inter = Inter({ subsets: ["latin"] });
// Las dos del Estilo v2. "wdth" trae la versión ancha.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"] });
const montserrat = Montserrat({ subsets: ["latin"] });
const FUENTES = {
  anton: anton.style.fontFamily,
  inter: inter.style.fontFamily,
  ancha: archivo.style.fontFamily,
  fina: montserrat.style.fontFamily,
};

const CAMPOS: Array<{ clave: Exclude<keyof DatosPlaca, "etiqueta" | "precio">; texto: string }> = [
  { clave: "marca", texto: "Marca" },
  { clave: "modelo", texto: "Modelo" },
  { clave: "version", texto: "Versión" },
  { clave: "anio", texto: "Año" },
  { clave: "km", texto: "Km" },
  { clave: "caja", texto: "Caja" },
];

const COLORES = [
  { nombre: "Blanco", valor: BLANCO },
  { nombre: "Rojo", valor: ROJO },
  { nombre: "Negro", valor: NEGRO },
];

const CAMPO =
  "h-12 w-full rounded-xl border border-white/10 bg-car-gray2 px-3 text-base text-car-white outline-none placeholder:text-car-muted focus:border-car-gold";

const SIN_MOVER: Encuadre = { zoom: 1, x: 0, y: 0 };

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo}>
      <h2 className="mb-2 font-condensed text-base font-black italic uppercase tracking-[2px] text-car-gold">{titulo}</h2>
      {children}
    </section>
  );
}

function Opciones<T extends string>({
  valor,
  opciones,
  onCambiar,
  etiqueta,
}: {
  valor: T;
  opciones: Array<{ valor: T; texto: string }>;
  onCambiar: (v: T) => void;
  etiqueta: string;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex gap-1 rounded-xl border border-white/10 bg-car-gray p-1">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={valor === o.valor}
          onClick={() => onCambiar(o.valor)}
          className={`min-h-11 flex-1 rounded-lg px-2 text-sm font-semibold transition ${
            valor === o.valor ? "bg-car-gold text-car-black" : "text-car-white/75"
          }`}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

function Interruptor({ activo, onCambiar, children }: { activo: boolean; onCambiar: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
      {children}
      <input
        type="checkbox"
        role="switch"
        checked={activo}
        onChange={(e) => onCambiar(e.target.checked)}
        className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-white/15 transition before:absolute before:left-1 before:top-1 before:size-5 before:rounded-full before:bg-white before:transition checked:bg-car-gold checked:before:translate-x-5"
      />
    </label>
  );
}

/** El v2 siempre arranca con STOCK, como los posts del local. */
const etiquetaInicial = (auto: AutoPlaca, diseno: EstiloPlaca["diseno"]) =>
  diseno === "v2" ? "STOCK" : datosIniciales(auto).etiqueta;

export function EditorPlaca({ auto }: { auto: AutoPlaca }) {
  const [foto, setFoto] = useState(auto.fotos[0] ?? "");
  const [estilo, setEstilo] = useState(leerEstilo);
  const [datos, setDatos] = useState(() => ({ ...datosIniciales(auto), etiqueta: etiquetaInicial(auto, estilo.diseno) }));
  const [conPrecio, setConPrecio] = useState(false);
  const [bajarGigante, setBajarGigante] = useState(0);
  // null = el encuadre automático, que depende de la foto y del formato.
  const [movido, setMovido] = useState<Encuadre | null>(null);
  const [cargada, setCargada] = useState<{ url: string; tamano: Tamano } | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const [ocupado, setOcupado] = useState<"placa" | "fotos" | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const turno = useRef(0);
  // Si el iPhone pide un segundo toque, se comparte lo que ya estaba listo, sin esperar de nuevo.
  const fotosListas = useRef<File[] | null>(null);
  const placaLista = useRef<{ clave: string; archivo: File } | null>(null);

  const tamano = cargada?.url === foto ? cargada.tamano : null;
  const encuadre = movido ?? (tamano ? encuadreInicial(tamano, estilo.formato, estilo.diseno) : SIN_MOVER);
  const fallo = (texto: string) => setAviso({ texto, error: true });

  useEffect(() => {
    if (!foto) return;
    let vigente = true;
    cargarFoto(foto).then(
      (f) => vigente && setCargada({ url: foto, tamano: tamanoFoto(f) }),
      () => vigente && setAviso({ texto: "No se pudo cargar la foto. Revisá la conexión o elegí otra.", error: true }),
    );
    return () => {
      vigente = false;
    };
  }, [foto]);

  async function dibujar(): Promise<void> {
    const canvas = canvasRef.current;
    if (!canvas || !tamano) return;
    const mio = ++turno.current;
    await renderPlaca(
      canvas,
      { ...datos, precio: conPrecio ? datos.precio : "" },
      { ...estilo, foto, encuadre, bajarGigante, fuentes: FUENTES, vigente: () => mio === turno.current },
    );
  }

  // Se redibuja con cada cambio, un cuadro como máximo: al arrastrar llegan muchos más eventos que eso.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      dibujar().catch((e) => {
        console.error("placas: no se pudo dibujar", e);
        fallo("No se pudo dibujar la placa. Probá de nuevo.");
      });
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dibujar solo usa lo que está en esta lista
  }, [datos, conPrecio, estilo, foto, encuadre.zoom, encuadre.x, encuadre.y, bajarGigante, tamano]);

  function cambiarEstilo(cambio: Partial<EstiloPlaca>) {
    const nuevo = { ...estilo, ...cambio };
    setEstilo(nuevo);
    guardarEstilo(nuevo);
    if (nuevo.formato !== estilo.formato || nuevo.diseno !== estilo.diseno) setMovido(null);
  }

  const cambiarDato = (clave: keyof DatosPlaca, valor: string) => setDatos((d) => ({ ...d, [clave]: valor }));

  async function guardarPlaca() {
    const canvas = canvasRef.current;
    if (!canvas || ocupado) return;
    setOcupado("placa");
    setAviso(null);
    try {
      const clave = JSON.stringify([datos, conPrecio, estilo, foto, encuadre, bajarGigante]);
      let archivo = placaLista.current?.clave === clave ? placaLista.current.archivo : null;
      if (!archivo) {
        await dibujar();
        const blob = await new Promise<Blob | null>((listo) => canvas.toBlob(listo, "image/png"));
        if (!blob) throw new Error("toBlob no devolvió la imagen");
        archivo = new File([blob], nombreArchivo(datos), { type: "image/png" });
        placaLista.current = { clave, archivo };
      }
      const listo = await entregar([archivo]);
      if (!listo) setAviso({ texto: "Tocá Descargar placa una vez más para guardarla.", error: false });
    } catch (e) {
      console.error("placas: no se pudo guardar", e);
      fallo("No se pudo guardar la imagen. Probá de nuevo.");
    } finally {
      setOcupado(null);
    }
  }

  async function guardarFotos() {
    if (ocupado) return;
    setOcupado("fotos");
    setAviso(null);
    try {
      const archivos = fotosListas.current ?? (await bajarFotos(auto.fotos, auto.slug));
      if (archivos.length === 0) throw new Error("no se pudo bajar ninguna foto");
      const faltan = auto.fotos.length - archivos.length;
      // Si faltó alguna, la próxima vez se vuelve a intentar con todas.
      fotosListas.current = faltan === 0 ? archivos : null;
      const listo = await entregar(archivos);
      if (!listo) {
        fotosListas.current = archivos;
        setAviso({ texto: "Fotos listas. Tocá otra vez Todas las fotos para guardarlas.", error: false });
      } else if (faltan > 0) {
        fallo(`${faltan === 1 ? "Una foto no se pudo" : `${faltan} fotos no se pudieron`} bajar. Probá de nuevo.`);
      }
    } catch (e) {
      console.error("placas: no se pudieron bajar las fotos", e);
      fallo("No se pudieron bajar las fotos. Revisá la conexión.");
    } finally {
      setOcupado(null);
    }
  }

  if (!foto) {
    return <p className="px-4 py-20 text-center text-car-muted">Este auto no tiene fotos. Cargale una desde Vehículos.</p>;
  }

  const esPreset = (ETIQUETAS as readonly string[]).includes(datos.etiqueta);

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-8 lg:px-6 lg:pt-6">
      {/* En el celular la placa queda fija arriba mientras se tocan las opciones. */}
      <div
        className="sticky z-20 border-b border-white/10 bg-car-black/95 px-4 py-3 backdrop-blur lg:self-start lg:border-0 lg:bg-transparent lg:p-0"
        style={{ top: "calc(3.25rem + env(safe-area-inset-top))" }}
      >
        <div className="relative flex justify-center">
          <Lienzo
            canvasRef={canvasRef}
            formato={estilo.formato}
            foto={tamano}
            encuadre={encuadre}
            onEncuadre={setMovido}
            className="block h-[46svh] w-auto max-w-full cursor-grab rounded-lg bg-car-gray2 active:cursor-grabbing lg:h-[calc(100svh-15rem)]"
          />
          {!tamano && !aviso?.error && (
            <div className="absolute inset-0 grid place-items-center">
              <Loader2 className="animate-spin text-car-gold" aria-label="Cargando la foto" />
            </div>
          )}
        </div>
        <div className="mx-auto mt-2 flex max-w-md items-center gap-3">
          <input
            type="range"
            aria-label="Zoom de la foto"
            min={tamano ? zoomMinimo(tamano, estilo.formato) : 1}
            max={ZOOM_MAX}
            step={0.01}
            value={encuadre.zoom}
            disabled={!tamano}
            onChange={(e) => tamano && setMovido(conZoom(tamano, estilo.formato, encuadre, Number(e.target.value)))}
            className="h-9 min-w-0 flex-1 accent-car-gold"
          />
          <button
            type="button"
            onClick={() => setMovido(null)}
            disabled={!movido}
            className="flex min-h-9 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-car-white/80 disabled:opacity-40"
          >
            <RotateCcw size={15} /> Restablecer
          </button>
        </div>
      </div>

      <div className="space-y-7 px-4 pb-40 pt-5 lg:px-0 lg:pt-0">
        <Seccion titulo="Foto">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
            {auto.fotos.map((f, i) => (
              <button
                key={f}
                type="button"
                aria-label={`Foto ${i + 1}`}
                aria-pressed={f === foto}
                onClick={() => {
                  setFoto(f);
                  setMovido(null);
                  setAviso(null);
                }}
                className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${f === foto ? "border-car-gold" : "border-transparent opacity-70"}`}
              >
                <Image src={f} alt="" fill sizes="64px" unoptimized={!sePuedeOptimizar(f)} className="object-cover" />
              </button>
            ))}
          </div>
        </Seccion>

        <Seccion titulo="Diseño">
          <Opciones
            etiqueta="Diseño"
            valor={estilo.diseno}
            opciones={[
              { valor: "v1", texto: "Con card y logo" },
              { valor: "v2", texto: "Estilo v2" },
            ]}
            onCambiar={(diseno) => {
              cambiarEstilo({ diseno });
              setDatos((d) => ({ ...d, etiqueta: etiquetaInicial(auto, diseno) }));
            }}
          />
        </Seccion>

        <Seccion titulo="Formato">
          <Opciones
            etiqueta="Formato"
            valor={estilo.formato}
            opciones={[
              { valor: "post", texto: "Post 1080×1350" },
              { valor: "historia", texto: "Historia 1080×1920" },
            ]}
            onCambiar={(formato) => cambiarEstilo({ formato })}
          />
        </Seccion>

        {estilo.diseno === "v1" && <Seccion titulo="Card">
          <Opciones
            etiqueta="Estilo de la card"
            valor={estilo.card}
            opciones={[
              { valor: "solido", texto: "Color" },
              { valor: "glass", texto: "Liquid Glass" },
              { valor: "sin", texto: "Sin card" },
            ]}
            onCambiar={(card) => cambiarEstilo({ card })}
          />
          {estilo.card === "solido" && (
            <div className="mt-3 flex items-center gap-3">
              {COLORES.map((c) => (
                <button
                  key={c.valor}
                  type="button"
                  aria-label={c.nombre}
                  aria-pressed={estilo.color.toUpperCase() === c.valor}
                  onClick={() => cambiarEstilo({ color: c.valor })}
                  className="size-11 rounded-full border border-white/25 ring-offset-2 ring-offset-car-black aria-pressed:ring-2 aria-pressed:ring-car-gold"
                  style={{ backgroundColor: c.valor }}
                />
              ))}
              <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
                Otro color
                <input
                  type="color"
                  value={estilo.color}
                  onChange={(e) => cambiarEstilo({ color: e.target.value })}
                  className="h-11 w-14 cursor-pointer rounded-lg border border-white/15 bg-car-gray2 p-1"
                />
              </label>
            </div>
          )}
          {estilo.card === "glass" && (
            <div className="mt-3">
              <Opciones
                etiqueta="Variante del vidrio"
                valor={estilo.glass}
                opciones={[
                  { valor: "clara", texto: "Clara" },
                  { valor: "oscura", texto: "Oscura" },
                ]}
                onCambiar={(glass) => cambiarEstilo({ glass })}
              />
            </div>
          )}
        </Seccion>}

        <Seccion titulo="Etiqueta">
          <div className="flex flex-wrap gap-2">
            {ETIQUETAS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={datos.etiqueta === t}
                onClick={() => cambiarDato("etiqueta", t)}
                className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
                  datos.etiqueta === t ? "border-car-gold bg-car-gold/15 text-car-gold" : "border-white/15 bg-car-gray text-car-white/80"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            value={esPreset ? "" : datos.etiqueta}
            onChange={(e) => cambiarDato("etiqueta", e.target.value.toUpperCase())}
            placeholder="O escribí otra"
            aria-label="Otra etiqueta"
            maxLength={24}
            className={`${CAMPO} mt-3`}
          />
          <div className="mt-2">
            <Interruptor activo={estilo.gigante} onCambiar={(gigante) => cambiarEstilo({ gigante })}>
              Etiqueta en gigante sobre la foto
            </Interruptor>
          </div>
          {estilo.gigante && (
            <label className="flex min-h-11 items-center gap-3 text-sm text-car-muted">
              Altura
              <input
                type="range"
                min={0}
                max={0.4}
                step={0.005}
                value={bajarGigante}
                onChange={(e) => setBajarGigante(Number(e.target.value))}
                className="h-9 min-w-0 flex-1 accent-car-gold"
              />
            </label>
          )}
        </Seccion>

        <Seccion titulo="Datos">
          <p className="mb-3 text-sm text-car-muted">Los cambios van solo a la imagen, no al catálogo. Un campo vacío no se muestra.</p>
          <div className="grid grid-cols-2 gap-3">
            {CAMPOS.filter((c) => estilo.diseno === "v1" || c.clave !== "caja").map(({ clave, texto }) => (
              <label key={clave} className="block text-sm text-car-muted">
                <span className="mb-1 block">{texto}</span>
                <input value={datos[clave]} onChange={(e) => cambiarDato(clave, e.target.value)} className={CAMPO} />
              </label>
            ))}
          </div>
          <div className="mt-3">
            <Interruptor activo={conPrecio} onCambiar={setConPrecio}>
              Mostrar el precio
            </Interruptor>
            {conPrecio && (
              <input
                value={datos.precio}
                onChange={(e) => cambiarDato("precio", e.target.value)}
                aria-label="Precio"
                placeholder="$20.000.000"
                className={`${CAMPO} mt-1`}
              />
            )}
          </div>
        </Seccion>

        <Seccion titulo="Descripción para Instagram">
          <DescripcionPost auto={auto} />
        </Seccion>
      </div>

      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-car-black/95 px-4 pt-3 backdrop-blur"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto max-w-lg">
          {aviso && (
            <p role={aviso.error ? "alert" : "status"} className={`mb-2 text-center text-sm font-semibold ${aviso.error ? "text-red-400" : "text-car-gold"}`}>
              {aviso.texto}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={guardarFotos}
              disabled={ocupado !== null}
              title="Las fotos originales del auto, sin la ficha"
              className="flex h-13 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/20 px-3 text-left text-sm font-semibold leading-tight transition active:scale-[0.98] disabled:opacity-50"
            >
              {ocupado === "fotos" ? <Loader2 size={20} className="animate-spin" /> : <Images size={20} />}
              <span>
                Todas las fotos
                <span className="block text-xs font-normal text-car-muted">{auto.fotos.length} sin ficha</span>
              </span>
            </button>
            <button
              type="button"
              onClick={guardarPlaca}
              disabled={!tamano || ocupado !== null}
              className="flex h-13 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-car-gold px-2 text-base font-bold text-car-black transition active:scale-[0.98] disabled:opacity-50"
            >
              {ocupado === "placa" ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />} Descargar placa
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
