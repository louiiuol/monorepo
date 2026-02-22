import { ChangeDetectionStrategy, Component } from "@angular/core";
import { RouterLink, RouterOutlet } from "@angular/router";
import { IconHeart } from "@icons";
import {
  NgDocNavbarComponent,
  NgDocRootComponent,
  NgDocSidebarComponent,
} from "@ng-doc/app";

@Component({
  selector: "app-root",

  template: `
    <ng-doc-root>
      <ng-doc-navbar>
        <h3
          class="text-primary-500 flex cursor-pointer items-center gap-2 text-2xl"
          ngDocNavbarLeft
          routerLink="/"
        >
          <icon-heart class="cursor-pointer" />
          {{ appName }}
        </h3>

        <a ngDocNavbarLogo routerLink="/">WUI Docs</a>
        <a routerLink="/icons">Icons</a>
      </ng-doc-navbar>

      <ng-doc-sidebar />
      <router-outlet />

      <p
        class="mt-6 rounded-lg bg-gray-100 px-2 py-3 text-center text-sm text-gray-500 shadow-sm"
      >
        Made with ❤️ by
        <a
          class="ml-1 text-blue-500 underline"
          href="https://github.com/louiiuol"
          rel="noopener noreferrer"
          target="_blank"
        >
          louiiuol
        </a>
      </p>
    </ng-doc-root>
  `,
  imports: [
    RouterLink,
    RouterOutlet,
    NgDocRootComponent,
    NgDocNavbarComponent,
    NgDocSidebarComponent,
    IconHeart,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly appName = "WUI Docs";
}
