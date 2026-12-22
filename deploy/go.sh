#!/usr/bin/env bash
# Puts the site live. Run on your Mac from the project folder:  bash deploy/go.sh
# Uploads dist/ to the VM and runs deploy/setup-nginx.sh there. Safe to run again for every update.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST="${HOST:-92.4.90.120}"; DOMAIN="${DOMAIN:-leave-planner.duckdns.org}"
[ -f dist/index.html ] || { echo "dist/ is missing. Run: npm ci && npm run build"; exit 1; }

echo "1/4  Checking that $DOMAIN points to $HOST"
lookup() { { command -v dig >/dev/null && dig +short "$DOMAIN" A || host -t A "$DOMAIN" | awk '/has address/{print $NF}'; } | tail -1; }
for try in $(seq 1 20); do
  GOT="$(lookup || true)"; [ "$GOT" = "$HOST" ] && break
  [ "$try" = 20 ] && { echo "Still pointing to '${GOT:-nothing}' after 10 minutes. Fix it at duckdns.org, then run this again."; exit 1; }
  echo "     It points to '${GOT:-nothing}' for now. Trying again in 30 seconds ($try/20)"; sleep 30
done

echo "2/4  Finding a way in"
SSH_OPTS=(-o ConnectTimeout=10 -o BatchMode=yes -o StrictHostKeyChecking=accept-new); TARGET=""
KEYS=(); [ -n "${KEY:-}" ] && KEYS+=("$KEY"); for k in "$HOME"/.ssh/* "$HOME"/keys/*; do [ -f "$k" ] && head -c 40 "$k" 2>/dev/null | grep -q "PRIVATE KEY" && KEYS+=("$k"); done
for u in ${VM_USER:-ubuntu opc}; do
  if ssh "${SSH_OPTS[@]}" "$u@$HOST" true 2>/dev/null; then TARGET="$u@$HOST"; break; fi
  for k in ${KEYS[@]+"${KEYS[@]}"}; do if ssh "${SSH_OPTS[@]}" -o IdentitiesOnly=yes -i "$k" "$u@$HOST" true 2>/dev/null; then TARGET="$u@$HOST"; SSH_OPTS+=(-o IdentitiesOnly=yes -i "$k"); break 2; fi; done
done
[ -n "$TARGET" ] || { echo "Could not log in to $HOST. Tell me the key and user: KEY=~/path/to/key VM_USER=ubuntu bash deploy/go.sh"; exit 1; }
echo "     Logged in as $TARGET"

echo "3/4  Uploading"
COPYFILE_DISABLE=1 tar czf - dist deploy | ssh "${SSH_OPTS[@]}" "$TARGET" 'rm -rf ~/leave-planner-upload && mkdir -p ~/leave-planner-upload && tar xzf - -C ~/leave-planner-upload'

echo "4/4  Setting up nginx for this site only"
ssh "${SSH_OPTS[@]}" "$TARGET" "sudo DOMAIN='$DOMAIN' bash ~/leave-planner-upload/deploy/setup-nginx.sh"

echo "Checking the live site"
BAD=0; for u in / /long-weekends-2027/maharashtra/ /sitemap.xml; do C="$(curl -s -m 20 -o /dev/null -w '%{http_code}' "https://$DOMAIN$u" || true)"; echo "     $C  $u"; [ "$C" = 200 ] || BAD=1; done
if [ "$BAD" = 0 ]; then echo "Live: https://$DOMAIN"; else echo "The server is set up, but the site did not answer from here. If this stays, check that ports 80 and 443 are open in the VM's firewall and Oracle security list."; exit 1; fi
