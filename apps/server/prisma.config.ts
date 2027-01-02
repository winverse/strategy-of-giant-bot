import {
  defineConfig,
  postgres18,
  postgresDriver,
  prisma7Schema,
} from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

// Prisma 8 reads the Prisma 7 schema as it is and writes the contract (committed)
// that src/database/prisma.service.ts loads. Run `bun run prisma:generate` after
// a schema change. process.env.DATABASE_URL is unset for commands without a
// database, such as that one.
export default definePrismaConfig({
  orm: defineConfig({
    contract: prisma7Schema('prisma/schema.prisma', {
      requiredCapabilities: [...postgres18, ...postgresDriver],
    }),
    output: 'src/database/contract',
    db: { connection: process.env.DATABASE_URL },
  }),
});
