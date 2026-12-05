import { resolve } from 'node:path';
import {
  type INestApplication,
  RequestMethod,
  StandardSchemaValidationPipe,
  VersioningType,
} from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

/** Photos: <project>/public/images (or IMAGES_DIR), served at /images/<file>. */
export function imagesFolder(): string {
  return (
    process.env.IMAGES_DIR ??
    resolve(import.meta.dirname, '..', 'public', 'images')
  );
}

/**
 * Everything main.ts sets on the app, in one place, so e2e tests run the
 * same routes and validation as production. Routes live under /api/v1.
 */
export function configureApp(
  app: INestApplication,
  corsOrigins: string[] = [],
) {
  app.setGlobalPrefix('api', {
    exclude: [{ path: 'health', method: RequestMethod.GET }],
  });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  (app as NestExpressApplication).useStaticAssets(imagesFolder(), {
    prefix: '/images/',
    maxAge: '7d',
    index: false,
  });
  if (corsOrigins.length > 0) {
    app.enableCors({ origin: corsOrigins, credentials: false });
  }
  app.enableShutdownHooks();
  return app;
}
