import cors from 'cors';
import express from 'express';
import transcriptionRoutes from './routes/transcriptionRoutes.js';
import { env } from './config/env.js';
import { errorMiddleware } from './middlewares/errorMiddleware.js';

const app = express();

app.use(
    cors({
        origin: env.clientUrl,
    }),
);

app.use(express.json());

app.use('/health', (req, res) => {
    res.status(200).json({
        ok: true,
        message: 'Audio Intelligence API is running',
    });
});

app.use('/transcriptions', transcriptionRoutes);

app.use(errorMiddleware);

export default app;
