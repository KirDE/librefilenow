import { describe, it, expect } from "vitest";
import { CORE_NAV_ITEMS, isActiveRoute, splitPhoneNav, type NavItem } from "./nav-config";

describe("CORE_NAV_ITEMS", () => {
  it("has the expected 7 core entries", () => {
    expect(CORE_NAV_ITEMS).toHaveLength(7);
  });

  it("Nami is in primary group with order 28", () => {
    const nami = CORE_NAV_ITEMS.find((i) => i.href === "/nami");
    expect(nami?.group).toBe("primary");
    expect(nami?.icon).toBe("nami");
    expect(nami?.label).toBe("Nami");
    expect(nami?.order).toBe(28);
  });

  it("Home is first in primary group", () => {
    const home = CORE_NAV_ITEMS.find((i) => i.href === "/");
    expect(home?.group).toBe("primary");
    expect(home?.labelKey).toBe("nav.home");
  });

  it("Downloads carries the downloads badge", () => {
    const downloads = CORE_NAV_ITEMS.find((i) => i.href === "/downloads");
    expect(downloads?.badge).toBe("downloads");
  });

  it("About is in the app group after settings", () => {
    const about = CORE_NAV_ITEMS.find((i) => i.href === "/about");
    expect(about?.group).toBe("app");
    expect(about?.order).toBe(50);
  });

  it("order is strictly increasing among primary items", () => {
    const primaryOrders = CORE_NAV_ITEMS.filter((i) => i.group === "primary")
      .map((i) => i.order ?? 0)
      .sort((a, b) => a - b);
    for (let i = 1; i < primaryOrders.length; i++) {
      expect(primaryOrders[i]).toBeGreaterThan(primaryOrders[i - 1]);
    }
  });
});

describe("splitPhoneNav", () => {
  const telegram: NavItem = { href: "/telegram", label: "Telegram", icon: "telegram", group: "plugins", order: 20 };

  it("keeps four fixed tabs and puts every other page under More", () => {
    const { tabs, more } = splitPhoneNav([...CORE_NAV_ITEMS, telegram]);
    expect(tabs.map((i) => i.href)).toEqual(["/", "/downloads", "/tools", "/settings"]);
    expect(more.map((i) => i.href)).toEqual(["/nami", "/marketplace", "/about", "/telegram"]);
  });

  it("knows the current page", () => {
    expect(isActiveRoute("/", "/tools")).toBe(false);
    expect(isActiveRoute("/tools", "/tools/youtube")).toBe(true);
  });
});
