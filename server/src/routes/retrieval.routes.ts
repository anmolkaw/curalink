import { Router } from 'express';

import { debugRetrieval } from '../controllers/retrieval.controller';

const retrievalRouter = Router();

retrievalRouter.post('/debug', debugRetrieval);

export { retrievalRouter };
