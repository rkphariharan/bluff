import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { bluffRouter } from './bluff/server/routes/bluffRoutes.ts';
import { connectMongo, isDatabaseConnected } from './bluff/server/services/mongoService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);

  // Initialize MongoDB connection
  try {
    await connectMongo();
    console.log('📦 MongoDB Atlas connected and ready');
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err instanceof Error ? err.message : err);
    console.log('⚠️  Server starting without database - auth will not work');
  }

  app.use(express.json({ limit: '8mb' }));
  
  // Database status endpoint
  app.get('/api/db/status', async (_req, res) => {
    const connected = await isDatabaseConnected();
    res.json({ connected, database: 'MongoDB Atlas' });
  });

  app.use('/api', bluffRouter);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`🚀 BLUFF server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start BLUFF server:', err);
  process.exit(1);
});
