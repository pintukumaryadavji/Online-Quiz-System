import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import routes from './routes/index.js';
import { errorHandler } from './middleware/index.js';

const { PORT = 5000, MONGO_URI, JWT_SECRET } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET in server/.env');

const app = express();
app.use(express.json());
app.use('/api', routes);
app.use(errorHandler);

await mongoose.connect(MONGO_URI);
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
