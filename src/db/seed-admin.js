// Seed initial admin user for Maali operators
// Run this once to create the first admin account

import bcrypt from 'bcrypt';
import { query } from './connection.js';
import { v4 as uuidv4 } from 'uuid';

async function seedAdmin() {
  try {
    const adminUsername = process.env.ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123'; // CHANGE IN PRODUCTION!
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@maalipay.example';

    // Hash password
    const passwordHash = await bcrypt.hash(adminPassword, 10);

    const adminId = `admin_${uuidv4()}`;

    // Check if admin already exists
    const existing = await query(
      'SELECT id FROM admin_users WHERE username = $1',
      [adminUsername]
    );

    if (existing.rows.length > 0) {
      console.log('Admin user already exists');
      return;
    }

    // Create admin user
    await query(
      `INSERT INTO admin_users (id, username, password_hash, email, role, status, created_at)
       VALUES ($1, $2, $3, $4, 'admin', 'active', NOW())
       ON CONFLICT (username) DO NOTHING`,
      [adminId, adminUsername, passwordHash, adminEmail]
    );

    console.log('✅ Admin user created successfully!');
    console.log(`   Username: ${adminUsername}`);
    console.log(`   Password: ${adminPassword}`);
    console.log(`   ⚠️  IMPORTANT: Change the default password in production!`);
    
    return {
      id: adminId,
      username: adminUsername,
      email: adminEmail
    };
  } catch (error) {
    console.error('Error seeding admin:', error);
    throw error;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedAdmin()
    .then(() => process.exit(0))
    .catch(error => {
      console.error(error);
      process.exit(1);
    });
}

export { seedAdmin };

