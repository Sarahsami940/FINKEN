# Deploying Finken on AWS Lightsail

Finken on one Lightsail instance that already runs nginx and another app, with a Lightsail PostgreSQL database. Fine for the closed beta. Before the public launch, give Finken an instance of its own: it holds people's financial records, and a weakness in the other app would otherwise be a way into them.

Throughout this page, replace:

- `finken.example.com`: the address Finken will have;
- `DB_ENDPOINT`: the database's endpoint, from Lightsail → Databases → your database → Connect;
- `SERVER_IP`: the instance's static IP.

What Finken uses on the server: one Node.js process for the API (capped at 400 MB below), and plain files that nginx serves. The database runs on Lightsail's database, not on the instance.

## 1. Before you start (once)

1. **The address.** At your domain's DNS, add an `A` record for `finken.example.com` pointing to the instance's **static** IP. In Lightsail, Networking → attach a static IP if the instance has none.
2. **Port 4000 must be free.** On the server, `sudo ss -ltnp | grep ':4000'` should print nothing. If something uses it, pick another port and use it everywhere `4000` appears below.
3. **Email (Amazon SES).** Finken sends "confirm your email" and "set a new password" emails. It won't start in production without a mail server.
   1. In the SES console, verify your domain. Use the same AWS region as Lightsail if SES is offered there.
   2. Create SMTP credentials: SES → SMTP settings → Create SMTP credentials. Keep the username and password for step 3.
   3. **SES starts in a "sandbox"**, where it only sends to addresses you've verified. Request production access (SES → Account dashboard) before inviting beta testers; approval usually takes a day.
4. **Database version.** Lightsail → your database: the engine must be **PostgreSQL 14 or newer**.

## 2. The database (once)

Finken gets its own database and its own user. That user can't reach your other app's data, and your other app's user can't reach Finken's.

On the server:

```bash
sudo apt-get update && sudo apt-get install -y postgresql-client
# Use the master user and password from Lightsail → your database → Connect.
psql "host=DB_ENDPOINT port=5432 user=dbmasteruser dbname=postgres sslmode=require"
```

Make a password for Finken's database user in a second terminal with `openssl rand -hex 24`. Letters and numbers only, so it needs no escaping. Then, in `psql`:

```sql
CREATE ROLE finken LOGIN PASSWORD 'PASTE_THE_PASSWORD';
CREATE DATABASE finken OWNER finken;
REVOKE ALL ON DATABASE finken FROM PUBLIC;
\q
```

Check that your other app's database doesn't let every user in: `\l` lists the databases, and its access column shouldn't show `=Tc/` (that means PUBLIC can connect). If it does, and your other app connects with its own user, run `REVOKE CONNECT ON DATABASE other_db FROM PUBLIC;` and `GRANT CONNECT ON DATABASE other_db TO other_app_user;`.

**Backups.** Lightsail keeps automatic database backups for 7 days. Finken's operations plan asks for 35. Until Finken moves to its own setup, take a manual snapshot once a week (Lightsail → your database → Snapshots) and delete ones older than 35 days.

## 3. The server (once)

```bash
# Node.js 24
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # v24.x

# A Linux user for Finken alone, with no shell and no password
sudo adduser --system --group --home /srv/finken --shell /usr/sbin/nologin finken
sudo mkdir -p /srv/finken/releases /etc/finken
```

**Settings.** Make the secret with `openssl rand -base64 48`, then:

```bash
sudo nano /etc/finken/api.env
```

```ini
NODE_ENV=production
HOST=127.0.0.1
PORT=4000
LOG_LEVEL=info
DATABASE_URL=postgres://finken:PASTE_THE_PASSWORD@DB_ENDPOINT:5432/finken?sslmode=require
AUTH_MODE=password
AUTH_SECRET=PASTE_THE_SECRET
APP_URL=https://finken.example.com
# SES SMTP credentials from step 1.3. Replace any / in the password with %2F, and + with %2B.
SMTP_URL=smtps://SMTP_USERNAME:SMTP_PASSWORD@email-smtp.REGION.amazonaws.com:465
MAIL_FROM="Finken <no-reply@finken.example.com>"
BETA_ACCESS=invite
PLANS=off
```

Only root can change it, and only Finken's user can read it:

```bash
sudo chown root:finken /etc/finken/api.env
sudo chmod 640 /etc/finken/api.env
```

Never copy this file into the repository, a chat or a ticket.

**The service.** Run `sudo nano /etc/systemd/system/finken-api.service`:

