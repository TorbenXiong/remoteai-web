#!/bin/sh
# Run inside the final image. Vite preview uses its own MIME table.
set -eu
nginx -t
nginx
trap 'nginx -s quit' EXIT
cd /usr/share/nginx/html

check_type() {
  echo "Checking $1 ($2)"
  test -f "$1"
  headers=$(wget -S -O /dev/null "http://127.0.0.1/$1" 2>&1)
  printf '%s\n' "$headers" | grep -F "Content-Type: $2"
  case "$1" in
    assets/*) printf '%s\n' "$headers" | grep -F "Cache-Control: public, max-age=31536000, immutable" ;;
  esac
}

check_type app.webmanifest application/manifest+json
check_type index.html text/html
for file in assets/index-*.css; do
  check_type "$file" text/css
done
for file in assets/index-*.js assets/modules/pdf.worker.min-*.mjs; do
  check_type "$file" application/javascript
done
