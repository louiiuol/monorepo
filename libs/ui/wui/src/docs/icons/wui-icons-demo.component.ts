import { ChangeDetectionStrategy, Component } from "@angular/core";
import { ICON_CATEGORIES, IconDynamic } from "@icons";

@Component({
  selector: "wui-icons-demo",
  standalone: true,
  imports: [IconDynamic],
  template: `
    <section class="grid gap-8">
      <p class="m-0 text-sm text-slate-600">
        {{ totalIcons }} icons across {{ categories.length }} categories.
      </p>

      @for (category of categories; track category.id) {
        <section class="grid gap-3">
          <h2 class="m-0 text-lg font-semibold text-slate-900">
            {{ category.label }}
          </h2>
          <div
            class="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3"
          >
            @for (iconName of category.icons; track iconName) {
              <article
                class="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
              >
                <div
                  class="grid min-h-16 place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50"
                >
                  <icon-dynamic
                    class="inline-flex h-6 w-6 text-slate-900"
                    [name]="iconName"
                    [size]="24"
                  />
                </div>
                <code
                  class="block rounded bg-slate-100 px-1.5 py-1 text-xs text-slate-900"
                >
                  icon-{{ iconName }}
                </code>
                <code
                  class="block rounded bg-slate-100 px-1.5 py-1 text-xs text-slate-900"
                >
                  &lt;icon-dynamic name="{{ iconName }}" /&gt;
                </code>
              </article>
            }
          </div>
        </section>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WuiIconsDemoComponent {
  readonly categories = ICON_CATEGORIES;
  readonly totalIcons = ICON_CATEGORIES.reduce(
    (sum, category) => sum + category.icons.length,
    0,
  );
}
