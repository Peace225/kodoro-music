import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  CENTRAL_AFRICAN_COUNTRIES,
} from "../africanCountries";

describe("Ködörö African Territories", () => {
  test("contains the eleven targeted territories", () => {
    expect(CENTRAL_AFRICAN_COUNTRIES).toHaveLength(11);
  });

  test("uses unique country codes", () => {
    const codes = CENTRAL_AFRICAN_COUNTRIES.map(
      country => country.code
    );

    expect(new Set(codes).size).toBe(codes.length);
  });

  test("uses lowercase two-letter country codes", () => {
    for (const country of CENTRAL_AFRICAN_COUNTRIES) {
      expect(country.code).toMatch(/^[a-z]{2}$/);
    }
  });

  test("does not claim unverified catalogue availability", () => {
    expect(
      CENTRAL_AFRICAN_COUNTRIES.every(
        country => country.available === false
      )
    ).toBe(true);
  });

  test("provides local SVG assets for every territory", () => {
    for (const country of CENTRAL_AFRICAN_COUNTRIES) {
      expect(
        existsSync(
          join(
            process.cwd(),
            "public",
            "flags",
            `${country.code}.svg`
          )
        )
      ).toBe(true);
    }
  });
});
