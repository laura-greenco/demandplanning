import { Controller, Get, Query } from '@nestjs/common';
import { FaltantesService } from './faltantes.service';

@Controller('faltantes')
export class FaltantesController {
  constructor(private readonly service: FaltantesService) {}

  @Get('csv')
  getCsv(@Query() query: Record<string, string>) { return this.service.getCsv(query); }
}
