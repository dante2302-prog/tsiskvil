import { test, expect } from "vitest";
import { parseTable } from "@/components/contracts/ContractPaperPreview";
test("one-line table", () => {
  const r = parseTable("| **დამსაქმებელი** | **დასაქმებული** | | :--- | :--- | | a | b | | ბ.ა. | |");
  expect(r).toEqual([["**დამსაქმებელი**","**დასაქმებული**"],["a","b"],["ბ.ა.",""]]);
});
