import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { SkipThrottle } from '@nestjs/throttler';
import { AppService } from './app.service.js';

@Public()
@SkipThrottle()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** For load balancers and uptime checks: 200 when the database answers, 503 otherwise. */
  @Get()
  health() {
    return this.appService.health();
  }
}
