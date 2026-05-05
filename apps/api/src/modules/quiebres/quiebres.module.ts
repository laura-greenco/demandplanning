import { Module } from '@nestjs/common';
import { QuiebresController } from './quiebres.controller';
import { QuiebresService } from './quiebres.service';

@Module({ controllers: [QuiebresController], providers: [QuiebresService] })
export class QuiebresModule {}
