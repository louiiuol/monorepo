import type { NgDocApi } from "@ng-doc/core";

const WuiApi: NgDocApi = {
  title: "API References",
  route: "api",
  order: 999,
  scopes: [
    {
      name: "@wui",
      route: "wui",
      include: ["libs/ui/wui/src/lib/**/*.ts"],
      exclude: ["**/*.spec.ts", "**/ng-doc.*.ts", "**/index.ts"],
    },
  ],
};

export default WuiApi;
