#!/bin/bash

# Host-side system stats script for macOS
# This script gets real system stats from the macOS host

# Get CPU usage using top command
get_cpu_usage() {
    # Get CPU usage from top command - sum user + system usage
    cpu_output=$(top -l 1 | grep "CPU usage")
    user_usage=$(echo "$cpu_output" | awk '{print $3}' | sed 's/%//')
    sys_usage=$(echo "$cpu_output" | awk '{print $5}' | sed 's/%//')
    total_usage=$(echo "scale=1; $user_usage + $sys_usage" | bc)
    cpu_cores=$(sysctl -n hw.ncpu)
    
    echo "{\"usage\": $total_usage, \"cores\": $cpu_cores}"
}

# Get memory usage using vm_stat for accurate calculation
get_memory_usage() {
    # Get memory stats from vm_stat
    vm_stat_output=$(vm_stat)
    
    # Parse vm_stat output
    page_size=$(echo "$vm_stat_output" | grep "page size" | awk '{print $8}')
    total_memory=$(sysctl -n hw.memsize)
    
    # Calculate memory usage from vm_stat - handle dots in numbers
    pages_free=$(echo "$vm_stat_output" | grep "Pages free" | awk '{print $3}' | sed 's/\.//')
    pages_active=$(echo "$vm_stat_output" | grep "Pages active" | awk '{print $3}' | sed 's/\.//')
    pages_inactive=$(echo "$vm_stat_output" | grep "Pages inactive" | awk '{print $3}' | sed 's/\.//')
    pages_speculative=$(echo "$vm_stat_output" | grep "Pages speculative" | awk '{print $3}' | sed 's/\.//')
    pages_wired=$(echo "$vm_stat_output" | grep "Pages wired down" | awk '{print $4}' | sed 's/\.//')
    pages_compressed=$(echo "$vm_stat_output" | grep "Pages occupied by compressor" | awk '{print $5}' | sed 's/\.//')
    
    # Convert to bytes using bc
    free_bytes=$(echo "$pages_free * $page_size" | bc)
    active_bytes=$(echo "$pages_active * $page_size" | bc)
    inactive_bytes=$(echo "$pages_inactive * $page_size" | bc)
    speculative_bytes=$(echo "$pages_speculative * $page_size" | bc)
    wired_bytes=$(echo "$pages_wired * $page_size" | bc)
    compressed_bytes=$(echo "$pages_compressed * $page_size" | bc)
    
    # Calculate used and available memory
    # Used = Active + Wired + Compressed (matches Activity Monitor)
    used_memory=$(echo "$active_bytes + $wired_bytes + $compressed_bytes" | bc)
    available_memory=$(echo "$free_bytes + $inactive_bytes + $speculative_bytes" | bc)
    
    # Convert to GB (force bc to output float)
    total_gb=$(echo "scale=2; $total_memory / 1073741824" | bc)
    used_gb=$(echo "scale=2; $used_memory / 1073741824" | bc)
    free_gb=$(echo "scale=2; $available_memory / 1073741824" | bc)
    percentage=$(echo "scale=0; ($used_memory * 100) / $total_memory" | bc)
    
    echo "{\"total\": $total_gb, \"used\": $used_gb, \"free\": $free_gb, \"percentage\": $percentage}"
}

# Get storage usage using df for the main data volume
get_storage_usage() {
    # Get storage stats from df command for the main data volume
    # On macOS, the main data is usually on /System/Volumes/Data
    df_output=$(df /System/Volumes/Data | tail -1)
    
    # Parse df output (format: Filesystem 512-blocks Used Available Capacity Mounted)
    total_blocks=$(echo "$df_output" | awk '{print $2}')
    used_blocks=$(echo "$df_output" | awk '{print $3}')
    available_blocks=$(echo "$df_output" | awk '{print $4}')
    
    # Convert 512-byte blocks to GB
    total_gb=$(echo "scale=2; ($total_blocks * 512) / 1073741824" | bc)
    used_gb=$(echo "scale=2; ($used_blocks * 512) / 1073741824" | bc)
    free_gb=$(echo "scale=2; ($available_blocks * 512) / 1073741824" | bc)
    percentage=$(echo "scale=0; ($used_blocks * 100) / $total_blocks" | bc)
    
    echo "{\"total\": $total_gb, \"used\": $used_gb, \"free\": $free_gb, \"percentage\": $percentage}"
}

# Main function
main() {
    case "$1" in
        "cpu")
            get_cpu_usage
            ;;
        "memory")
            get_memory_usage
            ;;
        "storage")
            get_storage_usage
            ;;
        "all")
            echo "{"
            echo "  \"cpu\": $(get_cpu_usage),"
            echo "  \"memory\": $(get_memory_usage),"
            echo "  \"storage\": $(get_storage_usage)"
            echo "}"
            ;;
        *)
            echo "Usage: $0 {cpu|memory|storage|all}"
            exit 1
            ;;
    esac
}

main "$@" 