import { afterEach, describe, expect, it, vi } from "vitest";
import { armarDescripcion, faltaEnDescripcion, negritaCursiva, nombreConMarca } from "../placas/descripcion";
import { buscarPost, compararPost } from "./cruce";
import { leerPublicaciones } from "./publicaciones";

const auto = (nombre: string, marca: string, anio: number, kilometraje: string) => ({ nombre, marca, anio, kilometraje, motor: null, combustible: "Nafta" });
const duster = { ...auto("Renault Duster Iconic 1.3", "Renault", 2026, "543 km"), motor: "1.3 TCe Turbo naftero" };

describe("descripción del post", () => {
  it("sale como la escribe el local", () => {
    expect(armarDescripcion(duster, 2026)).toBe(
      [
        "𝘿𝙄𝙎𝙋𝙊𝙉𝙄𝘽𝙇𝙀 ⚡️",
        "➜ Renault Duster Iconic 1.3",
        "➜ Modelo: 2026",
        "➜ 543 kilómetros = 0 km",
        "➜ Motor: 1.3 TCe Turbo naftero",
        `${negritaCursiva("Contactanos para más información, fotos o coordinar una visita.")} ✔️`,
        `${negritaCursiva("No dejes pasar esta oportunidad.")} ‼️`,
      ].join("\n\n"),
    );
  });

  it("sin motor usa la cilindrada del nombre, y lo que no sabe no lo inventa", () => {
    const clio = auto("Clio 1.2 Confort", "Renault", 2015, "139.000");
    expect(armarDescripcion(clio, 2026)).toContain("➜ Renault Clio 1.2 Confort\n\n➜ Modelo: 2015\n\n➜ 139.000 kilómetros\n\n➜ Motor: 1.2 nafta");
    const hilux = auto("Toyota Hilux DX 4x2", "Toyota", 2017, "Consultá km");
    expect(armarDescripcion(hilux, 2026)).not.toMatch(/kilómetros|Motor/);
    expect(faltaEnDescripcion(hilux)).toEqual(["los km", "el motor"]);
  });

  it("completa la marca sin repetirla", () => {
    expect(nombreConMarca({ nombre: "VW Amarok V6", marca: "Volkswagen" })).toBe("Volkswagen Amarok V6");
    expect(nombreConMarca({ nombre: "MINI Cooper S", marca: "Mini Cooper" })).toBe("MINI Cooper S");
    expect(nombreConMarca({ nombre: "Citroën C4", marca: "Citroën" })).toBe("Citroën C4");
  });
});

const post = (nombre: string, anio: number, km: string) => `𝘿𝙄𝙎𝙋𝙊𝙉𝙄𝘽𝙇𝙀 ⚡️\n\n➜ ${nombre}\n\n➜ Modelo: ${anio}\n\n➜ ${km} kilómetros`;

