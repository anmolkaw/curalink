import { Router } from 'express';

import { getChatHistory, sendChatMessage, startChatSession } from '../controllers/chat.controller';

const chatRouter = Router();

chatRouter.post('/start', startChatSession);
chatRouter.post('/message', sendChatMessage);
chatRouter.get('/:sessionId/history', getChatHistory);

export { chatRouter };
