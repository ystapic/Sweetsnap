#!/bin/bash
# Wrapper script to start expo - handles tunnel failure gracefully
cd /app/frontend

# Try tunnel mode first, fall back to non-tunnel if it fails
yarn expo start --tunnel --port 3000 2>&1 || {
    echo "Tunnel failed, starting without tunnel..."
    yarn expo start --port 3000
}
