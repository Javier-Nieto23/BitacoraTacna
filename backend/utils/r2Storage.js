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

export const buildReturnImageKey = (requestId, side, extension) => {
  const normalizedRequestId = Number(requestId);
  if (!Number.isInteger(normalizedRequestId) || normalizedRequestId <= 0) {
    throw new Error('El número de solicitud es inválido para guardar las evidencias.');
  }
  return `request-entrance-${normalizedRequestId}/${side}.${extension}`;
};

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

export const uploadReturnImages = async ({
  images,
  requestId,
}) => {
  if (!isR2Configured()) {
    throw new Error('El almacenamiento R2 no está configurado en el servidor.');
  }

  const uploadedImages = [];

  for (const [side, dataUrl] of Object.entries(images)) {
    const match = String(dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!match) {
      await Promise.all(uploadedImages.map((image) => deleteVehicleImage(image.key)));
      throw new Error(`La imagen ${side} no tiene un formato válido.`);
    }

    const extension = match[1] === 'image/jpeg' ? 'jpg' : match[1].split('/')[1];
    const key = buildReturnImageKey(requestId, side, extension);
    const buffer = Buffer.from(match[2], 'base64');

    if (buffer.length > 900 * 1024) {
      await Promise.all(uploadedImages.map((image) => deleteVehicleImage(image.key)));
      throw new Error(`La imagen ${side} excede el tamaño máximo procesado de 900 KB.`);
    }

    await getClient().send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: match[1],
      CacheControl: 'private, max-age=0, no-store',
    }));

    uploadedImages.push({
      side,
      key,
      url: PUBLIC_URL ? `${PUBLIC_URL}/${key}` : `${ENDPOINT}/${BUCKET}/${key}`,
    });
  }

  return uploadedImages;
};

export const deleteVehicleImages = async (images) => {
  await Promise.all((images || []).map((image) => deleteVehicleImage(image.key)));
};

export const deleteVehicleImage = async (key) => {
  if (!key) return;
  await getClient().send(new DeleteObjectCommand({
    Bucket: BUCKET,
    Key: key,
  }));
};

export const getVehicleImageKey = (imageUrl) => {
  const rawUrl = String(imageUrl || '').trim();
  const prefixes = [
    PUBLIC_URL ? `${PUBLIC_URL}/` : '',
    ENDPOINT && BUCKET ? `${ENDPOINT}/${BUCKET}/` : '',
  ].filter(Boolean);
  const prefix = prefixes.find((value) => rawUrl.startsWith(value));
  return prefix ? rawUrl.slice(prefix.length) : null;
};

export const resolveVehicleImageUrl = async (imageUrl) => {
  const rawUrl = String(imageUrl || '').trim();
  if (!rawUrl || !ENDPOINT || !BUCKET) return rawUrl;
  if (PUBLIC_URL && rawUrl.startsWith(`${PUBLIC_URL}/`)) return rawUrl;

  const key = getVehicleImageKey(rawUrl);
  if (!key) return rawUrl;
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({ Bucket: BUCKET, Key: key }),
    { expiresIn: 3600 }
  );
};
