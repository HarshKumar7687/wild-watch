import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';
import { playAlertChime } from '../utils/soundAlert.js';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, user, updateCurrentUser } = useAuth();
  const [connected, setConnected] = useState(false);
  const [toasts, setToasts] = useState([]);
  const socketRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const entry = { id, duration: 5500, ...toast };
    setToasts((prev) => [entry, ...prev].slice(0, 4));
    if (entry.duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, entry.duration);
    }
    return id;
  }, []);

  useEffect(() => {
    if (!token || !user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      return undefined;
    }

    const socket = io(window.location.origin, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionDelay: 1200,
    });

    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('alert:created', (payload) => {
      const alert = payload?.alert;
      if (!alert) return;

      const isAssignedToMe =
        user.role === 'aid_team' &&
        (payload.assignedTeamId === user._id ||
          alert.assignedTeamId?._id === user._id ||
          alert.assignedTeamId === user._id);

      if (user.role === 'aid_team') {
        playAlertChime(alert.severity || 'urgent');
      }

      pushToast({
        type: isAssignedToMe ? 'critical' : 'alert',
        title: isAssignedToMe
          ? `DISPATCHED TO YOU · ${alert.alertCode}`
          : `Aid Alert · ${alert.alertCode}`,
        message: `${alert.enclosureName} — ${alert.reason}${
          alert.assignedTeamId?.name ? ` → ${alert.assignedTeamId.name}` : ' (No team available)'
        }`,
        duration: isAssignedToMe ? 9000 : 6000,
        actionPath: user.role === 'aid_team' ? '/aid-dashboard' : '/alerts',
        actionLabel: 'Open Alert',
      });
    });

    socket.on('alert:updated', (payload) => {
      const alert = payload?.alert;
      if (!alert) return;
      const isAssignedToMe =
        user.role === 'aid_team' &&
        (alert.assignedTeamId?._id === user._id || alert.assignedTeamId === user._id);

      if (isAssignedToMe && alert.status === 'dispatched') {
        playAlertChime(alert.severity || 'urgent');
      }

      pushToast({
        type: alert.status === 'resolved' ? 'success' : 'info',
        title: `${alert.alertCode} · ${alert.status.replace('_', ' ').toUpperCase()}`,
        message: `${alert.enclosureName}${alert.assignedTeamId?.name ? ` · ${alert.assignedTeamId.name}` : ''}`,
        duration: 4500,
      });
    });

    socket.on('team:availabilityUpdated', (payload) => {
      if (payload?.team && payload.team._id === user._id) {
        updateCurrentUser({
          availability: payload.team.availability,
          activeAlertId: payload.team.activeAlertId,
        });
      }
    });

    socket.on('team:locationUpdated', (payload) => {
      if (payload?.teamId === user._id && payload.location) {
        updateCurrentUser({
          location: payload.location,
          lastLocationUpdate: payload.lastLocationUpdate,
        });
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [token, user?._id, user?.role, pushToast, updateCurrentUser]);

  const subscribe = useCallback((eventName, handler) => {
    const socket = socketRef.current;
    if (!socket) return () => {};
    socket.on(eventName, handler);
    return () => {
      socket.off(eventName, handler);
    };
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        connected,
        subscribe,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
