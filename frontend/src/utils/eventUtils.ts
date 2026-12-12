export function isEventStarted(
  dateTime: string | Date,
  now: string | Date,
): boolean {
  return new Date(dateTime).getTime() <= new Date(now).getTime();
}

export function formatPrice(minorUnits: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(minorUnits / 100);
}

export function formatDateTime(dateTime: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(dateTime));
}

export function isSoldOut(event: { seatsAvailable: number }): boolean {
  return event.seatsAvailable === 0;
}
