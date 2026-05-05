import { Module } from '@nestjs/common';
import { OcPendientesController } from './oc-pendientes.controller';
import { OcPendientesService } from './oc-pendientes.service';

@Module({ controllers: [OcPendientesController], providers: [OcPendientesService] })
export class OcPendientesModule {}
