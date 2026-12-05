import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDrizzleToken } from '@nestjs/drizzle';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  const execute = vi.fn();
  let appController: AppController;

  beforeEach(async () => {
    execute.mockReset();
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: getDrizzleToken(), useValue: { execute } },
      ],
    }).compile();
    appController = app.get(AppController);
  });

  it('reports ok when the database answers', async () => {
    execute.mockResolvedValue([]);
    await expect(appController.health()).resolves.toEqual({ status: 'ok' });
  });

  it('answers 503 when the database is down', async () => {
    execute.mockRejectedValue(new Error('ECONNREFUSED'));
    await expect(appController.health()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
