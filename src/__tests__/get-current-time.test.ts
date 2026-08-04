import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { definition, execute } from "../tools/get-current-time.js";

describe("definition", () => {
  it("describes an optional timezone parameter", () => {
    const fn = definition.function;
    expect(fn?.name).toBe("get_current_time");
    expect(fn?.parameters?.required).toEqual([]);
    expect(fn?.parameters?.properties).toHaveProperty("timezone");
  });
});

describe("execute", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2024-03-15T18:30:45Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats the current time in the requested timezone", () => {
    const result = execute({ timezone: "America/Chicago" });
    expect(result).toContain("Current time:");
    expect(result).toContain("Friday, March 15, 2024");
    expect(result).toContain("01:30:45 PM");
  });

  it("produces a different rendering for a different timezone", () => {
    expect(execute({ timezone: "UTC" })).not.toBe(execute({ timezone: "Asia/Tokyo" }));
  });

  it("falls back to the system timezone when none is given", () => {
    expect(execute({})).toContain("Current time:");
  });

  it("throws on an invalid IANA timezone", () => {
    // The tool's try/catch cannot catch this: the assignment succeeds and
    // Intl.DateTimeFormat is what rejects the timezone.
    expect(() => execute({ timezone: "Not/AZone" })).toThrow(RangeError);
  });
});
