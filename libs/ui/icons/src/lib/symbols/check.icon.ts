import { ChangeDetectionStrategy, Component, input } from "@angular/core";

const DEFAULT_ICON_SIZE = 20;

@Component({
  selector: "icon-check",
  template: `
    <svg
      class="inline-flex h-full max-h-full w-full max-w-full shrink-0 items-center justify-center"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="2"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      [attr.height]="size()"
      [attr.width]="size()"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconCheck {
  readonly size = input<number>(DEFAULT_ICON_SIZE);
}
