import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { SyncModule } from './modules/sync/sync.module';
import { OcModule } from './modules/oc/oc.module';
import { OcPendientesModule } from './modules/oc-pendientes/oc-pendientes.module';
import { QuiebresModule } from './modules/quiebres/quiebres.module';
import { PlanModule } from './modules/plan/plan.module';
import { AlertaModule } from './modules/alerta/alerta.module';
import { ReclamosModule } from './modules/reclamos/reclamos.module';
import { FaltantesModule } from './modules/faltantes/faltantes.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
    DashboardModule,
    SyncModule,
    OcModule,
    OcPendientesModule,
    QuiebresModule,
    PlanModule,
    AlertaModule,
    ReclamosModule,
    FaltantesModule,
  ],
})
export class AppModule {}
