import { ChangeDetectionStrategy, Component, input } from "@angular/core";

const DEFAULT_ICON_SIZE = 20;

@Component({
  selector: "icon-heart",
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
      <path
        d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"
      />
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconHeart {
  readonly size = input<number>(DEFAULT_ICON_SIZE);
}
