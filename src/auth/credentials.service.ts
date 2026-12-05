import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UsersRepository, type AuthUser } from '../users/users.repository.js';

export interface RegisterCustomer {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}

@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  /** Sign-up always makes a customer: staff accounts come from an admin. */
  async register(input: RegisterCustomer) {
    const user = await this.users.create({
      role: 'customer',
      fullName: input.fullName,
      email: input.email,
      phone: input.phone ?? null,
      passwordHash: await this.passwordHasher.hash(input.password),
    });
    return { user, tokens: await this.issue(user) };
  }

  /**
   * The user, or null for a wrong email, a wrong password or an inactive
   * account, all answered the same way. The hash is checked even when no
   * account exists (a dummy hash), so timing doesn't reveal registered emails.
   */
  async verify(email: string, password: string): Promise<AuthUser | null> {
    const found = await this.users.findCredentialsByEmail(email);
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!valid || !found || !found.user.isActive) return null;
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(
        found.user.id,
        await this.passwordHasher.hash(password),
      );
    }
    return found.user;
  }

  async signIn(email: string, password: string) {
    const user = await this.verify(email, password);
    if (!user) throw new UnauthorizedException('Invalid email or password');
    return { user, tokens: await this.issue(user) };
  }

  /** Changes the password and signs the user out of every other device. */
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ) {
    const hash = await this.users.findPasswordHash(userId);
    if (
      !(await this.passwordHasher.verify(currentPassword, hash ?? undefined))
    ) {
      throw new UnauthorizedException('Current password is wrong');
    }
    await this.users.updatePasswordHash(
      userId,
      await this.passwordHasher.hash(newPassword),
    );
    await this.tokens.revokeAll(String(userId));
  }

  private issue(user: AuthUser) {
    return this.tokens.issue(String(user.id), { method: 'password' });
  }
}
