import { Controller, Get } from '@nestjs/common';
import { PlanService } from './plan.service';

@Controller('plan')
export class PlanController {
  constructor(private readonly service: PlanService) {}

  @Get('lead-time-alert')
  getLeadTimeAlert() { return this.service.getLeadTimeAlert(); }
}
