import express from 'express';
import { protect } from '../middleware/auth.js';
import { uploadChatImage } from '../middleware/upload.js';
import {
  createOrGetRoom,
  getRooms,
  getRoomMessages,
  sendRoomImage,
  markRoomRead,
} from '../controllers/chatController.js';

const router = express.Router();

router.use(protect);

router.route('/rooms').post(createOrGetRoom).get(getRooms);
router.get('/rooms/:roomId/messages', getRoomMessages);
router.post('/rooms/:roomId/read', markRoomRead);
router.post('/rooms/:roomId/images', uploadChatImage, sendRoomImage);

export default router;
