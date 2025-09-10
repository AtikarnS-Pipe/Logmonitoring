# Multi-stage build for API Monitor application

# Stage 1: Build React client
FROM node:18-alpine AS client-builder

WORKDIR /app/client

# Copy client package files
COPY client/package*.json ./

# Install client dependencies
RUN npm ci --only=production

# Copy client source code
COPY client/ ./

# Build the React application
RUN npm run build

# Stage 2: Setup Express server
FROM node:18-alpine AS server-builder

WORKDIR /app

# Copy server package files
COPY package*.json ./
COPY server/package*.json ./server/

# Install server dependencies
RUN npm install --omit=dev

# Copy server source code
COPY server/ ./server/

# Copy scripts directory
COPY scripts/ ./scripts/

# Stage 3: Production image
FROM --platform=linux/amd64 node:18-alpine

# Install required packages
RUN apk add --no-cache curl

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY server/package*.json ./server/

# Install dependencies
RUN npm install --omit=dev

# Copy server source code
COPY server/ ./server/

# Copy scripts directory
COPY scripts/ ./scripts/

# Copy startup script explicitly and debug
COPY scripts/start.sh /usr/local/bin/start.sh
RUN ls -la /usr/local/bin/start.sh
RUN sed -i 's/\r$//' /usr/local/bin/start.sh && chmod +x /usr/local/bin/start.sh
RUN ls -la /usr/local/bin/start.sh

# Expose port
EXPOSE 5555

# Add health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:5555/api/health || exit 1

# Use startup script that handles Docker socket permissions
CMD ["/usr/local/bin/start.sh"] 
