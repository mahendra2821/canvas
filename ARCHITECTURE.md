# Architecture Documentation

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           USER A (Browser)                               │
│  ┌─────────────┐    ┌──────────────┐    ┌─────────────────────────────┐ │
│  │ Mouse/Touch │───▶│ Canvas Hook  │───▶│ useCollaborativeCanvas      │ │
│  │   Events    │    │ (Drawing)    │    │ (Broadcast + Presence)      │ │
│  └─────────────┘    └──────────────┘    └─────────────────────────────┘ │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
                    ┌───────────▼───────────┐
                    │   Supabase Realtime   │
                    │   (WebSocket Server)  │
                    │  ┌─────────────────┐  │
                    │  │  Broadcast      │  │
                    │  │  Channel        │  │
                    │  ├─────────────────┤  │
                    │  │  Presence       │  │
                    │  │  Tracking       │  │
                    │  └─────────────────┘  │
                    └───────────┬───────────┘
                                │
┌───────────────────────────────▼─────────────────────────────────────────┐
│                           USER B (Browser)                               │
│  ┌─────────────────────────────┐    ┌──────────────┐    ┌─────────────┐ │
│  │ useCollaborativeCanvas      │───▶│ Canvas Hook  │───▶│  Canvas     │ │
│  │ (Receives broadcast)        │    │ (Renders)    │    │  Element    │ │
│  └─────────────────────────────┘    └──────────────┘    └─────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
```

## WebSocket Protocol

### Message Types

#### 1. Stroke Start
Sent when a user begins drawing.

```typescript
{
  type: 'stroke_start',
  userId: 'user_abc123',
  data: {
    id: 'stroke_1234567890_xyz',
    points: [{ x: 100, y: 200 }],
    color: '#3b82f6',
    width: 4,
    tool: 'brush'
  },
  timestamp: 1706472000000
}
```

#### 2. Stroke Update
Sent for each point as the user draws (throttled to ~60fps).

```typescript
{
  type: 'stroke_update',
  userId: 'user_abc123',
  data: { x: 105, y: 205 },
  timestamp: 1706472000016
}
```

#### 3. Stroke End
Sent when the user finishes a stroke.

```typescript
{
  type: 'stroke_end',
  userId: 'user_abc123',
  timestamp: 1706472000100
}
```

#### 4. Undo/Redo
Sent when any user triggers undo or redo.

```typescript
{
  type: 'undo', // or 'redo'
  userId: 'user_abc123',
  timestamp: 1706472001000
}
```

#### 5. Clear Canvas
Sent when a user clears the entire canvas.

```typescript
{
  type: 'clear',
  userId: 'user_abc123',
  timestamp: 1706472002000
}
```

### Presence State

Each user broadcasts their presence state:

```typescript
{
  id: 'user_abc123',
  name: 'User 847',
  color: '#3b82f6',
  cursor: { x: 150, y: 300 } | null,
  isDrawing: boolean
}
```

## Undo/Redo Strategy

### Operation-Based History

Instead of storing canvas snapshots, we store individual operations:

```typescript
interface DrawingOperation {
  type: 'stroke' | 'clear';
  stroke?: Stroke;
  timestamp: number;
  userId: string;
}
```

### Global History Management

```
History Array: [Op1, Op2, Op3, Op4, Op5]
                              ▲
                              │
                    historyIndex = 3
```

- **Undo**: Decrements `historyIndex` and redraws canvas up to that point
- **Redo**: Increments `historyIndex` and redraws canvas up to that point
- **New Stroke**: Truncates history after current index, adds new operation

### Conflict Resolution

When User A undoes while User B is drawing:

1. User A broadcasts `undo` message
2. All clients decrement their local `historyIndex`
3. All clients redraw canvas from history
4. User B's in-progress stroke continues on top

This creates **eventual consistency** - all clients see the same final result.

### Edge Cases

| Scenario | Resolution |
|----------|------------|
| User A undoes User B's stroke | Both see stroke disappear |
| User undoes during active drawing | In-progress stroke persists |
| Rapid undo spam | Debounced locally, batched in history |
| User disconnects mid-stroke | Incomplete stroke discarded |

## Performance Decisions

### 1. Incremental Rendering

Instead of redrawing the entire canvas for each point:

```javascript
// ❌ Bad: Full redraw
ctx.clearRect(0, 0, width, height);
strokes.forEach(drawStroke);

// ✅ Good: Incremental draw
ctx.moveTo(lastPoint.x, lastPoint.y);
ctx.lineTo(newPoint.x, newPoint.y);
ctx.stroke();
```

### 2. Point Streaming vs. Batching

We chose **streaming** over batching:

| Approach | Latency | Bandwidth | Smoothness |
|----------|---------|-----------|------------|
| Streaming | ~16ms | Higher | Excellent |
| Batch (100ms) | ~100ms | Lower | Choppy |

### 3. Canvas Resolution

Using device pixel ratio for crisp rendering:

```javascript
const scale = window.devicePixelRatio || 1;
canvas.width = width * scale;
canvas.height = height * scale;
ctx.scale(scale, scale);
```

### 4. Remote Stroke Rendering

Remote strokes are rendered in a 60fps interval loop to smooth out network jitter:

```javascript
setInterval(() => {
  remoteStrokes.forEach(stroke => {
    drawLatestSegment(stroke);
  });
}, 16);
```

## Scaling Considerations

### Current Architecture (up to ~50 users)

```
Clients ──▶ Supabase Realtime ──▶ All Clients
```

### For 1000+ Concurrent Users

1. **Spatial Partitioning**
   - Divide canvas into grid cells
   - Users only receive updates for visible cells

2. **Event Compression**
   - Merge consecutive points into bezier curves
   - Send control points instead of all points

3. **Delta Sync**
   - New joiners receive compressed canvas state
   - Use operation log for recent changes only

4. **Dedicated WebSocket Server**
   - Custom server with room-based namespacing
   - Redis pub/sub for horizontal scaling

```
┌──────────────────────────────────────────────────────────┐
│                     Load Balancer                         │
└───────────────────────┬──────────────────────────────────┘
         ┌──────────────┼──────────────┐
         ▼              ▼              ▼
    ┌─────────┐    ┌─────────┐    ┌─────────┐
    │  WS 1   │    │  WS 2   │    │  WS 3   │
    └────┬────┘    └────┬────┘    └────┬────┘
         │              │              │
         └──────────────┼──────────────┘
                        ▼
                 ┌────────────┐
                 │   Redis    │
                 │  Pub/Sub   │
                 └────────────┘
```

## File Structure

```
src/
├── components/
│   └── canvas/
│       ├── Canvas.tsx        # Main canvas component
│       ├── Toolbar.tsx       # Drawing tools UI
│       ├── UserCursor.tsx    # Remote cursor display
│       └── UsersPanel.tsx    # Online users list
├── hooks/
│   ├── useCanvasDrawing.ts   # Canvas rendering logic
│   └── useCollaborativeCanvas.ts  # Real-time sync
├── types/
│   └── canvas.ts             # TypeScript interfaces
└── pages/
    └── Index.tsx             # App entry point
```
