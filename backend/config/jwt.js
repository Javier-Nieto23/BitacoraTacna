import jwt from 'jsonwebtoken';

export const generateToken = (user) => {
  const payload = typeof user === 'object' ? user : { id: user };

  return jwt.sign(
    payload,
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
};

export const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return null;
  }
};
