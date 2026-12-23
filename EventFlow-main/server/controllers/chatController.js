import ChatRoom from '../models/ChatRoom.js';
import ChatMessage from '../models/ChatMessage.js';

// POST /api/chat/rooms — create or get existing room between two users
export const createOrGetRoom = async (req, res) => {
  try {
    const { participantId } = req.body;
    if (!participantId) {
      return res.status(400).json({ success: false, message: 'participantId is required' });
    }

    const myId = req.user._id;
    // Find existing room with exactly these two participants
    let room = await ChatRoom.findOne({
      participants: { $all: [myId, participantId], $size: 2 },
    }).populate('participants', 'name avatar email role');

    if (!room) {
      room = await ChatRoom.create({ participants: [myId, participantId] });
      room = await room.populate('participants', 'name avatar email role');
    }

    return res.status(200).json({ success: true, message: 'Chat room ready', data: room });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/chat/rooms — list all rooms for logged-in user (with last message)
export const getRooms = async (req, res) => {
  try {
    const rooms = await ChatRoom.find({ participants: req.user._id })
      .populate('participants', 'name avatar email role')
      .sort({ updatedAt: -1 });

    // Attach last message and unreadCount to each room
    const roomsWithLastMsg = await Promise.all(
      rooms.map(async (room) => {
        const [lastMessage, unreadCount] = await Promise.all([
          ChatMessage.findOne({ room: room._id })
            .sort({ createdAt: -1 })
            .populate('sender', 'name avatar'),
          ChatMessage.countDocuments({
            room: room._id,
            sender: { $ne: req.user._id },
            readBy: { $ne: req.user._id },
          }),
        ]);
        return { ...room.toObject(), lastMessage, unreadCount };
      })
    );

    return res.json({ success: true, message: 'Rooms retrieved', data: roomsWithLastMsg });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/chat/rooms/:roomId/messages — paginated messages (50 per page)
export const getRoomMessages = async (req, res) => {
  try {
    const { roomId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = 50;
    const skip = (page - 1) * limit;

    // Verify user is participant
    const room = await ChatRoom.findOne({ _id: roomId, participants: req.user._id });
    if (!room) return res.status(404).json({ success: false, message: 'Room not found' });

    // Mark incoming messages in this room as read for the current user
    await ChatMessage.updateMany(
      { room: roomId, sender: { $ne: req.user._id }, readBy: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );

    const total = await ChatMessage.countDocuments({ room: roomId });
    const messages = await ChatMessage.find({ room: roomId })
      .populate('sender', 'name avatar email')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit);

    return res.json({
      success: true,
      message: 'Messages retrieved',
      data: messages,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/chat/rooms/:roomId/images — upload image, save ChatMessage, broadcast via Socket.io
export const sendRoomImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file provided' });
    }

    const { roomId } = req.params;
    const room = await ChatRoom.findOne({ _id: roomId, participants: req.user._id });
    if (!room) {
      return res.status(404).json({ success: false, message: 'Chat room not found or access denied' });
    }

    const imageUrl = `/uploads/${req.file.filename}`;
    const text = req.body.text ? String(req.body.text).trim() : '';

    const message = await ChatMessage.create({
      room: room._id,
      sender: req.user._id,
      text,
      imageUrl,
      readBy: [req.user._id],
    });
    const populated = await message.populate('sender', 'name avatar email');

    room.updatedAt = new Date();
    await room.save();

    const io = req.app.get('io');
    if (io) {
      io.to(roomId).emit('receive_message', populated);
      const otherParticipants = (room.participants || []).filter(
        (p) => String(p) !== String(req.user._id)
      );
      for (const participantId of otherParticipants) {
        io.to(`user:${participantId}`).emit('new_message_notification', {
          roomId: String(room._id),
          messageId: String(populated._id),
          sender: populated.sender,
          text: populated.text,
          imageUrl: populated.imageUrl,
          createdAt: populated.createdAt,
        });
      }
    }

    return res.status(201).json({
      success: true,
      message: 'Image sent',
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/chat/rooms/:roomId/read — mark all messages in a room as read by req.user
export const markRoomRead = async (req, res) => {
  try {
    const { roomId } = req.params;
    const room = await ChatRoom.findOne({ _id: roomId, participants: req.user._id });
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }
    const result = await ChatMessage.updateMany(
      { room: roomId, sender: { $ne: req.user._id }, readBy: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );
    return res.json({
      success: true,
      message: 'Messages marked as read',
      data: { modifiedCount: result.modifiedCount },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
