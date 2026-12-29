import { describe, expect, it } from "vitest";
import { moveIndex } from "./keys";

describe("moveIndex", () => {
  it("moves up and down a menu and wraps at the ends", () => {
    expect(moveIndex("ArrowDown", 0, 3, "menu")).toBe(1);
    expect(moveIndex("ArrowDown", 2, 3, "menu")).toBe(0);
    expect(moveIndex("ArrowUp", 0, 3, "menu")).toBe(2);
    expect(moveIndex("End", 0, 3, "menu")).toBe(2);
    expect(moveIndex("Home", 2, 3, "menu")).toBe(0);
  });

  it("starts at the right end when nothing is focused yet", () => {
    expect(moveIndex("ArrowDown", -1, 3, "menu")).toBe(0);
    expect(moveIndex("ArrowUp", -1, 3, "menu")).toBe(2);
  });

  it("uses left and right only in radio groups, mirrored in right-to-left languages", () => {
    expect(moveIndex("ArrowRight", 0, 3, "menu")).toBeNull();
    expect(moveIndex("ArrowRight", 0, 3, "radio")).toBe(1);
    expect(moveIndex("ArrowRight", 0, 3, "radio", true)).toBe(2);
    expect(moveIndex("ArrowLeft", 0, 3, "radio")).toBe(2);
  });

  it("leaves other keys and empty lists alone", () => {
    expect(moveIndex("Enter", 0, 3, "radio")).toBeNull();
    expect(moveIndex("ArrowDown", 0, 0, "menu")).toBeNull();
  });
});
