# API Monitor Client (Vite)

A modern React frontend for monitoring Docker container APIs, built with Vite for optimal performance and development experience.

## 🚀 Migration to Vite

This project has been successfully migrated from Create React App to Vite for:
- ⚡ **Faster Development**: Lightning-fast HMR and dev server startup
- 🔧 **Better Build Performance**: Optimized production builds with code splitting
- 📦 **Modern Tooling**: ES modules, TypeScript support, and modern JavaScript features
- 🎯 **Optimized Dependencies**: Smaller bundle sizes and better tree-shaking

## 🛠️ Tech Stack

- **React 18** - Modern React with hooks and concurrent features
- **Vite 5** - Next-generation frontend build tool
- **Tailwind CSS** - Utility-first CSS framework
- **Lucide React** - Beautiful icon library
- **Socket.IO Client** - Real-time communication
- **Axios** - HTTP client for API requests
- **Recharts** - Charting library for data visualization

## 📁 Project Structure

```
client/
├── index.html          # Entry HTML file (moved from public/)
├── vite.config.js       # Vite configuration
├── src/
│   ├── main.jsx         # Application entry point (was index.js)
│   ├── App.jsx          # Main application component
│   ├── index.css        # Global styles with Tailwind
│   ├── components/      # React components (.jsx)
│   │   ├── ServerList.jsx
│   │   ├── ContainerList.jsx
│   │   └── LogMonitoringDashboard.jsx
│   └── services/        # API and socket services
│       ├── api.js
│       └── socketService.js
├── dist/               # Production build output
└── package.json        # Dependencies and scripts
```

## 🏃‍♂️ Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation
```bash
npm install
```

### Development
```bash
npm run dev
# Starts development server on http://localhost:3001 (or your VITE_CLIENT_PORT)
```

### Production Build
```bash
npm run build
# Builds optimized production bundle to dist/
```

### Preview Production Build
```bash
npm run preview
# Preview the production build locally
```

### Linting
```bash
npm run lint
# Run ESLint for code quality checks
```

## ⚙️ Configuration

### Vite Configuration
The `vite.config.js` includes:
- React plugin for JSX support
- Development server proxy for API calls
- Optimized build settings with code splitting
- Performance optimizations for dependencies

### Development Server Proxy
API calls are automatically proxied to your backend server (configured via `VITE_SERVER_PORT`):
- `/api/*` - REST API endpoints
- `/socket.io/*` - Socket.IO WebSocket connections
- Default: `http://localhost:5555` (or your custom `VITE_SERVER_PORT`)

### Environment Variables
Create a `.env` file for environment-specific configurations:
```env
# Port configuration
VITE_CLIENT_PORT=3001
VITE_SERVER_PORT=5555

# Optional: Override API and Socket URLs (defaults to localhost with VITE_SERVER_PORT)
VITE_API_URL=http://localhost:5555
VITE_SOCKET_URL=http://localhost:5555  # Optional: separate socket URL

# Development mode
VITE_NODE_ENV=development
```

## 🔧 Key Migration Changes

### File Changes
- `src/index.js` → `src/main.jsx`
- `src/App.js` → `src/App.jsx` 
- All component files: `.js` → `.jsx`
- `public/index.html` → `index.html` (root level)

### Configuration Updates
- **package.json**: Updated scripts and dependencies
- **Vite config**: New build configuration
- **Tailwind**: Updated for Vite file structure
- **ESLint**: Modern configuration for Vite/React

### Bundle Optimization
The build now creates optimized chunks:
- `vendor.js` - React and React DOM
- `ui.js` - UI components (Lucide icons)
- `charts.js` - Chart library (Recharts)
- `network.js` - Network libraries (Axios, Socket.IO)

## 🚀 Performance Improvements

### Development
- **Cold start**: ~2-3x faster than CRA
- **HMR**: Near-instant hot module replacement
- **Build time**: Significantly reduced

### Production
- **Bundle size**: Optimized with tree-shaking and code splitting
- **Load time**: Faster initial page loads
- **Caching**: Better browser caching with content-based hashing

## 🔗 API Integration

The frontend connects to the Node.js backend API:
- **REST API**: Container and server management
- **WebSocket**: Real-time log streaming
- **Proxy**: Development server proxies API calls seamlessly

## 🎨 Features

- **Server Management**: Add, remove, and monitor Docker servers
- **Container Listing**: View containers with sorting and filtering
- **Real-time Logs**: Live log streaming with WebSocket
- **Server Stats**: CPU, RAM, storage, and container statistics
- **Dark Mode**: Toggle between light and dark themes
- **Responsive Design**: Works on desktop and mobile devices

## 📝 Scripts Reference

- `npm run dev` - Start development server with HMR
- `npm run build` - Create production build
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint code quality checks

## 🐛 Troubleshooting

### Build Issues
- Clear `node_modules` and reinstall: `rm -rf node_modules package-lock.json && npm install`
- Check Node.js version: Requires Node.js 18+

### Development Server Issues
- Ensure backend API is running on your configured port (default: 5555)
- Check proxy configuration in `vite.config.js`
- Verify environment variables in `.env` file are set correctly
- Make sure `VITE_SERVER_PORT` matches your backend server port

---

Built with ❤️ using Vite and React 