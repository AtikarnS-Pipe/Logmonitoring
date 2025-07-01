#!/bin/bash

# API Testing Script for Container Log Monitor
# Usage: ./test-api.sh [BASE_URL]
# Example: ./test-api.sh http://localhost:5001

BASE_URL=${1:-"http://localhost:5001"}
echo "🧪 Testing API endpoints at: $BASE_URL"
echo "================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to test an endpoint
test_endpoint() {
    local method=$1
    local endpoint=$2
    local expected_status=${3:-200}
    local data=$4
    
    echo -n "Testing $method $endpoint ... "
    
    if [ "$method" = "GET" ]; then
        response=$(curl -s -w "HTTPSTATUS:%{http_code}" "$BASE_URL$endpoint")
    else
        response=$(curl -s -w "HTTPSTATUS:%{http_code}" -X "$method" -H "Content-Type: application/json" -d "$data" "$BASE_URL$endpoint")
    fi
    
    http_code=$(echo $response | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
    body=$(echo $response | sed -e 's/HTTPSTATUS:.*//g')
    
    if [ "$http_code" -eq "$expected_status" ]; then
        echo -e "${GREEN}✅ PASS${NC} ($http_code)"
    else
        echo -e "${RED}❌ FAIL${NC} ($http_code, expected $expected_status)"
        echo "Response: $body"
    fi
}

# Health check
echo "1. Health Check"
test_endpoint "GET" "/api/health"
echo ""

# Get containers
echo "2. Get Containers List"
test_endpoint "GET" "/api/docker/containers" 
echo ""

# Get monitoring status
echo "3. Get Monitoring Status"
test_endpoint "GET" "/api/docker/monitor/status"
echo ""

# Get detailed status  
echo "4. Get Detailed Status"
test_endpoint "GET" "/api/docker/monitor/status/detailed"
echo ""

# Test with a specific container (if any exist)
echo "5. Testing with first available container..."
containers_response=$(curl -s "$BASE_URL/api/docker/containers")
container_id=$(echo "$containers_response" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -n "$container_id" ]; then
    echo "Found container ID: $container_id"
    
    echo "5a. Get Container Details"
    test_endpoint "GET" "/api/docker/containers/$container_id"
    
    echo "5b. Get Container Logs"
    test_endpoint "GET" "/api/docker/containers/$container_id/logs"
    
    echo "5c. Check Lock Status"
    test_endpoint "GET" "/api/docker/containers/$container_id/monitor/lock-status"
    
    echo "5d. Get Monitor Status"
    test_endpoint "GET" "/api/docker/containers/$container_id/monitor/status"
    
    echo "5e. Start Log Monitoring"
    test_endpoint "POST" "/api/docker/containers/$container_id/monitor/start"
    
    echo "5f. Check if monitoring started"
    test_endpoint "GET" "/api/docker/containers/$container_id/monitor/status"
    
    echo "5g. Get Log History"
    test_endpoint "GET" "/api/docker/containers/$container_id/monitor/logs"
    
    echo "5h. Stop Log Monitoring"
    test_endpoint "POST" "/api/docker/containers/$container_id/monitor/stop"
    
else
    echo "❌ No containers found to test with"
fi

echo ""
echo "🔍 Testing complete!"
echo "If you see 500 errors, check the container logs with: docker compose logs container-log-monitor" 