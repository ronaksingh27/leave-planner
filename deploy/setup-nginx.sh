#!/usr/bin/env bash
# Runs on the VM as root (deploy/go.sh calls it). Adds or updates one nginx server block, for this site only.
# Other sites' files are never opened for writing. nginx is only reloaded after `nginx -t` passes; if it fails, our change is undone.
set -euo pipefail
DOMAIN="${DOMAIN:-leave-planner.duckdns.org}"; EMAIL="${EMAIL:-ronaksingh2708@gmail.com}"
SRC="$(cd "$(dirname "$0")/.." && pwd)"; ROOT=/var/www/leave-planner; STATE=/var/lib/leave-planner; COUNTS=/var/log/nginx/leave-planner-count.log; PASS=/etc/nginx/leave-planner.htpasswd
command -v nginx >/dev/null || { echo "nginx is not installed on this VM."; exit 1; }
if [ -d /etc/nginx/sites-available ] && [ -d /etc/nginx/sites-enabled ]; then CONF=/etc/nginx/sites-available/leave-planner.conf; LINK=/etc/nginx/sites-enabled/leave-planner.conf; else CONF=/etc/nginx/conf.d/leave-planner.conf; LINK=""; fi

# Files: each deploy is its own folder, and "current" switches over in one step. The last three are kept.
REL="$ROOT/releases/$(date +%Y%m%d%H%M%S)"; mkdir -p "$REL" "$ROOT/acme" "$ROOT/stats" "$STATE"
cp -a "$SRC/dist/." "$REL/"; chown -R root:root "$REL"; chmod -R a+rX "$ROOT"; rm -f "$REL/og.json"
# Pages already open still need the previous script file, so carry old hashed files over.
[ -d "$ROOT/current/a" ] && cp -an "$ROOT/current/a/." "$REL/a/" 2>/dev/null || true
ln -sfn "$REL" "$ROOT/current.new" && mv -Tf "$ROOT/current.new" "$ROOT/current"
ls -1dt "$ROOT"/releases/* | tail -n +4 | xargs -r rm -rf
command -v chcon >/dev/null && [ "$(getenforce 2>/dev/null || echo Disabled)" = Enforcing ] && chcon -R -t httpd_sys_content_t "$ROOT" || true

apply() { # write our config, test everything, reload; on failure put the old one back
  local old=""; [ -f "$CONF" ] && { old="$(mktemp)"; cp -a "$CONF" "$old"; }
  cat > "$CONF"; [ -n "$LINK" ] && ln -sfn "$CONF" "$LINK"
  if nginx -t 2>/tmp/leave-planner-nginx.txt; then systemctl reload nginx 2>/dev/null || nginx -s reload; sleep 2; [ -n "$old" ] && rm -f "$old"; return 0; fi
  cat /tmp/leave-planner-nginx.txt; if [ -n "$old" ]; then cp -a "$old" "$CONF"; else rm -f "$CONF" ${LINK:+"$LINK"}; fi
  echo "nginx refused the new config, so it was undone. The other sites are not affected."; return 1
}
V6=""; [ -s /proc/net/if_inet6 ] && V6=1
http_block() { cat <<C
server {
  listen 80;${V6:+ listen [::]:80;}
  server_name $DOMAIN;
  location /.well-known/acme-challenge/ { root $ROOT/acme; }
  location / { $1 }
}
C
}
CERT="/etc/letsencrypt/live/$DOMAIN"
if [ ! -f "$CERT/fullchain.pem" ]; then
  command -v certbot >/dev/null || { echo "certbot is not installed on this VM."; exit 1; }
  { echo "# leave-planner: written by deploy/setup-nginx.sh"; http_block "return 404;"; } | apply
  certbot certonly --webroot -w "$ROOT/acme" -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --deploy-hook "nginx -t && systemctl reload nginx"
fi

# /stats/ asks for a password. It is made once and shown once.
if [ ! -f "$PASS" ]; then PW="$(openssl rand -hex 9)"; printf 'ronak:%s\n' "$(openssl passwd -apr1 "$PW")" > "$PASS"; WWW="$(awk '$1=="user"{gsub(";","",$2);print $2}' /etc/nginx/nginx.conf)"; chown "root:$(id -gn "${WWW:-www-data}" 2>/dev/null || echo root)" "$PASS"; chmod 640 "$PASS"; fi
install -m 755 "$SRC/deploy/stats.py" "$STATE/stats.py"; touch "$COUNTS"; python3 "$STATE/stats.py" || true
[ -d /etc/cron.d ] && echo "7 * * * * root python3 $STATE/stats.py" > /etc/cron.d/leave-planner-stats

BR=""; if nginx -V 2>&1 | grep -qi brotli || ls /etc/nginx/modules-enabled/*brotli* >/dev/null 2>&1; then BR="brotli on; brotli_comp_level 6; brotli_types text/css text/javascript application/javascript application/json application/xml image/svg+xml application/manifest+json text/plain;"; fi
HEAD='add_header Strict-Transport-Security "max-age=31536000" always;
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header Permissions-Policy "geolocation=(), camera=(), microphone=()" always;
    add_header Content-Security-Policy "'"$(cat "$SRC/deploy/csp.txt")"'" always;'
{ cat <<C
# leave-planner: written by deploy/setup-nginx.sh
log_format leave_planner_count '\$time_iso8601 \$uri';   # a time and a counter name, nothing about the visitor
C
http_block "return 301 https://$DOMAIN\$request_uri;"
cat <<C
server {
  listen 443 ssl http2;${V6:+ listen [::]:443 ssl http2;}
  server_name $DOMAIN;
  ssl_certificate $CERT/fullchain.pem; ssl_certificate_key $CERT/privkey.pem; ssl_protocols TLSv1.2 TLSv1.3;
  root $ROOT/current; index index.html; error_page 404 /404.html; charset utf-8; server_tokens off;
  gzip on; gzip_vary on; gzip_comp_level 6; gzip_types text/css text/javascript application/javascript application/json application/xml image/svg+xml application/manifest+json text/plain; $BR
  types { text/html html; text/css css; text/javascript js; image/svg+xml svg; image/png png; application/json json; application/xml xml; text/plain txt; application/manifest+json webmanifest; }
  location / {
    try_files \$uri \$uri/ =404;
    add_header Cache-Control "no-cache" always;
    $HEAD
  }
  location /a/ {
    add_header Cache-Control "public, max-age=31536000, immutable" always;
    $HEAD
  }
  location ~ ^/(og/|icon) {
    add_header Cache-Control "public, max-age=86400" always;
    $HEAD
  }
  location ~ ^/c/(visit|plan|export|share)\$ { access_log $COUNTS leave_planner_count; add_header Cache-Control "no-store" always; return 204; }
  location /c/ { return 404; }
  location /stats/ { alias $ROOT/stats/; auth_basic "Leave Planner stats"; auth_basic_user_file $PASS; add_header Cache-Control "no-store" always; add_header X-Robots-Tag noindex always; }
}
C
} | apply
rm -rf "$SRC"
echo "nginx is serving https://$DOMAIN from $REL"
[ -n "${PW:-}" ] && echo "Stats: https://$DOMAIN/stats/   user: ronak   password: $PW   (shown once, save it now)" || true
