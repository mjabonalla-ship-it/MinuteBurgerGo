import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { email, fullName } from '../auth/auth.schemas.js';
import { RolePolicy } from '../auth/role.policy.js';
import { idParam, password, phone } from '../common/schemas.js';
import { UsersRepository } from './users.repository.js';

const employeeCode = z.string().trim().min(1).max(20);
const shiftLabel = z.string().trim().min(1).max(60);

const createStaffSchema = z.strictObject({
  fullName,
  email,
  phone: phone.optional(),
  password,
  employeeCode,
  shiftLabel: shiftLabel.optional(),
});
type CreateStaffBody = z.infer<typeof createStaffSchema>;

const updateStaffSchema = z
  .strictObject({
    fullName,
    phone: phone.nullable(),
    employeeCode,
    shiftLabel: shiftLabel.nullable(),
    isActive: z.boolean(),
  })
  .partial();
type UpdateStaffBody = z.infer<typeof updateStaffSchema>;

/** Employee accounts, managed by admins. Deactivating one signs it out at once. */
@Can(RolePolicy, 'administer')
@Controller('staff')
export class StaffController {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  @Get()
  list() {
    return this.users.listByRoles(['employee']);
  }

  @Post()
  async create(@Body({ schema: createStaffSchema }) body: CreateStaffBody) {
    const { password: plain, ...rest } = body;
    return this.users.create({
      ...rest,
      role: 'employee',
      passwordHash: await this.passwordHasher.hash(plain),
    });
  }

  @Patch(':id')
  async update(
    @Param('id', { schema: idParam }) id: number,
    @Body({ schema: updateStaffSchema }) body: UpdateStaffBody,
  ) {
    const user = await this.users.update(id, body, ['employee']);
    if (!user) throw new NotFoundException('Employee not found');
    return user;
  }
}
