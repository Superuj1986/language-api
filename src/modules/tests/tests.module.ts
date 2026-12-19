import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module';
import { TestsController } from './tests.controller';
import { TestsService } from './tests.service';
@Module({
  imports: [DatabaseModule],
  controllers: [TestsController],
  providers: [TestsService],
})
export class TestsModule {}
