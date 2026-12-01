import { describe, expect, it } from "vitest";

import { nbsp } from "./typo";

describe("nbsp", () => {
  it("binds a short word to the next one", () => {
    expect(nbsp("прихожу на встречу с цифрами")).toBe(
      "прихожу на встречу с цифрами"
    );
  });

  it("binds chains of short words", () => {
    expect(nbsp("модели и в работе")).toBe("модели и в работе");
  });

  it("leaves longer words and Latin alone", () => {
    expect(nbsp("Metobe to be сводка")).toBe("Metobe to be сводка");
  });
});
