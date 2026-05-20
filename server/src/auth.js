import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const jwtSecret = process.env.JWT_SECRET ?? 'dev-secret-change-me';
const expiresIn = '8h';

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn });
}

export function verifyToken(token) {
  return jwt.verify(token, jwtSecret);
}

