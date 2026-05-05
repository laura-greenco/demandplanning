import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ReclamosService {
  constructor(private readonly config: ConfigService) {}

  private async fetchReportes(): Promise<unknown[]> {
    const url = this.config.get<string>('STOCK_BREAK_API_URL');
    const key = this.config.get<string>('STOCK_BREAK_API_KEY');
    if (!url || !key) return [];

    const res = await fetch(`${url}/api/reportes-greenco`, {
      headers: { 'x-api-key': key },
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) throw new Error(`Stock-Break API error: ${res.status}`);
    const data = (await res.json()) as { reports?: unknown[] };
    return data.reports ?? [];
  }

  async getList() {
    const reports = await this.fetchReportes();
    return { reports };
  }

  async getSummary() {
    const reports = await this.fetchReportes();
    return { total: reports.length };
  }
}
