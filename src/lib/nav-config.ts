export interface NavItem {
  href: string;
  labelKey?: string;
  label?: string;
  icon: string;
  iconSvg?: string;
  group: "primary" | "app" | "plugins" | "secondary";
  badge?: "downloads";
  pluginId?: string;
  order?: number;
}

export const CORE_NAV_ITEMS: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: "home", group: "primary", order: 10 },
  { href: "/downloads", labelKey: "nav.downloads", icon: "downloads", group: "primary", badge: "downloads", order: 20 },
  { href: "/tools", labelKey: "nav.tools", icon: "tools", group: "primary", order: 27 },
  { href: "/nami", label: "Nami", icon: "nami", group: "primary", order: 28 },
  { href: "/marketplace", labelKey: "nav.marketplace", icon: "marketplace", group: "app", order: 30 },
  { href: "/settings", labelKey: "nav.settings", icon: "settings", group: "app", order: 40 },
  { href: "/about", labelKey: "nav.about", icon: "about", group: "app", order: 50 },
];

/** The four tabs that are always on the phone bar; everything else is under "More". */
const PHONE_TABS = ["/", "/downloads", "/tools", "/settings"];

export function splitPhoneNav(items: NavItem[]): { tabs: NavItem[]; more: NavItem[] } {
  return {
    tabs: PHONE_TABS.flatMap((href) => items.find((item) => item.href === href) ?? []),
    more: items.filter((item) => !PHONE_TABS.includes(item.href)),
  };
}

export function isActiveRoute(href: string, pathname: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function pluginIconForRoute(route: string): string {
  if (route.startsWith("/courses")) return "courses";
  if (route.startsWith("/convert")) return "convert";
  if (route.startsWith("/telegram")) return "telegram";
  if (route.includes("/library")) return "library";
  if (route.startsWith("/misc")) return "misc";
  return "plugin";
}
