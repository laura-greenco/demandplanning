import { Controller, Get, Query } from '@nestjs/common';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  getSummary(@Query() query: Record<string, string>) {
    return this.dashboardService.getSummary(query);
  }

  @Get('trend')
  getTrend(@Query() query: Record<string, string>) {
    return this.dashboardService.getTrend(query);
  }

  @Get('weekly')
  getWeekly(@Query() query: Record<string, string>) {
    return this.dashboardService.getWeekly(query);
  }

  @Get('marca-conserva')
  getMarcaConserva(@Query() query: Record<string, string>) {
    return this.dashboardService.getMarcaConserva(query);
  }

  @Get('sku')
  getSku(@Query() query: Record<string, string>) {
    return this.dashboardService.getSku(query);
  }

  @Get('sku-weekly')
  getSkuWeekly(@Query() query: Record<string, string>) {
    return this.dashboardService.getSkuWeekly(query);
  }

  @Get('filters')
  getFilters() {
    return this.dashboardService.getFilters();
  }

  @Get('metadata')
  getMetadata() {
    return this.dashboardService.getMetadata();
  }
}
