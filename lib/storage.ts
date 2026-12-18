import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import fs from 'node:fs/promises';
import path from 'node:path';
import { logInfo } from './logger';

function getS3Client(): S3Client | null {
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return new S3Client({
    region: process.env.S3_REGION || 'us-east-1',
    endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export async function storeObject(
  key: string,
  body: Buffer | string,
  contentType = 'application/octet-stream'
): Promise<{ driver: 's3' | 'local'; location: string }> {
  const s3 = getS3Client();
  const bucket = process.env.S3_BUCKET;
  if (s3 && bucket) {
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: typeof body === 'string' ? Buffer.from(body, 'utf8') : body,
        ContentType: contentType,
      })
    );
    logInfo('storage.put.s3', { bucket, key });
    return { driver: 's3', location: `s3://${bucket}/${key}` };
  }

  const safeKey = key.replace(/^\/+/, '').replace(/\.\./g, '');
  const localPath = path.join(process.cwd(), 'storage', safeKey);
  await fs.mkdir(path.dirname(localPath), { recursive: true });
  await fs.writeFile(localPath, body);
  logInfo('storage.put.local', { key: safeKey });
  return { driver: 'local', location: localPath };
}

export async function readStoredObject(key: string): Promise<Buffer | null> {
  const s3 = getS3Client();
  const bucket = process.env.S3_BUCKET;
  if (s3 && bucket) {
    try {
      const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!res.Body) return null;
      const bytes = await res.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch {
      return null;
    }
  }
  const safeKey = key.replace(/^\/+/, '').replace(/\.\./g, '');
  const localPath = path.join(process.cwd(), 'storage', safeKey);
  try {
    return await fs.readFile(localPath);
  } catch {
    return null;
  }
}
