# Deployment

**Frontend** = Render (automatisch nach Push), **Backend** = Docker-Container `food-backend` auf dem eigenen Server (manuell).

> ⚠️ Auf dem Server laufen außerdem **Football Manager** (`manager-backend`) und **Photo** (`photo-backend`). Alle Befehle hier betreffen **nur** `food-backend`.
> Nie `docker restart`/`docker rm` ohne Container-Namen, nie `docker system prune`, Postgres **nicht** neu starten, nginx nur per `reload`.

---

## 0. Ersteinrichtung (einmalig)

### 0.1 DuckDNS

Auf duckdns.org die Subdomain **`timo-food`** anlegen und auf die Server-IP zeigen lassen (wie `timo-photo`).

### 0.2 Datenbank: Rolle und Schema

```bash
sudo -u postgres psql -d apps
```

```sql
CREATE ROLE food_user LOGIN PASSWORD '<neues-passwort>';
GRANT CONNECT ON DATABASE apps TO food_user;
CREATE SCHEMA food AUTHORIZATION food_user;
\q
```

Prüfen, ob `pg_hba.conf` Verbindungen aus Docker für `food_user` erlaubt:

```bash
grep -v '^\s*#' /etc/postgresql/17/main/pg_hba.conf | grep 172.17
```

- Steht dort `all all 172.17.0.0/16` (oder `apps all …`): nichts zu tun.
- Steht dort nur `photo_user`: eine Zeile für `food_user` ergänzen und **nur neu laden**: `sudo -u postgres psql -c 'SELECT pg_reload_conf();'`

### 0.3 Code und Umgebungsvariablen

```bash
git clone https://github.com/timo3bremen/food.git /opt/food

ss -ltnp | grep 18091        # muss leer sein (Port frei)

cat > /opt/food-backend.env <<'EOF'
DB_HOST=172.17.0.1
DB_PASSWORD=<Passwort von food_user>
APP_USERS=timo:<passwort>,anna:<passwort>
APP_JWT_SECRET=<openssl rand -base64 48>
CORS_ALLOWED_ORIGINS=https://<render-url>.onrender.com
EOF
chmod 600 /opt/food-backend.env
```

Die Render-URL gibt es erst nach Schritt 0.6. Bis dahin den Platzhalter stehen lassen und danach den Container neu erstellen (Abschnitt „Umgebungsvariablen geändert“).

### 0.4 Container bauen und starten

Wie in Abschnitt 3, nur ohne `docker tag … :previous` und ohne `docker rm`.

### 0.5 nginx und Zertifikat

`/etc/nginx/sites-available/food` anlegen:

```nginx
server {
    listen 80;
    server_name timo-food.duckdns.org;

    location / {
        proxy_pass http://127.0.0.1:18091;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Live-Updates (Server-Sent Events): nicht puffern, lange offen halten.
    location /api/events {
        proxy_pass http://127.0.0.1:18091;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 1h;
        access_log off;   # Login-Token steht in der URL
    }
}
```

```bash
ln -s /etc/nginx/sites-available/food /etc/nginx/sites-enabled/food
nginx -t && systemctl reload nginx
certbot --nginx -d timo-food.duckdns.org     # ergänzt HTTPS in genau dieser Datei
curl -s https://timo-food.duckdns.org/api/health; echo   # {"status":"ok"}
```

### 0.6 Render Static Site

| Einstellung | Wert |
|---|---|
| Repository | `timo3bremen/food`, Branch `master` |
| Root Directory | `frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Environment | `VITE_API_URL=https://timo-food.duckdns.org` |
| Redirects/Rewrites | `/*` → `/index.html` (Rewrite) |

Danach die Render-URL in `CORS_ALLOWED_ORIGINS` eintragen (siehe 0.3) und in `CLAUDE.md` vermerken.

---

## 1. Code pushen (lokal)

```bash
git add -A
git commit -m "Beschreibung der Änderung"
git push origin master
```

## 2. Frontend (Render)

Läuft **automatisch** nach dem Push. Nur wenn sich `VITE_API_URL` ändert: Environment anpassen → **Manual Deploy**.

## 3. Backend (Server)

```bash
cd /opt/food && git pull

docker tag food-backend food-backend:previous      # Sicherung für Rollback
docker build -t food-backend /opt/food/food

docker rm -f food-backend
docker run -d --name food-backend --restart unless-stopped \
  -p 127.0.0.1:18091:8080 \
  --env-file /opt/food-backend.env \
  food-backend
```

### Prüfen

```bash
sleep 20
docker logs --tail 30 food-backend                      # "Started FoodApplication" ohne ERROR
curl -s http://127.0.0.1:18091/api/health; echo         # {"status":"ok"}
curl -s https://timo-food.duckdns.org/api/health; echo  # {"status":"ok"}
```

In der App muss oben **„Live“** mit grünem Punkt stehen.

### Rollback

```bash
docker rm -f food-backend
docker run -d --name food-backend --restart unless-stopped \
  -p 127.0.0.1:18091:8080 \
  --env-file /opt/food-backend.env \
  food-backend:previous
```

### Umgebungsvariablen geändert

`/opt/food-backend.env` bearbeiten, dann `docker rm -f food-backend` + `docker run …` aus Abschnitt 3 (kein neuer Build nötig).

---

## Backup

```bash
sudo -u postgres pg_dump -d apps -n food -Fc -f /root/food-db-$(date +%F).dump
# Wiederherstellen:
sudo -u postgres pg_restore -d apps --clean --if-exists /root/food-db-YYYY-MM-DD.dump
```

## Fehlersuche

| Problem | Prüfen |
|---|---|
| Container startet nicht | `docker logs food-backend` – häufig: `APP_USERS ist leer`, falsches `DB_PASSWORD`, `APP_JWT_SECRET` < 32 Zeichen |
| `Passwort-Authentifizierung fehlgeschlagen` | `DB_PASSWORD` prüfen; neu setzen: `sudo -u postgres psql -c '\password food_user'` |
| `no pg_hba.conf entry` | Abschnitt 0.2 (pg_hba, nur Reload) |
| CORS-Fehler im Browser | `CORS_ALLOWED_ORIGINS` in `/opt/food-backend.env` = exakte Render-URL (ohne `/` am Ende) |
| „Offline“ statt „Live“, Daten kommen aber | nginx-Block `location /api/events` fehlt oder puffert (`proxy_buffering off`) |
| Unterseiten auf Render zeigen 404 | Rewrite `/*` → `/index.html` fehlt |
