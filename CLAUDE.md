# CLAUDE.md

Hinweise für KI-Agenten und Mitwirkende an diesem Projekt.

## Projekt

Private Haushalts-App: **Einkaufslisten** und **Rezepte**, gemeinsam genutzt von mehreren Personen. Änderungen erscheinen bei allen anderen **live** (abhaken im Laden, neue Einträge …).

| Teil | Ordner | Technik | Läuft auf |
|---|---|---|---|
| Frontend | `frontend/` | Vite + React + TypeScript, react-router | Render Static Site (URL nach Einrichtung hier eintragen) |
| Backend | `food/` | Spring Boot 4, Java 21, JPA, Spring Security (JWT) | Docker-Container `food-backend` auf eigenem Server: https://timo-food.duckdns.org |
| Datenbank | – | PostgreSQL 17 | eigener Server, DB `apps`, Schema `food`, Rolle `food_user` |

Schwesterprojekt mit demselben Aufbau: `../photo` (Foto-App, Schema `photo`, Container `photo-backend`).

### Fachliches

- **Einkaufsliste** (`ShoppingList`) mit **Einträgen** (`ShoppingItem`): Name, Menge als Freitext („500 g“), abgehakt ja/nein, wer hinzugefügt/abgehakt hat, aus welchem Rezept. Alle Benutzer sehen alle Listen.
- **Rezept** (`Recipe`): Name, Beschreibung, Portionen, Zeit, Zubereitung (Freitext, Schritte durch Leerzeilen getrennt), Quelle, **Zutaten** (`Ingredient`: Menge als Zahl, Einheit, Name, damit beim Umrechnen auf andere Portionen skaliert werden kann).
- „Rezept auf die Einkaufsliste“: `POST /api/lists/{id}/recipes` rechnet Mengen auf die gewünschten Portionen um und legt je Zutat einen Eintrag an.
- Zutaten und neue Listeneinträge werden im Frontend als Text eingegeben („2 l Milch“) und in `src/ingredients.ts` in Menge/Einheit/Name zerlegt.

### Live-Updates

- Server-Sent Events, **kein WebSocket**: `GET /api/events` (Token per `?access_token=`, weil `EventSource` keine Header senden kann).
- Services veröffentlichen nach jeder Änderung ein `ChangeEvent(topic, id, by)` (`topic` = `list` oder `recipe`). `LiveEvents` schickt es **nach dem Commit** an alle offenen Verbindungen. Das Event enthält keine Daten, die Clients laden selbst neu.
- Heartbeat alle 25 s (hält nginx-Verbindung offen, räumt tote Verbindungen auf). Beim Shutdown werden alle Streams geschlossen, sonst wartet der Graceful Shutdown.
- Frontend: `src/live.tsx` hält **eine** Verbindung für die App, verbindet sich nach Abbruch neu (und sofort, wenn das Handy wieder aktiv wird). Nach einem Neuverbinden bekommen alle Seiten `null` = alles neu laden, weil Events verloren gegangen sein können. Seiten melden sich mit `useLiveEvents` an.
- Neue änderbare Daten: im Service `ChangeEvent` veröffentlichen und im Frontend auf das Topic reagieren.

## ⚠️ Regeln für den Server

Auf dem Server laufen außerdem **Football Manager** (produktiv) und die **Photo-App**. Beide dürfen **nicht angefasst** werden:

- Container **`manager-backend`** und **`photo-backend`**: nicht stoppen, neu starten, neu bauen oder umkonfigurieren.
- Datenbank **`football_manager`**, Rolle **`manager`**, Schema **`photo`**, Rolle **`photo_user`**: nicht ändern.
- nginx-Dateien **`football-manager`** und **`photo`** und deren Zertifikate: nicht ändern. Food hat eine eigene Datei `/etc/nginx/sites-available/food`.
- **PostgreSQL nicht neu starten.** Änderungen an `pg_hba.conf` nur per Reload (`SELECT pg_reload_conf();`) und nur nach Rückfrage.
- nginx nur mit `nginx -t && systemctl reload nginx` neu laden, nie `restart`.
- Bei `docker`-Befehlen immer den Container-Namen **`food-backend`** explizit angeben. Keine Sammelbefehle (`docker system prune`, `docker restart $(docker ps -q)` …).
- Belegte Ports: 8080, 8081, 18090 (Photo). Food nutzt **127.0.0.1:18091**.
- Im Zweifel: **erst fragen, dann ausführen.** Server-Befehle werden dem Besitzer vorgeschlagen, nicht eigenmächtig ausgeführt.

