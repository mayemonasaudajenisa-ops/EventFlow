import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
const toImageUrl = (url) => (url && url.startsWith('/uploads/') ? `${API_ORIGIN}${url}` : url);

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

const EMOJI_CATEGORIES = {
  Smileys: ['😀', '😂', '😍', '🥰', '😎', '😊', '😭', '😅', '🤩', '🥳', '😇', '🤗'],
  Celebration: ['🎉', '🎂', '💍', '💐', '🥂', '🎈', '🎊', '✨', '🔥', '❤️', '📸', '🎶'],
  Gestures: ['👍', '👏', '🙏', '🤝', '💯', '👌', '✌️', '🫶', '💪', '🙌', '👋', '💖'],
};

// Returns true if text contains only 1-3 emojis (and optional whitespace)
const isOnlySmallEmojiCount = (text) => {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  const withoutSpaces = trimmed.replace(/\s+/g, '');
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segments = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(withoutSpaces)].map((s) => s.segment);
    if (segments.length < 1 || segments.length > 3) return false;
    return segments.every((seg) => /\p{Extended_Pictographic}/u.test(seg));
  }
  return /^(\p{Extended_Pictographic}){1,3}$/u.test(withoutSpaces);
};

function EmojiPicker({ onSelect, onClose }) {
  const [category, setCategory] = useState('Smileys');
  return (
    <div className="absolute bottom-14 left-2 z-40 w-72 bg-base-100 border border-base-300 rounded-xl shadow-xl p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex gap-1">
          {Object.keys(EMOJI_CATEGORIES).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn btn-xs ${category === cat ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-ghost btn-xs" onClick={onClose}>✕</button>
      </div>
      <div className="grid grid-cols-6 gap-1">
        {EMOJI_CATEGORIES[category].map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="btn btn-ghost btn-sm text-xl p-0 hover:bg-base-200"
            onClick={() => onSelect(emoji)}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Chat() {
  const { user } = useAuth();
  const { socket, unreadByRoom, setActiveRoomId, markRoomRead } = useChat();
  const [searchParams] = useSearchParams();
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMsg, setNewMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showNewChat, setShowNewChat] = useState(false);
  const [searching, setSearching] = useState(false);

  // Emoji & Image states
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [viewerImage, setViewerImage] = useState('');

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const activeRoomRef = useRef(null);
  const seenNotificationIdsRef = useRef(new Set());

  useEffect(() => {
    activeRoomRef.current = activeRoom;
  }, [activeRoom]);

  // Close full-size image viewer on Esc
  useEffect(() => {
    if (!viewerImage) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setViewerImage('');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewerImage]);

  // Clear activeRoomId on unmount
  useEffect(() => {
    return () => setActiveRoomId(null);
  }, [setActiveRoomId]);

  // Listen on shared app-level socket for messages & typing in the active room
  useEffect(() => {
    if (!socket) return;
    const handleReceive = (msg) => {
      const msgRoomId = msg?.room?._id || msg?.room;
      const currentRoomId = activeRoomRef.current?._id;
      if (!currentRoomId || String(msgRoomId) !== String(currentRoomId)) {
        return;
      }
      setMessages((prev) => {
        if (msg?._id && prev.some((m) => m._id === msg._id)) {
          return prev;
        }
        return [...prev, msg];
      });
    };
    const handleTypingEvent = ({ userId, isTyping }) => {
      setTypingUsers((prev) => ({ ...prev, [userId]: isTyping }));
    };

    socket.on('receive_message', handleReceive);
    socket.on('user_typing', handleTypingEvent);
    return () => {
      socket.off('receive_message', handleReceive);
      socket.off('user_typing', handleTypingEvent);
    };
  }, [socket]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Fetch rooms
  useEffect(() => {
    const fetchRooms = async () => {
      try {
        setLoading(true);
        const res = await api.get('/chat/rooms');
        setRooms(res.data.data || []);
      } catch (err) {
        console.error('Failed to load rooms:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchRooms();
  }, []);

  // Open room
  const openRoom = useCallback(async (room) => {
    setActiveRoom(room);
    setActiveRoomId(room._id);
    setMessages([]);
    setShowEmojiPicker(false);
    setUploadError('');
    if (socket) socket.emit('join_room', room._id);
    markRoomRead(room._id);
    try {
      const res = await api.get(`/chat/rooms/${room._id}/messages`);
      setMessages(res.data.data || []);
      setRooms((prev) =>
        prev.map((r) => (r._id === room._id ? { ...r, unreadCount: 0 } : r))
      );
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, [socket, setActiveRoomId, markRoomRead]);

  // Auto-open room if navigated from a toast (?room=<id>)
  useEffect(() => {
    const targetRoomId = searchParams.get('room');
    if (!targetRoomId || rooms.length === 0) return;
    if (activeRoom?._id === targetRoomId) return;
    const match = rooms.find((r) => r._id === targetRoomId);
    if (match) {
      openRoom(match);
    }
  }, [searchParams, rooms, activeRoom?._id, openRoom]);

  // Insert emoji at caret position
  const handleSelectEmoji = (emoji) => {
    const input = inputRef.current;
    if (!input) {
      setNewMsg((prev) => prev + emoji);
      return;
    }
    const start = input.selectionStart ?? newMsg.length;
    const end = input.selectionEnd ?? newMsg.length;
    const updated = newMsg.slice(0, start) + emoji + newMsg.slice(end);
    setNewMsg(updated);
    requestAnimationFrame(() => {
      input.focus();
      const pos = start + emoji.length;
      input.setSelectionRange(pos, pos);
    });
  };

  // Handle image file selection
  const handleImageSelect = (e) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError('Invalid file type. Only JPG, PNG, and WebP images are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setUploadError('Image is too large. Maximum size is 5MB.');
      e.target.value = '';
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImageAttachment = () => {
    setImageFile(null);
    setImagePreview('');
    setUploadError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Send message (image via REST + Socket.io broadcast, or plain text via Socket.io)
  const sendMessage = async (e) => {
    e.preventDefault();
    if (!activeRoom) return;
    if (!imageFile && !newMsg.trim()) return;

    setUploadError('');
    setShowEmojiPicker(false);

    if (imageFile) {
      setSending(true);
      try {
        const fd = new FormData();
        fd.append('image', imageFile);
        if (newMsg.trim()) fd.append('text', newMsg.trim());

        const res = await api.post(`/chat/rooms/${activeRoom._id}/images`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const created = res.data?.data;
        if (created) {
          setMessages((prev) => (prev.some((m) => m._id === created._id) ? prev : [...prev, created]));
          setRooms((prev) =>
            prev.map((r) =>
              r._id === activeRoom._id
                ? { ...r, lastMessage: { text: created.text || '📷 Image', createdAt: created.createdAt } }
                : r
            )
          );
        }
        setNewMsg('');
        clearImageAttachment();
      } catch (err) {
        setUploadError(err.response?.data?.message || 'Failed to upload image');
      } finally {
        setSending(false);
      }
      return;
    }

    if (!socket) return;
    setSending(true);
    socket.emit('send_message', {
      roomId: activeRoom._id,
      senderId: user._id,
      text: newMsg.trim(),
      imageUrl: null,
    });
    setRooms((prev) =>
      prev.map((r) =>
        r._id === activeRoom._id ? { ...r, lastMessage: { text: newMsg.trim(), createdAt: new Date() } } : r
      )
    );
    setNewMsg('');
    setSending(false);
  };

  // Typing handler
  const handleTyping = (val) => {
    setNewMsg(val);
    if (!socket || !activeRoom) return;
    socket.emit('typing', { roomId: activeRoom._id, userId: user._id, isTyping: true });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing', { roomId: activeRoom._id, userId: user._id, isTyping: false });
    }, 1500);
  };

  // Search users to start new chat
  const searchUsers = useCallback(async (q) => {
    if (!q.trim()) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const res = await api.get(`/users/search?q=${encodeURIComponent(q)}`);
      setSearchResults(res.data.data || []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => searchUsers(searchQuery), 400);
    return () => clearTimeout(timer);
  }, [searchQuery, searchUsers]);

  const startChat = async (targetUserId) => {
    try {
      const res = await api.post('/chat/rooms', { participantId: targetUserId });
      const room = res.data.data;
      setRooms((prev) => {
        if (prev.find((r) => r._id === room._id)) return prev;
        return [room, ...prev];
      });
      setShowNewChat(false);
      setSearchQuery('');
      setSearchResults([]);
      await openRoom(room);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to start chat');
    }
  };

  const getOtherParticipant = (room) => {
    return room.participants?.find((p) => p._id !== user?._id || (typeof p === 'string' && p !== user?._id));
  };

  const isTyping = activeRoom && Object.entries(typingUsers).some(([uid, t]) => t && uid !== user?._id);
  const getRoomUnread = (room) => unreadByRoom[room._id] ?? room.unreadCount ?? 0;
  const totalUnread = rooms.reduce((sum, r) => sum + getRoomUnread(r), 0);

  return (
    <div className="card bg-base-100 border border-base-300 shadow-sm overflow-hidden" style={{ height: 'calc(100vh - 180px)', minHeight: '500px' }}>
      <div className="flex h-full">
        {/* Sidebar */}
        <div className="w-72 border-r border-base-300 flex flex-col bg-base-200">
          <div className="p-4 border-b border-base-300">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-lg flex items-center gap-2">
                💬 Messages
                {totalUnread > 0 && (
                  <span className="badge badge-primary badge-sm">{totalUnread}</span>
                )}
              </h2>
              <button className="btn btn-primary btn-sm" onClick={() => setShowNewChat(!showNewChat)}>
                {showNewChat ? '✕' : '+ New'}
              </button>
            </div>
            {showNewChat && (
              <div>
                <input
                  className="input input-bordered input-sm w-full"
                  placeholder="Search users by name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searching && <div className="text-xs text-center py-2 text-base-content/60">Searching...</div>}
                {searchResults.length > 0 && (
                  <div className="mt-1 bg-base-100 rounded-lg border border-base-300 max-h-40 overflow-y-auto">
                    {searchResults.map((u) => (
                      <button key={u._id} className="w-full text-left px-3 py-2 hover:bg-base-200 text-sm flex items-center gap-2" onClick={() => startChat(u._id)}>
                        <div className="avatar avatar-sm">
                          {u.avatar ? <img src={u.avatar} alt={u.name} className="w-6 h-6 rounded-full" /> : <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold">{u.name[0]}</div>}
                        </div>
                        <div>
                          <div className="font-medium">{u.name}</div>
                          <div className="text-xs text-base-content/60">{u.role}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {searchQuery && !searching && searchResults.length === 0 && (
                  <div className="text-xs text-center py-2 text-base-content/60">No users found</div>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex justify-center py-8"><span className="loading loading-spinner" /></div>
            ) : rooms.length === 0 ? (
              <div className="text-center py-8 text-sm text-base-content/50 px-4">
                No conversations yet.<br />Start a new chat above!
              </div>
            ) : (
              rooms.map((room) => {
                const other = getOtherParticipant(room);
                const isActive = activeRoom?._id === room._id;
                return (
                  <button
                    key={room._id}
                    className={`w-full text-left px-4 py-3 border-b border-base-300/50 hover:bg-base-300/50 transition-colors ${isActive ? 'bg-primary/10 border-l-4 border-l-primary' : ''}`}
                    onClick={() => openRoom(room)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary text-sm flex-shrink-0">
                        {other?.name?.[0] || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-medium text-sm truncate">{other?.name || 'Unknown'}</div>
                          {getRoomUnread(room) > 0 && (
                            <span className="badge badge-primary badge-xs">{getRoomUnread(room)}</span>
                          )}
                        </div>
                        {room.lastMessage && (
                          <div className="text-xs text-base-content/60 truncate">{room.lastMessage.text || '📷 Image'}</div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Chat Window */}
        <div className="flex-1 flex flex-col">
          {!activeRoom ? (
            <div className="flex-1 flex items-center justify-center text-base-content/40 flex-col gap-3">
              <div className="text-5xl">💬</div>
              <div className="text-sm">Select a conversation or start a new chat</div>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="p-4 border-b border-base-300 bg-base-200 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary">
                  {getOtherParticipant(activeRoom)?.name?.[0] || '?'}
                </div>
                <div>
                  <div className="font-semibold">{getOtherParticipant(activeRoom)?.name || 'Chat'}</div>
                  <div className="text-xs text-base-content/60 capitalize">{getOtherParticipant(activeRoom)?.role || ''}</div>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 ? (
                  <div className="text-center text-sm text-base-content/50 py-8">No messages yet. Say hello! 👋</div>
                ) : (
                  messages.map((msg, i) => {
                    const isMine = (msg.sender?._id || msg.sender) === user?._id;
                    const bigEmoji = !msg.imageUrl && isOnlySmallEmojiCount(msg.text);
                    return (
                      <div key={msg._id || i} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        {!isMine && (
                          <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold mr-2 flex-shrink-0 self-end">
                            {msg.sender?.name?.[0] || '?'}
                          </div>
                        )}
                        <div className={`max-w-[70%] rounded-2xl px-4 py-2 shadow-sm ${isMine ? 'bg-primary text-primary-content rounded-br-none' : 'bg-base-200 rounded-bl-none'}`}>
                          {msg.imageUrl && (
                            <img
                              src={toImageUrl(msg.imageUrl)}
                              alt="Shared"
                              onClick={() => setViewerImage(toImageUrl(msg.imageUrl))}
                              className="rounded-lg max-w-full max-h-56 object-contain cursor-pointer hover:opacity-90 mb-1"
                            />
                          )}
                          {msg.text && (
                            <p className={bigEmoji ? 'text-3xl leading-snug' : 'text-sm'}>{msg.text}</p>
                          )}
                          <p className={`text-xs mt-1 ${isMine ? 'text-primary-content/70' : 'text-base-content/50'}`}>
                            {new Date(msg.createdAt).toLocaleTimeString('en-BD', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-base-200 rounded-2xl rounded-bl-none px-4 py-2">
                      <span className="loading loading-dots loading-sm" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Error & Image Preview Bar */}
              {uploadError && (
                <div className="px-4 py-2 bg-error/10 text-error text-xs flex items-center justify-between border-t border-error/20">
                  <span>{uploadError}</span>
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setUploadError('')}>✕</button>
                </div>
              )}
              {imagePreview && (
                <div className="px-4 py-2 bg-base-200 border-t border-base-300 flex items-center gap-3">
                  <img src={imagePreview} alt="Preview" className="w-14 h-14 object-cover rounded-lg border border-base-300" />
                  <div className="flex-1 text-xs text-base-content/70 truncate">
                    {imageFile?.name} ({Math.round((imageFile?.size || 0) / 1024)} KB)
                  </div>
                  <button type="button" className="btn btn-ghost btn-xs text-error" onClick={clearImageAttachment}>✕ Remove</button>
                </div>
              )}

              {/* Input */}
              <form onSubmit={sendMessage} className="relative p-4 border-t border-base-300 bg-base-200 flex items-center gap-2">
                {showEmojiPicker && (
                  <EmojiPicker
                    onSelect={handleSelectEmoji}
                    onClose={() => setShowEmojiPicker(false)}
                  />
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm px-2 text-lg"
                  title="Insert emoji"
                  onClick={() => setShowEmojiPicker((prev) => !prev)}
                >
                  😊
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleImageSelect}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm px-2 text-lg"
                  title="Attach image"
                  onClick={() => fileInputRef.current?.click()}
                >
                  🖼️
                </button>
                <input
                  ref={inputRef}
                  className="input input-bordered flex-1 input-sm"
                  placeholder={imageFile ? 'Add a caption (optional)...' : 'Type a message...'}
                  value={newMsg}
                  onChange={(e) => handleTyping(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm" disabled={sending || (!newMsg.trim() && !imageFile)}>
                  {sending ? <span className="loading loading-spinner loading-xs" /> : 'Send ➤'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Full-size Image Viewer Modal */}
      {viewerImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setViewerImage('')}
        >
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn btn-circle btn-sm absolute -top-3 -right-3 bg-base-100"
              onClick={() => setViewerImage('')}
            >
              ✕
            </button>
            <img src={viewerImage} alt="Full size" className="max-w-full max-h-[85vh] rounded-lg shadow-2xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
