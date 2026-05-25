import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, stringifyCsv } from "../src/csv.js";

test("parses quoted CSV values", () => {
  const rows = parseCsv("name,address\n\"Bella, Massa\",\"Rua A, 12\"\n");
  assert.deepEqual(rows, [{ name: "Bella, Massa", address: "Rua A, 12" }]);
});

test("stringifies escaped CSV values", () => {
  const csv = stringifyCsv([{ name: "A \"quote\"", city: "Sao Paulo" }], ["name", "city"]);
  assert.equal(csv, "name,city\n\"A \"\"quote\"\"\",Sao Paulo\n");
});
