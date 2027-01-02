import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { PlanService } from '#plan/plan.service';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';

async function bootstrap() {
  const fastify = setupApp(
    await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter(),
    ),
  );

  const port = process.env.PORT;

  if (!port) {
    throw new Error('Missing PORT number in env');
  }

  // This machine only, unless told otherwise: the image listens to its network
  await fastify.listen(port, process.env.HOST || 'localhost');
  console.log(`Server is Running: ${await fastify.getUrl()}`);

  // The first load takes about 25 s, so it starts before anyone asks. A failed
  // one is tried again on the next request
  fastify
    .get(PlanService)
    .getPlans()
    .catch((error) => console.error('First load of the plans failed', error));
}

bootstrap();
