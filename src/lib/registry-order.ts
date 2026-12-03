import type { Data } from "./store";

const collator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

/** Ordena apenas a apresentação dos cadastros, sem alterar a escala compartilhada. */
export function orderRegistryForDisplay(data: Data): Data {
  return {
    ...data,
    routes: [...data.routes].sort((a, b) => collator.compare(a.code, b.code)),
    drivers: [...data.drivers].sort((a, b) => collator.compare(a.name, b.name)),
    vehicles: [...data.vehicles].sort((a, b) => collator.compare(a.plate, b.plate)),
  };
}