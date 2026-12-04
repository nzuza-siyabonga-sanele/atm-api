import { Router } from 'express';
import { validateRegister } from '../validation';
import * as svc from '../services/accounts.service';

export const accountsRouter = Router();

accountsRouter.post('/customers', async (req, res, next) => {
  try {
    const { name, email, pin } = validateRegister(req.body);
    const out = await svc.register(name, email, pin);
    res.status(201).json(out);
  } catch (e) { next(e); }
});