```ini
[Unit]
Description=Finken API
After=network-online.target
Wants=network-online.target

[Service]
User=finken
Group=finken
WorkingDirectory=/srv/finken/current/apps/api
EnvironmentFile=/etc/finken/api.env
ExecStart=/usr/bin/node dist/server.js
Restart=always
RestartSec=3
# A problem in Finken can't take memory from your other app.
MemoryHigh=350M
MemoryMax=400M
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable finken-api   # starts after the first release, below
```

## 4. Releasing (every time)

**On your computer,** in the Finken folder:

```powershell
npm run release
```

This builds the web app and the API and writes `release\finken-<commit>.tar.gz`. Building happens here because it needs more memory than the server has spare.

Copy it up, using the key Lightsail gave you (Account → SSH keys):

```powershell
scp -i path\to\LightsailKey.pem release\finken-<commit>.tar.gz ubuntu@SERVER_IP:/tmp/
```

**On the server,** with `R` set to the commit from the file name:

```bash
R=<commit>
sudo mkdir -p /srv/finken/releases/$R
sudo tar -xzf /tmp/finken-$R.tar.gz -C /srv/finken/releases/$R
cd /srv/finken/releases/$R
sudo npm ci -w @finken/api --omit=dev --ignore-scripts
sudo chown -R root:finken /srv/finken/releases/$R

# Database changes first. They only ever add, so the running version keeps working.
cd apps/api
sudo -u finken node --env-file=/etc/finken/api.env dist/migrate.js

# Switch to the new version and restart
sudo ln -sfn /srv/finken/releases/$R /srv/finken/current
sudo systemctl restart finken-api
curl -s http://127.0.0.1:4000/ready   # should answer once it's up
```

If it doesn't start, `sudo journalctl -u finken-api -n 50` shows why. When a setting is missing or wrong, the API names it, without printing its value.

**Going back** to the previous version: point `current` at the earlier folder in `/srv/finken/releases` and restart. The database doesn't need undoing.

Keep the last 3 releases and delete older folders.

## 5. nginx (once)

Run `sudo nano /etc/nginx/sites-available/finken`:

```nginx
server {
    listen 80;
    server_name finken.example.com;

    root /srv/finken/current/apps/web/dist;
    index index.html;
    client_max_body_size 8m;

    # The API, at /api on the same address, so the browser never makes a cross-site request.
    location /api/ {
        proxy_pass http://127.0.0.1:4000/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        # Only the address nginx saw. Not $proxy_add_x_forwarded_for, which lets a
        # visitor add their own address and get around the sign-in limits.
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # Built files have their content in the name, so they can be kept for a year.
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    # The service worker and the page must always be checked for a newer version.
    location = /sw.js {
        add_header Cache-Control "no-cache";
        try_files $uri =404;
    }
    location / {
        add_header Cache-Control "no-cache";
        add_header X-Content-Type-Options "nosniff";
        add_header Referrer-Policy "no-referrer";
        add_header X-Frame-Options "DENY";
        try_files $uri $uri/ /index.html;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/finken /etc/nginx/sites-enabled/finken
sudo nginx -t && sudo systemctl reload nginx

# https, from Let's Encrypt. This also renews itself.
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d finken.example.com --redirect
```

Finken needs https: its sign-in cookie is only sent over https in production.

Make sure the Lightsail firewall (instance → Networking) allows HTTPS (443) as well as HTTP (80).

## 6. The nightly check (once)

Each night, Finken checks that every Space's totals add up. Run `sudo crontab -u finken -e` and add:

```cron
30 21 * * * cd /srv/finken/current/apps/api && node --env-file=/etc/finken/api.env dist/reconcile.js >> /srv/finken/reconcile.log 2>&1 || echo "Finken reconcile found a problem" | logger -t finken
```

21:30 UTC is 02:30 in Pakistan. Give Finken's user a place for the log:

```bash
sudo touch /srv/finken/reconcile.log
sudo chown finken:finken /srv/finken/reconcile.log
```

## 7. Inviting the first people

```bash
cd /srv/finken/current/apps/api
sudo -u finken node --env-file=/etc/finken/api.env dist/beta.js invite --wave 1 --count 20
```

Every beta command is in [BETA.md](BETA.md). Use `node dist/beta.js …` here in place of `npm run beta …`.

## 8. Checking it works

1. Open `https://finken.example.com`. The padlock should show.
2. Create an account with a real email. The confirmation email should arrive (check spam), and the link should open Finken.
3. Enter an invite code. Add an expense, then open Finken on your phone, sign in, and see the same expense.
4. In **Settings → Sign-in and security**, log out, then sign in again.
5. Check what Finken is using on the server:
   - `systemctl status finken-api` should show it running, using well under 400 MB;
   - `free -m` should still show your other app with room.
