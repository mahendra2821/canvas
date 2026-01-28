import { Users, Circle } from 'lucide-react';
import type { User } from '@/types/canvas';
import { cn } from '@/lib/utils';

interface UsersPanelProps {
  users: User[];
  currentUserId: string;
}

export const UsersPanel = ({ users, currentUserId }: UsersPanelProps) => {
  return (
    <div className="absolute top-4 right-4 z-10 animate-fade-in">
      <div className="toolbar-panel p-3 min-w-[180px]">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border">
          <Users className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium">Online</span>
          <span className="ml-auto text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
            {users.length}
          </span>
        </div>
        
        <div className="space-y-2 max-h-[200px] overflow-y-auto">
          {users.map((user) => (
            <div
              key={user.id}
              className={cn(
                'flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors',
                user.id === currentUserId && 'bg-secondary'
              )}
            >
              <Circle
                className="w-3 h-3 flex-shrink-0"
                style={{ fill: user.color, color: user.color }}
              />
              <span className="text-sm truncate flex-1">
                {user.name}
                {user.id === currentUserId && (
                  <span className="text-muted-foreground ml-1">(you)</span>
                )}
              </span>
              {user.isDrawing && (
                <span className="text-xs">✏️</span>
              )}
            </div>
          ))}
          
          {users.length === 0 && (
            <div className="text-sm text-muted-foreground text-center py-2">
              Connecting...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
