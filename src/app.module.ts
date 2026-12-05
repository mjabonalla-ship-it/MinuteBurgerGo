import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthenticationModule, type Duration } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CartModule } from './cart/cart.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { databaseEnvSchema, validateEnv, type Env } from './config/env.js';
import { createDatabase } from './database/database.js';
import { OrdersModule } from './orders/orders.module.js';
import { StoreModule } from './store/store.module.js';
import { UploadsModule } from './uploads/uploads.module.js';
import { UsersModule } from './users/users.module.js';

type Config = ConfigService<Env, true>;

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (config: Config) => ({
        db: await createDatabase({
          env: databaseEnvSchema.parse(process.env),
          migrate: config.get('MIGRATE_ON_START', { infer: true }),
        }),
      }),
    }),
    // 120 requests a minute per IP across the API; sign-in and sign-up are stricter.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    // Authentication before authorization: its guard sets the user that policies read.
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: Config) => ({
        accessToken: {
          key: config.get('JWT_ACCESS_TOKEN_SECRET', { infer: true }),
          ttl: config.get('ACCESS_TOKEN_EXPIRES_IN', {
            infer: true,
          }) as Duration,
          issuer: 'minute-burger-go',
        },
        refreshToken: {
          ttl: config.get('REFRESH_TOKEN_EXPIRES_IN', {
            infer: true,
          }) as Duration,
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    UsersModule,
    AuthModule,
    StoreModule,
    CatalogModule,
    CartModule,
    OrdersModule,
    UploadsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // useExisting, so tests can replace the guard with .overrideProvider(ThrottlerGuard).
    ThrottlerGuard,
    { provide: APP_GUARD, useExisting: ThrottlerGuard },
  ],
})
export class AppModule {}
