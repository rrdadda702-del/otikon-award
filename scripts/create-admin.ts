import 'dotenv/config';
import { prisma } from '../lib/prisma';
import { hashPassword } from '../lib/admin/auth';
import { createAdminUserSchema } from '../lib/admin/validation';

function parseArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  if (match) return match.slice(prefix.length);
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return undefined;
}

async function main() {
  const email = parseArg('email') || process.env.ADMIN_BOOTSTRAP_EMAIL;
  const username = parseArg('username') || process.env.ADMIN_BOOTSTRAP_USERNAME;
  const password = parseArg('password') || process.env.ADMIN_BOOTSTRAP_PASSWORD;
  const roleInput = (parseArg('role') || 'SUPER_ADMIN').toUpperCase();
  const displayName = parseArg('displayName') || undefined;

  if (!email || !username || !password) {
    console.error(
      'Usage: npx tsx scripts/create-admin.ts --email="admin@example.com" --username="admin" --password="StrongPassword123" --role="SUPER_ADMIN"'
    );
    process.exit(1);
  }

  const parsed = createAdminUserSchema.safeParse({
    email,
    username,
    password,
    role: roleInput === 'ADMIN' ? 'ADMIN' : 'SUPER_ADMIN',
    displayName,
  });

  if (!parsed.success) {
    console.error('Validation failed:', parsed.error.flatten().fieldErrors);
    process.exit(1);
  }

  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: parsed.data.email, mode: 'insensitive' } },
        { username: { equals: parsed.data.username, mode: 'insensitive' } },
      ],
    },
  });

  if (existing) {
    console.error(`User already exists with email or username (${existing.username}).`);
    process.exit(1);
  }

  const passwordHash = await hashPassword(parsed.data.password);

  const created = await prisma.user.create({
    data: {
      email: parsed.data.email.toLowerCase(),
      username: parsed.data.username,
      passwordHash,
      role: parsed.data.role,
      emailVerifiedAt: new Date(),
      termsAcceptedAt: new Date(),
      profile: {
        create: {
          displayName: parsed.data.displayName || parsed.data.username,
        },
      },
    },
    select: { id: true, email: true, username: true, role: true, createdAt: true },
  });

  console.log('Administrator created successfully:', created);
}

main()
  .catch((error) => {
    console.error('Failed to create administrator:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
