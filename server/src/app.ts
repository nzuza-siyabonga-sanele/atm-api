import express from 'express';
import cors from 'cors';
import { accountsRouter } from './routes/accounts.routes';
import { errorHandler } from './middleware/error.middleware';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use(accountsRouter);
app.use(errorHandler);

app.listen(3000, () => console.log('API on http://localhost:3000'));

