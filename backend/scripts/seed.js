const dotenv = require('dotenv');
dotenv.config();

const { connectDB, disconnectDB } = require('../src/config/db');
const { seedDatabase } = require('../src/utils/seedData');

const reset = process.argv.includes('--reset');

const run = async () => {
  try {
    await connectDB();
    console.log('[SEED] Connected to MongoDB.');

    const result = await seedDatabase({ reset });
    if (result.skipped) {
      console.log(`[SEED] Skipped: ${result.message}`);
    } else {
      console.log('[SEED] Sample data created successfully:', result.counts);
    }
  } catch (err) {
    console.error('[SEED] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
    console.log('[SEED] Disconnected from MongoDB.');
  }
};

run();
