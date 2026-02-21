import { ChangeDetectionStrategy, Component, input } from "@angular/core";

const DEFAULT_ICON_SIZE = 20;

@Component({
  selector: "icon-search",
  template: `
    <svg
      class="inline-flex h-full max-h-full w-full max-w-full shrink-0 items-center justify-center"
      fill="none"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      [attr.height]="size()"
      [attr.width]="size()"
    >
      <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2" />
      <path
        d="M20 20L16.65 16.65"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="2"
      />
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconSearch {
  readonly size = input<number>(DEFAULT_ICON_SIZE);
}
