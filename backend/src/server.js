import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/db.js';
import { getSupabaseConfig } from './services/supabaseJwt.js';

const port = Number(process.env.PORT) || 5000;
const { url, issuer } = getSupabaseConfig();
console.log(`Supabase Auth verification configured for ${url} (issuer: ${issuer})`);

await connectDatabase();
const server = app.listen(port, () => console.log(`SajhaSupply API listening on port ${port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => {
    const mongoose = await import('mongoose');
    await mongoose.default.disconnect();
    process.exit(0);
  }));
}
