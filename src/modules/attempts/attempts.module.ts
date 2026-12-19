import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module';
import { AttemptsController } from './attempts.controller';
import { AttemptsService } from './attempts.service';
@Module({
  imports: [DatabaseModule],
  controllers: [AttemptsController],
  providers: [AttemptsService],
})
export class AttemptsModule {}
