import jwt from 'jsonwebtoken';

const getJwtSecret = () => {
  const secret = String(process.env.JWT_SECRET || '').trim();
  if (!secret) {
    throw new Error('JWT_SECRET no está configurado en el backend');
  }
  return secret;
};

export const generateToken = (user) => {
  const payload = typeof user === 'object' ? user : { id: user };

  return jwt.sign(
    payload,
    getJwtSecret(),
    { expiresIn: '24h' }
  );
};

export const verifyToken = (token) => {
  try {
    return jwt.verify(token, getJwtSecret());
  } catch (error) {
    return null;
  }
};
