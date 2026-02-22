import type { NgDocPage } from "@ng-doc/core";
import VersionsCategory from "../ng-doc.category";

const TodoPage: NgDocPage = {
  title: "Todo",
  route: "todo",
  category: VersionsCategory,
  mdFile: "./index.md",
};

export default TodoPage;
