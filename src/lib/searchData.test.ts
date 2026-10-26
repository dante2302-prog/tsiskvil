import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { allSearchItems, searchItems } from "./searchData";

describe("complete feature search", () => {
  it("covers every static protected functional route", () => {
    const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
    const urls = new Set(allSearchItems.map(item => item.url));
    for (const line of app.split("\n")) {
      const path = line.match(/<Route path="([^"]+)"/)?.[1];
      if (!path || !line.includes("<ProtectedRoute") || path.includes(":") || path === "/signify-callback") continue;
      expect(urls.has(path), path).toBe(true);
    }
  });
  it("finds immigration in Georgian and English", () => {
    expect(searchItems("საემიგრაციო").some(item => item.url === "/immigration")).toBe(true);
    expect(searchItems("Immigration control").some(item => item.url === "/immigration")).toBe(true);
  });
  it("finds partner subfeatures and ignores surrounding spaces", () => {
    expect(searchItems("  SMART academy  ").some(item => item.url === "/training?searchTab=smart-academy")).toBe(true);
    expect(searchItems("FindMe").some(item => item.url === "/training?searchTab=findme")).toBe(true);
  });
  it("finds category-only matches and multiword searches across fields", () => {
    expect(searchItems("ფინანსები").some(item => item.url === "/payroll")).toBe(true);
    expect(searchItems("training academy").some(item => item.url === "/training?searchTab=smart-academy")).toBe(true);
  });
  it("has unique navigation targets and no literal entity placeholders", () => {
    expect(new Set(allSearchItems.map(item => item.url)).size).toBe(allSearchItems.length);
    expect(allSearchItems.some(item => item.url.includes(":"))).toBe(false);
  });
});