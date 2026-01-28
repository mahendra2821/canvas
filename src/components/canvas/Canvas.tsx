import { useEffect, useCallback, useRef, useState } from 'react';
import { useCanvasDrawing } from '@/hooks/useCanvasDrawing';
import { useCollaborativeCanvas } from '@/hooks/useCollaborativeCanvas';
import { Toolbar } from './Toolbar';
import { UserCursor } from './UserCursor';
import { UsersPanel } from './UsersPanel';
import type { Tool, Stroke, Point } from '@/types/canvas';

export const Canvas = () => {
  const [tool, setTool] = useState<Tool>('brush');
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [color, setColor] = useState('#1a1a1a');
  
  // Ref to track remote strokes being drawn
  const remoteStrokesRef = useRef<Map<string, Stroke>>(new Map());
  
  // Canvas drawing hook handlers
  const handleRemoteStroke = useCallback((stroke: Stroke) => {
    remoteStrokesRef.current.set(stroke.id, stroke);
  }, []);
  
  const handleRemoteStrokeUpdate = useCallback((strokeId: string, point: Point) => {
    // The collaborative canvas already updates the stroke
  }, []);
  
  const handleRemoteStrokeEnd = useCallback((strokeId: string) => {
    remoteStrokesRef.current.delete(strokeId);
  }, []);
  
  // Redraw callback - will be set after canvas drawing hook is created
  const redrawCallbackRef = useRef<((strokes: Stroke[]) => void) | null>(null);
  
  const handleRedrawNeeded = useCallback((strokes: Stroke[]) => {
    if (redrawCallbackRef.current) {
      redrawCallbackRef.current(strokes);
    }
  }, []);

  // Initialize collaborative canvas
  const {
    userId,
    userName,
    userColor,
    users,
    canUndo,
    canRedo,
    broadcastStrokeStart,
    broadcastStrokeUpdate,
    broadcastStrokeEnd,
    broadcastCursorMove,
    undo,
    redo,
    clearCanvas: clearAll,
  } = useCollaborativeCanvas({
    onRemoteStroke: handleRemoteStroke,
    onRemoteStrokeUpdate: handleRemoteStrokeUpdate,
    onRemoteStrokeEnd: handleRemoteStrokeEnd,
    onRedrawNeeded: handleRedrawNeeded,
  });

  // Initialize canvas drawing
  const {
    canvasRef,
    initCanvas,
    startDrawing,
    draw,
    endDrawing,
    drawStroke,
    redrawCanvas,
    clearCanvas,
  } = useCanvasDrawing({
    userId,
    userColor,
    tool,
    strokeWidth,
    onStrokeStart: broadcastStrokeStart,
    onStrokeUpdate: broadcastStrokeUpdate,
    onStrokeEnd: broadcastStrokeEnd,
    onCursorMove: broadcastCursorMove,
  });

  // Set redraw callback
  useEffect(() => {
    redrawCallbackRef.current = (strokes: Stroke[]) => {
      clearCanvas();
      strokes.forEach(drawStroke);
      // Also draw any in-progress remote strokes
      remoteStrokesRef.current.forEach(drawStroke);
    };
  }, [clearCanvas, drawStroke]);

  // Initialize canvas on mount
  useEffect(() => {
    initCanvas();
  }, [initCanvas]);

  // Draw remote strokes in real-time
  useEffect(() => {
    const interval = setInterval(() => {
      remoteStrokesRef.current.forEach((stroke) => {
        if (stroke.points.length > 1) {
          // Draw just the last segment
          const ctx = canvasRef.current?.getContext('2d');
          if (!ctx) return;
          
          const lastIndex = stroke.points.length - 1;
          const prevPoint = stroke.points[lastIndex - 1];
          const currentPoint = stroke.points[lastIndex];
          
          ctx.beginPath();
          ctx.strokeStyle = stroke.color;
          ctx.lineWidth = stroke.width;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          
          if (stroke.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
          } else {
            ctx.globalCompositeOperation = 'source-over';
          }
          
          ctx.moveTo(prevPoint.x, prevPoint.y);
          ctx.lineTo(currentPoint.x, currentPoint.y);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        }
      });
    }, 16); // ~60fps
    
    return () => clearInterval(interval);
  }, [canvasRef]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'b' || e.key === 'B') {
        setTool('brush');
      } else if (e.key === 'e' || e.key === 'E') {
        setTool('eraser');
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        e.preventDefault();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        redo();
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  // Mouse and touch event handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    startDrawing(e.nativeEvent);
  }, [startDrawing]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    draw(e.nativeEvent);
  }, [draw]);

  const handleMouseUp = useCallback(() => {
    endDrawing();
  }, [endDrawing]);

  const handleMouseLeave = useCallback(() => {
    endDrawing();
  }, [endDrawing]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    startDrawing(e.nativeEvent);
  }, [startDrawing]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    draw(e.nativeEvent);
  }, [draw]);

  const handleTouchEnd = useCallback(() => {
    endDrawing();
  }, [endDrawing]);

  const handleClear = useCallback(() => {
    clearCanvas();
    clearAll();
  }, [clearCanvas, clearAll]);

  // Filter out current user for cursor display
  const otherUsers = users.filter(u => u.id !== userId);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-background">
      {/* Toolbar */}
      <Toolbar
        tool={tool}
        strokeWidth={strokeWidth}
        color={color}
        canUndo={canUndo}
        canRedo={canRedo}
        onToolChange={setTool}
        onStrokeWidthChange={setStrokeWidth}
        onColorChange={setColor}
        onUndo={undo}
        onRedo={redo}
        onClear={handleClear}
      />

      {/* Users Panel */}
      <UsersPanel users={users} currentUserId={userId} />

      {/* Canvas Workspace */}
      <div className="canvas-workspace w-full h-full">
        <canvas
          ref={canvasRef}
          className="touch-none cursor-crosshair"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        />

        {/* Remote user cursors */}
        {otherUsers.map((user) => (
          <UserCursor key={user.id} user={user} />
        ))}
      </div>

      {/* Status Bar */}
      <div className="absolute bottom-4 left-4 z-10 animate-fade-in">
        <div className="toolbar-panel px-3 py-2 flex items-center gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: userColor }}
            />
            <span>{userName}</span>
          </div>
          <div className="w-px h-4 bg-border" />
          <span>
            Press <kbd className="px-1.5 py-0.5 bg-secondary rounded text-[10px]">B</kbd> for brush,{' '}
            <kbd className="px-1.5 py-0.5 bg-secondary rounded text-[10px]">E</kbd> for eraser
          </span>
        </div>
      </div>
    </div>
  );
};
