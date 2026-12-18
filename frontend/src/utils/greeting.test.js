import { describe, expect, test } from "vitest";
import { getFirstName, getGreeting } from "./greeting";

function at(hour) {
  return new Date(2026, 11, 15, hour, 30, 0);
}

describe("getGreeting", () => {
  test("says Good Morning from 05:00 to 11:59", () => {
    expect(getGreeting(at(5))).toBe("Good Morning");
    expect(getGreeting(at(9))).toBe("Good Morning");
    expect(getGreeting(at(11))).toBe("Good Morning");
  });

  test("says Good Afternoon from 12:00 to 16:59", () => {
    expect(getGreeting(at(12))).toBe("Good Afternoon");
    expect(getGreeting(at(15))).toBe("Good Afternoon");
    expect(getGreeting(at(16))).toBe("Good Afternoon");
  });

  test("says Good Evening from 17:00 through the night", () => {
    expect(getGreeting(at(17))).toBe("Good Evening");
    expect(getGreeting(at(21))).toBe("Good Evening");
    expect(getGreeting(at(23))).toBe("Good Evening");
    expect(getGreeting(at(0))).toBe("Good Evening");
    expect(getGreeting(at(4))).toBe("Good Evening");
  });
});

describe("getFirstName", () => {
  test("takes the first word of the name", () => {
    expect(getFirstName({ name: "Javeria Shahid Khan", email: "j@example.com" })).toBe("Javeria");
    expect(getFirstName({ name: "  Pin   Alice ", email: "pin@example.com" })).toBe("Pin");
  });

  test("falls back to the email local part when there is no name", () => {
    expect(getFirstName({ name: "   ", email: "javeria.demo@example.com" })).toBe("javeria.demo");
    expect(getFirstName({ email: "someone@example.com" })).toBe("someone");
  });

  test("falls back to 'there' when neither is usable", () => {
    expect(getFirstName({})).toBe("there");
    expect(getFirstName(null)).toBe("there");
  });
});
