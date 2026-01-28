import { Paintbrush, Eraser, Undo2, Redo2, Trash2 } from 'lucide-react';
import type { Tool } from '@/types/canvas';
import { cn } from '@/lib/utils';

interface ToolbarProps {
  tool: Tool;
  strokeWidth: number;
  color: string;
  canUndo: boolean;
  canRedo: boolean;
  onToolChange: (tool: Tool) => void;
  onStrokeWidthChange: (width: number) => void;
  onColorChange: (color: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}

const COLORS = [
  '#1a1a1a', // black
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#14b8a6', // teal
  '#3b82f6', // blue
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#ffffff', // white
];

const STROKE_WIDTHS = [2, 4, 8, 12, 20];

export const Toolbar = ({
  tool,
  strokeWidth,
  color,
  canUndo,
  canRedo,
  onToolChange,
  onStrokeWidthChange,
  onColorChange,
  onUndo,
  onRedo,
  onClear,
}: ToolbarProps) => {
  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 animate-fade-in">
      {/* Tools */}
      <div className="toolbar-panel flex items-center gap-1 p-1.5">
        <button
          onClick={() => onToolChange('brush')}
          className={cn('tool-button', tool === 'brush' && 'tool-button-active')}
          title="Brush (B)"
        >
          <Paintbrush className="w-5 h-5" />
        </button>
        <button
          onClick={() => onToolChange('eraser')}
          className={cn('tool-button', tool === 'eraser' && 'tool-button-active')}
          title="Eraser (E)"
        >
          <Eraser className="w-5 h-5" />
        </button>
      </div>

      {/* Stroke Width */}
      <div className="toolbar-panel flex items-center gap-1.5 p-1.5">
        {STROKE_WIDTHS.map((width) => (
          <button
            key={width}
            onClick={() => onStrokeWidthChange(width)}
            className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200',
              'hover:bg-secondary',
              strokeWidth === width && 'bg-secondary ring-2 ring-primary/30'
            )}
            title={`Size ${width}`}
          >
            <div
              className="rounded-full bg-foreground"
              style={{ width: Math.min(width, 16), height: Math.min(width, 16) }}
            />
          </button>
        ))}
      </div>

      {/* Colors */}
      <div className="toolbar-panel flex items-center gap-1 p-1.5">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => onColorChange(c)}
            className={cn(
              'color-swatch',
              c === '#ffffff' && 'border border-border',
              color === c && 'color-swatch-active'
            )}
            style={{ backgroundColor: c }}
            title={c}
          />
        ))}
      </div>

      {/* Actions */}
      <div className="toolbar-panel flex items-center gap-1 p-1.5">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={cn('tool-button', !canUndo && 'opacity-40 cursor-not-allowed')}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-5 h-5" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={cn('tool-button', !canRedo && 'opacity-40 cursor-not-allowed')}
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="w-5 h-5" />
        </button>
        <div className="w-px h-6 bg-border mx-1" />
        <button
          onClick={onClear}
          className="tool-button hover:bg-destructive/10 hover:text-destructive"
          title="Clear Canvas"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
