/* oxlint-disable react/only-export-components */
import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../services/api';
import { useAuth } from './AuthContext';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

export const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [socket, setSocket] = useState(null);
  const [unreadByRoom, setUnreadByRoom] = useState({});
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [toast, setToast] = useState(null);

  const activeRoomIdRef = useRef(null);
  const seenNotificationIdsRef = useRef(new Set());
  const toastTimerRef = useRef(null);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  const refreshUnreadCounts = useCallback(async () => {
    if (!isAuthenticated || !user?._id) {
      setUnreadByRoom({});
      return;
    }
    try {
      const res = await api.get('/chat/rooms');
      const rooms = res.data?.data || [];
      const counts = {};
      for (const r of rooms) {
        counts[r._id] = r.unreadCount || 0;
      }
      setUnreadByRoom(counts);
    } catch {
      // ignore if user has no access or server unreachable
    }
  }, [isAuthenticated, user?._id]);

  // Fetch initial unread counts on login (counts offline messages)
  useEffect(() => {
    refreshUnreadCounts();
  }, [refreshUnreadCounts]);

  // Manage single Socket.IO connection for the logged-in user
  useEffect(() => {
    if (!isAuthenticated || !user?._id) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setUnreadByRoom({});
      seenNotificationIdsRef.current.clear();
      return;
    }

    const s = io(API_ORIGIN, { autoConnect: true });
    setSocket(s);

    const handleConnect = () => {
      s.emit('register_user', user._id);
    };

    const handleNotification = (notif) => {
      if (!notif?.messageId || seenNotificationIdsRef.current.has(notif.messageId)) {
        return;
      }
      seenNotificationIdsRef.current.add(notif.messageId);

      const isCurrentRoom =
        activeRoomIdRef.current && String(notif.roomId) === String(activeRoomIdRef.current);

      if (isCurrentRoom) {
        setUnreadByRoom((prev) => ({ ...prev, [notif.roomId]: 0 }));
        api.post(`/chat/rooms/${notif.roomId}/read`).catch(() => {});
        return;
      }

      setUnreadByRoom((prev) => ({
        ...prev,
        [notif.roomId]: (prev[notif.roomId] || 0) + 1,
      }));

      // Show top toast notification
      const senderName = notif.sender?.name || 'New message';
      const preview = notif.text
        ? notif.text.length > 60
          ? `${notif.text.slice(0, 60)}…`
          : notif.text
        : '📷 Sent an image';

      setToast({
        id: notif.messageId,
        roomId: notif.roomId,
        senderName,
        preview,
      });

      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 5000);
    };

    s.on('connect', handleConnect);
    s.on('new_message_notification', handleNotification);
    if (s.connected) handleConnect();

    return () => {
      clearTimeout(toastTimerRef.current);
      s.off('connect', handleConnect);
      s.off('new_message_notification', handleNotification);
      s.disconnect();
    };
  }, [isAuthenticated, user?._id]);

  const markRoomRead = useCallback((roomId) => {
    if (!roomId) return;
    setUnreadByRoom((prev) => ({ ...prev, [roomId]: 0 }));
    api.post(`/chat/rooms/${roomId}/read`).catch(() => {});
  }, []);

  const totalUnread = Object.values(unreadByRoom).reduce((sum, n) => sum + (n || 0), 0);

  return (
    <ChatContext.Provider
      value={{
        socket,
        unreadByRoom,
        totalUnread,
        activeRoomId,
        setActiveRoomId,
        markRoomRead,
        refreshUnreadCounts,
      }}
    >
      {/* Global top toast notification */}
      {toast && (
        <div className="toast toast-top toast-center z-[100] pointer-events-auto">
          <button
            type="button"
            className="alert alert-info shadow-lg cursor-pointer text-left max-w-sm"
            onClick={() => {
              const targetRoom = toast.roomId;
              setToast(null);
              navigate(`/chat?room=${targetRoom}`);
            }}
          >
            <div>
              <div className="font-bold text-sm">💬 {toast.senderName}</div>
              <div className="text-xs opacity-90 truncate">{toast.preview}</div>
            </div>
          </button>
        </div>
      )}
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return ctx;
};
