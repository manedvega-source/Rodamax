import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Devuelve la fecha local del usuario en formato YYYY-MM-DD (sin desfase UTC) */
export function localDateStr(date?: Date): string {
  const d = date ?? new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Construye límites UTC a partir de fechas que el usuario capturó en su hora local. */
export function localDateRange(startDate: string, endDate: string) {
  return {
    startDate: new Date(`${startDate}T00:00:00.000`).toISOString(),
    endDate: new Date(`${endDate}T23:59:59.999`).toISOString(),
  };
}

/** Obtiene el intervalo completo de un mes seleccionado en la hora local del usuario. */
export function localMonthRange(monthValue: string) {
  const [year, month] = monthValue.split("-").map(Number);
  return localDateRange(`${monthValue}-01`, localDateStr(new Date(year, month, 0)));
}
