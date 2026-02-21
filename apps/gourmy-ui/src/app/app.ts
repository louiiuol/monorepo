import { ChangeDetectionStrategy, Component } from "@angular/core";
import { RouterModule } from "@angular/router";
import { TrpcHealthComponent } from "./components/trpc-health/trpc-health.component";

@Component({
  selector: "app-root",
  template: `
    <app-trpc-health />
    <router-outlet />
  `,
  imports: [RouterModule, TrpcHealthComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {}
