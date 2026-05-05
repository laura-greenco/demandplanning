import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PlanService {
  constructor(private readonly prisma: PrismaService) {}

  async getLeadTimeAlert() {
    const rows = await this.prisma.dashRecepciones.findMany({
      orderBy: { fechaRecepcion: 'desc' },
    });
    // TODO: portar lógica de businessDaysBetween de artifacts/api-server/src/routes/plan.ts
    return { actualizar: [], monitorear: [], hasData: rows.length > 0 };
  }
}
