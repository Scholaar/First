# 使用 Nginx 在同一台服务器部署多个项目

本文采用“一个公共 `server`，每个项目一个 `location` 配置片段”的方式。这样可以在同一个 IP 和 80 端口下按路径部署多个项目：

- `http://<服务器IP>/first/`
- `http://<服务器IP>/second/`
- `http://<服务器IP>/admin/`

> 同一个 IP、端口和域名下，不要为每个路径创建互相独立的 `server` 块。Nginx 先按 IP、端口和 `server_name` 选择 `server`，再在该 `server` 中选择 `location`。因此，按路径区分项目时，应把各项目的 `location` 规则包含到同一个公共 `server` 中。

## 1. 当前服务器采用的目录结构

```text
/etc/nginx/
├── sites-available/
│   └── apps                         # 公共 server 配置
├── sites-enabled/
│   └── apps -> ../sites-available/apps
├── apps-available/
│   └── first.conf                   # first 项目的 location 配置
└── apps-enabled/
    └── first.conf -> ../apps-available/first.conf

/var/www/
└── first/                           # first 的前端构建产物
    ├── index.html
    └── assets/
```

公共配置位于项目中的 `deploy/apps.nginx.conf`，项目路径配置位于 `deploy/first.location.conf`。

## 2. 部署当前 first 项目

### 2.1 配置前端基础路径

Vite 项目必须把 `base` 设置为实际访问路径，并保留开头和结尾的 `/`：

```ts
export default defineConfig({
  base: '/first/',
});
```

否则构建后的 JavaScript、CSS 等资源可能错误地请求 `/assets/...`，或者在前端子路由刷新时出现 404。

### 2.2 构建并复制文件

```bash
npm install
npm run build
sudo install -d -m 0755 /var/www/first
sudo cp -a dist/. /var/www/first/
```

### 2.3 安装公共 Nginx 配置

公共配置通常只需要安装一次：

```bash
sudo install -d -m 0755 /etc/nginx/apps-available
sudo install -d -m 0755 /etc/nginx/apps-enabled
sudo cp deploy/apps.nginx.conf /etc/nginx/sites-available/apps
sudo ln -sfn /etc/nginx/sites-available/apps /etc/nginx/sites-enabled/apps
```

如果默认欢迎站点仍然启用，需要停用它，避免与 `default_server` 冲突：

```bash
sudo unlink /etc/nginx/sites-enabled/default
```

### 2.4 启用 first 项目

```bash
sudo cp deploy/first.location.conf /etc/nginx/apps-available/first.conf
sudo ln -sfn /etc/nginx/apps-available/first.conf /etc/nginx/apps-enabled/first.conf
sudo nginx -t
sudo systemctl reload nginx
```

访问：

```text
http://<服务器IP>/first/
```

访问 `/first` 时，Nginx 会自动重定向到 `/first/`。

## 3. 新增另一个静态前端项目

下面以项目名 `second`、访问路径 `/second/` 为例。

### 第一步：修改项目的构建基础路径

如果也是 Vite 项目，在 `vite.config.ts` 中设置：

```ts
export default defineConfig({
  base: '/second/',
});
```

其他前端框架也需要配置对应的 public path、base URL 或 asset prefix。项目使用前端路由器时，还应按框架要求设置路由 `basename` 或 base 路径。

### 第二步：构建并部署文件

在 `second` 项目目录执行：

```bash
npm install
npm run build
sudo install -d -m 0755 /var/www/second
sudo cp -a dist/. /var/www/second/
```

确保最终结构是：

```text
/var/www/second/index.html
/var/www/second/assets/...
```

### 第三步：创建项目的 Nginx location 配置

创建 `/etc/nginx/apps-available/second.conf`：

```nginx
location = /second {
    return 301 /second/;
}

location ^~ /second/assets/ {
    try_files $uri =404;
    expires 1y;
    add_header Cache-Control "public, immutable";
    access_log off;
}

location = /second/index.html {
    add_header Cache-Control "no-cache";
}

location /second/ {
    try_files $uri $uri/ /second/index.html;
}
```

