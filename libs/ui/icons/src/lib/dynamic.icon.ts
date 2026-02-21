import { NgComponentOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  type Type,
  computed,
  input,
} from "@angular/core";
import { type IconName } from "./icon-categories";
import { IconSearch } from "./objects";
import { IconCheck, IconClose, IconHeart } from "./symbols";

const DEFAULT_ICON_SIZE = 20;
const DEFAULT_ICON_NAME: IconName = "search";
const ICON_COMPONENTS: Record<IconName, Type<unknown>> = {
  search: IconSearch,
  check: IconCheck,
  close: IconClose,
  heart: IconHeart,
};

@Component({
  selector: "icon-dynamic",
  imports: [NgComponentOutlet],
  template: `
    <ng-container
      [ngComponentOutlet]="component()"
      [ngComponentOutletInputs]="outletInputs()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconDynamic {
  readonly name = input<IconName>(DEFAULT_ICON_NAME);

  readonly size = input<number>(DEFAULT_ICON_SIZE);

  readonly component = computed(
    () => ICON_COMPONENTS[this.name()] ?? ICON_COMPONENTS[DEFAULT_ICON_NAME],
  );

  readonly outletInputs = computed(() => ({ size: this.size() }));
}
