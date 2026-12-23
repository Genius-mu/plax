import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  throw new Error('JWT_SECRET is missing. Run "npm run setup" from the project root to create server/.env.');
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  jwtSecret,
  demoMode: process.env.DEMO_MODE === 'true',
  corsOrigin: process.env.CORS_ORIGIN,
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  uploadsDir: path.join(process.env.DATA_DIR || serverRoot, 'uploads'),
  webDir: path.resolve(serverRoot, '..', 'dist'),
};
