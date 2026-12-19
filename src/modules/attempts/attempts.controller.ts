import {
  Controller,
  UseGuards,
  Req,
  Body,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { SessionGuard, type SignedRequest } from '../../guards/session.guard';
import { StartDto, AnswerDto, SubmitDto } from './dto/attempt.dto';
import { AttemptsService } from './attempts.service';
@Controller('attempts')
@UseGuards(SessionGuard)
export class AttemptsController {
  constructor(private attempts: AttemptsService) {}
  @Get() history(@Req() req: SignedRequest) {
    return this.attempts.history(req.account.id);
  }
  @Post() start(@Req() req: SignedRequest, @Body() input: StartDto) {
    return this.attempts.start(req.account.id, input.testId);
  }
  @Get(':id') view(
    @Req() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.attempts.view(req.account.id, id);
  }
  @Post(':id/answers') @Throttle({ default: { limit: 240, ttl: 60000 } }) save(
    @Req() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: AnswerDto,
  ) {
    return this.attempts.save(req.account.id, id, input);
  }
  @Post(':id/submit') submit(
    @Req() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: SubmitDto,
  ) {
    return this.attempts.submit(req.account.id, id, input.version);
  }
}
