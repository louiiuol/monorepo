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
  protected readonly isLoading = signal(false);
  protected readonly apiStats = signal<{
    uptimeSeconds: number;
    memory: { rss: number; heapTotal: number; heapUsed: number };
    timestamp: string;
  } | null>(null);

  protected async loadApiStatus(): Promise<void> {
    this.isLoading.set(true);
    this.apiMessage.set('Chargement...');
    this.apiStatsMessage.set('Chargement...');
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
      this.apiMessage.set('API indisponible. Verifie que gourmy-api tourne.');
      this.apiStatsMessage.set('Impossible de recuperer les stats serveur.');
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
