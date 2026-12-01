export interface ScheduleImage {
  blob: Blob;
  filename: string;
}

export function scheduleImageFilename(date: string) {
  return `programacao-${date.split("-").reverse().join("-")}.png`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function controlText(control: HTMLInputElement | HTMLSelectElement) {
  if (control instanceof HTMLSelectElement) return control.selectedOptions[0]?.text ?? "—";
  if (control.type === "date" && control.value) return control.value.split("-").reverse().join("/");
  return control.value || control.placeholder || "—";
}

/** Clone only the schedule, replacing native controls with their visible values. */
function imageTable(table: HTMLTableElement) {
  const clone = table.cloneNode(true) as HTMLTableElement;
  const originalControls = Array.from(table.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select"));
  const clonedControls = Array.from(clone.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select"));

  clonedControls.forEach((control, index) => {
    const original = originalControls[index];
    if (!original || original.type === "checkbox") return;
    const value = document.createElement("span");
    value.className = `${control.className} block`;
    value.textContent = controlText(original);
    control.replaceWith(value);
  });

  for (const row of Array.from(clone.rows)) {
    if (row.cells.length > 1) {
      row.cells[0]?.remove();
      row.cells[row.cells.length - 1]?.remove();
    } else if (row.cells[0]) {
      row.cells[0].colSpan = 9;
    }
  }

  const originalColumns = Array.from(table.querySelectorAll("col"));
  const columns = Array.from(clone.querySelectorAll("col"));
  columns[0]?.remove();
  columns[columns.length - 1]?.remove();
  const width = originalColumns.slice(1, -1).reduce((total, column) => {
    return total + (parseFloat(column.style.width) || column.getBoundingClientRect().width);
  }, 0);
  clone.style.width = `${width}px`;
  clone.style.margin = "0";
  return { clone, width };
}

export async function createScheduleImage(table: HTMLTableElement, date: string): Promise<ScheduleImage> {
  await document.fonts.ready;
  const { default: html2canvas } = await import("html2canvas-pro");
  const { clone, width } = imageTable(table);
  const host = document.createElement("div");
  const rootStyle = getComputedStyle(document.documentElement);
  host.style.position = "absolute";
  host.style.left = "-100000px";
  host.style.top = "0";
  host.style.width = `${width}px`;
  host.style.pointerEvents = "none";
  host.style.background = getComputedStyle(document.body).backgroundColor;
  host.style.border = `2px solid ${rootStyle.getPropertyValue("--sheet").trim()}`;
  host.style.borderRadius = rootStyle.getPropertyValue("--radius").trim();
  host.style.overflow = "hidden";
  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const canvas = await html2canvas(host, {
      backgroundColor: getComputedStyle(document.body).backgroundColor,
      scale: 2,
      useCORS: true,
      logging: false,
      width: host.scrollWidth,
      height: host.scrollHeight,
    });
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Imagem vazia")), "image/png");
    });
    return { blob, filename: scheduleImageFilename(date) };
  } finally {
    host.remove();
  }
}
