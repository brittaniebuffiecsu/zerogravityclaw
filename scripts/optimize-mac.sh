#!/bin/bash
cd "$(dirname "$0")/.."
echo "🚀 Starting ZeroZeroGravityClaw Mac Optimizer..."
npm run mac:optimizer
echo ""
echo "✅ Optimization complete! Press any key to exit."
read -n 1
