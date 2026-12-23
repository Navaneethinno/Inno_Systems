import { describe, expect, it } from "vitest";
import { countdownText } from "../seasonal/HeroExtras";

const on = (m, d) => countdownText(new Date(2026, m, d, 15, 0)).text;

describe("countdownText", () => {
  it("counts down to Christmas", () => {
    expect(on(11, 23)).toBe("2 days to Christmas");
    expect(on(11, 24)).toBe("Christmas is tomorrow");
    expect(on(11, 25)).toBe("Merry Christmas!");
  });
  it("then to the New Year", () => {
    expect(on(11, 26)).toBe("6 days to the New Year");
    expect(on(11, 31)).toBe("New Year tomorrow");
  });
  it("wishes a happy New Year in early January", () => {
    expect(countdownText(new Date(2027, 0, 3)).text).toBe("Happy New Year 2027!");
  });
});