这里最后一条规则会把不存在的物理路径回退到 `/second/index.html`，用于支持 Vue Router、React Router 等前端路由刷新。

### 第四步：启用并重载

```bash
sudo ln -sfn /etc/nginx/apps-available/second.conf /etc/nginx/apps-enabled/second.conf
sudo nginx -t
sudo systemctl reload nginx
```

验证：

```bash
curl -I http://127.0.0.1/second/
```

然后访问：

```text
http://<服务器IP>/second/
```

## 4. 部署需要反向代理的后端项目

如果另一个项目不是静态文件，而是运行在本机端口（例如 `127.0.0.1:3000`）的 Node.js、Python 或 Java 服务，可以创建如下配置：

```nginx
location = /api-app {
    return 301 /api-app/;
}

location /api-app/ {
    proxy_pass http://127.0.0.1:3000/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

注意 `proxy_pass` 地址末尾的 `/`：以上写法会把外部 `/api-app/users` 转发为后端 `/users`。后端如果必须保留 `/api-app/` 前缀，应根据应用的路由设计调整 `proxy_pass`。

启用方式与静态项目相同：

```bash
sudo ln -sfn /etc/nginx/apps-available/api-app.conf /etc/nginx/apps-enabled/api-app.conf
sudo nginx -t
sudo systemctl reload nginx
```

后端进程还需要通过 systemd、Supervisor、PM2 或容器保持运行；Nginx 只负责接收请求和反向代理。

## 5. 更新已经部署的项目

以 `first` 为例：

```bash
cd /root/project/First
npm run build
sudo cp -a dist/. /var/www/first/
sudo nginx -t
sudo systemctl reload nginx
```

仅替换静态文件时通常不需要重载 Nginx；只有 Nginx 配置发生变化时才需要执行 `systemctl reload nginx`。

## 6. 停用或删除项目

先停用 Nginx 配置：

```bash
sudo unlink /etc/nginx/apps-enabled/second.conf
sudo nginx -t
sudo systemctl reload nginx
```

确认不再需要后，再删除 `/etc/nginx/apps-available/second.conf` 和 `/var/www/second`。删除前建议保留备份。

## 7. 每次修改配置后的固定检查流程

```bash
# 检查语法；失败时不要重载
sudo nginx -t

# 语法通过后平滑重载
sudo systemctl reload nginx

# 查看服务状态
sudo systemctl status nginx --no-pager

# 查看最近错误
sudo tail -n 100 /var/log/nginx/error.log

# 本机验证
curl -I http://127.0.0.1/first/
```

## 8. 常见问题

### 页面可以打开，但 JavaScript 或 CSS 返回 404

通常是前端构建基础路径错误。确认 Vite 的 `base` 与 Nginx 路径一致，例如 `/first/`。

### 首页正常，但刷新前端子页面返回 404

确认项目配置中存在 SPA 回退：

```nginx
try_files $uri $uri/ /first/index.html;
```

### Nginx 提示重复的 default server

只能有一个对应端口的 `default_server`。检查并停用 `/etc/nginx/sites-enabled/default`，其他项目只添加 `location` 片段，不要再创建新的默认 `server`。

### 外部无法访问，但服务器本机可以访问

依次检查：

1. `sudo ss -ltnp | grep ':80'`，确认 Nginx 监听 `0.0.0.0:80`。
2. 云服务器安全组是否放行 TCP 80。
3. 系统防火墙是否放行 TCP 80。
4. 使用的是否为服务器公网 IP，而不是 `10.x.x.x`、`172.16-31.x.x` 或 `192.168.x.x` 私网地址。

### 修改配置后站点没有变化

执行：

```bash
sudo nginx -t && sudo systemctl reload nginx
```

再检查启用的软链接是否位于 `/etc/nginx/apps-enabled/`。
