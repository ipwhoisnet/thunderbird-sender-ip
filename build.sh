#!/bin/sh
# Makes dist/ipwhois-net-sender-ip-<version>.xpi for addons.thunderbird.net
set -e
cd "$(dirname "$0")"
v=$(python3 -c "import json;print(json.load(open('src/manifest.json'))['version'])")
mkdir -p dist
rm -f "dist/ipwhois-net-sender-ip-$v.xpi"
(cd src && zip -qr -X "../dist/ipwhois-net-sender-ip-$v.xpi" . -x '.*')
echo "dist/ipwhois-net-sender-ip-$v.xpi"
