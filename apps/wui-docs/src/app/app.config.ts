/* eslint-disable @nx/enforce-module-boundaries */
import {
  provideHttpClient,
  withInterceptorsFromDi,
} from "@angular/common/http";
import {
  provideBrowserGlobalErrorListeners,
  type ApplicationConfig,
} from "@angular/core";
import {
  provideRouter,
  withHashLocation,
  withInMemoryScrolling,
} from "@angular/router";
import {
  NG_DOC_DEFAULT_PAGE_PROCESSORS,
  NG_DOC_DEFAULT_PAGE_SKELETON,
  NgDocDefaultSearchEngine,
  provideMainPageProcessor,
  provideNgDocApp,
  providePageSkeleton,
  provideSearchEngine,
} from "@ng-doc/app";
import { NG_DOC_SHIKI_THEME } from "@ng-doc/app/tokens";
import { provideNgDocContext } from "../../../../ng-doc/wui-docs/context";
import { NG_DOC_ROUTING } from "../../../../ng-doc/wui-docs/routes";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptorsFromDi()),
    provideRouter(
      [
        ...NG_DOC_ROUTING,
        { path: "", redirectTo: "get-started", pathMatch: "full" },
        { path: "**", redirectTo: "get-started" },
      ],
      withInMemoryScrolling({
        scrollPositionRestoration: "enabled",
        anchorScrolling: "enabled",
      }),
      withHashLocation(),
    ),
    ...provideNgDocContext(),
    ...provideNgDocApp(),
    ...provideMainPageProcessor(NG_DOC_DEFAULT_PAGE_PROCESSORS),
    ...providePageSkeleton(NG_DOC_DEFAULT_PAGE_SKELETON),
    provideSearchEngine(NgDocDefaultSearchEngine),
    {
      provide: NG_DOC_SHIKI_THEME,
      useValue: {
        light: "github-light",
        dark: "ayu-dark",
      },
    },
  ],
};
