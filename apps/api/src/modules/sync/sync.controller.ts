import { Controller, Post } from '@nestjs/common';
import { SyncService } from './sync.service';

@Controller('dashboard')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post('sync')
  sync() {
    return this.syncService.syncAll();
  }
}
