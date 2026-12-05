import {
  type INestApplication,
  RequestMethod,
  StandardSchemaValidationPipe,
  VersioningType,
} from '@nestjs/common';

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
  if (corsOrigins.length > 0) {
    app.enableCors({ origin: corsOrigins, credentials: false });
  }
  app.enableShutdownHooks();
  return app;
}
