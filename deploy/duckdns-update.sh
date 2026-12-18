#!/usr/bin/env bash
# DuckDNS IP updater for otikon2026.duckdns.org (Linux VPS cron / systemd)
# Usage: DUCKDNS_TOKEN="your-duckdns-token-here" ./deploy/duckdns-update.sh

set -euo pipefail

if [ -z "${DUCKDNS_TOKEN:-}" ]; then
  echo "Error: Set DUCKDNS_TOKEN environment variable first." >&2
  exit 1
fi

curl -fsS "https://www.duckdns.org/update?domains=otikon2026&token=${DUCKDNS_TOKEN}&ip="
echo ""
