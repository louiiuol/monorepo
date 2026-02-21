export const ICON_CATEGORIES = [
  {
    id: "objects",
    label: "Objects",
    icons: ["search"],
  },
  {
    id: "symbols",
    label: "Symbols",
    icons: ["check", "close", "heart"],
  },
] as const;

export type IconCategoryId = (typeof ICON_CATEGORIES)[number]["id"];
export type IconName = (typeof ICON_CATEGORIES)[number]["icons"][number];
