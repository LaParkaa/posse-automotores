import { describe, expect, it } from "vitest";
import { extraerEventos } from "./payload";

describe("extraerEventos (Facebook)", () => {
  const evento = (message: Record<string, unknown>, sender = "111", recipient = "999") => ({
    sender: { id: sender },
    recipient: { id: recipient },
    timestamp: 1700000000000,
    message,
  });
  const webhook = (messaging: unknown[]) => ({ object: "page", entry: [{ id: "999", time: 1, messaging }] });

  it("extrae un mensaje de texto de un webhook de Facebook (object: page)", () => {
    expect(extraerEventos(webhook([evento({ mid: "m1", text: "  Hola  " })]))).toEqual([
      { tipo: "mensaje", senderId: "111", mid: "m1", texto: "Hola", historiaId: null, adjuntos: [] },
    ]);
  });

  it("conserva los ecos, igual que el webhook de Instagram", () => {
    const body = webhook([evento({ mid: "m5", text: "Hola, te cuento...", is_echo: true }, "999", "111")]);

    expect(extraerEventos(body)).toEqual([
      { tipo: "eco", destinatarioId: "111", mid: "m5", texto: "Hola, te cuento..." },
    ]);
  });

  it("ignora un webhook de Instagram (object distinto)", () => {
    expect(extraerEventos({ object: "instagram", entry: [{ messaging: [evento({ mid: "m1", text: "x" })] }] })).toEqual([]);
  });

  it("tolera basura", () => {
    for (const basura of [null, undefined, "x", 3, [], {}, { object: "page" }]) {
      expect(extraerEventos(basura)).toEqual([]);
    }
  });
});
