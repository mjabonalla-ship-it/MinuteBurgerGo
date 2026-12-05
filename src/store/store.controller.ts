import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolePolicy } from '../auth/role.policy.js';
import {
  StoreSettingsRepository,
  updateStoreSchema,
  type UpdateStoreBody,
} from './store-settings.repository.js';

@Controller('store')
export class StoreController {
  constructor(private readonly settings: StoreSettingsRepository) {}

  /** Pickup address, prep time and fee for Checkout, Confirmation and Tracking. */
  @Public()
  @Get()
  get() {
    return this.settings.get();
  }

  @Can(RolePolicy, 'administer')
  @Patch()
  update(@Body({ schema: updateStoreSchema }) body: UpdateStoreBody) {
    return this.settings.update(body);
  }
}
