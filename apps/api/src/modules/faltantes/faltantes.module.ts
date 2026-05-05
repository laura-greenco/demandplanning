import { Module } from '@nestjs/common';
import { FaltantesController } from './faltantes.controller';
import { FaltantesService } from './faltantes.service';

@Module({ controllers: [FaltantesController], providers: [FaltantesService] })
export class FaltantesModule {}
