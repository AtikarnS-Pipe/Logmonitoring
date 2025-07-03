# Python System Stats API

A FastAPI-based system statistics service using `psutil` for comprehensive system monitoring.

## Features

- **Comprehensive System Metrics**: CPU, Memory, Storage, Network, and Process statistics
- **High Performance**: Built with FastAPI and psutil for efficient data collection
- **Docker Optimized**: Designed to run in containers with host system access
- **Multiple Endpoints**: Granular access to specific metric types
- **Auto-Documentation**: Interactive API docs available at `/docs`

## API Endpoints

### Main Endpoints

- `GET /` - API information and available endpoints
- `GET /health` - Health check endpoint
- `GET /stats` - Complete system statistics

### Specific Metrics

- `GET /cpu` - CPU usage, cores, and frequency information
- `GET /memory` - Memory and swap usage statistics  
- `GET /storage` - Disk usage, I/O statistics, and partition information
- `GET /network` - Network interfaces, traffic, and connection statistics
- `GET /processes` - Process count and top CPU-consuming processes

## Response Format

All endpoints return JSON in the format:
```json
{
  "success": true,
  "data": {
    // Metric data here
  }
}
```

## System Information Provided

### CPU Metrics
- Usage percentage (real-time)
- Number of cores
- CPU frequency (when available)

### Memory Metrics
- Total, used, free, and available memory
- Memory usage percentage
- Swap usage statistics

### Storage Metrics
- Disk usage for root filesystem
- Disk I/O statistics (read/write bytes and operations)
- All mounted partitions with usage details

### Network Metrics
- Total network traffic (bytes sent/received)
- Per-interface statistics
- Active network connections count

### Process Metrics
- Total process count
- Running process count
- Top 10 CPU-consuming processes

## Docker Usage

The service is designed to run in Docker with host system access:

```yaml
python-stats:
  build: 
    context: ./python-stats
    dockerfile: Dockerfile
  ports:
    - "9111:9111"
  volumes:
    - /proc:/host/proc:ro
    - /sys:/host/sys:ro
    - /:/host:ro
  environment:
    - PYTHONUNBUFFERED=1
```

## Dependencies

- FastAPI 0.104.1
- uvicorn[standard] 0.24.0
- psutil 5.9.6
- requests 2.31.0

## Development

Run locally:
```bash
cd python-stats
pip install -r requirements.txt
python main.py
```

The service will be available at `http://localhost:9111`

## Integration

This service integrates with the main API monitor system and is automatically used as the primary system metrics provider when available, with the Node.js host-stats server as a fallback. 