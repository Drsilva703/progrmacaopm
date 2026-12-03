import { describe, expect, it } from "vitest";
import { removeRegistryItem } from "./registry";
import type { Data } from "./store";
import type { Trip } from "./schedule";

const trip = (id: string, date: string): Trip => ({
  id,
  date,
  orders: [`pedido-${id}`],
  routeId: "route-1",
  vehicleId: "vehicle-1",
  driverId: "driver-1",
  status: "PROGRAMADO",
  days: 2,
  time: "06:00",
});

const base = (): Data => ({
  routes: [{ id: "route-1", code: "PM_FEC_01", days: 2 }],
  drivers: [{ id: "driver-1", name: "MOTORISTA TESTE" }],
  vehicles: [{ id: "vehicle-1", plate: "TST1A23" }],
  trips: [trip("past", "2026-12-02"), trip("today", "2026-12-03"), trip("future", "2026-12-04")],
  shifts: [],
});

describe("exclusão de cadastros", () => {
  it("remove a rota das viagens de hoje e futuras sem apagar pedidos nem o histórico", () => {
    const result = removeRegistryItem(base(), "routes", "route-1", "2026-12-03");

    expect(result.routes).toEqual([]);
    expect(result.trips.find((item) => item.id === "past")?.routeId).toBe("route-1");
    expect(result.trips.find((item) => item.id === "today")?.routeId).toBe("");
    expect(result.trips.find((item) => item.id === "future")?.routeId).toBe("");
    expect(result.trips.map((item) => item.orders)).toEqual([["pedido-past"], ["pedido-today"], ["pedido-future"]]);
    expect(result.archivedRoutes).toEqual([{ id: "route-1", code: "PM_FEC_01", days: 2 }]);
  });

  it("remove o motorista mesmo programado e elimina suas indisponibilidades", () => {
    const data = base();
    data.unavailabilities = [
      { id: "block-1", resourceType: "driver", resourceId: "driver-1", reason: "FOLGA", startDate: "2026-12-03", endDate: "2026-12-04", notes: "" },
      { id: "block-2", resourceType: "driver", resourceId: "driver-2", reason: "FERIAS", startDate: "2026-12-03", endDate: "2026-12-04", notes: "" },
    ];

    const result = removeRegistryItem(data, "drivers", "driver-1", "2026-12-03");

    expect(result.drivers).toEqual([]);
    expect(result.trips.find((item) => item.id === "past")?.driverId).toBe("driver-1");
    expect(result.trips.find((item) => item.id === "today")?.driverId).toBe("");
    expect(result.trips.find((item) => item.id === "future")?.driverId).toBe("");
    expect(result.archivedDrivers).toEqual([{ id: "driver-1", name: "MOTORISTA TESTE" }]);
    expect(result.unavailabilities?.map((block) => block.id)).toEqual(["block-2"]);
  });

  it("remove o veículo futuro sem criar histórico quando não há viagem antiga", () => {
    const data = { ...base(), trips: [trip("future", "2026-12-04")] };
    data.unavailabilities = [
      { id: "block-1", resourceType: "vehicle", resourceId: "vehicle-1", reason: "OFICINA", startDate: "2026-12-04", endDate: "2026-12-05", notes: "" },
    ];

    const result = removeRegistryItem(data, "vehicles", "vehicle-1", "2026-12-03");

    expect(result.vehicles).toEqual([]);
    expect(result.trips[0]?.vehicleId).toBe("");
    expect(result.trips[0]?.routeId).toBe("route-1");
    expect(result.trips[0]?.orders).toEqual(["pedido-future"]);
    expect(result).not.toHaveProperty("archivedVehicles");
    expect(result.unavailabilities).toEqual([]);
  });
});