Die Datenbank `apps` ist die gemeinsame DB für kleine Projekte: **pro Projekt ein eigenes Schema und eine eigene Rolle**.

## Geheimnisse

- **Keine Passwörter, Tokens oder Secrets ins Repo.**
- Das Backend liest alles aus Umgebungsvariablen. Auf dem Server stehen sie in `/opt/food-backend.env` (außerhalb des Repos, `chmod 600`).

| Variable | Bedeutung |
|---|---|
| `DB_HOST` | auf dem Server `172.17.0.1` (Docker-Bridge zum Host), lokal `localhost` |
| `DB_PORT`, `DB_NAME`, `DB_USER` | Standard `5432`, `apps`, `food_user` |
| `DB_PASSWORD` | Passwort von `food_user` (Pflicht) |
| `APP_USERS` | Login-Benutzer, Format `name:passwort,name2:passwort2` (Pflicht) |
| `APP_JWT_SECRET` | Schlüssel für Login-Tokens, mind. 32 Zeichen. Eigener Wert, nicht den der Photo-App |
| `CORS_ALLOWED_ORIGINS` | Adresse(n) des Frontends, z. B. die Render-URL (Standard nur `http://localhost:5173`) |

Frontend: `VITE_API_URL` (auf Render gesetzt, wird beim Build eingebacken, Änderung erfordert neuen Deploy).

## Entwickeln

### Backend (`food/`)

```bash
./mvnw test        # Integrationstests mit H2 (In-Memory), keine echte DB nötig
./mvnw compile
```

- Tests: `src/test/java/com/food/ApiIntegrationTest.java`, Profil `test`. Enthält auch einen Test für den Live-Stream.
- Lokal gegen die echte DB nur per SSH-Tunnel (`ssh -L 5433:localhost:5432 …`, dann `DB_PORT=5433`). Auf dem Entwicklungsrechner belegt bereits etwas Port 5432.
- Schema-Änderungen macht vorerst Hibernate (`ddl-auto=update`). Es dürfen nur Tabellen im Schema `food` entstehen.
- Spring Boot 4: Manche Properties heißen anders als in Boot 3, z. B. `spring.web.error.include-message`.

### Frontend (`frontend/`)

```bash
npm install
npm run dev        # http://localhost:5173
npm run build
npm run lint       # oxlint
```

- Benötigt **Node ≥ 22.12** (Vite 8), siehe `frontend/.node-version` (24). Auf dem Entwicklungsrechner kommt Node 24 über fnm.
- API-Zugriffe laufen zentral über `src/api.ts`, Daten laden über `useLoad` (`src/useLoad.ts`).
- Einkaufsliste: Abhaken/Löschen/Bearbeiten wird sofort angezeigt (optimistisch) und bei Fehler vom Server neu geladen.
- Mobil zuerst: Navigation unten (Daumen), Eingabefelder 16 px (sonst zoomt iOS).

## Deployment

Alle Befehle stehen in **[`Way_To_Deploy.md`](Way_To_Deploy.md)**. Wenn sich der Ablauf ändert, dort aktualisieren.

## Konventionen

- Oberfläche und Fehlermeldungen auf **Deutsch**.
- Code-Bezeichner auf Englisch, Kommentare dürfen Deutsch sein.
- Backend: Controller → Service → Repository. DTOs als Records in `web/dto/Dtos.java`. Entities nie direkt als JSON zurückgeben.
- Neue Endpunkte liegen unter `/api/**` und brauchen einen Login, außer sie werden in `SecurityConfig` ausdrücklich freigegeben.
- Neue Backend-Funktionen bekommen einen Test in `ApiIntegrationTest`.
