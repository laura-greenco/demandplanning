import { Controller, Get, Query } from '@nestjs/common';
import { QuiebresService } from './quiebres.service';

@Controller('quiebres')
export class QuiebresController {
  constructor(private readonly service: QuiebresService) {}

  @Get('summary')
  getSummary(@Query() query: Record<string, string>) { return this.service.getSummary(query); }

  @Get('table')
  getTable(@Query() query: Record<string, string>) { return this.service.getTable(query); }

  @Get('filters')
  getFilters() { return this.service.getFilters(); }
}
