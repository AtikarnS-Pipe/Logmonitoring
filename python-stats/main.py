#!/usr/bin/env python3

import psutil
import platform
import time
from datetime import datetime
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

app = FastAPI(
    title="System Stats API",
    description="FastAPI service providing system statistics using psutil",
    version="1.0.0"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_cpu_stats():
    """Get CPU statistics"""
    try:
        # Get CPU usage percentage (1 second interval for accuracy)
        cpu_percent = psutil.cpu_percent(interval=1)
        cpu_count = psutil.cpu_count()
        cpu_freq = psutil.cpu_freq()
        
        return {
            "usage": round(cpu_percent, 1),
            "cores": cpu_count,
            "frequency": {
                "current": round(cpu_freq.current, 2) if cpu_freq else None,
                "min": round(cpu_freq.min, 2) if cpu_freq else None,
                "max": round(cpu_freq.max, 2) if cpu_freq else None
            } if cpu_freq else None
        }
    except Exception as e:
        print(f"Error getting CPU stats: {e}")
        return {"usage": 0, "cores": psutil.cpu_count()}

def get_memory_stats():
    """Get memory statistics"""
    try:
        memory = psutil.virtual_memory()
        swap = psutil.swap_memory()
        
        return {
            "total": round(memory.total / (1024**3), 2),
            "used": round(memory.used / (1024**3), 2),
            "free": round(memory.free / (1024**3), 2),
            "available": round(memory.available / (1024**3), 2),
            "percentage": round(memory.percent, 1),
            "swap": {
                "total": round(swap.total / (1024**3), 2),
                "used": round(swap.used / (1024**3), 2),
                "free": round(swap.free / (1024**3), 2),
                "percentage": round(swap.percent, 1)
            }
        }
    except Exception as e:
        print(f"Error getting memory stats: {e}")
        return {"total": 0, "used": 0, "free": 0, "percentage": 0}

def get_storage_stats():
    """Get storage/disk statistics"""
    try:
        disk_usage = psutil.disk_usage('/')
        disk_io = psutil.disk_io_counters()
        
        partitions = []
        for partition in psutil.disk_partitions():
            try:
                partition_usage = psutil.disk_usage(partition.mountpoint)
                partitions.append({
                    "device": partition.device,
                    "mountpoint": partition.mountpoint,
                    "fstype": partition.fstype,
                    "total": round(partition_usage.total / (1024**3), 2),
                    "used": round(partition_usage.used / (1024**3), 2),
                    "free": round(partition_usage.free / (1024**3), 2),
                    "percentage": round((partition_usage.used / partition_usage.total) * 100, 1)
                })
            except PermissionError:
                continue
        
        return {
            "total": round(disk_usage.total / (1024**3), 2),
            "used": round(disk_usage.used / (1024**3), 2),
            "free": round(disk_usage.free / (1024**3), 2),
            "percentage": round((disk_usage.used / disk_usage.total) * 100, 1),
            "io": {
                "read_bytes": disk_io.read_bytes if disk_io else 0,
                "write_bytes": disk_io.write_bytes if disk_io else 0,
                "read_count": disk_io.read_count if disk_io else 0,
                "write_count": disk_io.write_count if disk_io else 0
            } if disk_io else None,
            "partitions": partitions
        }
    except Exception as e:
        print(f"Error getting storage stats: {e}")
        return {"total": 0, "used": 0, "free": 0, "percentage": 0}

def get_network_stats():
    """Get network statistics"""
    try:
        net_io = psutil.net_io_counters()
        net_connections = len(psutil.net_connections())
        
        interfaces = {}
        for interface, stats in psutil.net_io_counters(pernic=True).items():
            interfaces[interface] = {
                "bytes_sent": stats.bytes_sent,
                "bytes_recv": stats.bytes_recv,
                "packets_sent": stats.packets_sent,
                "packets_recv": stats.packets_recv,
                "errin": stats.errin,
                "errout": stats.errout,
                "dropin": stats.dropin,
                "dropout": stats.dropout
            }
        
        return {
            "total": {
                "bytes_sent": net_io.bytes_sent,
                "bytes_recv": net_io.bytes_recv,
                "packets_sent": net_io.packets_sent,
                "packets_recv": net_io.packets_recv
            },
            "connections": net_connections,
            "interfaces": interfaces
        }
    except Exception as e:
        print(f"Error getting network stats: {e}")
        return {"total": {}, "connections": 0, "interfaces": {}}

def get_process_stats():
    """Get process statistics"""
    try:
        processes = []
        for proc in psutil.process_iter(['pid', 'name', 'cpu_percent', 'memory_percent']):
            try:
                processes.append(proc.info)
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                pass
        
        # Sort by CPU usage and get top 10
        top_processes = sorted(processes, key=lambda x: x['cpu_percent'] or 0, reverse=True)[:10]
        
        return {
            "total_count": len(processes),
            "running_count": len([p for p in psutil.process_iter() if p.status() == psutil.STATUS_RUNNING]),
            "top_processes": top_processes
        }
    except Exception as e:
        print(f"Error getting process stats: {e}")
        return {"total_count": 0, "running_count": 0, "top_processes": []}

@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "message": "System Stats API",
        "version": "1.0.0",
        "endpoints": {
            "/stats": "Complete system statistics",
            "/cpu": "CPU statistics",
            "/memory": "Memory statistics", 
            "/storage": "Storage statistics",
            "/network": "Network statistics",
            "/processes": "Process statistics",
            "/health": "Health check"
        }
    }

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "uptime": time.time() - psutil.boot_time()
    }

@app.get("/stats")
async def get_system_stats():
    """Get complete system statistics"""
    try:
        boot_time = datetime.fromtimestamp(psutil.boot_time())
        
        stats = {
            "timestamp": datetime.now().isoformat(),
            "boot_time": boot_time.isoformat(),
            "uptime": round(time.time() - psutil.boot_time(), 2),
            "platform": {
                "system": platform.system(),
                "node": platform.node(),
                "release": platform.release(),
                "version": platform.version(),
                "machine": platform.machine(),
                "processor": platform.processor()
            },
            "cpu": get_cpu_stats(),
            "memory": get_memory_stats(),
            "storage": get_storage_stats(),
            "network": get_network_stats(),
            "processes": get_process_stats()
        }
        
        return {"success": True, "data": stats}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting system stats: {str(e)}")

@app.get("/cpu")
async def get_cpu():
    """Get CPU statistics only"""
    try:
        return {"success": True, "data": get_cpu_stats()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting CPU stats: {str(e)}")

@app.get("/memory")
async def get_memory():
    """Get memory statistics only"""
    try:
        return {"success": True, "data": get_memory_stats()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting memory stats: {str(e)}")

@app.get("/storage")
async def get_storage():
    """Get storage statistics only"""
    try:
        return {"success": True, "data": get_storage_stats()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting storage stats: {str(e)}")

@app.get("/network")
async def get_network():
    """Get network statistics only"""
    try:
        return {"success": True, "data": get_network_stats()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting network stats: {str(e)}")

@app.get("/processes")
async def get_processes():
    """Get process statistics only"""
    try:
        return {"success": True, "data": get_process_stats()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting process stats: {str(e)}")

if __name__ == "__main__":
    print("🐍 Starting Python System Stats API...")
    print("📊 Using psutil for system metrics")
    
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=9111,
        log_level="info"
    ) 