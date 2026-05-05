import { Controller, Get, Query } from '@nestjs/common';
import { AlertaService } from './alerta.service';

@Controller('alerta')
export class AlertaController {
  constructor(private readonly service: AlertaService) {}

  @Get('faltantes')
  getFaltantes(@Query() query: Record<string, string>) { return this.service.getFaltantes(query); }

  @Get('fill-rate')
  getFillRate(@Query() query: Record<string, string>) { return this.service.getFillRate(query); }
}
