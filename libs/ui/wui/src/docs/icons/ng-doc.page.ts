import type { NgDocPage } from "@ng-doc/core";
import { WuiIconsDemoComponent } from "./wui-icons-demo.component";

const IconsPage: NgDocPage = {
  title: "Icons",
  route: "icons",
  order: 2,
  mdFile: "./index.md",
  demos: { WuiIconsDemoComponent },
};

export default IconsPage;
