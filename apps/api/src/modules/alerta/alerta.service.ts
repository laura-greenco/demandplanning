import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AlertaService {
  constructor(private readonly prisma: PrismaService) {}

  async getFaltantes(query: Record<string, string>) {
    const rows = await this.prisma.factPlanAccion.findMany();
    return { rows, query };
  }

  async getFillRate(query: Record<string, string>) {
    const rows = await this.prisma.dashSemanalProveedor.findMany();
    const bajoUmbral = rows.filter((r) => r.fillRate < 0.9);
    return { rows: bajoUmbral, query };
  }
}
