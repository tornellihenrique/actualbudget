/** A day of the month typed by hand; undefined when it isn't one. */
export function parseDay(value: string): number | undefined {
  const day = Number(value.trim());
  return Number.isInteger(day) && day >= 1 && day <= 31 ? day : undefined;
}
