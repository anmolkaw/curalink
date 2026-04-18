import { Router } from 'express';

import { chatRouter } from './chat.routes';
import { healthRouter } from './health.routes';
import { retrievalRouter } from './retrieval.routes';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/chat', chatRouter);
apiRouter.use('/retrieval', retrievalRouter);

export { apiRouter };
