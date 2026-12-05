import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Patch,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { imageRef, phone } from '../common/schemas.js';
import { UsersRepository, type AuthUser } from '../users/users.repository.js';
import {
  changePasswordSchema,
  email,
  fullName,
  type ChangePasswordBody,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

/** Edit Profile: name, email, phone and photo. Null clears phone or photo. */
const updateMeSchema = z
  .strictObject({
    fullName,
    email,
    phone: phone.nullable(),
    avatarUrl: imageRef.nullable(),
  })
  .partial();
type UpdateMeBody = z.infer<typeof updateMeSchema>;

/** The signed-in user's own account, for every role (Profile and Edit Profile screens). */
@Can.Anyone()
@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersRepository,
    private readonly credentials: CredentialsService,
  ) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  /** Shift and employee code are set by an admin, so they aren't editable here. */
  @Patch()
  async update(
    @CurrentUser('id') userId: number,
    @Body({ schema: updateMeSchema }) body: UpdateMeBody,
  ) {
    const user = await this.users.update(userId, body);
    if (!user) throw new NotFoundException('Account not found');
    return user;
  }

  /** Change password card. Signs out every refresh token the account has. */
  @Put('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser('id') userId: number,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordBody,
  ) {
    await this.credentials.changePassword(
      userId,
      body.currentPassword,
      body.newPassword,
    );
  }
}
