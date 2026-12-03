import type { Data } from "./store";
import type { Trip } from "./schedule";

export type RegistryCollection = "routes" | "drivers" | "vehicles";
export type RegistryTripKey = "routeId" | "driverId" | "vehicleId";

function withoutReference(trip: Trip, key: RegistryTripKey): Trip {
  if (key === "routeId") return { ...trip, routeId: "" };
  if (key === "driverId") return { ...trip, driverId: "" };
  return { ...trip, vehicleId: "" };
}

function tripChanges(data: Data, key: RegistryTripKey, id: string, today: string) {
  return {
    historical: data.trips.some((trip) => trip.date < today && trip[key] === id),
    trips: data.trips.map((trip) => trip.date >= today && trip[key] === id ? withoutReference(trip, key) : trip),
  };
}

function archive<T extends { id: string }>(items: T[] | undefined, item: T): T[] {
  return [...(items ?? []).filter((current) => current.id !== item.id), item];
}

/** Remove o cadastro, limpa viagens de hoje/futuras e guarda apenas o rótulo necessário ao histórico. */
export function removeRegistryItem(data: Data, collection: RegistryCollection, id: string, today: string): Data {
  if (collection === "routes") {
    const item = data.routes.find((route) => route.id === id);
    if (!item) return data;
    const { historical, trips } = tripChanges(data, "routeId", id, today);
    return {
      ...data,
      routes: data.routes.filter((route) => route.id !== id),
      trips,
      ...(historical ? { archivedRoutes: archive(data.archivedRoutes, item) } : {}),
    };
  }

  if (collection === "drivers") {
    const item = data.drivers.find((driver) => driver.id === id);
    if (!item) return data;
    const { historical, trips } = tripChanges(data, "driverId", id, today);
    return {
      ...data,
      drivers: data.drivers.filter((driver) => driver.id !== id),
      trips,
      unavailabilities: (data.unavailabilities ?? []).filter((block) => !(block.resourceType === "driver" && block.resourceId === id)),
      ...(historical ? { archivedDrivers: archive(data.archivedDrivers, item) } : {}),
    };
  }

  const item = data.vehicles.find((vehicle) => vehicle.id === id);
  if (!item) return data;
  const { historical, trips } = tripChanges(data, "vehicleId", id, today);
  return {
    ...data,
    vehicles: data.vehicles.filter((vehicle) => vehicle.id !== id),
    trips,
    unavailabilities: (data.unavailabilities ?? []).filter((block) => !(block.resourceType === "vehicle" && block.resourceId === id)),
    ...(historical ? { archivedVehicles: archive(data.archivedVehicles, item) } : {}),
  };
}

