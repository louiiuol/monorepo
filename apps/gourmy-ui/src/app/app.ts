import { Component, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { NxWelcome } from './nx-welcome';
import { trpcClient } from './trpc-client';

@Component({
  imports: [NxWelcome, RouterModule],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected title = 'gourmy-ui';
  protected readonly apiMessage = signal('API non testee.');
  protected readonly apiStatsMessage = signal('Stats serveur non chargees.');

  protected async loadApiStatus(): Promise<void> {
    this.apiMessage.set('Chargement...');
    this.apiStatsMessage.set('Chargement...');

    try {
      const [health, stats] = await Promise.all([
        trpcClient.health.status.query(),
        trpcClient.health.serverStats.query(),
      ]);

      this.apiMessage.set(`${health.message} (${health.timestamp})`);
      this.apiStatsMessage.set(
        `Uptime: ${formatUptime(stats.uptimeSeconds)} | RSS: ${formatBytes(stats.memory.rss)} | Heap: ${formatBytes(stats.memory.heapUsed)} / ${formatBytes(stats.memory.heapTotal)} (${stats.timestamp})`
      );
    } catch {
      this.apiMessage.set('API indisponible. Verifie que gourmy-api tourne.');
      this.apiStatsMessage.set('Impossible de recuperer les stats serveur.');
    }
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
