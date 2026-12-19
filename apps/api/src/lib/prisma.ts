import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://postgres:change_me@localhost:5432/parikshahub';
const adapter = new PrismaPg({ connectionString });

export const prisma = new PrismaClient({ adapter });
