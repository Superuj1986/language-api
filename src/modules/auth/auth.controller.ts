import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
  HttpCode,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService, lifetime } from './auth.service';
import { SignupDto, CredentialsDto, EmailDto, ResetDto } from './dto/auth.dto';
import {
  SessionGuard,
  sessionDigest,
  type SignedRequest,
} from '../../guards/session.guard';
const cookie = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  secure: process.env.NODE_ENV === 'production',
});
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('signup') signup(@Body() input: SignupDto) {
    return this.auth.signup(input);
  }
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() input: CredentialsDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { account, raw } = await this.auth.login(input);
    res.cookie('language_sid', raw, { ...cookie(), maxAge: lifetime });
    return account;
  }
  @Get('me')
  @UseGuards(SessionGuard)
  me(@Req() req: SignedRequest) {
    return req.account;
  }
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.clearCookie('language_sid', cookie());
    await this.auth.logout(sessionDigest(req));
    return { signedOut: true };
  }
  @Post('forgot')
  @HttpCode(200)
  forgot(@Body() input: EmailDto) {
    return this.auth.forgot(input.email);
  }
  @Post('reset')
  @HttpCode(200)
  reset(@Body() input: ResetDto) {
    return this.auth.reset(input);
  }
}
