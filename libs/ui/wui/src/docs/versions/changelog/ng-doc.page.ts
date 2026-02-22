import type { NgDocPage } from "@ng-doc/core";
import VersionsCategory from "../ng-doc.category";

const ChangelogPage: NgDocPage = {
  title: "Changelog",
  route: "changelog",
  category: VersionsCategory,
  mdFile: "./index.md",
};

export default ChangelogPage;
