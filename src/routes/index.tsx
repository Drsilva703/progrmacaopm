import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2, Copy, AlertTriangle, Truck, Printer, ArrowUp, ArrowDown, Menu, Table2, CalendarDays, Calendar, Users, Settings, Wrench, FileSpreadsheet, X, ImageDown, Download } from "lucide-react";
import { plannedRouteCodes,
  STATUSES, addDaysISO, arrivalDate, availableFrom, findConflicts, fmtBR, fromISO, toISO, weekday, resourceBlocks, tripBlocks,
  statusOf, paintSelectedTrips, type Trip, type Status, type TripColor,
} from "@/lib/schedule";
import { useData, uid, autofill, type Data } from "@/lib/store";
import { Button } from '@/components/ui/button';
import { useSheetColumnWidths } from '@/hooks/use-sheet-column-widths';
import { UnavailabilityView } from '@/components/unavailability';
import { MonthlyImportView } from '@/components/monthly-import';
import { readLastView, writeLastView } from '@/lib/last-view';
import { createScheduleImage, downloadBlob, type ScheduleImage } from '@/lib/schedule-image';
import { removeRegistryItem, type RegistryCollection, type RegistryTripKey } from '@/lib/registry';
import { orderRegistryForDisplay } from '@/lib/registry-order';


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Programação de Viagens — Transportadora" },
      { name: "description", content: "Planeje saídas, rotas, motoristas e veículos com controle de disponibilidade e agenda diária, semanal e mensal." },
      { property: "og:title", content: "Programação de Viagens — Transportadora" },
      { property: "og:description", content: "Agenda logística de saídas, retornos e disponibilidade de motoristas e veículos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});

type Tab = "dia" | "semana" | "mes" | "recursos" | "cadastros" | "bloqueios" | "escala";
const TABS: [Tab, string][] = [["dia", "Programação do dia"], ["semana", "Semana"], ["mes", "Mês"], ["recursos", "Disponibilidade"], ["bloqueios", "Indisponibilidades"], ["escala", "Escala mensal"], ["cadastros", "Cadastros"]];
function App() {
  const { data: storedData, update, status, error, retry, legacy, importLegacy } = useData();
  const data = useMemo(() => storedData ? orderRegistryForDisplay(storedData) : null, [storedData]);
  const [view, setView] = useState(() => readLastView(
    typeof window === "undefined" ? null : localStorage, TABS.map(([k]) => k), toISO(new Date()),
  ));
  const { tab, date } = view;
  const [open, setOpen] = useState(true);
  const setTab = (t: Tab) => setView((v) => ({ ...v, tab: t }));
  const changeDate = (d: string) => setView((v) => ({ ...v, date: d }));
  useEffect(() => {
    writeLastView(typeof window === "undefined" ? null : localStorage, view);
  }, [view]);



  if (!data) return <div className="p-10 text-muted-foreground">{error || 'Carregando programação…'}{error && <Button onClick={retry} className="ml-3">Tentar novamente</Button>}</div>;

  const newTrip = () => update((d) => ({ ...d, trips: [...d.trips, {
    id: uid(), date, orders: [], routeId: "", vehicleId: "", driverId: "", status: "PROGRAMADO", days: 1, time: "06:00",
  }] }));
  const addRows = (n: number) => update((dd) => ({
    ...dd, trips: [...dd.trips, ...Array.from({ length: n }, (): Trip => ({
      id: uid(), date, orders: [], routeId: "", vehicleId: "", driverId: "", status: "PROGRAMADO", days: 1, time: "06:00",
    }))],
  }));
  const goDay = () => setTab("dia");
  const icons: Record<Tab, typeof Truck> = { dia: Table2, semana: CalendarDays, mes: Calendar, recursos: Users, cadastros: Settings, bloqueios: Wrench, escala: FileSpreadsheet };

  return (
    <div className="flex min-h-screen bg-background">
      <aside className={`sticky top-0 h-screen shrink-0 bg-sheet text-sheet-foreground transition-all print:hidden ${open ? "w-56" : "w-14"}`}>
        <div className="flex items-center gap-2 px-3 py-4">
          <button onClick={() => setOpen(!open)} title="Menu" className="rounded p-1 hover:bg-sheet-foreground/10"><Menu className="h-5 w-5" /></button>
          {open && <span className="truncate font-display text-lg font-bold uppercase">Programação</span>}
        </div>
        <nav className="flex flex-col gap-1 px-2">
          {TABS.map(([k, l]) => { const I = icons[k]; return (
            <Button variant="ghost" key={k} onClick={() => setTab(k)} title={l}
              className={`flex items-center gap-3 rounded px-2 py-2 text-left text-sm font-semibold uppercase tracking-wide transition ${tab === k ? "bg-sheet-accent text-sheet" : "hover:bg-sheet-foreground/10"}`}>
              <I className="h-5 w-5 shrink-0" />{open && <span className="truncate">{l}</span>}
            </Button>); })}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs print:hidden">
          <span role="status" className={error ? 'text-destructive' : 'text-muted-foreground'}>{status}</span>
          {error && <><span role="alert" className="text-destructive">{error}</span><Button size="sm" variant="outline" onClick={retry}>Tentar novamente</Button></>}
          {legacy && <Button size="sm" variant="outline" onClick={importLegacy}>Importar dados deste navegador ({legacy.trips.length} viagens)</Button>}
        </div>
        {tab !== "cadastros" && tab !== "bloqueios" && tab !== "escala" && (
          <DateBar date={date} setDate={changeDate} step={tab === "mes" ? "mes" : tab === "semana" ? 7 : 1} onAdd={() => { newTrip(); goDay(); }} onAddRows={tab === "dia" ? addRows : undefined} />
        )}
        {tab === "dia" && <DaySheet data={data} update={update} date={date}/>}
        {tab === "semana" && <WeekView data={data} update={update} date={date} onPick={(d) => { changeDate(d); setTab("dia"); }} />}
        {tab === "mes" && <MonthView data={data} update={update} date={date} onPick={(d) => { changeDate(d); setTab("dia"); }} />}
        {tab === "recursos" && <Availability data={data} date={date} />}
        {tab === "cadastros" && <Registry data={data} update={update} />}
        {tab === "bloqueios" && <UnavailabilityView data={data} update={update} date={date} />}
        {tab === "escala" && <MonthlyImportView data={data} update={update} onDone={(d) => changeDate(d)} />}
      </main>
    </div>
  );
}

function DateBar({ date, setDate, step, onAdd, onAddRows }: { date: string; setDate: (d: string) => void; step: number | "mes"; onAdd: () => void; onAddRows?: ((n: number) => void) | undefined }) {
  const move = (dir: number) => {
    if (step === "mes") { const d = fromISO(date); d.setMonth(d.getMonth() + dir, 1); setDate(toISO(d)); }
    else setDate(addDaysISO(date, step * dir));
  };
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
      <button onClick={() => move(-1)} className="rounded border border-border p-2 hover:bg-muted"><ChevronLeft className="h-4 w-4" /></button>
      <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="rounded border border-input bg-card px-3 py-1.5" />
      <button onClick={() => move(1)} className="rounded border border-border p-2 hover:bg-muted"><ChevronRight className="h-4 w-4" /></button>
      <span className="font-display text-lg font-semibold uppercase">{weekday(date)}</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <button onClick={onAdd} className="inline-flex items-center gap-1 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nova saída
        </button>
        {onAddRows && <button onClick={() => onAddRows(1)} className="inline-flex items-center gap-1 rounded border border-border px-3 py-2 text-sm font-semibold hover:bg-muted"><Plus className="h-4 w-4" /> Linha</button>}
        {onAddRows && <button onClick={() => onAddRows(5)} className="rounded border border-border px-3 py-2 text-sm font-semibold hover:bg-muted">+ 5 linhas</button>}
      </div>
    </div>
  );
}

