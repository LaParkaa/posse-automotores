import { describe, expect, it } from "vitest";
import type { Vehiculo } from "@/lib/types";
import { aAutoPlaca, cajaDe, claveLogo, coincide, datosIniciales, formatearKm, nombreArchivo, separarNombre, type AutoPlaca } from "./datos";
import { MEDIDAS, acotarEncuadre, conZoom, encuadreInicial, rectFoto, zoomMinimo } from "./encuadre";
import { BLANCO, ESTILO_INICIAL, NEGRO, ROJO, esRojizo, estiloDeTexto, textoSobre } from "./estilo";

const amarok: AutoPlaca = {
  id: "1", slug: "amarok", nombre: "Volkswagen Amarok Comfortline AT", marca: "Volkswagen", modelo: "Amarok Comfortline AT",
  anio: 2022, kilometraje: "113.000 km", transmision: "Manual", combustible: "Diésel", motor: null,
  precio_texto: "Consultá precio", badge: "Nuevo ingreso", fotos: [],
};

describe("datos de la placa", () => {
  it("formatea el km y descarta lo que no es un número", () => {
    expect(formatearKm("113.000 km")).toBe("113.000 KM");
    expect(formatearKm("24.000km")).toBe("24.000 KM");
    expect(formatearKm("170000")).toBe("170.000 KM");
    expect(formatearKm("543 km")).toBe("543 KM");
    expect(formatearKm("0km")).toBe("0 KM");
    expect(formatearKm("Consultá km")).toBe("");
    expect(formatearKm("")).toBe("");
  });

  it("el título manda sobre la caja cargada", () => {
    expect(cajaDe(amarok)).toBe("AUTOMÁTICA");
    expect(cajaDe({ nombre: "Ford EcoSport SE Automática", modelo: "", transmision: "Manual" })).toBe("AUTOMÁTICA");
    expect(cajaDe({ nombre: "Volkswagen Vento 1.4 dsg", modelo: "", transmision: "Manual" })).toBe("AUTOMÁTICA");
    expect(cajaDe({ nombre: "Tiguan", modelo: "", transmision: "Automático" })).toBe("AUTOMÁTICA");
    expect(cajaDe({ nombre: "Peugeot 207 Compact", modelo: "", transmision: "Manual" })).toBe("MANUAL");
  });

  it("separa modelo y versión", () => {
    expect(separarNombre("Volkswagen Amarok Comfortline AT", "Volkswagen ")).toEqual({ modelo: "AMAROK", version: "Comfortline AT" });
    expect(separarNombre("VW Amarok V6 Confort", "Volkswagen")).toEqual({ modelo: "AMAROK", version: "V6 Confort" });
    expect(separarNombre("Volkswagen The Beetle 1.4 DSG", "Volkswagen")).toEqual({ modelo: "THE BEETLE", version: "1.4 DSG" });
    expect(separarNombre("Citroën C4 Lounge 1.6 VTi Live", "Citroën")).toEqual({ modelo: "C4 LOUNGE", version: "1.6 VTi Live" });
    expect(separarNombre(" Ford Eco sport se At  ", "  Ford  ")).toEqual({ modelo: "ECO SPORT", version: "SE AT" });
    expect(separarNombre("Clio 1.2 Confort ", "Renault")).toEqual({ modelo: "CLIO", version: "1.2 Confort" });
    expect(separarNombre("Peugeot 2008", "Peugeot")).toEqual({ modelo: "2008", version: "" });
  });

  it("precarga todos los campos", () => {
    expect(datosIniciales(amarok)).toEqual({
      marca: "VW", modelo: "AMAROK", version: "Comfortline AT", anio: "2022", km: "113.000 KM", caja: "AUTOMÁTICA", precio: "", etiqueta: "NUEVO INGRESO",
    });
    expect(datosIniciales({ ...amarok, badge: null, kilometraje: "0", precio_texto: "12.800.000" })).toMatchObject({ etiqueta: "0 KM", precio: "$12.800.000" });
    expect(datosIniciales({ ...amarok, badge: "Destacado" }).etiqueta).toBe("STOCK");
    expect(nombreArchivo(datosIniciales(amarok))).toBe("placa-vw-amarok-comfortline-at-2022.png");
  });

  it("busca por marca, modelo, versión o año, sin acentos", () => {
    for (const q of ["", "volks", "VW amarok", "comfortline 2022", "  AMAROK "]) expect(coincide(amarok, q)).toBe(true);
    expect(coincide(amarok, "amarok 2019")).toBe(false);
    expect(coincide({ ...amarok, marca: "Citroën" }, "citroen")).toBe(true);
  });

  it("no manda al navegador ni la patente ni el precio interno, y no repite fotos", () => {
    const auto = aAutoPlaca({
      ...amarok, cover_image_url: "/b.jpg", imagenes: ["/a.jpg", "/b.jpg"], patente: "AA000BB", precio_interno: "$1",
    } as unknown as Vehiculo);
    expect(auto.fotos).toEqual(["/b.jpg", "/a.jpg"]);
    expect(auto).not.toHaveProperty("patente");
    expect(auto).not.toHaveProperty("precio_interno");
  });

  it("reconoce qué marcas tienen logo", () => {
    expect(claveLogo("VW")).toBe("volkswagen");
    expect(claveLogo("Mini Cooper")).toBe("mini");
    expect(claveLogo("Citroën")).toBeNull();
  });
});

