import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './connection.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function migrate() {
  const client = await pool.connect();
  try {
    logger.info('Starting database migration...');

    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    // Execute entire schema in one transaction
    await client.query('BEGIN');
    
    try {
      // Remove comments and execute
      const cleanedSchema = schema
        .split('\n')
        .filter(line => !line.trim().startsWith('--'))
        .join('\n');

      await client.query(cleanedSchema);
      await client.query('COMMIT');
      
      logger.info('Database migration completed successfully');
    } catch (err) {
      await client.query('ROLLBACK');
      
      // If tables already exist, that's ok for re-running migrations
      if (err.message.includes('already exists')) {
        logger.info('Tables already exist, migration skipped');
      } else {
        logger.error('Migration error:', err.message);
        throw err;
      }
    }

    process.exit(0);
  } catch (error) {
    logger.error('Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

migrate();

