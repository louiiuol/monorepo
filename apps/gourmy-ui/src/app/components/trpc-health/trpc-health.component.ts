import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { trpcClient } from "../../trpc-client";

type ServerStats = {
  uptimeSeconds: number;
  memory: { rss: number; heapTotal: number; heapUsed: number };
  timestamp: string;
};

@Component({
  selector: "app-trpc-health",
  host: { class: "block" },
  template: `
    <section class="mx-auto mt-8 w-full max-w-5xl px-4">
      <div
        class="rounded-3xl border border-slate-200/70 bg-white/85 p-6 shadow-xl shadow-slate-900/5 backdrop-blur md:p-8"
      >
        <div
          class="flex flex-col gap-6 md:flex-row md:items-start md:justify-between"
        >
          <div class="space-y-2">
            <p
              class="text-brand-700 text-xs font-semibold tracking-[0.16em] uppercase"
            >
              Telemetry
            </p>
            <h1 class="text-2xl font-semibold tracking-tight text-slate-900">
              Health & Server Stats
            </h1>
            <p class="max-w-2xl text-sm text-slate-600">
              Verification en direct entre Angular et l'API Express via tRPC.
            </p>
          </div>

          <button
            class="to-brand-500 hover:to-brand-100 shadow-brand-700/20 inline-flex items-center justify-center rounded-xl bg-linear-to-r from-amber-500 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:scale-[1.01] hover:from-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            (click)="loadApiStatus()"
            [disabled]="isLoading()"
          >
            {{ isLoading() ? "Chargement..." : "Tester la connexion tRPC" }}
          </button>
        </div>

        <div class="mt-6 grid gap-4 md:grid-cols-2">
          <article class="border-brand-100 bg-brand-50 rounded-2xl border p-4">
            <p
              class="text-brand-700 text-xs font-semibold tracking-[0.12em] uppercase"
            >
              Health
            </p>
            <p class="mt-2 text-sm font-medium text-slate-800">
              {{ apiMessage() }}
            </p>
          </article>

          <article class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p
              class="text-xs font-semibold tracking-[0.12em] text-slate-600 uppercase"
            >
              Server stats
            </p>
            @if (apiStats(); as stats) {
              <dl class="mt-3 space-y-2 text-sm text-slate-700">
                <div class="flex items-center justify-between gap-3">
                  <dt class="font-medium text-slate-500">Uptime</dt>
                  <dd>{{ formatUptime(stats.uptimeSeconds) }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="font-medium text-slate-500">RSS</dt>
                  <dd>{{ formatBytes(stats.memory.rss) }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="font-medium text-slate-500">Heap</dt>
                  <dd>
                    {{ formatBytes(stats.memory.heapUsed) }} /
                    {{ formatBytes(stats.memory.heapTotal) }}
                  </dd>
                </div>
              </dl>
            } @else {
              <p class="mt-2 text-sm text-slate-600">{{ apiStatsMessage() }}</p>
            }
          </article>
        </div>
      </div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrpcHealthComponent {
  protected readonly apiMessage = signal("API non testee.");
  protected readonly apiStatsMessage = signal("Stats serveur non chargees.");
  protected readonly isLoading = signal(false);
  protected readonly apiStats = signal<ServerStats | null>(null);

  protected async loadApiStatus(): Promise<void> {
    this.isLoading.set(true);
    this.apiMessage.set("Chargement...");
    this.apiStatsMessage.set("Chargement...");
    this.apiStats.set(null);

    try {
      const [health, stats] = await Promise.all([
        trpcClient.health.status.query(),
        trpcClient.health.serverStats.query(),
      ]);

      this.apiMessage.set(`${health.message} (${health.timestamp})`);
      this.apiStats.set(stats);
      this.apiStatsMessage.set(`Stats mises a jour (${stats.timestamp}).`);
    } catch {
      this.apiMessage.set("API indisponible. Verifie que gourmy-api tourne.");
      this.apiStatsMessage.set("Impossible de recuperer les stats serveur.");
    } finally {
      this.isLoading.set(false);
    }
  }

  protected formatBytes(bytes: number): string {
    return formatBytes(bytes);
  }

  protected formatUptime(totalSeconds: number): string {
    return formatUptime(totalSeconds);
  }
}

function formatBytes(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  return `${megabytes.toFixed(1)} MB`;
}

function formatUptime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours}h ${minutes}m ${seconds}s`;
}
