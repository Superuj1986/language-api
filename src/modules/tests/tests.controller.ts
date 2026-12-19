import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../../guards/session.guard';
import { EditorGuard } from '../../guards/editor.guard';
import { DraftDto, UpdateDto, VersionDto } from './dto/draft.dto';
import { TestsService } from './tests.service';
@Controller('tests')
export class TestsController {
  constructor(private tests: TestsService) {}
  @Get() list() {
    return this.tests.catalog();
  }
  @UseGuards(SessionGuard, EditorGuard) @Get('drafts') drafts() {
    return this.tests.drafts();
  }
  @UseGuards(SessionGuard, EditorGuard) @Get('drafts/:id') get(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tests.draft(id);
  }
  @UseGuards(SessionGuard, EditorGuard) @Post('drafts') create(
    @Body() input: DraftDto,
  ) {
    return this.tests.create(input);
  }
  @UseGuards(SessionGuard, EditorGuard) @Post('drafts/:id') update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateDto,
  ) {
    return this.tests.update(id, input);
  }
  @UseGuards(SessionGuard, EditorGuard) @Post('drafts/:id/publish') publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: VersionDto,
  ) {
    return this.tests.publish(id, input.version);
  }
}
