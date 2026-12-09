import { songValidationSchema } from "@kodoro/validation";

describe("Ködörö Song Validation", () => {
  const titleSchema = songValidationSchema.shape.title;

  test("accepts a musical title", () => {
    expect(
      titleSchema.safeParse("Ködörö Anthem").success
    ).toBe(true);
  });

  test("rejects an empty title", () => {
    expect(
      titleSchema.safeParse("").success
    ).toBe(false);
  });

  test("rejects a numeric title", () => {
    expect(
      titleSchema.safeParse(123).success
    ).toBe(false);
  });

  test("rejects a missing title", () => {
    expect(
      titleSchema.safeParse(undefined).success
    ).toBe(false);
  });
});
