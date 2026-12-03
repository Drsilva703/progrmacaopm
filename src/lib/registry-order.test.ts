import { describe, expect, it } from "vitest";
import { orderRegistryForDisplay } from "./registry-order";
import type { Data } from "./store";

const base = (): Data => ({
  routes: [{ id: "r10", code: "PM_FEC_10", days: 1 }, { id: "r2", code: "PM_FEC_2", days: 1 }, { id: "r1", code: "CO_FEC_SSA", days: 1 }],
  drivers: [{ id: "d3", name: "ZÉ" }, { id: "d1", name: "ÁLVARO" }, { id: "d2", name: "bruno" }],
  vehicles: [{ id: "v3", plate: "QGM7787" }, { id: "v2", plate: "AUD4427" }, { id: "v1", plate: "AQT2B77" }],
  trips: [],
  shifts: [],
});

describe("ordem dos cadastros na tela", () => {
  it("ordena veículos alfabeticamente pela placa", () => {
    expect(orderRegistryForDisplay(base()).vehicles.map(v => v.plate)).toEqual(["AQT2B77", "AUD4427", "QGM7787"]);
  });

  it("ordena motoristas pelo nome ignorando acentos e maiúsculas", () => {
    expect(orderRegistryForDisplay(base()).drivers.map(d => d.name)).toEqual(["ÁLVARO", "bruno", "ZÉ"]);
  });

  it("ordena rotas por código com números em ordem natural", () => {
    expect(orderRegistryForDisplay(base()).routes.map(r => r.code)).toEqual(["CO_FEC_SSA", "PM_FEC_2", "PM_FEC_10"]);
  });

  it("não reordena os dados originais nem as viagens", () => {
    const data = base();
    const before = structuredClone(data);
    const result = orderRegistryForDisplay(data);
    expect(data).toEqual(before);
    expect(result.trips).toBe(data.trips);
    expect(result.vehicles).not.toBe(data.vehicles);
  });
});