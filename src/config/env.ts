import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

export const ENV = (process.env.ENV?.trim() || 'dev').toLowerCase();
export const envFile = path.resolve(process.cwd(), 'env', `${ENV}.env`);

if (!fs.existsSync(envFile)) {
  throw new Error(`Environment file not found: ${envFile} (ENV="${ENV}")`);
}

dotenv.config({ path: envFile });
process.env.ENV = ENV;
