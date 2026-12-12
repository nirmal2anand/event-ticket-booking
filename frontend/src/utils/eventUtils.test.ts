import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  formatPrice,
  isEventStarted,
  isSoldOut,
} from "./eventUtils";

describe("isEventStarted", () => {
  const now = "2035-02-01T12:00:00.000Z";

  it("returns true when the event starts exactly now", () => {
    expect(isEventStarted(now, now)).toBe(true);
  });

  it("returns true for an event that has already started", () => {
    expect(isEventStarted("2035-02-01T11:59:59.999Z", now)).toBe(true);
  });

  it("returns false for an event that starts in the future", () => {
    expect(isEventStarted("2035-02-01T12:00:00.001Z", now)).toBe(false);
  });
});

describe("formatPrice", () => {
  it("formats minor units as an INR currency amount", () => {
    expect(formatPrice(150000)).toContain("₹");
    expect(formatPrice(150000)).toContain("1,500.00");
  });

  it("preserves paise for an amount below one rupee", () => {
    expect(formatPrice(1)).toContain("0.01");
  });
});

describe("formatDateTime", () => {
  it("returns a readable date and time instead of the raw ISO value", () => {
    const dateTime = "2035-02-01T12:00:00.000Z";
    const formatted = formatDateTime(dateTime);

    expect(formatted).toContain("2035");
    expect(formatted).not.toContain("T12:00:00");
  });
});

describe("isSoldOut", () => {
  it("returns true when no seats remain", () => {
    expect(isSoldOut({ seatsAvailable: 0 })).toBe(true);
  });

  it("returns false while seats remain", () => {
    expect(isSoldOut({ seatsAvailable: 1 })).toBe(false);
  });
});
