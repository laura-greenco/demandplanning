import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class FaltantesService {
  constructor(private readonly config: ConfigService) {}

  async getCsv(query: Record<string, string>) {
    // TODO: portar lógica con caché de artifacts/api-server/src/routes/faltantes.ts
    return { rows: [], query };
  }
}
