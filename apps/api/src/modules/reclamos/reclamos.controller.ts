import { Controller, Get } from '@nestjs/common';
import { ReclamosService } from './reclamos.service';

@Controller('reclamos')
export class ReclamosController {
  constructor(private readonly service: ReclamosService) {}

  @Get('list')
  getList() { return this.service.getList(); }

  @Get('summary')
  getSummary() { return this.service.getSummary(); }
}
