import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersRepository, type AuthUser } from '../users/users.repository.js';

/**
 * Bearer access tokens. The user (and their role) is loaded on every
 * request, so a deactivated account or a role change takes effect at once.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  validate({ sub }: JwtClaims) {
    const id = Number(sub);
    return Number.isSafeInteger(id) && id > 0
      ? this.users.findActiveById(id)
      : null;
  }
}
