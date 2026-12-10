import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import propertyRoutes from './routes/properties.js';
import appointmentRoutes from './routes/appointments.js';
import aiRoutes from './routes/ai.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet());
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map(origin => origin.trim()).filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS.'));
  }
}));
app.use(express.json({ limit: '1mb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }), authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/ai', aiRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'nestara-api' }));
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid record ID.' });
  if (err.code === 11000) return res.status(409).json({ message: 'That email is already registered.' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'Each image must be smaller than 8 MB.' });
  if (err instanceof SyntaxError && err.status === 400) return res.status(400).json({ message: 'Invalid JSON request.' });
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});
const port = Number(process.env.PORT || 4000);
try { await mongoose.connect(process.env.MONGODB_URI); app.listen(port, () => console.log(`Nestara API listening on ${port}`)); }
catch (err) { console.error('Could not connect to MongoDB:', err.message); process.exit(1); }
