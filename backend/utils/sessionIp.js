import { createHash, timingSafeEqual } from 'node:crypto';

const normalizeClientIp = (value) => {
  const ip = String(value || '').split(',')[0].trim();
  return ip
    .replace(/^\[|\]$/g, '')
    .replace(/^::ffff:/i, '');
};

const fingerprintIp = (ip) => createHash('sha256')
  .update(normalizeClientIp(ip))
  .digest('hex');

export const createSessionIpFingerprint = (req) => fingerprintIp(req.ip);

export const sessionIpMatches = (req, expectedFingerprint) => {
  if (!expectedFingerprint) return false;

  const actual = fingerprintIp(req.ip);
  const expectedBuffer = Buffer.from(String(expectedFingerprint));
  const actualBuffer = Buffer.from(actual);

  return expectedBuffer.length === actualBuffer.length
    && timingSafeEqual(expectedBuffer, actualBuffer);
};
