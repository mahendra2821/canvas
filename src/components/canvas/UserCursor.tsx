import { MousePointer2 } from 'lucide-react';
import type { User } from '@/types/canvas';

interface UserCursorProps {
  user: User;
}

export const UserCursor = ({ user }: UserCursorProps) => {
  if (!user.cursor) return null;

  return (
    <div
      className="user-cursor animate-cursor-pulse"
      style={{
        left: user.cursor.x,
        top: user.cursor.y,
        transform: 'translate(-2px, -2px)',
      }}
    >
      <MousePointer2
        className="w-5 h-5 drop-shadow-md"
        style={{ color: user.color, fill: user.color }}
      />
      <div
        className="user-badge absolute left-4 top-4 whitespace-nowrap"
        style={{ backgroundColor: user.color }}
      >
        {user.name}
        {user.isDrawing && <span className="ml-1">✏️</span>}
      </div>
    </div>
  );
};
