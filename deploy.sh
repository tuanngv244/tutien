#!/usr/bin/env bash
# Cửu Khê Giới · Vụ Mạch. Run on the existing ans-game.fun Nginx host.
set -Eeuo pipefail
cd "$(dirname "$0")"
domain=ans-game.fun
public="https://$domain"
runtime=/opt/cuukhe-runtime
mode=deploy
if (( $# )); then mode=$1; shift; fi
if (( $# )) || [[ $mode != deploy && $mode != --check && $mode != --duckpilot ]]; then
  echo "Usage: sudo bash deploy.sh [--check|--duckpilot]" >&2; exit 2
fi
fail(){ echo "$*" >&2; exit 1; }
stack(){ docker compose --env-file /dev/null -p cuukhe -f "$runtime/compose.yaml" "$@"; }
service(){ docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$1"; }
if [[ $mode != --check ]]; then
  [[ $EUID == 0 ]] || fail "Chạy với sudo trên VPS."
  for cmd in flock docker curl tar; do command -v "$cmd" >/dev/null || fail "Thiếu $cmd"; done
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
for f in package.json package-lock.json tsconfig.json playwright.config.ts apps/game-server/GameServer.csproj apps/web-game/index.html content/onboarding.json scripts/validate-content.mjs art/manifest.json art/generated/realm16/web/soil0.webp packages/protocol tests/browser; do
  [[ -e $f ]] || fail "Thiếu $f trong thư mục mã nguồn."
done
stage=$(mktemp -d)
probe=""
previous=""
switched=false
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
  rm -rf -- "$stage"
  exit "$code"
}
trap finish EXIT
trap 'exit 130' INT TERM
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
  echo "Đã kiểm tra nguồn và Compose. Nginx $public → 127.0.0.1:5454. Chưa kiểm tra dịch vụ hay DNS."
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
curl -fsS --max-time 10 "$public/health" | grep -q '"status":"ok"' || fail "Hãy kiểm tra Nginx, DNS, TLS và X-Real-IP."
curl -fsS --max-time 10 "$public/" -o /dev/null
# A correctly upgraded connection without a game ticket must return INVALID_TICKET.
curl -sS --http1.1 --max-time 10 -H "Origin: $public" -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
  -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' \
  "$public/world/connect" | grep -q 'INVALID_TICKET' || fail "Kiểm tra chuyển tiếp WebSocket trong docs/deploy.html."
switched=false
echo "Game đã sẵn sàng tại $public. Xem docs/deploy.html để mở CMS qua SSH."
