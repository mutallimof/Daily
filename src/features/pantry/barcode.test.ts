import { describe, expect, it, vi } from "vitest";
import { isBarcode, lookupBarcode, parseOffProduct, parseQuantity } from "./barcode";

describe("barcode", () => {
  it("reads quantities", () => {
    expect(parseQuantity("500 g")).toEqual({ quantity: 500, unit: "g" });
    expect(parseQuantity("1,5 l")).toEqual({ quantity: 1.5, unit: "l" });
    expect(parseQuantity("6 x 330 ml")).toEqual({ quantity: 1980, unit: "ml" });
    expect(parseQuantity("75cl")).toEqual({ quantity: 750, unit: "ml" });
    expect(parseQuantity("2 Stück")).toEqual({ quantity: 1, unit: "pieces" });
  });
  it("reads a product", () => {
    const p = parseOffProduct("4000417025005", {
      status: 1,
      product: {
        product_name_de: "Vollmilch",
        brands: "Weihenstephan, Müller",
        quantity: "1 l",
        categories_tags: ["en:dairies", "en:milks"],
      },
    });
    expect(p).toEqual({
      code: "4000417025005",
      name: "Vollmilch (Weihenstephan)",
      quantity: 1,
      unit: "l",
      category: "dairy",
    });
    expect(parseOffProduct("1", { status: 0 })).toBeNull();
  });
  it("looks up only real barcodes", async () => {
    const f = vi.fn(
      async () =>
        new Response(JSON.stringify({ product: { product_name: "Pasta", quantity: "500 g" } })),
    );
    expect(await lookupBarcode("abc", f as unknown as typeof fetch)).toBeNull();
    expect((await lookupBarcode("12345678", f as unknown as typeof fetch))?.name).toBe("Pasta");
    expect(isBarcode("4000417025005")).toBe(true);
  });
});
