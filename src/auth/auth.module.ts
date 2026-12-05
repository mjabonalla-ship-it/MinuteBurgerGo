import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { MeController } from './me.controller.js';
import { MySqlRefreshTokenStore } from './refresh-token.store.js';
import { RolePolicy } from './role.policy.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController, MeController],
  providers: [CredentialsService, JwtAuth, MySqlRefreshTokenStore, RolePolicy],
})
export class AuthModule {}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: import('../users/users.repository.js').AuthUser;
  }
}