describe("cruce con los posts", () => {
  it.each([
    [duster, post("Renault Duster 1.3 Iconic", 2026, "554"), "publicado"],
    [auto("Audi TT 2.0 TFSI", "Audi", 2012, "125.000"), post("Audi tt 2.0", 2013, "125.000"), "publicado"],
    [auto("KTM 390", "KTM", 2023, "10.100km"), post("Ktm 350", 2023, "10.100"), "publicado"],
    [auto("Eco sport 1.6", "Ford", 2018, "105.000"), post("Ford EcoSport SE", 2018, "105.000"), "publicado"],
    [auto("Volkswagen The Beetle 1.4 DSG", "Volkswagen", 2015, "112.000"), post("𝙑𝙤𝙡𝙠𝙨𝙬𝙖𝙜𝙚𝙣 𝘽𝙚𝙚𝙩𝙡𝙚", 2015, "112.000"), "publicado"],
    // Mismo modelo, otra unidad.
    [auto("Renault Mégane 1.6", "Renault", 2007, "220.000 km"), post("Renault Megane 1.6", 2008, "190.000"), "falta"],
    [auto("Peugeot 207 Compact", "Peugeot", 2016, "66.000 km"), post("Peugeot 207 1.4 compact", 2012, "87.000"), "falta"],
    [auto("Volkswagen Amarok Comfortline AT", "Volkswagen", 2022, "113.000 km"), post("Amarok V6 Highline", 2022, "43.000"), "revisar"],
    // El 2008 es el modelo de Peugeot y no el año.
    [auto("Peugeot 206 1.4", "Peugeot", 2008, "134.000 km"), post("Peugeot 2008", 2019, "118.000"), "falta"],
    [auto("Peugeot 2008", "Peugeot", 2019, "118.000 km"), "Peugeot 2008 disponible, consultanos", "revisar"],
    // Los 0 km se repiten.
    [auto("Ford Everest Titanium", "Ford", 2025, "0"), "Ford Everest Titanium 0 km", "revisar"],
    [auto("Ford Focus 1.6 S", "Ford", 2019, "96.000 km"), "Feliz Navidad de parte de Posse", "falta"],
  ])("%o", (a, texto, estado) => expect(compararPost(a, texto)).toBe(estado));

  it("se queda con el post seguro más nuevo aunque antes haya uno dudoso", () => {
    const p = (id: string, texto: string) => ({ id, texto, link: `https://i/${id}`, fecha: "2026-12-18T10:00:00+0000" });
    const lista = [p("a", "Renault Duster"), p("b", post("Renault Duster", 2026, "554")), p("c", post("Renault Duster", 2026, "543"))];
    expect(buscarPost(duster, lista)).toMatchObject({ estado: "publicado", link: "https://i/b" });
    expect(buscarPost(duster, [])).toEqual({ estado: "falta", link: null, fecha: null });
  });
});

describe("leerPublicaciones", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status });

  it("junta las páginas sin poner el token en la URL", async () => {
    vi.stubEnv("PAGE_ACCESS_TOKEN", "secreto");
    vi.stubEnv("IG_GRAPH_BASE", "https://graph.instagram.com/v21.0");
    const f = vi.fn()
      .mockResolvedValueOnce(responder({ data: [{ id: "1", caption: "a" }], paging: { next: "x", cursors: { after: "Q" } } }))
      .mockResolvedValueOnce(responder({ data: [{ id: "2" }], paging: { cursors: { after: "Z" } } }));
    vi.stubGlobal("fetch", f);
    const r = await leerPublicaciones();
    expect(r.ok && r.publicaciones.map((p) => [p.id, p.texto])).toEqual([["1", "a"], ["2", ""]]);
    expect(f.mock.calls[0][0]).toContain("graph.instagram.com/v21.0/me/media?");
    expect(f.mock.calls[1][0]).toContain("&after=Q");
    expect(f.mock.calls.every((c) => !String(c[0]).includes("secreto"))).toBe(true);
  });

  it("con Facebook Login busca primero la cuenta de Instagram de la página", async () => {
    vi.stubEnv("PAGE_ACCESS_TOKEN", "t");
    vi.stubEnv("IG_GRAPH_BASE", "");
    vi.stubEnv("IG_ID", "");
    const f = vi.fn().mockResolvedValueOnce(responder({ instagram_business_account: { id: "77" } })).mockResolvedValueOnce(responder({ data: [] }));
    vi.stubGlobal("fetch", f);
    expect(await leerPublicaciones()).toEqual({ ok: true, publicaciones: [] });
    expect(f.mock.calls[1][0]).toContain("/77/media?");
  });

  it("explica por qué no pudo leer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("PAGE_ACCESS_TOKEN", "");
    expect(await leerPublicaciones()).toEqual({ ok: false, motivo: "sin-clave" });
    vi.stubEnv("PAGE_ACCESS_TOKEN", "t");
    vi.stubEnv("IG_GRAPH_BASE", "https://graph.instagram.com/v21.0");
    for (const [code, motivo] of [[190, "vencida"], [10, "sin-permiso"], [200, "sin-permiso"], [1, "error"]] as const) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(responder({ error: { code, message: "x" } }, 400)));
      expect(await leerPublicaciones()).toEqual({ ok: false, motivo });
    }
  });
});
