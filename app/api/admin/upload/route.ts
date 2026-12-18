import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta, recordAuditLog } from '@/lib/admin/audit';

export const runtime = 'nodejs';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export async function POST(request: NextRequest) {
  const guard = await requireAdminApi('anime:write');
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: 'Unsupported file type. Upload JPEG, PNG, WEBP, or GIF images only.' },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Image size must be between 1 byte and 5 MB.' },
        { status: 400 }
      );
    }

    const uploadDir = path.resolve(process.cwd(), 'public', 'uploads', 'admin');
    await fs.mkdir(uploadDir, { recursive: true });

    const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const fullPath = path.join(uploadDir, filename);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(fullPath, buffer);

    const url = `/uploads/admin/${filename}`;
    const { ipAddress, userAgent } = extractRequestMeta(request);
    await recordAuditLog({
      adminId: guard.auth.user.id,
      action: 'MEDIA_UPLOAD',
      entityType: 'MEDIA',
      entityId: filename,
      summary: `Uploaded admin image ${url} (${file.size} bytes).`,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ url, filename, size: file.size });
  } catch (error) {
    console.error('Admin image upload error:', error);
    return NextResponse.json({ error: 'Failed to store uploaded image.' }, { status: 500 });
  }
}
