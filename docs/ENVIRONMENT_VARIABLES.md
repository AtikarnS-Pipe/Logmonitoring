# Environment Variables Reference

This document lists all environment variables used in the Container Log Monitor project.

## 📋 **Summary**

This project uses **7 environment variables** across backend, frontend, and deployment:

| Variable | Used In | Default | Description |
|----------|---------|---------|-------------|
| `NODE_ENV` | Backend + Frontend | `production` | Application environment |
| `PORT` | Backend + Docker | `5001` | Server port mapping |
| `REACT_APP_API_URL` | Frontend | `''` (development) | Frontend API base URL |
| `REACT_APP_SERVER_URL` | Frontend | `http://localhost:5001` | WebSocket server URL |

---

## 🔧 **Backend Environment Variables**

### **Required by server/index.js:**

#### **`PORT`**
- **File**: `server/index.js:66`
- **Usage**: `const PORT = process.env.PORT || 5001;`
- **Default**: `5001`
- **Description**: Port where the Node.js API server listens
- **Example**: `PORT=5555`

#### **`NODE_ENV`**
- **File**: `server/index.js:4` (via dotenv)
- **Usage**: Loaded by `require('dotenv').config()`
- **Default**: `undefined` (but docker-compose sets to `production`)
- **Description**: Application environment mode
- **Values**: `development`, `production`, `test`
- **Example**: `NODE_ENV=production`

---

## 🌐 **Frontend Environment Variables**

### **React App Variables (prefix: REACT_APP_):**

#### **`REACT_APP_API_URL`**
- **File**: `client/src/services/api.js:155`
- **Usage**: `process.env.REACT_APP_API_URL || (development ? '' : 'http://localhost:5001')`
- **Default**: 
  - Development: `''` (uses proxy)
  - Production: `'http://localhost:5001'`
- **Description**: Base URL for API calls from frontend
- **Example**: `REACT_APP_API_URL=https://api.example.com`

#### **`REACT_APP_SERVER_URL`**
- **File**: `client/src/services/socketService.js:15`
- **Usage**: `process.env.REACT_APP_SERVER_URL || (development ? 'http://localhost:5001' : window.location.origin)`
- **Default**: 
  - Development: `'http://localhost:5001'`
  - Production: `window.location.origin`
- **Description**: WebSocket server URL for real-time log streaming
- **Example**: `REACT_APP_SERVER_URL=wss://api.example.com`

#### **`NODE_ENV` (Frontend)**
- **File**: `client/src/services/api.js:156` + `client/src/services/socketService.js:16`
- **Usage**: `process.env.NODE_ENV === 'development'`
- **Default**: Set by React Scripts
- **Description**: Determines frontend behavior (proxy vs direct URLs)
- **Values**: `development`, `production`

---

## 🐳 **Docker Environment Variables**

### **Docker Compose Configuration:**

#### **`PORT` (Host Port)**
- **File**: `docker-compose.yml:5`
- **Usage**: `"${PORT:-5001}:5001"`
- **Default**: `5001`
- **Description**: Host port mapping for external access
- **Example**: `PORT=5555` maps host:5555 → container:5001

#### **`NODE_ENV` (Container)**
- **File**: `docker-compose.yml:9`
- **Usage**: `environment: - NODE_ENV=production`
- **Default**: `production`
- **Description**: Forces production mode inside container

#### **`PORT` (Container)**
- **File**: `docker-compose.yml:10`
- **Usage**: `environment: - PORT=5001`
- **Default**: `5001`
- **Description**: Internal container port (always 5001)

---

## 📂 **Environment Files**

### **.env File Support**
- **Backend**: ✅ Supported via `require('dotenv').config()`
- **Frontend**: ✅ Supported by React Scripts
- **Location**: Project root (for backend) or `client/` (for frontend)

### **Gitignore Status**
- `.env` files are **excluded** from git (see `.gitignore:1`)
- `.dockerignore` excludes env files from Docker builds

---

## 🛠️ **Development Setup**

### **Local Development**
```bash
# Backend (.env in project root)
NODE_ENV=development
PORT=5001

# Frontend (.env in client/ directory) 
REACT_APP_API_URL=http://localhost:5001
REACT_APP_SERVER_URL=http://localhost:5001
PORT=3001
```

### **Production Setup**
```bash
# Backend (.env in project root)
NODE_ENV=production
PORT=5555

# Frontend (build-time environment)
REACT_APP_API_URL=https://demo.tcctech.uk
REACT_APP_SERVER_URL=https://demo.tcctech.uk
```

---

## 🚀 **Deployment Examples**

### **Docker Compose**
```bash
# Set host port via environment
PORT=5555 docker compose up -d

# Or create .env file
echo 'PORT=5555' > .env
echo 'NODE_ENV=production' >> .env
docker compose up -d
```

### **Direct Docker Run**
```bash
docker run -d \
  -p 5555:5001 \
  -e NODE_ENV=production \
  -e PORT=5001 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  container-log-monitor
```

---

## 🔍 **Environment Detection**

The application automatically detects environment:

| Environment | Detection Method |
|-------------|------------------|
| **Development** | `NODE_ENV !== 'production'` |
| **Production** | `NODE_ENV === 'production'` |
| **Local Frontend** | React Scripts dev server |
| **Built Frontend** | Static files served by web server |

---

## ⚠️ **Important Notes**

1. **Container Restart Required**: Changing `.env` requires `docker compose restart`
2. **Frontend Build-Time**: `REACT_APP_*` variables are embedded at build time
3. **Port Mapping**: `PORT` affects host mapping, internal port stays 5001
4. **WebSocket URLs**: Must match the domain serving your application
5. **CORS**: Production may need CORS configuration for cross-domain requests

---

## 🧪 **Testing Environment**

Use the diagnostic script to check current environment:

```bash
./scripts/env-debug.sh
```

This will show all current environment variable values and help debug configuration issues. 