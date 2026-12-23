import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDepsFacebook } from "@/lib/bot/deps";
import { procesarEventos } from "@/lib/bot/handler";
import { GET, POST } from "./route";

vi.mock("@/lib/bot/handler", () => ({ procesarEventos: vi.fn(async () => {}) }));
const DEPS_CENTINELA = { centinela: true };
vi.mock("@/lib/bot/deps", () => ({ crearDepsFacebook: vi.fn(() => DEPS_CENTINELA) }));

const URL_WEBHOOK = "http://localhost:3000/api/facebook/webhook";
const APP_SECRET = "secret-de-prueba";
const VERIFY_TOKEN = "token-de-verificacion-fb";

const payload = {
  object: "page",
  entry: [
    {
      id: "1",
      time: 1,
      messaging: [
        {
          sender: { id: "1234567890" },
          recipient: { id: "1" },
          timestamp: 1,
          message: { mid: "mid.abc", text: "Hola, esta disponible?" },
        },
      ],
    },
  ],
};

function firmar(cuerpo: string, secret = APP_SECRET) {
  return `sha256=${createHmac("sha256", secret).update(cuerpo, "utf8").digest("hex")}`;
}

function postFirmado(cuerpo: string, firma = firmar(cuerpo)) {
  return new Request(URL_WEBHOOK, {
    method: "POST",
    headers: { "content-type": "application/json", "x-hub-signature-256": firma },
    body: cuerpo,
  });
}

beforeEach(() => {
  vi.stubEnv("FB_VERIFY_TOKEN", VERIFY_TOKEN);
  vi.stubEnv("IG_APP_SECRET", APP_SECRET);
  vi.mocked(procesarEventos).mockClear();
  vi.mocked(procesarEventos).mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/facebook/webhook (verificacion de Meta)", () => {
  const verificar = (query: string) => GET(new Request(`${URL_WEBHOOK}?${query}`));

  it("devuelve el hub.challenge cuando el token coincide", async () => {
    const respuesta = await verificar(`hub.mode=subscribe&hub.verify_token=${VERIFY_TOKEN}&hub.challenge=123`);

    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toBe("123");
  });

  it("responde 403 con un token incorrecto", async () => {
    const respuesta = await verificar("hub.mode=subscribe&hub.verify_token=otro&hub.challenge=1");

    expect(respuesta.status).toBe(403);
  });
});

describe("POST /api/facebook/webhook", () => {
  it("responde 401 si la firma es invalida", async () => {
    const respuesta = await POST(postFirmado(JSON.stringify(payload), "sha256=deadbeef"));

    expect(respuesta.status).toBe(401);
    expect(procesarEventos).not.toHaveBeenCalled();
  });

  it("responde 500 si IG_APP_SECRET no esta configurado", async () => {
    vi.stubEnv("IG_APP_SECRET", "");

    const respuesta = await POST(postFirmado(JSON.stringify(payload)));

    expect(respuesta.status).toBe(500);
    expect(procesarEventos).not.toHaveBeenCalled();
  });

  it("extrae los eventos de un webhook de Facebook y usa las dependencias de Facebook", async () => {
    const respuesta = await POST(postFirmado(JSON.stringify(payload)));

    expect(respuesta.status).toBe(200);
    expect(procesarEventos).toHaveBeenCalledTimes(1);
    expect(vi.mocked(procesarEventos).mock.calls[0][0]).toEqual([
      { tipo: "mensaje", senderId: "1234567890", mid: "mid.abc", texto: "Hola, esta disponible?", historiaId: null, adjuntos: [] },
    ]);
    expect(vi.mocked(procesarEventos).mock.calls[0][1]).toBe(DEPS_CENTINELA);
    expect(crearDepsFacebook).toHaveBeenCalled();
  });

  it("responde 200 y no procesa nada si no se pueden crear las dependencias", async () => {
    vi.mocked(crearDepsFacebook).mockImplementationOnce(() => {
      throw new Error("sin supabase");
    });

    const respuesta = await POST(postFirmado(JSON.stringify(payload)));

    expect(respuesta.status).toBe(200);
    expect(procesarEventos).not.toHaveBeenCalled();
  });

  it("responde 200 a un webhook de Instagram (object distinto): no hay eventos que procesar", async () => {
    const deInstagram = { object: "instagram", entry: [] };

    const respuesta = await POST(postFirmado(JSON.stringify(deInstagram)));

    expect(respuesta.status).toBe(200);
    expect(vi.mocked(procesarEventos).mock.calls[0][0]).toEqual([]);
  });
});
