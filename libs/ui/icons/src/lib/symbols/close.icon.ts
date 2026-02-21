import { ChangeDetectionStrategy, Component, input } from "@angular/core";

const DEFAULT_ICON_SIZE = 20;

@Component({
  selector: "icon-close",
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
      <path
        d="M18 6L6 18"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="2"
      />
      <path
        d="M6 6L18 18"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="2"
      />
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconClose {
  readonly size = input<number>(DEFAULT_ICON_SIZE);
}
