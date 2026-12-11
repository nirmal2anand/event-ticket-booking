import { describe, expect, it } from "@jest/globals";
import { FixedClock, type Clock, SystemClock } from "./clock";

describe("Clock", () => {
  it("returns the configured time from FixedClock", () => {
    const instant = new Date("2026-01-02T03:04:05.000Z");
    const clock: Clock = new FixedClock(instant);

    expect(clock.now()).toEqual(instant);
  });

  it("returns the current time from SystemClock", () => {
    const before = Date.now();
    const currentTime = new SystemClock().now();
    const after = Date.now();

    expect(currentTime).toBeInstanceOf(Date);
    expect(currentTime.getTime()).toBeGreaterThanOrEqual(before);
    expect(currentTime.getTime()).toBeLessThanOrEqual(after);
  });
});
