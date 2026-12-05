import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import {
  refreshSchema,
  registerSchema,
  signInSchema,
  type RefreshBody,
  type RegisterBody,
  type SignInBody,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

/** Stricter than the global limit: 10 tries a minute per IP on sign-in and sign-up. */
const authLimit = { default: { limit: 10, ttl: 60_000 } };

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
  ) {}

  /** Customer sign-up (Register screen). 201 with the user and a token pair. */
  @Post('register')
  @Throttle(authLimit)
  register(@Body({ schema: registerSchema }) body: RegisterBody) {
    return this.credentials.register(body);
  }

  /** Sign-in for every role (Login screen). The app routes on `user.role`. */
  @Post('token')
  @HttpCode(HttpStatus.OK)
  @Throttle(authLimit)
  signIn(@Body({ schema: signInSchema }) body: SignInBody) {
    return this.credentials.signIn(body.email, body.password);
  }

  /** A new token pair. Each refresh token works once; a reused one signs that device out. */
  @Post('token/refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body({ schema: refreshSchema }) body: RefreshBody) {
    return this.tokens.refresh(body.refreshToken);
  }

  /** Sign out (Logout button): revokes the refresh token. Same answer for unknown tokens. */
  @Post('token/revoke')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(@Body({ schema: refreshSchema }) body: RefreshBody) {
    await this.tokens.revoke(body.refreshToken);
  }
}
