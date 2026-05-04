import { Controller, Get, Query } from '@nestjs/common';
import { OcPendientesService } from './oc-pendientes.service';

@Controller('oc-pendientes')
export class OcPendientesController {
  constructor(private readonly service: OcPendientesService) {}

  @Get('summary')
  getSummary(@Query() query: Record<string, string>) { return this.service.getSummary(query); }

  @Get('table')
  getTable(@Query() query: Record<string, string>) { return this.service.getTable(query); }

  @Get('filters')
  getFilters() { return this.service.getFilters(); }
}
