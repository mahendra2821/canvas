# Real-Time Collaborative Drawing Canvas

A multi-user drawing application where multiple people can draw simultaneously on the same canvas with real-time synchronization.

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:5173`

## 🎨 Features

### Drawing Tools
- **Brush Tool** - Press `B` or click the brush icon
- **Eraser Tool** - Press `E` or click the eraser icon
- **Colors** - 10 color options including black and white
- **Stroke Width** - 5 different sizes (2, 4, 8, 12, 20)

### Real-Time Collaboration
- See other users' drawings as they draw (not after they finish)
- Live cursor positions with user names
- User presence panel showing who's online
- Automatic user color assignment

### Global Undo/Redo
- `Ctrl+Z` to undo (works globally)
- `Ctrl+Shift+Z` or `Ctrl+Y` to redo
- Full operation history with conflict resolution

## 📱 Testing with Multiple Users

1. Open the app in multiple browser tabs/windows
2. Each tab will be assigned a unique user identity and color
3. Draw in one tab and watch it appear in real-time in others
4. Test undo/redo to see global history synchronization

## 🏗️ Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed technical documentation including:
- Data flow diagrams
- WebSocket protocol
- Undo/redo strategy
- Performance optimizations

## ⚡ Technology Stack

- **Frontend**: React + TypeScript + Vite
- **Real-time**: Supabase Realtime (Broadcast + Presence)
- **Styling**: Tailwind CSS
- **Canvas**: Native HTML5 Canvas API (no libraries)

## ⚠️ Known Limitations

- Undo/redo history is session-based (resets on refresh)
- Maximum canvas size limited by browser memory
- High-latency connections may see slight drawing delays

## 📊 Time Spent

- Design system & UI: ~1 hour
- Canvas drawing engine: ~2 hours
- Real-time synchronization: ~2 hours
- Testing & polish: ~1 hour
- **Total: ~6 hours**
