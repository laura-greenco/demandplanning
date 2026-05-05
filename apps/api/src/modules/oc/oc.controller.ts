import { Controller, Get, Query } from '@nestjs/common';
import { OcService } from './oc.service';

@Controller('oc')
export class OcController {
  constructor(private readonly ocService: OcService) {}

  @Get('summary')
  getSummary(@Query() query: Record<string, string>) {
    return this.ocService.getSummary(query);
  }

  @Get('trend')
  getTrend(@Query() query: Record<string, string>) {
    return this.ocService.getTrend(query);
  }

  @Get('table')
  getTable(@Query() query: Record<string, string>) {
    return this.ocService.getTable(query);
  }

  @Get('filters')
  getFilters() {
    return this.ocService.getFilters();
  }

  @Get('match-report')
  getMatchReport() {
    return this.ocService.getMatchReport();
  }
}
