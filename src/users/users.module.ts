import { Module } from '@nestjs/common';
import { StaffController } from './staff.controller.js';
import { UsersRepository } from './users.repository.js';

@Module({
  controllers: [StaffController],
  providers: [UsersRepository],
  exports: [UsersRepository],
})
export class UsersModule {}
