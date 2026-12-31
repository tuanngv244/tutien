#!/usr/bin/env bash
# Cửu Khê Giới · Vụ Mạch. Deploy game + Nginx + TLS for filemdf.site.
set -Eeuo pipefail
cd "$(dirname "$0")"
project_dir=$PWD
domain=${GAME_DOMAIN:-filemdf.site}
[[ $domain =~ ^[A-Za-z0-9.-]+$ ]] || { echo "GAME_DOMAIN không hợp lệ." >&2; exit 2; }
public="https://$domain"
runtime=/opt/cuukhe-runtime
nginx_source=${NGINX_CONFIG:-deploy/nginx/$domain.conf}
ssl_dir=${SSL_DIR:-$project_dir/ssl}
ssl_archive=${SSL_ZIP_FILE:-}
if [[ -z $ssl_archive ]]; then
  for candidate in "$project_dir/ssl.zip" "$project_dir/deploy/ssl.zip" "$runtime/ssl.zip"; do
    if [[ -f $candidate ]]; then ssl_archive=$candidate; break; fi
  done
fi
mode=deploy
if (( $# )); then mode=$1; shift; fi
if (( $# )) || [[ $mode != deploy && $mode != --check && $mode != --diagnose && $mode != --duckpilot ]]; then
  echo "Usage: sudo bash deploy.sh [--check|--diagnose|--duckpilot]" >&2; exit 2
fi
fail(){ echo "$*" >&2; exit 1; }
# Keep the HTTP status and selected diagnostics even when an upstream returns
# an error. Never dump a public response body, cookies or arbitrary headers.
check_public(){
  local path=$1 expected=$2 match=$3 status ray location
  shift 3
  if ! status=$(curl -sS --max-time 10 -D "$stage/headers" -o "$stage/body" -w '%{http_code}' "$@" "$public$path"); then
    echo "$public$path — không kết nối được. Kiểm tra lỗi curl ở trên." >&2
    return 1
  fi
  echo "$public$path — HTTP $status"
  location=$(awk 'tolower($1)=="location:" {sub(/^[[:space:]]*/,"",$2); print $2; exit}' "$stage/headers")
  if grep -Eiq '^cf-mitigated:[[:space:]]*challenge[[:space:]]*$' "$stage/headers"; then
    echo "Cloudflare yêu cầu xác minh trình duyệt. Tra sự kiện theo Ray ID và IP của VPS." >&2
  elif [[ $status =~ ^30[1278]$ && $location == "$public$path" ]]; then
    echo "Cloudflare đang tạo vòng lặp HTTPS: origin trả redirect HTTP→HTTPS cho chính URL này." >&2
    echo "Đổi SSL/TLS mode của filemdf.site trên Cloudflare thành Full (strict), rồi chạy lại deploy.sh." >&2
  elif [[ $status =~ ^30[1278]$ ]]; then
    echo "Tên miền chuyển hướng tới ${location:-địa chỉ không xác định}; kiểm tra Redirect Rules/Ingress của Cloudflare." >&2
  elif [[ $status == 403 ]] && grep -Fq '"code":"ORIGIN_REJECTED"' "$stage/body"; then
    echo 'Game trả ORIGIN_REJECTED. Kiểm tra Host, Origin và hai dòng trong location của Nginx:' >&2
    echo '  proxy_set_header Host $host;' >&2
    echo '  proxy_set_header X-Real-IP $remote_addr;' >&2
  elif [[ $status == "$expected" ]] && grep -Fq "$match" "$stage/body"; then
    return 0
  elif [[ $status == 403 ]]; then
    echo "403 không có mã ORIGIN_REJECTED. Đối chiếu log Nginx và sự kiện Cloudflare tại thời điểm này." >&2
  elif [[ $path == /health ]] && grep -Fiq '<title>DuckPilot' "$stage/body"; then
    echo "Tên miền đang trả trang DuckPilot, chưa thấy JSON của game." >&2
  elif grep -Eiq '^server:[[:space:]]*Vercel[[:space:]]*$|^x-vercel-id:' "$stage/headers"; then
    echo "Tên miền vẫn do Vercel phục vụ. Trỏ DNS filemdf.site về VPS và nạp deploy/nginx/filemdf.site.conf trước khi triển khai." >&2
  else
    echo "Phản hồi không khớp game (cần HTTP $expected). Kiểm tra định tuyến $path và bộ nhớ đệm." >&2
  fi
  ray=$(awk 'tolower($1)=="cf-ray:" {gsub(/[^a-zA-Z0-9-]/,"",$2); print $2}' "$stage/headers")
  if [[ -n $ray ]]; then echo "Cloudflare Ray ID: $ray" >&2; fi
  return 1
}
if [[ $mode == --diagnose ]]; then
  stage=$(mktemp -d)
  trap 'rm -rf -- "$stage"' EXIT
  echo "Chỉ kiểm tra /health của dịch vụ hiện tại, không chuyển dịch vụ."
  check_public /health 200 '"status":"ok"'
  exit 0
fi
stack(){ docker compose --env-file /dev/null -p cuukhe -f "$runtime/compose.yaml" "$@"; }
service(){ docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$1"; }
nginx_reload(){
  if command -v systemctl >/dev/null && systemctl is-system-running >/dev/null 2>&1; then
    systemctl reload nginx
  else
    nginx -s reload
  fi
}
save_nginx_entry(){
  local source=$1 backup=$2
  if [[ -e $source || -L $source ]]; then cp -a "$source" "$backup"; else : >"$backup.missing"; fi
}
restore_nginx_entry(){
  local destination=$1 backup=$2
  rm -rf -- "$destination"
  if [[ -e $backup ]]; then
    install -d "$(dirname "$destination")"
    cp -a "$backup" "$destination"
  fi
}
nginx_touched=false
nginx_backup=""
nginx_config_destination=""
nginx_enabled_destination=""
tls_destination=/etc/nginx/filemdf_ssl
restore_nginx(){
  [[ -n $nginx_backup && $nginx_touched == true ]] || return 0
  echo "Khôi phục Nginx/TLS sau khi deploy lỗi." >&2
  restore_nginx_entry "$nginx_config_destination" "$nginx_backup/config"
  if [[ -n $nginx_enabled_destination ]]; then
    restore_nginx_entry "$nginx_enabled_destination" "$nginx_backup/enabled"
  fi
  restore_nginx_entry "$tls_destination/cert.pem" "$nginx_backup/cert.pem"
  restore_nginx_entry "$tls_destination/private.key" "$nginx_backup/private.key"
  nginx -t >/dev/null 2>&1 && nginx_reload >/dev/null 2>&1 || true
}
resolve_tls(){
  local cert_source=${SSL_CERT_FILE:-} key_source=${SSL_KEY_FILE:-} extracted
  if [[ -z $cert_source && -z $key_source && -f "$ssl_dir/cert.pem" && -f "$ssl_dir/private.key" ]]; then
    cert_source="$ssl_dir/cert.pem"
    key_source="$ssl_dir/private.key"
  elif [[ -z $cert_source && -z $key_source && -n $ssl_archive && -f $ssl_archive ]]; then
    command -v unzip >/dev/null || fail "Có ssl.zip nhưng VPS thiếu unzip."
    extracted="$stage/tls"
    install -d -m 0700 "$extracted"
    unzip -p "$ssl_archive" ssl/cert.pem >"$extracted/cert.pem" 2>/dev/null || fail "$ssl_archive thiếu ssl/cert.pem."
    unzip -p "$ssl_archive" ssl/private.key >"$extracted/private.key" 2>/dev/null || fail "$ssl_archive thiếu ssl/private.key."
    cert_source="$extracted/cert.pem"
    key_source="$extracted/private.key"
  fi
  [[ -s $cert_source && -s $key_source ]] || fail "Không thấy chứng chỉ. Đã kiểm tra $ssl_dir/cert.pem + $ssl_dir/private.key và ${ssl_archive:-$project_dir/ssl.zip}. Nếu dùng git clone, hãy chép ssl.zip riêng cạnh deploy.sh trên VPS."
  command -v openssl >/dev/null || fail "Thiếu openssl để kiểm tra TLS."
  openssl x509 -in "$cert_source" -noout >/dev/null || fail "ssl cert.pem không hợp lệ."
  openssl pkey -in "$key_source" -check -noout >/dev/null 2>&1 || fail "ssl private.key không hợp lệ hoặc đang được mã hóa bằng mật khẩu."
  [[ $(openssl x509 -in "$cert_source" -noout -purpose | awk -F: '/^SSL server[[:space:]]*:/{gsub(/[[:space:]]/,"",$2); print $2}') == Yes ]] ||
    fail "ssl cert.pem không dành cho TLS server (cần Extended Key Usage: serverAuth)."
  local domain_re=${domain//./\\.} cert_text
  cert_text=$(openssl x509 -in "$cert_source" -noout -text)
  grep -Eq "DNS:(\\*\\.)?$domain_re([,[:space:]]|$)|CN[[:space:]]*=[[:space:]]*(\\*\\.)?$domain_re([,/[:space:]]|$)" <<<"$cert_text" ||
    fail "ssl cert.pem không bao phủ tên miền $domain (cần SAN hoặc CN phù hợp)."
  openssl x509 -in "$cert_source" -checkend 604800 -noout >/dev/null || fail "Chứng chỉ sẽ hết hạn trong 7 ngày."
  local cert_hash key_hash
  cert_hash=$(openssl x509 -in "$cert_source" -pubkey -noout | openssl pkey -pubin -outform DER | openssl dgst -sha256)
  key_hash=$(openssl pkey -in "$key_source" -pubout | openssl pkey -pubin -outform DER | openssl dgst -sha256)
  [[ $cert_hash == "$key_hash" ]] || fail "ssl cert.pem và private.key không cùng một cặp."
  printf '%s\n' "$cert_source|$key_source"
}
install_nginx(){
  [[ -s $nginx_source ]] || fail "Thiếu cấu hình Nginx $nginx_source."
  command -v nginx >/dev/null || fail "VPS chưa cài nginx. Cài nginx trước khi chạy deploy.sh."
  if [[ -d /etc/nginx/sites-available && -d /etc/nginx/sites-enabled ]]; then
    nginx_config_destination="/etc/nginx/sites-available/$domain"
    nginx_enabled_destination="/etc/nginx/sites-enabled/$domain"
  elif [[ -d /etc/nginx/conf.d ]]; then
    nginx_config_destination="/etc/nginx/conf.d/$domain.conf"
  else
    fail "Không tìm thấy /etc/nginx/sites-available hoặc /etc/nginx/conf.d."
  fi
  local pair cert_source key_source tmp
  pair=${tls_pair:-}
  [[ -n $pair ]] || pair=$(resolve_tls)
  cert_source=${pair%%|*}
  key_source=${pair#*|}
  nginx_backup="$runtime/backups/nginx-$(date -u +%Y%m%dT%H%M%SZ)"
  install -d -m 0700 "$nginx_backup" "$tls_destination"
  save_nginx_entry "$nginx_config_destination" "$nginx_backup/config"
  [[ -z $nginx_enabled_destination ]] || save_nginx_entry "$nginx_enabled_destination" "$nginx_backup/enabled"
  save_nginx_entry "$tls_destination/cert.pem" "$nginx_backup/cert.pem"
  save_nginx_entry "$tls_destination/private.key" "$nginx_backup/private.key"
  nginx_touched=true
  tmp=$(mktemp "$tls_destination/.cert.XXXXXX")
  install -m 0644 "$cert_source" "$tmp"
  mv -f "$tmp" "$tls_destination/cert.pem"
  tmp=$(mktemp "$tls_destination/.key.XXXXXX")
  install -m 0600 "$key_source" "$tmp"
  mv -f "$tmp" "$tls_destination/private.key"
  tmp=$(mktemp "$(dirname "$nginx_config_destination")/.${domain}.XXXXXX")
  install -m 0644 "$nginx_source" "$tmp"
  mv -f "$tmp" "$nginx_config_destination"
  if [[ -n $nginx_enabled_destination ]]; then ln -sfn "$nginx_config_destination" "$nginx_enabled_destination"; fi
  nginx -t
  nginx_reload
  echo "Đã nạp Nginx HTTPS cho $domain → 127.0.0.1:5454."
}
if [[ $mode != --check ]]; then
  [[ $EUID == 0 ]] || fail "Chạy với sudo trên VPS."
  for cmd in flock docker curl tar nginx openssl; do command -v "$cmd" >/dev/null || fail "Thiếu $cmd"; done
  exec 9>/run/cuukhe-deploy.lock
  flock -n 9 || fail "Có lần triển khai khác đang chạy."
  docker info >/dev/null
  docker compose version
  install -d -m 0700 "$runtime" "$runtime/backups"
fi
if [[ $mode == --duckpilot ]]; then
  [[ -s "$runtime/duckpilot.id" ]] || fail "Không có bản ghi Duckpilot trước đây."
  old=$(cat "$runtime/duckpilot.id")
  [[ $(service "$old") == duckpilot ]] || fail "Không tìm thấy đúng container Duckpilot."
  stack stop game
  if docker start "$old" && curl -fsS --max-time 4 --retry 10 --retry-connrefused http://127.0.0.1:5454/api/health; then
    echo "Đã mở lại Duckpilot."; exit 0
  fi
  docker stop "$old"
  stack start game
  fail "Không xác nhận được Duckpilot, đã gọi lại game."
fi
for f in package.json package-lock.json tsconfig.json playwright.config.ts apps/game-server/GameServer.csproj apps/web-game/index.html content/onboarding.json scripts/validate-content.mjs art/manifest.json art/generated/realm16/web/soil0.webp packages/protocol tests/browser "$nginx_source"; do
  [[ -e $f ]] || fail "Thiếu $f trong thư mục mã nguồn."
done
stage=$(mktemp -d)
probe=""
previous=""
switched=false
tls_pair=""
finish(){
  code=$?
  trap - EXIT INT TERM
  set +e
  if [[ -n $probe ]]; then docker rm -f "$probe" >/dev/null; fi
  if $switched; then
    echo "Kiểm tra thất bại, đang quay lại dịch vụ trước đó." >&2
    if [[ -f "$runtime/compose.yaml" ]]; then stack logs --tail=12 game >&2; stack stop game; fi
    if [[ $previous == game ]]; then
      docker tag cuukhe-game:previous cuukhe-game:current &&
      cp "$backup/compose.yaml" "$runtime/compose.yaml" &&
      stack up -d --force-recreate game || echo "Cần kiểm tra lại bản sao ở $backup." >&2
    elif [[ $previous == duckpilot ]]; then
      docker start "$owner" || echo "Cần khởi động lại Duckpilot bằng tay." >&2
    fi
  fi
  if [[ $code != 0 ]]; then restore_nginx; fi
  rm -rf -- "$stage"
  exit "$code"
}
trap finish EXIT
trap 'exit 130' INT TERM
if [[ $mode == deploy ]]; then tls_pair=$(resolve_tls); fi
cat >"$stage/compose.yaml" <<YAML
name: cuukhe
services:
  game:
    image: cuukhe-game:current
    restart: unless-stopped
    environment:
      GAME_URL: http://0.0.0.0:5080
      GAME_PUBLIC_ORIGIN: $public
      GAME_SAVE_PATH: /app/state/game-state.json
      GAME_BOTS: "2"
      GAME_PRIVATE_ADMIN: "1"
    ports:
      - "127.0.0.1:5454:5080"
      - "127.0.0.1:5089:5089"
    volumes:
      - world:/app/state
    logging:
      options:
        max-size: 10m
        max-file: "3"
volumes:
  world:
    name: cuukhe_world
YAML
cat >"$stage/Dockerfile" <<'DOCKER'
FROM node:22-bookworm-slim AS web
WORKDIR /src
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY apps/game-server/ ./apps/game-server/
RUN dotnet publish apps/game-server/GameServer.csproj -c Release -o /publish --no-self-contained

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /publish/ ./
COPY --from=web /src/dist/web/ ./dist/web/
COPY content/ ./content/
COPY apps/game-server/admin/ ./apps/game-server/admin/
COPY art/generated/atlas14/folio.png art/generated/atlas14/quarter0.png ./art/generated/atlas14/
RUN mkdir /app/state && chown "$APP_UID" /app/state
USER $APP_UID
ENTRYPOINT ["dotnet","GameServer.dll"]
DOCKER
if [[ $mode == --check ]]; then
  docker compose --env-file /dev/null -f "$stage/compose.yaml" config -q
  if [[ -n $ssl_archive ]]; then
    echo "Đã tìm thấy gói TLS: $ssl_archive"
  else
    echo "Chưa tìm thấy ssl.zip cạnh deploy.sh; deploy thật sẽ dừng trước khi build." >&2
  fi
  echo "Đã kiểm tra nguồn và Compose. Nginx $public → 127.0.0.1:5454. Deploy thật sẽ nạp TLS từ ssl.zip hoặc ssl/."
  exit 0
fi
docker compose --env-file /dev/null -f "$stage/compose.yaml" config -q
# Only stage project sources and assets. Never copy the old site, .env or local saves.
tar --exclude=node_modules --exclude=bin --exclude=obj --exclude=.local --exclude='.env*' --exclude=.git \
  -cf - package.json package-lock.json tsconfig.json playwright.config.ts apps/game-server apps/web-game \
  scripts/validate-content.mjs content packages art/manifest.json art/generated tests/browser | tar -xf - -C "$stage"
docker build --pull -t cuukhe-game:next "$stage"

# Verify the new image before giving up port 5454. This disposable instance
# has no access to either application's persistent volume.
probe=$(docker run -d --rm -p 127.0.0.1::5080 -e GAME_URL=http://0.0.0.0:5080 \
  -e GAME_SAVE_PATH=/app/state/test.json -e GAME_PUBLIC_ORIGIN="$public" -e GAME_BOTS=0 \
  -e GAME_PRIVATE_ADMIN=1 cuukhe-game:next)
addr=$(docker port "$probe" 5080/tcp)
ready(){
  curl -fsS --max-time 4 -H "Host: $domain" -H 'X-Real-IP: 127.0.0.1' "$1/health" 2>/dev/null | grep -q '"status":"ok"' &&
  curl -fsS --max-time 4 -H "Host: $domain" -H 'X-Real-IP: 127.0.0.1' "$1/" -o /dev/null 2>/dev/null
}
wait_ready(){
  for n in $(seq 1 20); do if ready "$1"; then return 0; fi; sleep 1; done
  return 1
}
wait_ready "http://$addr" || { docker logs --tail 20 "$probe"; fail "Bản mới không khởi động được."; }
docker stop "$probe" >/dev/null
probe=""
owner=$(docker ps --no-trunc --format '{{.ID}} {{.Ports}}' | awk '/127[.]0[.]0[.]1:5454->/ {print $1}')
[[ $owner != *$'\n'* ]] || fail "Có nhiều container trên cổng 5454."
if [[ -n $owner ]]; then
  previous=$(service "$owner")
  case "$previous" in
    duckpilot)
      [[ $(docker port "$owner" 5454/tcp) == 127.0.0.1:5454 ]] || fail "Cổng Duckpilot khác cấu hình đã biết."
      echo "$owner" >"$runtime/duckpilot.id"
      ;;
    game)
      [[ -f "$runtime/compose.yaml" && $(stack ps -q game) == "$owner" ]] || fail "Cổng 5454 do game khác sử dụng."
      ;;
    *) fail "Cổng 5454 không thuộc Duckpilot hoặc Cửu Khê Giới." ;;
  esac
fi
if [[ -f "$runtime/compose.yaml" ]]; then
  backup="$runtime/backups/$(date -u +%Y%m%dT%H%M%SZ)"
  install -d -m 0700 "$backup"
  cp "$runtime/compose.yaml" "$backup/"
  if [[ $previous == game ]]; then
    docker tag "$(docker inspect -f '{{.Image}}' "$owner")" cuukhe-game:previous
  fi
  # GameStore commits with an atomic rename. Reading the file gets a complete save.
  docker run --rm --network none --entrypoint sh -v cuukhe_world:/saved:ro cuukhe-game:next \
    -ec 'if test -s /saved/game-state.json; then cat /saved/game-state.json; fi' >"$backup/game-state.json"
  echo "Bản sao trước cập nhật ở $backup"
fi
switched=true
if [[ -n $owner ]]; then docker stop "$owner" >/dev/null; fi
install -m 0644 "$stage/compose.yaml" "$runtime/compose.yaml"
docker tag cuukhe-game:next cuukhe-game:current
stack up -d --force-recreate game
wait_ready http://127.0.0.1:5454 || fail "Game chưa sẵn sàng ở cổng 5454."
install_nginx
check_public /health 200 '"status":"ok"'
check_public / 200 'id="app"'
# A correctly upgraded connection without a game ticket must return INVALID_TICKET.
check_public /world/connect 401 '"code":"INVALID_TICKET"' --http1.1 -H "Origin: $public" -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
  -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' ||
  fail "Kiểm tra chuyển tiếp WebSocket trong docs/deploy.html."
switched=false
nginx_touched=false
echo "Game đã sẵn sàng tại $public. Xem docs/deploy.html để mở CMS qua SSH."