describe("encuadre", () => {
  const vertical = { ancho: 1200, alto: 1600 };
  const apaisada = { ancho: 1600, alto: 1200 };

  it.each(["post", "historia"] as const)("arranca cubriendo arriba y los lados (%s)", (formato) => {
    for (const foto of [vertical, apaisada]) {
      const { ancho, alto } = MEDIDAS[formato];
      const r = rectFoto(foto, formato, encuadreInicial(foto, formato));
      expect(r.x).toBeLessThanOrEqual(0.001);
      expect(r.x + r.ancho).toBeGreaterThanOrEqual(ancho - 0.001);
      expect(r.y).toBeLessThanOrEqual(0.001);
      expect(r.y + r.alto).toBeLessThanOrEqual(alto + 0.001);
      expect(r.y + r.alto).toBeGreaterThan(alto * 0.85);
    }
  });

  it("en una foto vertical del local, las ruedas (82% del alto) quedan arriba de la card", () => {
    const post = rectFoto(vertical, "post", encuadreInicial(vertical, "post"));
    expect(post.y + post.alto * 0.82).toBeLessThan(1070);
    const historia = rectFoto(vertical, "historia", encuadreInicial(vertical, "historia"));
    expect(historia.y + historia.alto * 0.82).toBeLessThan(1420);
  });

  it("en el post v2 la foto cubre toda la placa y arranca desde arriba", () => {
    for (const foto of [vertical, apaisada]) {
      const r = rectFoto(foto, "post", encuadreInicial(foto, "post", "v2"));
      expect(r.y).toBeCloseTo(0);
      expect(r.y + r.alto).toBeGreaterThanOrEqual(MEDIDAS.post.alto - 0.001);
    }
  });

  it("no deja sacar la foto de la placa ni pasarse de zoom", () => {
    const e = acotarEncuadre(vertical, "post", { zoom: 99, x: 50, y: -50 });
    expect(e.zoom).toBe(3);
    expect(rectFoto(vertical, "post", e).x).toBeLessThan(MEDIDAS.post.ancho / 2);
    expect(conZoom(apaisada, "post", { zoom: 1, x: 0, y: 0 }, 0).zoom).toBeCloseTo(zoomMinimo(apaisada, "post"));
  });
});

describe("estilo", () => {
  it("elige texto blanco o negro según el fondo", () => {
    expect([ROJO, NEGRO, "#1f4e9e"].map(textoSobre)).toEqual([BLANCO, BLANCO, BLANCO]);
    expect([BLANCO, "#ffd400"].map(textoSobre)).toEqual([NEGRO, NEGRO]);
  });

  it("detecta las cards rojizas", () => {
    expect([ROJO, "#ff6600"].every(esRojizo)).toBe(true);
    expect([BLANCO, NEGRO, "#1f4e9e"].some(esRojizo)).toBe(false);
  });

  it("descarta lo guardado que no sirve", () => {
    expect(estiloDeTexto(null)).toEqual(ESTILO_INICIAL);
    expect(estiloDeTexto("{roto")).toEqual(ESTILO_INICIAL);
    expect(estiloDeTexto("null")).toEqual(ESTILO_INICIAL);
    expect(estiloDeTexto('{"card":"glass","diseno":"v9","color":"rojo","gigante":false}')).toEqual({ ...ESTILO_INICIAL, card: "glass", gigante: false });
  });
});
