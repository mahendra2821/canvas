// Canvas Types for Real-Time Collaborative Drawing

export type Tool = 'brush' | 'eraser';

export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  id: string;
  points: Point[];
  color: string;
  width: number;
  tool: Tool;
  userId: string;
  timestamp: number;
}

export interface DrawingOperation {
  type: 'stroke' | 'clear';
  stroke?: Stroke;
  timestamp: number;
  userId: string;
}

export interface User {
  id: string;
  name: string;
  color: string;
  cursor?: Point;
  isDrawing: boolean;
}

export interface CanvasState {
  strokes: Stroke[];
  history: DrawingOperation[];
  historyIndex: number;
}

export interface BroadcastPayload {
  type: 'stroke_start' | 'stroke_update' | 'stroke_end' | 'cursor_move' | 'undo' | 'redo' | 'clear';
  userId: string;
  data?: Partial<Stroke> | Point | null;
  timestamp: number;
}

export interface PresenceState {
  id: string;
  name: string;
  color: string;
  cursor: Point | null;
  isDrawing: boolean;
}

// User color palette
export const USER_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#14b8a6', // teal
  '#3b82f6', // blue
  '#8b5cf6', // purple
  '#ec4899', // pink
] as const;

export const getRandomUserColor = (): string => {
  return USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];
};

export const generateUserId = (): string => {
  return `user_${Math.random().toString(36).substring(2, 9)}`;
};

export const generateStrokeId = (): string => {
  return `stroke_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};
