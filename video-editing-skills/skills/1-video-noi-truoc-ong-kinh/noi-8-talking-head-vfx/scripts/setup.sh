#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
npm ci --ignore-scripts --no-fund --no-audit --prefer-offline
exec scripts/doctor.sh
