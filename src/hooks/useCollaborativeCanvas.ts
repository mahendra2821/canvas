import { useState, useCallback, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Stroke, Point, User, DrawingOperation, PresenceState, BroadcastPayload } from '@/types/canvas';
import { generateUserId, getRandomUserColor, generateStrokeId } from '@/types/canvas';

const ROOM_NAME = 'collaborative-canvas';

interface UseCollaborativeCanvasOptions {
  onRemoteStroke: (stroke: Stroke) => void;
  onRemoteStrokeUpdate: (strokeId: string, point: Point) => void;
  onRemoteStrokeEnd: (strokeId: string) => void;
  onRedrawNeeded: (strokes: Stroke[]) => void;
}

export const useCollaborativeCanvas = ({
  onRemoteStroke,
  onRemoteStrokeUpdate,
  onRemoteStrokeEnd,
  onRedrawNeeded,
}: UseCollaborativeCanvasOptions) => {
  // User state
  const [userId] = useState(() => generateUserId());
  const [userName] = useState(() => `User ${Math.floor(Math.random() * 1000)}`);
  const [userColor] = useState(() => getRandomUserColor());
  
  // Collaborative state
  const [users, setUsers] = useState<User[]>([]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [history, setHistory] = useState<DrawingOperation[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  
  // Refs for tracking
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const remoteStrokesRef = useRef<Map<string, Stroke>>(new Map());

  // Initialize Supabase channel
  useEffect(() => {
    console.log('Initializing collaborative canvas for user:', userId);
    
    const channel = supabase.channel(ROOM_NAME, {
      config: {
        presence: { key: userId },
        broadcast: { self: false },
      },
    });

    // Handle presence sync
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<PresenceState>();
      const onlineUsers: User[] = [];
      
      Object.entries(state).forEach(([key, presences]) => {
        const presence = presences[0];
        if (presence) {
          onlineUsers.push({
            id: presence.id,
            name: presence.name,
            color: presence.color,
            cursor: presence.cursor || undefined,
            isDrawing: presence.isDrawing,
          });
        }
      });
      
      setUsers(onlineUsers);
      console.log('Users online:', onlineUsers.length);
    });

    // Handle join
    channel.on('presence', { event: 'join' }, ({ key, newPresences }) => {
      console.log('User joined:', key);
    });

    // Handle leave
    channel.on('presence', { event: 'leave' }, ({ key }) => {
      console.log('User left:', key);
      // Clean up any incomplete strokes from this user
      remoteStrokesRef.current.delete(key);
    });

    // Handle broadcast messages
    channel.on('broadcast', { event: 'draw' }, ({ payload }: { payload: BroadcastPayload }) => {
      console.log('Received draw event:', payload.type);
      
      switch (payload.type) {
        case 'stroke_start': {
          const strokeData = payload.data as Partial<Stroke>;
          if (strokeData && strokeData.id) {
            const newStroke: Stroke = {
              id: strokeData.id,
              points: strokeData.points || [],
              color: strokeData.color || '#000000',
              width: strokeData.width || 3,
              tool: strokeData.tool || 'brush',
              userId: payload.userId,
              timestamp: payload.timestamp,
            };
            remoteStrokesRef.current.set(newStroke.id, newStroke);
            onRemoteStroke(newStroke);
          }
          break;
        }
        
        case 'stroke_update': {
          const point = payload.data as Point;
          const userId = payload.userId;
          // Find the current stroke for this user
          const stroke = Array.from(remoteStrokesRef.current.values()).find(
            s => s.userId === userId
          );
          if (stroke && point) {
            stroke.points.push(point);
            onRemoteStrokeUpdate(stroke.id, point);
          }
          break;
        }
        
        case 'stroke_end': {
          const userId = payload.userId;
          const stroke = Array.from(remoteStrokesRef.current.values()).find(
            s => s.userId === userId
          );
          if (stroke) {
            setStrokes(prev => [...prev, stroke]);
            setHistory(prev => [...prev, { type: 'stroke', stroke, timestamp: payload.timestamp, userId: payload.userId }]);
            setHistoryIndex(prev => prev + 1);
            remoteStrokesRef.current.delete(stroke.id);
            onRemoteStrokeEnd(stroke.id);
          }
          break;
        }
        
        case 'undo': {
          setHistoryIndex(prev => Math.max(-1, prev - 1));
          break;
        }
        
        case 'redo': {
          setHistoryIndex(prev => Math.min(history.length - 1, prev + 1));
          break;
        }
        
        case 'clear': {
          setStrokes([]);
          setHistory([{ type: 'clear', timestamp: payload.timestamp, userId: payload.userId }]);
          setHistoryIndex(0);
          break;
        }
      }
    });

    // Subscribe and track presence
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        console.log('Subscribed to channel');
        await channel.track({
          id: userId,
          name: userName,
          color: userColor,
          cursor: null,
          isDrawing: false,
        });
      }
    });

    channelRef.current = channel;

    return () => {
      console.log('Cleaning up channel');
      channel.unsubscribe();
    };
  }, [userId, userName, userColor, onRemoteStroke, onRemoteStrokeUpdate, onRemoteStrokeEnd]);

  // Update strokes based on history index
  useEffect(() => {
    if (historyIndex < 0) {
      onRedrawNeeded([]);
      return;
    }
    
    const activeStrokes: Stroke[] = [];
    for (let i = 0; i <= historyIndex; i++) {
      const op = history[i];
      if (op.type === 'stroke' && op.stroke) {
        activeStrokes.push(op.stroke);
      } else if (op.type === 'clear') {
        activeStrokes.length = 0;
      }
    }
    
    onRedrawNeeded(activeStrokes);
  }, [historyIndex, history, onRedrawNeeded]);

  // Broadcast functions
  const broadcastStrokeStart = useCallback((stroke: Stroke) => {
    currentStrokeRef.current = stroke;
    channelRef.current?.send({
      type: 'broadcast',
      event: 'draw',
      payload: {
        type: 'stroke_start',
        userId,
        data: stroke,
        timestamp: Date.now(),
      } as BroadcastPayload,
    });
    
    // Update presence
    channelRef.current?.track({
      id: userId,
      name: userName,
      color: userColor,
      cursor: stroke.points[0] || null,
      isDrawing: true,
    });
  }, [userId, userName, userColor]);

  const broadcastStrokeUpdate = useCallback((point: Point) => {
    if (!currentStrokeRef.current) return;
    
    currentStrokeRef.current.points.push(point);
    
    channelRef.current?.send({
      type: 'broadcast',
      event: 'draw',
      payload: {
        type: 'stroke_update',
        userId,
        data: point,
        timestamp: Date.now(),
      } as BroadcastPayload,
    });
  }, [userId]);

  const broadcastStrokeEnd = useCallback(() => {
    if (!currentStrokeRef.current) return;
    
    const stroke = currentStrokeRef.current;
    currentStrokeRef.current = null;
    
    // Add to local state
    setStrokes(prev => [...prev, stroke]);
    setHistory(prev => [...prev.slice(0, historyIndex + 1), { type: 'stroke', stroke, timestamp: Date.now(), userId }]);
    setHistoryIndex(prev => prev + 1);
    
    channelRef.current?.send({
      type: 'broadcast',
      event: 'draw',
      payload: {
        type: 'stroke_end',
        userId,
        timestamp: Date.now(),
      } as BroadcastPayload,
    });
    
    // Update presence
    channelRef.current?.track({
      id: userId,
      name: userName,
      color: userColor,
      cursor: null,
      isDrawing: false,
    });
  }, [userId, userName, userColor, historyIndex]);

  const broadcastCursorMove = useCallback((point: Point) => {
    channelRef.current?.track({
      id: userId,
      name: userName,
      color: userColor,
      cursor: point,
      isDrawing: currentStrokeRef.current !== null,
    });
  }, [userId, userName, userColor]);

  const undo = useCallback(() => {
    if (historyIndex < 0) return;
    
    setHistoryIndex(prev => prev - 1);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'draw',
      payload: {
        type: 'undo',
        userId,
        timestamp: Date.now(),
      } as BroadcastPayload,
    });
  }, [userId, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    
    setHistoryIndex(prev => prev + 1);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'draw',
      payload: {
        type: 'redo',
        userId,
        timestamp: Date.now(),
      } as BroadcastPayload,
    });
  }, [userId, historyIndex, history.length]);

  const clearCanvas = useCallback(() => {
    setStrokes([]);
    setHistory([{ type: 'clear', timestamp: Date.now(), userId }]);
    setHistoryIndex(0);
    
    channelRef.current?.send({
      type: 'broadcast',
      event: 'draw',
      payload: {
        type: 'clear',
        userId,
        timestamp: Date.now(),
      } as BroadcastPayload,
    });
  }, [userId]);

  return {
    userId,
    userName,
    userColor,
    users,
    strokes,
    canUndo: historyIndex >= 0,
    canRedo: historyIndex < history.length - 1,
    broadcastStrokeStart,
    broadcastStrokeUpdate,
    broadcastStrokeEnd,
    broadcastCursorMove,
    undo,
    redo,
    clearCanvas,
  };
};