const lookup = (data: Data) => ({
  route: (id: string) => data.routes.find((r) => r.id === id)?.code ?? data.archivedRoutes?.find((r) => r.id === id)?.code ?? "—",
  driver: (id: string) => data.drivers.find((r) => r.id === id)?.name ?? data.archivedDrivers?.find((r) => r.id === id)?.name ?? "—",
  plate: (id: string) => data.vehicles.find((r) => r.id === id)?.plate ?? data.archivedVehicles?.find((r) => r.id === id)?.plate ?? "—",
});

const statusClass: Record<Status, string> = {
  PROGRAMADO: "bg-muted text-foreground",
  CARREGADO: "bg-status-load text-foreground",
  "EM ROTA": "bg-primary text-primary-foreground",
  "CONCLUÍDO": "bg-status-done text-foreground",
  CANCELADO: "bg-destructive text-destructive-foreground",
};

const tripColorClass: Record<TripColor, string> = {
  yellow: "bg-trip-yellow",
  green: "bg-trip-green",
  blue: "bg-trip-blue",
  orange: "bg-trip-orange",
  red: "bg-trip-red",
  purple: "bg-trip-purple",
};
const tripColorOptions: { value: TripColor; label: string }[] = [
  { value: "yellow", label: "Amarelo" },
  { value: "green", label: "Verde" },
  { value: "blue", label: "Azul" },
  { value: "orange", label: "Laranja" },
  { value: "red", label: "Vermelho" },
  { value: "purple", label: "Roxo" },
];

const cell = "w-full appearance-none bg-transparent px-1 py-1 text-center font-semibold outline-none focus:bg-card focus:ring-2 focus:ring-primary";

