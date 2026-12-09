import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const readEnvValue = (name) => String(process.env[name] || '')
  .split(/\r?\n/, 1)[0]
  .trim();

const BUCKET = readEnvValue('R2_BUCKET').split(/[\s=]/)[0];
const RAW_ENDPOINT = readEnvValue('R2_ENDPOINT').replace(/\/+$/, '');
const ENDPOINT = BUCKET && RAW_ENDPOINT.endsWith(`/${BUCKET}`)
  ? RAW_ENDPOINT.slice(0, -(`/${BUCKET}`).length)
  : RAW_ENDPOINT;
const PUBLIC_URL = String(process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');

const getClient = () => {
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || process.env.R2_KEY_ID || '')
    .split(/\r?\n/, 1)[0]
    .trim();
  const secretAccessKey = readEnvValue('R2_SECRET_ACCESS_KEY');

  if (!ENDPOINT || !BUCKET || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'Faltan variables R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID o R2_SECRET_ACCESS_KEY.'
    );
  }

  return new S3Client({
    region: 'auto',
    endpoint: ENDPOINT,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });
};

export const isR2Configured = () => Boolean(
  ENDPOINT
  && BUCKET
  && String(process.env.R2_ACCESS_KEY_ID || process.env.R2_KEY_ID || '').split(/\r?\n/, 1)[0].trim()
  && readEnvValue('R2_SECRET_ACCESS_KEY')
);

const normalizePathPart = (value, fallback) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9_-]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 80) || fallback;

export const uploadVehicleImage = async ({
  buffer,
  contentType,
  extension,
  licensePlate,
  brand,
}) => {
  const plateFolder = normalizePathPart(licensePlate, 'sin-placa');
  const brandFolder = normalizePathPart(brand, 'sin-marca');
  const key = `Carros/${plateFolder}-${brandFolder}/${Date.now()}-${plateFolder}.${extension}`;
  const client = getClient();

  await client.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: buffer,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  }));

  return {
    key,
    url: PUBLIC_URL
      ? `${PUBLIC_URL}/${key}`
      : `${ENDPOINT}/${BUCKET}/${key}`,
  };
};

export const deleteVehicleImage = async (key) => {
  if (!key) return;
  await getClient().send(new DeleteObjectCommand({
    Bucket: BUCKET,
    Key: key,
  }));
};

export const resolveVehicleImageUrl = async (imageUrl) => {
  const rawUrl = String(imageUrl || '').trim();
  if (!rawUrl || !ENDPOINT || !BUCKET) return rawUrl;
  if (PUBLIC_URL && rawUrl.startsWith(`${PUBLIC_URL}/`)) return rawUrl;

  const storagePrefix = `${ENDPOINT}/${BUCKET}/`;
  if (!rawUrl.startsWith(storagePrefix)) return rawUrl;

  const key = rawUrl.slice(storagePrefix.length);
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({ Bucket: BUCKET, Key: key }),
    { expiresIn: 3600 }
  );
};
