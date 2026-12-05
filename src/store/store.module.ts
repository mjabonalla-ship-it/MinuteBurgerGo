import { Module } from '@nestjs/common';
import { StoreSettingsRepository } from './store-settings.repository.js';
import { StoreController } from './store.controller.js';

@Module({
  controllers: [StoreController],
  providers: [StoreSettingsRepository],
  exports: [StoreSettingsRepository],
})
export class StoreModule {}
