import { useRef, useCallback, useEffect, useState } from 'react';
import type { Point, Stroke, Tool } from '@/types/canvas';
import { generateStrokeId } from '@/types/canvas';

interface UseCanvasDrawingOptions {
  userId: string;
  userColor: string;
  tool: Tool;
  strokeWidth: number;
  onStrokeStart: (stroke: Stroke) => void;
  onStrokeUpdate: (point: Point) => void;
  onStrokeEnd: () => void;
  onCursorMove: (point: Point) => void;
}

export const useCanvasDrawing = ({
  userId,
  userColor,
  tool,
  strokeWidth,
  onStrokeStart,
  onStrokeUpdate,
  onStrokeEnd,
  onCursorMove,
}: UseCanvasDrawingOptions) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const isDrawing = useRef(false);
  const currentStroke = useRef<Stroke | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  // Initialize canvas
  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const parent = canvas.parentElement;
    if (!parent) return;

    const { width, height } = parent.getBoundingClientRect();
    
    // Set display size
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    
    // Set actual size in memory (scaled for retina displays)
    const scale = window.devicePixelRatio || 1;
    canvas.width = width * scale;
    canvas.height = height * scale;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.scale(scale, scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.imageSmoothingEnabled = true;
    
    contextRef.current = ctx;
    setCanvasSize({ width, height });
  }, []);

  // Get point from event
  const getPointFromEvent = useCallback((e: MouseEvent | TouchEvent): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    let clientX: number, clientY: number;

    if ('touches' in e) {
      if (e.touches.length === 0) return null;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }, []);

  // Start drawing
  const startDrawing = useCallback((e: MouseEvent | TouchEvent) => {
    const point = getPointFromEvent(e);
    if (!point) return;

    isDrawing.current = true;
    
    const stroke: Stroke = {
      id: generateStrokeId(),
      points: [point],
      color: tool === 'eraser' ? '#ffffff' : userColor,
      width: tool === 'eraser' ? strokeWidth * 2 : strokeWidth,
      tool,
      userId,
      timestamp: Date.now(),
    };

    currentStroke.current = stroke;
    onStrokeStart(stroke);

    // Draw initial point
    const ctx = contextRef.current;
    if (!ctx) return;

    ctx.beginPath();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
    } else {
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }, [getPointFromEvent, userId, userColor, tool, strokeWidth, onStrokeStart]);

  // Continue drawing
  const draw = useCallback((e: MouseEvent | TouchEvent) => {
    const point = getPointFromEvent(e);
    if (!point) return;

    onCursorMove(point);

    if (!isDrawing.current || !currentStroke.current) return;

    const ctx = contextRef.current;
    if (!ctx) return;

    const lastPoint = currentStroke.current.points[currentStroke.current.points.length - 1];
    
    ctx.beginPath();
    ctx.strokeStyle = currentStroke.current.color;
    ctx.lineWidth = currentStroke.current.width;
    
    if (currentStroke.current.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
    } else {
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.moveTo(lastPoint.x, lastPoint.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();

    currentStroke.current.points.push(point);
    onStrokeUpdate(point);
  }, [getPointFromEvent, onCursorMove, onStrokeUpdate]);

  // End drawing
  const endDrawing = useCallback(() => {
    if (!isDrawing.current) return;
    
    isDrawing.current = false;
    currentStroke.current = null;
    
    const ctx = contextRef.current;
    if (ctx) {
      ctx.globalCompositeOperation = 'source-over';
    }
    
    onStrokeEnd();
  }, [onStrokeEnd]);

  // Draw a single stroke on canvas
  const drawStroke = useCallback((stroke: Stroke) => {
    const ctx = contextRef.current;
    if (!ctx || stroke.points.length === 0) return;

    ctx.beginPath();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    
    if (stroke.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
    } else {
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }, []);

  // Redraw all strokes
  const redrawCanvas = useCallback((strokes: Stroke[]) => {
    const ctx = contextRef.current;
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokes.forEach(drawStroke);
  }, [drawStroke]);

  // Clear canvas
  const clearCanvas = useCallback(() => {
    const ctx = contextRef.current;
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      initCanvas();
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [initCanvas]);

  return {
    canvasRef,
    canvasSize,
    initCanvas,
    startDrawing,
    draw,
    endDrawing,
    drawStroke,
    redrawCanvas,
    clearCanvas,
  };
};
