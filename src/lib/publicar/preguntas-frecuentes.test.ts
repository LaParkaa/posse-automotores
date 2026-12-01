import { describe, expect, it } from "vitest";
import { preguntasFrecuentes } from "./preguntas-frecuentes";

const VEHICULO = {
  kilometraje: "118.000 km",
  combustible: "Nafta",
  transmision: "Manual",
  motor: "1.6",
  estado: "disponible" as const,
};

const NEGOCIO = {
  financiacion: "Trabajamos con financiación bancaria y propia.",
  permutas: "Tomamos tu usado como parte de pago.",
  garantia: "Todos los vehículos tienen garantía legal.",
  ciudad: "Justiniano Posse, Córdoba",
};

const LINK = "https://posse-automotores.vercel.app/marketplace/peugeot-2008-2019";

describe("preguntasFrecuentes", () => {
  it("cada pregunta tiene una respuesta sola y otra con el link al final", () => {
    const lista = preguntasFrecuentes(VEHICULO, NEGOCIO, LINK);

    expect(lista.length).toBeGreaterThanOrEqual(6);
    for (const { respuesta, respuestaConLink } of lista) {
      expect(respuesta).not.toContain(LINK);
      expect(respuestaConLink).toContain(LINK);
      expect(respuestaConLink.startsWith(respuesta)).toBe(true);
    }
  });

  it("dice los km y el motor del auto", () => {
    const lista = preguntasFrecuentes(VEHICULO, NEGOCIO, LINK);

    expect(lista.find((p) => p.pregunta.includes("km"))?.respuesta).toContain("118.000 km");
    expect(lista.find((p) => p.pregunta.includes("motor"))?.respuesta).toBe("Anda a Nafta, motor 1.6");
  });

  it("sin motor cargado, no lo menciona", () => {
    const lista = preguntasFrecuentes({ ...VEHICULO, motor: null }, NEGOCIO, LINK);

    expect(lista.find((p) => p.pregunta.includes("motor"))?.respuesta).toBe("Anda a Nafta");
  });

  it("dice si sigue disponible, reservado o vendido según el estado", () => {
    const disponible = preguntasFrecuentes(VEHICULO, NEGOCIO, LINK).find((p) => p.pregunta === "¿Sigue disponible?");
    const reservado = preguntasFrecuentes({ ...VEHICULO, estado: "reservado" }, NEGOCIO, LINK).find(
      (p) => p.pregunta === "¿Sigue disponible?",
    );
    const vendido = preguntasFrecuentes({ ...VEHICULO, estado: "vendido" }, NEGOCIO, LINK).find(
      (p) => p.pregunta === "¿Sigue disponible?",
    );

    expect(disponible?.respuesta).toMatch(/sigue disponible/i);
    expect(reservado?.respuesta).toMatch(/reservado/i);
    expect(vendido?.respuesta).toMatch(/se vendió/i);
    expect(reservado?.respuestaConLink).toContain(LINK);
    expect(vendido?.respuestaConLink).toContain(LINK);
  });

  it("usa los textos del negocio para financiación, permutas y garantía", () => {
    const lista = preguntasFrecuentes(VEHICULO, NEGOCIO, LINK);

    expect(lista.find((p) => p.pregunta.includes("financiación"))?.respuesta).toBe(NEGOCIO.financiacion);
    expect(lista.find((p) => p.pregunta.includes("usado"))?.respuesta).toBe(NEGOCIO.permutas);
    expect(lista.find((p) => p.pregunta.includes("garantía"))?.respuesta).toBe(NEGOCIO.garantia);
    expect(lista.find((p) => p.pregunta.includes("ubicados"))?.respuesta).toContain(NEGOCIO.ciudad);
  });
});
