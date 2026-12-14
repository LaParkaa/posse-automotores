import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enviarAccionFacebook, enviarMensajeFacebook, enviarTarjetasFacebook, obtenerPerfilFacebook } from "./graph";

describe("enviarMensajeFacebook", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("FB_PAGE_ACCESS_TOKEN", "token-de-prueba");
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("hace POST a la Graph API de Facebook con el token de la Pagina", async () => {
    await enviarMensajeFacebook("1234567890", "Hola!");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://graph.facebook.com/v21.0/me/messages");
    expect(init.headers.Authorization).toBe("Bearer token-de-prueba");
    expect(JSON.parse(init.body)).toEqual({ recipient: { id: "1234567890" }, message: { text: "Hola!" } });
  });

  it("lanza si falta FB_PAGE_ACCESS_TOKEN", async () => {
    vi.unstubAllEnvs();

    await expect(enviarMensajeFacebook("1", "Hola")).rejects.toThrow(/FB_PAGE_ACCESS_TOKEN/);
  });

  it("devuelve el message_id si Meta lo informa", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ message_id: "mid.1" }), { status: 200 }));

    await expect(enviarMensajeFacebook("1", "Hola")).resolves.toEqual(["mid.1"]);
  });
});

describe("enviarTarjetasFacebook", () => {
  beforeEach(() => {
    vi.stubEnv("FB_PAGE_ACCESS_TOKEN", "token-de-prueba");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("arma la plantilla generica con hasta 3 botones", async () => {
    const fetchMock = vi.fn();
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await enviarTarjetasFacebook("1", [
      {
        titulo: "Corolla",
        subtitulo: "2011",
        imagenUrl: "https://cdn/x.jpg",
        botones: [{ titulo: "Ver", url: "https://sitio/x" }],
      },
    ]);

    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({
      recipient: { id: "1" },
      message: {
        attachment: {
          type: "template",
          payload: {
            template_type: "generic",
            elements: [
              {
                title: "Corolla",
                subtitle: "2011",
                image_url: "https://cdn/x.jpg",
                buttons: [{ type: "web_url", url: "https://sitio/x", title: "Ver" }],
              },
            ],
          },
        },
      },
    });
  });

  it("sin tarjetas no llama a la Graph API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(await enviarTarjetasFacebook("1", [])).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("enviarAccionFacebook", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("nunca lanza, aunque falle la Graph API", async () => {
    vi.stubEnv("FB_PAGE_ACCESS_TOKEN", "token");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("error", { status: 500 })));

    await expect(enviarAccionFacebook("1", "mark_seen")).resolves.toBe(false);
  });
});

describe("obtenerPerfilFacebook", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("junta nombre y apellido", async () => {
    vi.stubEnv("FB_PAGE_ACCESS_TOKEN", "token");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ first_name: "Juan", last_name: "Pérez" }), { status: 200 })),
    );

    await expect(obtenerPerfilFacebook("1")).resolves.toEqual({ nombre: "Juan Pérez" });
  });

  it("sin token devuelve null sin llamar a la Graph API", async () => {
    vi.unstubAllEnvs();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(await obtenerPerfilFacebook("1")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
