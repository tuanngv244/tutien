# Nginx cho Cửu Khê Giới · Vụ Mạch

Game dùng một tiến trình .NET duy nhất cho trang web, API và WebSocket. Nginx chỉ làm TLS termination và chuyển tiếp toàn bộ traffic tới `127.0.0.1:5454`; CMS không mở ra Internet mà chỉ truy cập qua SSH tunnel tới `127.0.0.1:5089`.

## Cấu hình dùng trong dự án

File chuẩn đã nằm tại [`deploy/nginx/filemdf.site.conf`](deploy/nginx/filemdf.site.conf). Nội dung tương đương:

```nginx
map $http_upgrade $filemdf_connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    listen [::]:80;
    server_name filemdf.site;
    return 301 https://filemdf.site$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name filemdf.site;

    ssl_certificate /etc/nginx/filemdf_ssl/cert.pem;
    ssl_certificate_key /etc/nginx/filemdf_ssl/private.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:filemdf_tls:10m;
    ssl_session_timeout 1d;

    client_max_body_size 8m;
    client_body_timeout 30s;

    location ^~ /admin {
        return 404;
    }

    location / {
        proxy_pass http://127.0.0.1:5454;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $filemdf_connection_upgrade;
        proxy_buffering off;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 90s;
        proxy_send_timeout 90s;
    }
}
```

`map` phải nằm trong context `http`; file trong `sites-enabled` của Debian/Ubuntu được include ở context này. Không tạo thêm một `location /` khác cho cùng `server_name`. Không dùng `limit_req` theo `$remote_addr` ở origin khi Cloudflare đang proxy, vì mọi người chơi có thể bị nhìn thành cùng một IP edge.

## Chứng chỉ từ `ssl.zip`

`deploy.sh` đọc một trong hai dạng sau, theo thứ tự:

1. `ssl/cert.pem` và `ssl/private.key`.
2. `ssl.zip` với đúng hai tệp `ssl/cert.pem` và `ssl/private.key`.

Script kiểm tra PEM, khóa riêng, hạn dùng còn ít nhất 7 ngày và fingerprint public key của cert/key trước khi cài vào `/etc/nginx/filemdf_ssl/`. Khóa riêng không nên commit vào Git; hãy chép `ssl.zip` lên VPS riêng cùng thư mục chứa `deploy.sh`.

Nếu dùng Cloudflare Origin Certificate, chứng chỉ phải có Extended Key Usage `TLS Web Server Authentication` và SAN/CN chứa `filemdf.site`. DNS cần bật proxy Cloudflare (đám mây màu cam) và SSL/TLS mode `Full (strict)`. Nếu truy cập thẳng IP VPS, trình duyệt có thể không coi Origin Certificate là chứng chỉ công khai. Gói `ssl.zip` hiện có trong thư mục làm việc đang là chứng chỉ client (`SSL server: No`), nên `deploy.sh` sẽ dừng trước khi thay đổi Nginx; hãy xuất lại Origin Server Certificate cho `filemdf.site` rồi thay gói này.

## Cách chạy một lần

Trên VPS Ubuntu/Debian, cài sẵn Docker Engine/Compose, Nginx và `unzip`, sau đó đặt `deploy.sh`, thư mục `deploy/nginx/` và `ssl.zip` cùng một thư mục:

```bash
cd ~/tutien
sudo bash deploy.sh
```

Script sẽ:

- build và kiểm tra image game bằng container tạm;
- sao lưu compose, save game và cấu hình Nginx/TLS hiện có;
- cài `filemdf.site.conf`, chứng chỉ và khóa với quyền phù hợp;
- reload Nginx, chuyển container game vào `127.0.0.1:5454`;
- kiểm tra `/health`, trang game và WebSocket trước khi báo thành công;
- khôi phục dịch vụ trước đó cùng Nginx nếu bước sau chuyển đổi thất bại.

DNS vẫn phải trỏ `A/AAAA` của `filemdf.site` tới VPS. Không đổi các bản ghi `MX`, `TXT` hay `converts.filemdf.site` nếu chúng đang phục vụ dịch vụ khác.

Kiểm tra trước mà không thay đổi dịch vụ:

```bash
sudo bash deploy.sh --check
```