function DaySheet({ data, update, date }: { data: Data; update: (f: (d: Data) => Data) => void; date: string }) {
  const tableRef = useSheetColumnWidths();
  const L = lookup(data);
  useEffect(() => { update((dd) => autofill(dd, date, plannedRouteCodes(date))); }, [date, update]);
  const trips = data.trips.filter((t) => t.date === date);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [bulkOrder, setBulkOrder] = useState("");
  useEffect(() => setSel(new Set()), [date]);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allSel = trips.length > 0 && trips.every((t) => sel.has(t.id));
  const move = (id: string, dir: -1 | 1) => update((dd) => {
    const currentTrips = dd.trips.filter(t => t.date === date);
    const idx = currentTrips.findIndex((t) => t.id === id), other = currentTrips[idx + dir];
    if (!other) return dd;
    const arr = [...dd.trips];
    const a = arr.findIndex((t) => t.id === id), b = arr.findIndex((t) => t.id === other.id);
    const first = arr[a], second = arr[b];
    if (!first || !second) return dd;
    [arr[a], arr[b]] = [second, first];
    return { ...dd, trips: arr };
  });
  const delSel = () => { if (sel.size && confirm(`Excluir ${sel.size} linha(s)?`)) { update((dd) => ({ ...dd, trips: dd.trips.filter((x) => !sel.has(x.id)) })); setSel(new Set()); } };
  const applyOrder = () => { const o = bulkOrder.split(/[,\s]+/).filter(Boolean); update((dd) => ({ ...dd, trips: dd.trips.map((x) => sel.has(x.id) ? { ...x, orders: o } : x) })); };
  const paintSelected = (color?: TripColor) => update((dd) => ({ ...dd, trips: paintSelectedTrips(dd.trips, sel, color) }));
  const pasteOrders = (e: React.ClipboardEvent, startId: string) => {
    const lines = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const targets = sel.has(startId) && sel.size > 1 && lines.length === 1 ? trips.filter((t) => sel.has(t.id)) : null;
    if (lines.length < 2 && !targets) return;
    e.preventDefault();
    const start = trips.findIndex((t) => t.id === startId);
    const map = new Map<string, string[]>();
    if (targets) targets.forEach((t) => map.set(t.id, (lines[0] ?? '').split(/[,\s]+/).filter(Boolean)));
    else lines.forEach((l, i) => { const t = trips[start + i]; if (t) map.set(t.id, l.split(/[,\s]+/).filter(Boolean)); });
    update((dd) => ({ ...dd, trips: dd.trips.map((x) => { const orders = map.get(x.id); return orders ? { ...x, orders } : x; }) }));
  };
  const returning = data.trips.filter((t) => t.days > 1 && arrivalDate(t.date, t.days) === date && t.status !== "CANCELADO");
  const shift = data.shifts.find((s) => s.date === date);
  const setShift = (patch: Partial<{ time: string; names: string; text: string }>) => update((d) => {
    const cur = d.shifts.find((s) => s.date === date) ?? { date, time: "08:00", names: "" };
    return { ...d, shifts: [...d.shifts.filter((s) => s.date !== date), { ...cur, ...patch }] };
  });
  const patch = (id: string, p: Partial<Trip>) => {
    const current = data.trips.find(t => t.id === id);
    if (!current) return;
    const next = { ...current, ...p };
    const before = tripBlocks(current, data.unavailabilities);
    const after = tripBlocks(next, data.unavailabilities);
    // Allow clearing an assignment and unrelated edits to an already affected trip.
    const introduces = (p.driverId !== undefined && p.driverId !== current.driverId && after.driver.length > 0)
      || (p.vehicleId !== undefined && p.vehicleId !== current.vehicleId && after.vehicle.length > 0)
      || ((p.date !== undefined || p.days !== undefined || p.status !== undefined) && [...after.driver, ...after.vehicle].some(b => ![...before.driver, ...before.vehicle].some(old => old.id === b.id)));
    if (introduces) {
      alert(`Não é possível escalar neste período:\n${[...after.driver.map(b => `${L.driver(next.driverId)} (${b.reason}) até ${fmtBR(b.endDate)}`), ...after.vehicle.map(b => `${L.plate(next.vehicleId)} (${b.reason}) até ${fmtBR(b.endDate)}`)].join("\n")}`);
      return;
    }
    update((dd) => ({ ...dd, trips: dd.trips.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  };
  const busyFor = (t: Trip, key: "driverId" | "vehicleId", id: string) => {
    const x = findConflicts({ ...t, [key]: id }, data.trips)[key === "driverId" ? "driver" : "vehicle"][0];
    return x ? (x.date < t.date ? ` (em rota ${L.route(x.routeId)} até ${fmtBR(arrivalDate(x.date, x.days)).slice(0, 5)})` : " (ocupado)") : "";
  };
  const [d, m] = [date.slice(8), date.slice(5, 7)];
  const shiftText = shift?.text ?? `Plantão ${d}/${m} – ${weekday(date)}${shift?.time ? ` ${shift.time} Hrs` : ""}${shift?.names ? ` – ${shift.names}` : ""}`;
  const [image, setImage] = useState<ScheduleImage | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");
  useEffect(() => { setImage(null); setImageError(""); }, [date]);
  const generateImage = async () => {
    const table = tableRef.current;
    if (!table || imageBusy) return;
    setImageBusy(true);
    setImageError("");
    try {
      setImage(await createScheduleImage(table, date));
    } catch {
      setImage(null);
      setImageError("Não foi possível gerar a imagem. Tente novamente.");
    } finally {
      setImageBusy(false);
    }
  };
  const saveImage = () => { if (image) downloadBlob(image.blob, image.filename); };

  return (
    <div className="space-y-6">
      {sel.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary bg-card px-3 py-2 text-sm print:hidden">
          <b>{sel.size} selecionada(s)</b>
          <input value={bulkOrder} onChange={(e) => setBulkOrder(e.target.value)} placeholder="Nº do pedido" className="rounded border border-input bg-background px-2 py-1" />
          <button onClick={applyOrder} className="rounded bg-primary px-3 py-1 font-semibold text-primary-foreground">Aplicar pedido</button>
          <div className="flex items-center gap-1.5" aria-label="Cor das linhas selecionadas">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">Cor da linha</span>
            {tripColorOptions.map(({ value, label }) => (
              <button key={value} type="button" aria-label={`Pintar linhas de ${label.toLowerCase()}`} title={label}
                onClick={() => paintSelected(value)}
                className={`h-7 w-7 rounded-full border-2 border-card ring-1 ring-sheet/30 transition hover:scale-110 ${tripColorClass[value]}`} />
            ))}
            <button type="button" aria-label="Remover cor das linhas" title="Sem cor" onClick={() => paintSelected()}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-sheet/30 bg-card text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          <button onClick={delSel} className="inline-flex items-center gap-1 rounded bg-destructive px-3 py-1 font-semibold text-destructive-foreground"><Trash2 className="h-4 w-4" /> Excluir selecionadas</button>
          <button onClick={() => setSel(new Set())} className="ml-auto text-muted-foreground hover:underline">Limpar seleção</button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
        <span aria-live="polite" className={`mr-auto text-sm ${imageError ? "text-destructive" : "text-muted-foreground"}`}>
          {imageError || (image ? "Imagem pronta. Toque em Salvar imagem." : "")}
        </span>
        <button type="button" onClick={generateImage} disabled={imageBusy} className="inline-flex items-center gap-2 rounded border border-border bg-card px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50">
          <ImageDown className="h-4 w-4" /> {imageBusy ? "Gerando imagem…" : image ? "Atualizar imagem" : "Gerar imagem"}
        </button>
        {image && <button type="button" onClick={saveImage} className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <Download className="h-4 w-4" /> Salvar imagem
        </button>}
      </div>
      <div className="overflow-x-auto rounded-md border-2 border-sheet shadow-sm">
        {trips.some(t => { const b = tripBlocks(t, data.unavailabilities); return b.driver.length + b.vehicle.length > 0; }) && <p role="alert" className="flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive"><AlertTriangle className="h-4 w-4 shrink-0" />Há viagens com motorista afastado ou veículo na oficina. Revise as células em vermelho.</p>}
        <table ref={tableRef} className="schedule-sheet text-sm">
          <colgroup>
            {["selection", "orders", "route", "vehicle", "driver", "status", "days", "date", "arrival", "time", "actions"].map((column) => <col key={column} className={`sheet-column-${column}`} />)}
          </colgroup>
          <thead className="bg-sheet-sub font-display uppercase">
            <tr className="bg-sheet text-sheet-foreground">
              <th className="border border-sheet/30 p-0" />
              <th colSpan={9} className="border border-sheet/30 px-4 py-2 text-center">
                <h2 className="sheet-heading inline-block whitespace-nowrap font-display text-xl font-bold uppercase tracking-wide">Programação de viagem para saída em {d}/{m} – {weekday(date)}</h2>
              </th>
              <th className="border border-sheet/30 p-1 text-right">
                <button onClick={() => window.print()} className="print:hidden"><Printer className="h-5 w-5" /></button>
              </th>
            </tr>
            <tr>
              <th className="border border-sheet/30"><input type="checkbox" className="print:hidden" checked={allSel} onChange={() => setSel(allSel ? new Set() : new Set(trips.map((t) => t.id)))} /></th>
              {["Pedido", "Rota", "Veículo", "Motorista", "Status", "Dias", "Saída", "Chegada", "Horário saída", ""].map((h) => <th key={h} className="border border-sheet/30 px-2 py-1.5">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {trips.length === 0 && <tr><td colSpan={11} className="p-6 text-center text-muted-foreground">Nenhuma saída. Clique em “+ Linha” para começar.</td></tr>}
            {trips.map((t, i) => {
              const c = findConflicts(t, data.trips);
              const b = tripBlocks(t, data.unavailabilities);
              const conflict = c.driver.length > 0 || c.vehicle.length > 0 || b.driver.length > 0 || b.vehicle.length > 0;
              const background = (t.color && tripColorClass[t.color]) || (t.orders.length ? "bg-sheet-row" : "bg-card");
              return (
                <tr key={t.id} className={`${background} ${sel.has(t.id) ? "outline outline-2 -outline-offset-2 outline-primary" : ""} text-center font-semibold`}>
                  <td className="border border-sheet/20"><input type="checkbox" className="print:hidden" checked={sel.has(t.id)} onChange={() => toggle(t.id)} /></td>
                  <td className="border border-sheet/20 p-0">
                    <input key={t.orders.join(" ")} className={cell} defaultValue={t.orders.join(" ")} placeholder="-"
                      onPaste={(e) => pasteOrders(e, t.id)}
                      onBlur={(e) => patch(t.id, { orders: e.target.value.split(/[,\s]+/).filter(Boolean) })} />
                  </td>
                  <td className="border border-sheet/20 p-0">
                    <select className={cell} value={t.routeId} onChange={(e) => patch(t.id, { routeId: e.target.value, days: data.routes.find((r) => r.id === e.target.value)?.days ?? t.days })}>
                      <option value="">—</option>
                      {t.routeId && !data.routes.some((r) => r.id === t.routeId) && <option value={t.routeId}>{L.route(t.routeId)}</option>}
                      {data.routes.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
                    </select>
                  </td>
                  <td className="border border-sheet/20 p-0">
                    <select aria-label={`Veículo da linha ${i + 1}`} className={`${cell} ${c.vehicle.length || b.vehicle.length ? "text-destructive" : ""}`} value={t.vehicleId} onChange={(e) => patch(t.id, { vehicleId: e.target.value })}>
                      <option value="">—</option>
                      {t.vehicleId && !data.vehicles.some((v) => v.id === t.vehicleId) && <option value={t.vehicleId}>{L.plate(t.vehicleId)}</option>}
                      {data.vehicles.map((v) => { const blocks = resourceBlocks(data.unavailabilities, "vehicle", v.id, t.date, arrivalDate(t.date, t.days)); return <option className={blocks.length ? "text-destructive" : ""} key={v.id} value={v.id}>{v.plate}{blocks.length ? ` (${[...new Set(blocks.map(b => b.reason))].join(" / ")})` : v.id !== t.vehicleId ? busyFor(t, "vehicleId", v.id) : ""}</option>; })}
                    </select>
                  </td>
                  <td className="border border-sheet/20 p-0">
                    <select aria-label={`Motorista da linha ${i + 1}`} className={`${cell} ${c.driver.length || b.driver.length ? "text-destructive" : ""}`} value={t.driverId} onChange={(e) => patch(t.id, { driverId: e.target.value })}>
                      <option value="">—</option>
                      {t.driverId && !data.drivers.some((v) => v.id === t.driverId) && <option value={t.driverId}>{L.driver(t.driverId)}</option>}
                      {data.drivers.map((v) => { const blocks = resourceBlocks(data.unavailabilities, "driver", v.id, t.date, arrivalDate(t.date, t.days)); return <option className={blocks.length ? "text-destructive" : ""} key={v.id} value={v.id}>{v.name}{blocks.length ? ` (${[...new Set(blocks.map(b => b.reason))].join(" / ")})` : v.id !== t.driverId ? busyFor(t, "driverId", v.id) : ""}</option>; })}
                    </select>
                  </td>
                  <td className="border border-sheet/20 px-1">
                    <select value={statusOf(t.status)} onChange={(e) => patch(t.id, { status: e.target.value as Status })}
                      className={`w-full min-w-0 appearance-none rounded px-2 py-0.5 text-center text-xs font-bold ${statusClass[statusOf(t.status)]}`}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="border border-sheet/20 p-0">
                    <input type="number" min={0} className={cell} value={t.days} onChange={(e) => patch(t.id, { days: Math.max(0, +e.target.value) })} />
                  </td>
                  <td className="border border-sheet/20 p-0">
                    <input type="date" className={cell} value={t.date} onChange={(e) => e.target.value && patch(t.id, { date: e.target.value })} />
                  </td>
                  <td className="border border-sheet/20 px-2">{fmtBR(arrivalDate(t.date, t.days))}</td>
                  <td className="border border-sheet/20 p-0">
                    <input type="time" className={cell} value={t.time} onChange={(e) => patch(t.id, { time: e.target.value })} />
                  </td>
                  <td className="border border-sheet/20 px-2">
                    <div className="flex items-center justify-center gap-2 print:hidden">
                      {conflict && <span title={[...b.driver.map(x => `Motorista (${x.reason}) até ${fmtBR(x.endDate)}`), ...b.vehicle.map(x => `Veículo (${x.reason}) até ${fmtBR(x.endDate)}`), ...c.driver.map((x) => `Motorista já em ${L.route(x.routeId)} (${fmtBR(x.date)}–${fmtBR(arrivalDate(x.date, x.days))})`), ...c.vehicle.map((x) => `Veículo já em ${L.route(x.routeId)} (${fmtBR(x.date)}–${fmtBR(arrivalDate(x.date, x.days))})`)].join("\n")}><AlertTriangle className="h-4 w-4 text-destructive" /></span>}
                      <button title="Subir" disabled={i === 0} className="disabled:opacity-30" onClick={() => move(t.id, -1)}><ArrowUp className="h-4 w-4" /></button><button title="Descer" disabled={i === trips.length - 1} className="disabled:opacity-30" onClick={() => move(t.id, 1)}><ArrowDown className="h-4 w-4" /></button>
                      <button title="Duplicar linha" onClick={() => update((dd) => { const idx = dd.trips.findIndex((x) => x.id === t.id); const trips = [...dd.trips]; trips.splice(idx < 0 ? trips.length : idx + 1, 0, { ...t, id: uid(), driverId: "", vehicleId: "" }); return { ...dd, trips }; })}><Copy className="h-4 w-4" /></button>
                      <button title="Excluir" onClick={() => confirm("Excluir esta saída?") && update((dd) => ({ ...dd, trips: dd.trips.filter((x) => x.id !== t.id) }))}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          {/* Header and footer span the same columns, independent of sidebar width. */}
          <tfoot>
            <tr className="font-display text-lg font-bold uppercase">
              <td className="border border-sheet/30 bg-sheet p-0" />
              <td colSpan={9} className="border border-sheet/30 bg-sheet p-0 text-center text-sheet-foreground">
                <input aria-label="Texto do plantão" value={shiftText} onChange={(e) => setShift({ text: e.target.value })} className="sheet-shift block appearance-none bg-transparent px-4 py-3 text-center font-display text-xl font-bold outline-none focus:ring-2 focus:ring-inset focus:ring-sheet-accent print:hidden" />
                <span className="hidden whitespace-pre-wrap px-4 py-3 print:block">{shiftText}</span>
              </td>
              <td className="border border-sheet/30 bg-sheet p-0" />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="grid gap-4 md:grid-cols-2 print:hidden">
        <Panel title={`Retornos previstos em ${fmtBR(date)}`}>
          {returning.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum retorno neste dia.</p> :
            returning.map((t) => <p key={t.id} className="text-sm"><b>{L.route(t.routeId)}</b> · {L.driver(t.driverId)} · {L.plate(t.vehicleId)} (saiu {fmtBR(t.date)})</p>)}
        </Panel>
        <Panel title="Por que está em vermelho">
          {(() => {
            const items = trips.flatMap((t, i) => {
              const c = findConflicts(t, data.trips);
              const b = tripBlocks(t, data.unavailabilities);
              const span = (x: Trip) => `${fmtBR(x.date)} a ${fmtBR(arrivalDate(x.date, x.days))}`;
              const reasons = [
                ...b.driver.map((x) => `${L.driver(t.driverId)} está de ${x.reason} até ${fmtBR(x.endDate)}`),
                ...c.driver.map((x) => `${L.driver(t.driverId)} ainda em rota ${L.route(x.routeId)} (${span(x)}) · livre em ${fmtBR(availableFrom(x.date, x.days))}`),
                ...b.vehicle.map((x) => `${L.plate(t.vehicleId)} em ${x.reason} até ${fmtBR(x.endDate)}`),
                ...c.vehicle.map((x) => `${L.plate(t.vehicleId)} ainda em rota ${L.route(x.routeId)} (${span(x)}) · livre em ${fmtBR(availableFrom(x.date, x.days))}`),
              ];
              return reasons.length ? [{ id: t.id, row: i + 1, route: L.route(t.routeId), reasons }] : [];
            });
            return (
              <>
                <p className="mb-2 text-sm">{trips.length} saídas · {items.length} com conflito</p>
                {items.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum conflito na escala.</p> :
                  <ul className="space-y-2">{items.map((it) => (
                    <li key={it.id} className="rounded border border-destructive/30 bg-destructive/10 p-2 text-sm">
                      <b>Linha {it.row} · {it.route || "sem rota"}</b>
                      {it.reasons.map((r) => <p key={r} className="text-destructive">{r}</p>)}
                    </li>
                  ))}</ul>}
              </>
            );
          })()}
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-md border border-border bg-card p-4"><h3 className="mb-2 font-display font-bold uppercase">{title}</h3>{children}</div>;
}

function DayCell({ data, iso, onPick, dim, update }: { data: Data; iso: string; onPick: (d: string) => void; dim?: boolean; update: (f: (d: Data) => Data) => void }) {
  const L = lookup(data);
  const out = data.trips.filter((t) => t.date === iso && t.status !== "CANCELADO");
  const all = data.trips.filter((t) => t.date === iso).length;
  const back = data.trips.filter((t) => t.days > 1 && arrivalDate(t.date, t.days) === iso && t.status !== "CANCELADO");
  const clear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Esvaziar a programação de ${fmtBR(iso)}? ${all} saída(s) serão removidas.`)) return;
    update((d) => ({ ...d, trips: d.trips.filter((t) => t.date !== iso), filled: [...new Set([...(d.filled ?? []), iso])] }));
  };
  return (
    <div role="button" tabIndex={0} onClick={() => onPick(iso)} onKeyDown={(e) => e.key === "Enter" && onPick(iso)} className={`flex min-h-28 cursor-pointer flex-col rounded border border-border bg-card p-2 text-left hover:border-primary ${dim ? "opacity-40" : ""}`}>
      <div className="flex items-center justify-between">
        <span className="font-display text-sm font-bold">{fmtBR(iso).slice(0, 5)}</span>
        {all > 0 && <button type="button" aria-label={`Esvaziar ${fmtBR(iso)}`} title="Esvaziar este dia" onClick={clear} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>}
      </div>
      {out.length > 0 && <span className="mt-1 rounded bg-sheet px-1 text-xs font-semibold text-sheet-foreground">{out.length} saídas</span>}
      {back.length > 0 && <span className="mt-1 rounded bg-status-done px-1 text-xs font-semibold">{back.length} retornos</span>}
      <div className="mt-1 space-y-0.5 text-[11px] leading-tight text-muted-foreground">
        {out.slice(0, 4).map((t) => <div key={t.id}>{L.route(t.routeId)} · {L.driver(t.driverId)}</div>)}
        {out.length > 4 && <div>+{out.length - 4}</div>}
      </div>
    </div>
  );
}

function WeekView({ data, date, onPick, update }: { data: Data; date: string; onPick: (d: string) => void; update: (f: (d: Data) => Data) => void }) {
  const start = addDaysISO(date, -fromISO(date).getDay());
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
      {days.map((d) => <div key={d}><p className="mb-1 text-center text-xs font-bold uppercase text-muted-foreground">{weekday(d).split("-")[0] ?? ""}</p><DayCell data={data} iso={d} onPick={onPick} update={update} /></div>)}
    </div>
  );
}

function MonthView({ data, date, onPick, update }: { data: Data; date: string; onPick: (d: string) => void; update: (f: (d: Data) => Data) => void }) {
  const first = fromISO(date.slice(0, 8) + "01");
  const start = addDaysISO(toISO(first), -first.getDay());
  const days = Array.from({ length: 42 }, (_, i) => addDaysISO(start, i));
  const month = date.slice(0, 7);
  return (
    <div>
      <h2 className="mb-2 font-display text-xl font-bold uppercase">{first.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</h2>
      <div className="grid grid-cols-7 gap-1">
        {["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"].map((w) => <p key={w} className="text-center text-xs font-bold text-muted-foreground">{w}</p>)}
        {days.map((d) => <DayCell key={d} data={data} iso={d} onPick={onPick} update={update} dim={!d.startsWith(month)} />)}
      </div>
    </div>
  );
}

function Availability({ data, date }: { data: Data; date: string }) {
  const L = lookup(data);
  const active = data.trips.filter((t) => t.status !== "CANCELADO" && t.status !== "CONCLUÍDO");
  const busy = (key: "driverId" | "vehicleId", id: string) =>
    active.find((t) => t[key] === id && t.date <= date && date < availableFrom(t.date, t.days) && t.days > 0);
  const nextFree = (key: "driverId" | "vehicleId", id: string) => {
    const t = busy(key, id);
    return t ? availableFrom(t.date, t.days) : null;
  };
  const Table = ({ rows, k }: { rows: { id: string; label: string }[]; k: "driverId" | "vehicleId" }) => (
    <table className="w-full text-sm">
      <tbody>
        {rows.map((r) => {
          const t = busy(k, r.id);
          const blocks = resourceBlocks(data.unavailabilities, k === "driverId" ? "driver" : "vehicle", r.id, date);
          return (
            <tr key={r.id} className="border-b border-border">
              <td className="py-1.5 font-semibold">{r.label}</td>
              <td>{blocks.length ? <span className="text-xs font-bold text-destructive">{[...new Set(blocks.map(b => b.reason))].join(" / ")}{t ? ` · EM VIAGEM (${L.route(t.routeId)})` : ""}</span> : t ? <span className="rounded bg-sheet-row px-2 text-xs font-bold">EM VIAGEM · {L.route(t.routeId)}</span> : <span className="rounded bg-status-done px-2 text-xs font-bold">DISPONÍVEL</span>}</td>
              <td className="text-right text-xs text-muted-foreground">{blocks.length ? `até ${fmtBR(blocks.reduce((end, b) => b.endDate > end ? b.endDate : end, date))}` : t ? `livre em ${fmtBR(nextFree(k, r.id) ?? date)}` : ""}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel title={`Motoristas em ${fmtBR(date)}`}><Table k="driverId" rows={data.drivers.map((d) => ({ id: d.id, label: d.name }))} /></Panel>
      <Panel title={`Veículos em ${fmtBR(date)}`}><Table k="vehicleId" rows={data.vehicles.map((v) => ({ id: v.id, label: v.plate }))} /></Panel>
    </div>
  );
}

const inp = "w-full rounded border border-input bg-card px-2 py-1.5 text-sm";

function Registry({ data, update }: { data: Data; update: (f: (d: Data) => Data) => void }) {
  const [route, setRoute] = useState({ code: "", days: 1 });
  const [driver, setDriver] = useState("");
  const [plate, setPlate] = useState("");
  const del = (collection: RegistryCollection, tripKey: RegistryTripKey, id: string, label: string) => {
    const today = toISO(new Date());
    const futureCount = data.trips.filter((trip) => trip[tripKey] === id && trip.date >= today).length;
    const pastCount = data.trips.filter((trip) => trip[tripKey] === id && trip.date < today).length;
    const message = `Tem certeza que deseja apagar "${label}"?\n\n${futureCount} viagem(ns) de hoje ou futuras ficarão sem esse item. ${pastCount} viagem(ns) antigas serão preservadas.`;
    if (!confirm(message)) return;
    update((current) => removeRegistryItem(current, collection, id, today));
  };
  const Row = ({ label, onDel }: { label: string; onDel: () => void }) => (
    <li className="flex items-center justify-between border-b border-border py-1 text-sm font-semibold">{label}<button aria-label={`Excluir ${label}`} title="Excluir cadastro" onClick={onDel}><Trash2 className="h-4 w-4 text-muted-foreground" /></button></li>
  );
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Panel title="Rotas">
        <form className="mb-3 flex gap-1" onSubmit={(e) => { e.preventDefault(); if (!route.code) return; update((d) => ({ ...d, routes: [...d.routes, { id: uid(), code: route.code.toUpperCase(), days: route.days }] })); setRoute({ code: "", days: 1 }); }}>
          <input className={inp} placeholder="Código" value={route.code} onChange={(e) => setRoute({ ...route, code: e.target.value })} />
          <input type="number" min={0} className={`${inp} w-20`} title="Dias" value={route.days} onChange={(e) => setRoute({ ...route, days: +e.target.value })} />
          <button className="rounded bg-primary px-2 text-primary-foreground"><Plus className="h-4 w-4" /></button>
        </form>
        <ul>{data.routes.map((r) => <Row key={r.id} label={`${r.code} · ${r.days} dia(s)`} onDel={() => del("routes", "routeId", r.id, r.code)} />)}</ul>
      </Panel>
      <Panel title="Motoristas">
        <form className="mb-3 flex gap-1" onSubmit={(e) => { e.preventDefault(); if (!driver) return; update((d) => ({ ...d, drivers: [...d.drivers, { id: uid(), name: driver.toUpperCase() }] })); setDriver(""); }}>
          <input className={inp} placeholder="Nome" value={driver} onChange={(e) => setDriver(e.target.value)} />
          <button className="rounded bg-primary px-2 text-primary-foreground"><Plus className="h-4 w-4" /></button>
        </form>
        <ul>{data.drivers.map((r) => <Row key={r.id} label={r.name} onDel={() => del("drivers", "driverId", r.id, r.name)} />)}</ul>
      </Panel>
      <Panel title="Veículos">
        <form className="mb-3 flex gap-1" onSubmit={(e) => { e.preventDefault(); if (!plate) return; update((d) => ({ ...d, vehicles: [...d.vehicles, { id: uid(), plate: plate.toUpperCase() }] })); setPlate(""); }}>
          <input className={inp} placeholder="Placa" value={plate} onChange={(e) => setPlate(e.target.value)} />
          <button className="rounded bg-primary px-2 text-primary-foreground"><Plus className="h-4 w-4" /></button>
        </form>
        <ul>{data.vehicles.map((r) => <Row key={r.id} label={r.plate} onDel={() => del("vehicles", "vehicleId", r.id, r.plate)} />)}</ul>
      </Panel>
    </div>
  );
}
