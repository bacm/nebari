import { expect, test } from "vitest";
import { parseTree, readTreeForm } from "~/lib/tree";

const parse = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ageKind: "unknown", ...fields })) form.set(name, value);
  return parseTree(readTreeForm(form), 2026);
};

test("AC-03: a name is enough, and can wait for a tree added with photos", () => {
  expect(parse({ name: " Vieux pin " }).tree).toMatchObject({ name: "Vieux pin", species: null, stages: [] });
  expect(parse({ name: "  " }).tree).toMatchObject({ name: "", ageKind: "unknown" });
  expect(parse({ name: "a".repeat(101) }).errors).toEqual({ name: "tooLong" });
});

test("AC-04: reads prices as they are typed in French", () => {
  expect(parse({ name: "a", price: "1 200,5" }).tree?.priceCents).toBe(120_050);
  expect(parse({ name: "a", price: "19,99" }).tree?.priceCents).toBe(1999);
  for (const price of ["-5", "douze", "1,234"]) {
    expect(parse({ name: "a", price }).errors).toEqual({ price: "invalidPrice" });
  }
});

test("AC-04: refuses a date that does not exist", () => {
  expect(parse({ name: "a", acquiredOn: "2024-02-29" }).tree?.acquiredOn).toBe("2024-02-29");
  expect(parse({ name: "a", acquiredOn: "2026-02-29" }).errors).toEqual({ acquiredOn: "invalidDate" });
});

test("AC-40: pot sizes are typed in centimetres and kept in millimetres", () => {
  const pot = { container: "bonsaiPot", potLength: "25,5", potWidth: " 18 ", potHeight: "" };
  expect(parse(pot).tree).toMatchObject({ container: "bonsaiPot", potLength: 255, potWidth: 180, potHeight: null });
  expect(parse({}).tree).toMatchObject({ container: null, potShape: null, potMaterial: null, substrate: [], potNotes: null });
  for (const potLength of ["0", "-5", "grand", "1000", "2,55"]) {
    expect(parse({ potLength }).errors).toEqual({ potLength: "invalidSize" });
  }
  expect(parse({ container: "bathtub" }).errors).toHaveProperty("container");
});

test("AC-05: an age is stored as a year, and only when it is known", () => {
  expect(parse({ name: "a", ageKind: "estimated", age: "30" }).tree?.birthYear).toBe(1996);
  expect(parse({ name: "a", ageKind: "unknown", age: "30" }).tree?.birthYear).toBeNull();
  expect(parse({ name: "a", ageKind: "actual", age: "" }).errors).toEqual({ age: "invalidAge" });
});
