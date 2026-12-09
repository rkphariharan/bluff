import 'dotenv/config';
import express from 'express';
import { bluffRouter } from '../bluff/server/routes/bluffRoutes.ts';
import { connectMongo } from '../bluff/server/services/mongoService.ts';

const app = express();
app.use(express.json({ limit: '8mb' }));

let mongoConnected = false;

async function ensureMongo() {
  if (!mongoConnected) {
    await connectMongo();
    mongoConnected = true;
  }
}

app.use('/api', async (req, res, next) => {
  try {
    await ensureMongo();
  } catch (err) {
    console.error('MongoDB connection error:', err);
  }
  next();
});

app.use('/api', bluffRouter);

export default app;
