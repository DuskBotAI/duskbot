---
title: "OpenClaw installieren: Mac, Windows, Linux und Docker"
description: "So installierst du OpenClaw auf dem Mac, unter Windows, Linux oder mit Docker. Mit Befehlen für den ersten Chat, die Sicherheitsprüfung und die Deinstallation."
url: https://dusk.bot/de/openclaw-installieren
---

# OpenClaw installieren und sicher einrichten

OpenClaw ist ein KI-Assistent, der auf deinem Rechner Dateien bearbeiten und Befehle ausführen kann. [1] Über seinen Hintergrunddienst, das Gateway, erreichst du ihn im Browser oder per Telegram. [2] Lade die Desktop-App von `openclaw.ai/install` herunter, wähle beim ersten Start einen KI-Anbieter und schick eine Testnachricht. [3] [2]

von [dusk bot](https://dusk.bot/about) · bearbeitet am 29. Dezember 2026 · Quellen geprüft am 29. Dezember 2026

## Welcher Installationsweg passt zu dir?

**Für den ersten Chat reicht dein eigener Rechner.**

Die offiziellen Downloads findest du unter `openclaw.ai/install`. [3]

| Weg | Wann er sich lohnt |
| --- | --- |
| Desktop-App | Du möchtest ohne Terminal loslegen. [3] |
| Terminal | Du verwaltest OpenClaw lieber per Befehl. [4] |
| Docker | Du willst das Gateway in einem eigenen Container betreiben. [5] |
| VPS | Der Assistent soll auch bei ausgeschaltetem Laptop laufen. [6] |

Spar dir die Servermiete, wenn du OpenClaw nur am eigenen Rechner nutzt. Auf einem gemieteten Server liegen auch Einstellungen und Arbeitsdateien, um deren Sicherung du dich selbst kümmern musst. [6] Wenn du keinen eigenen Dienst verwalten möchtest, lohnt sich ein Blick auf die [OpenClaw-Alternativen](https://dusk.bot/de/openclaw-alternative).

## Installation auf Mac, Windows und Linux

**Wähle die App oder den Befehl für dein System.**

- **Mac:** Die Desktop-App läuft ab macOS 26.2 auf Macs mit Apple-Chip oder Intel-Prozessor. Auf älteren Macs bleibt die Installation per Terminal, sofern der Mac die Anforderungen für Node.js erfüllt. [3]
- **Windows:** Installiere Windows Hub ab Windows 10 20H2 oder unter Windows 11. Öffne im Startmenü „OpenClaw Companion“. Ist „Install a local native gateway“ als „Recommended“ markiert, wähle diese Option. Andernfalls kannst du „Install a local Gateway (WSL)“ nehmen. [1]
- **Linux:** Für x64-Rechner gibt es ein AppImage und ein Debian-Paket. Das Installationsskript läuft auf Debian, Ubuntu, Fedora, Arch und Raspberry Pi OS. [3]

Für **macOS, Linux und WSL2** öffnest du das Terminal und führst diesen Befehl aus. [4]

```
curl -fsSL https://openclaw.ai/install.sh | bash
```

Unter **Windows** öffnest du für die direkte Installation die PowerShell und führst diesen Befehl aus. [4]

```
iwr -useb https://openclaw.ai/install.ps1 | iex
```

Beide Skripte installieren bei Bedarf Node.js und starten anschließend die Einrichtung. [4] Auf dem Mac kann dabei eine Passwortabfrage für die Installation von Homebrew erscheinen. [3]

## OpenClaw mit Docker starten

**Mit dem fertigen Docker-Image sparst du dir das Kompilieren.**

Du brauchst Git, Docker Desktop oder Docker Engine sowie Docker Compose v2. Mindestens 6 GB Arbeitsspeicher verlangt OpenClaw nur, wenn du das Image selbst baust. [5]

Für eine neue lokale Installation lädst du die Projektdateien herunter und wählst das offizielle Image. Die Portangabe `127.0.0.1:18789` empfiehlt die Docker-Anleitung für die Browser-Anmeldung von MCP-Diensten unter Linux mit Docker Engine. Auf einem VPS oder öffentlich erreichbaren Server lies vorher die Hinweise zur Netzwerkfreigabe, vor allem zur Firewall-Kette `DOCKER-USER`. [5]

```
git clone --depth 1 --branch main https://github.com/openclaw/openclaw.git
cd openclaw
export OPENCLAW_IMAGE="ghcr.io/openclaw/openclaw:latest"
export OPENCLAW_GATEWAY_PORT=127.0.0.1:18789
./scripts/docker/setup.sh
```

Das Skript fragt nach dem API-Schlüssel, erzeugt ein Zugangstoken und startet das Gateway. Öffne `http://127.0.0.1:18789/` und trage das Token aus der Datei `.env` unter „Settings“ ein. [5]

Die separate Sandbox, die die Rechte des Assistenten begrenzt, bleibt auch bei einer Docker-Installation standardmäßig ausgeschaltet. [5]

## KI-Konto wählen und den ersten Chat starten

**Du brauchst ein Sprachmodell, aber kein neues KI-Abo.**

1. Wähle bei der Einrichtung im Terminal „Quick start“. Hast du die Einrichtung übersprungen, holst du sie mit `openclaw onboard` nach. [2]
2. Melde dich bei einem unterstützten Anbieter an oder gib dessen API-Schlüssel ein. Falls du [Claude Code](https://dusk.bot/de/claude-code-installieren) oder die Codex-CLI bereits nutzt, kannst du die vorhandene Anmeldung übernehmen. [2]
3. Ohne Anbieterkonto kannst du ein lokales Modell über Ollama oder LM Studio verwenden. Auf dem Mac reichen Apples integrierte Foundation Models nur für die Einrichtung, für den Chat brauchst du ein anderes Modell. [2]
4. Beantworte „Keep OpenClaw running in the background?“ mit „Yes“, wenn das Gateway im Hintergrund weiterlaufen soll. Bei „No“ läuft es nur in diesem Terminal, bis du `Strg+C` drückst. Deine Einstellungen bleiben in beiden Fällen gespeichert. [2]

Nach der Installation per Terminal prüfst du den Dienst und öffnest die Bedienoberfläche im Browser. [2]

```
openclaw gateway status
openclaw dashboard
```

Schick im Chat eine kurze Nachricht. Erst die Antwort bestätigt, dass auch die Verbindung zum Modell funktioniert. [2]

## Zugriff prüfen und häufige Fehler beheben

**Lass das Gateway auf dem eigenen Rechner und nutze für den Fernzugriff einen Tunnel.**

Außerhalb von Containern nimmt das Gateway standardmäßig nur Verbindungen vom eigenen Rechner an. [7] Für den Zugriff auf einen VPS empfiehlt OpenClaw einen SSH-Tunnel oder Tailscale Serve. [6]

Prüfe nach der Einrichtung, ob deine Einstellungen von den sicheren Vorgaben abweichen. [7]

```
openclaw security audit
```

Bei den meisten Messengern erhalten unbekannte Absender zunächst einen Kopplungscode. Bestätige beim sogenannten Pairing nur Anfragen, die du zuordnen kannst. Manche Dienste wie ClickClack vertrauen dagegen allen Mitgliedern des Arbeitsbereichs. [7]

- **Befehl nicht gefunden:** Prüfe mit `node -v` die Node-Installation und mit `npm prefix -g` den Speicherort der globalen Pakete. Häufig fehlt das zugehörige Programmverzeichnis im Suchpfad `PATH` der Shell. [4]
- **PowerShell blockiert das Skript:** Lass die Ausführungsrichtlinie unverändert. Rufe stattdessen `openclaw.cmd` auf, das im selben Verzeichnis wie die blockierte Datei `openclaw.ps1` liegt. [1]
- **Gateway startet nicht:** Prüfe die Konfiguration mit `openclaw doctor` und den Startvorgang mit `openclaw gateway status --deep` auf Fehler. [8] [2]
- **Chat bleibt stumm:** Sieh zuerst im Verlauf nach, ob die Antwort inzwischen da ist. Falls sie fehlt, prüfe mit `openclaw models status` die Modellverbindung und lies die Fehlermeldung im Chat. [2]

## OpenClaw deinstallieren

**Sichere zuerst die Arbeitsdateien, die du behalten möchtest.**

Solange der Befehl `openclaw` noch installiert ist, empfiehlt OpenClaw vor der Deinstallation einen Reparaturlauf, der auch Reste früherer Updates entfernt. Der zweite Befehl zeigt dir vorab, was bei einer vollständigen Deinstallation verschwindet. [9]

```
openclaw doctor --fix
openclaw uninstall --dry-run --all
```

Läuft das Gateway ohne Dienstverwaltung, beende es zuerst. Starte anschließend mit `openclaw uninstall` die Auswahl. Nur der Gateway-Dienst ist vorausgewählt. Einstellungen und gespeicherte Daten, Arbeitsverzeichnis und App kannst du einzeln hinzufügen. [9]

Hast du das Standardskript verwendet, entfernst du zuletzt mit `npm rm -g openclaw` das Befehlszeilenprogramm. Läuft das Gateway auf einem Server, löschst du Dienst und Daten dort separat. [9]

## Häufige Fragen

### Läuft OpenClaw auf einem Raspberry Pi?

Ja. Das Linux-Installationsskript unterstützt Raspberry Pi OS. [3] Auf einem Pi mit wenig Arbeitsspeicher empfiehlt sich die normale Paketinstallation. Um OpenClaw direkt aus dem Git-Quellcode zu bauen, brauchst du mehr als 4 GB Arbeitsspeicher. [8]

### Welche Node.js-Version braucht OpenClaw?

Die Angaben widersprechen sich. Die deutsche Anleitung nennt Node 22.22.3, 24.15 oder 25.9 als Mindestversionen der jeweiligen Reihe. [4] Die englische Anleitung verlangt (Stand: Dezember 2026) 24.16.0 innerhalb der 24er-Reihe oder mindestens 26.1.0. Wegen Sicherheitskorrekturen empfiehlt sie 24.24.0 oder 26.15.1 und neuer. [8] Prüfe deine Version mit `node --version` im Terminal. [2]

### Kann ich OpenClaw nur auf dem Handy installieren?

Nein. Die Apps für iOS und Android brauchen ein laufendes Gateway auf einem Rechner oder Server. [3] Für ein iPhone richtest du zuerst den sicheren Fernzugriff ein. Öffne dann im Browser „Settings“ → „Devices“ → „Connect a device“ → „Create setup code“. Tippe auf dem iPhone auf „Scan QR“. [2]

## Quellen

1. [Windows Hub, PowerShell und WSL2 einrichten (Englisch)](https://docs.openclaw.ai/platforms/windows), abgerufen am 29. Dezember 2026
2. [OpenClaw einrichten und den ersten Chat starten (Englisch)](https://docs.openclaw.ai/start/getting-started), abgerufen am 29. Dezember 2026
3. [Offizielle OpenClaw-Downloads und Systemanforderungen (Englisch)](https://openclaw.ai/install), abgerufen am 29. Dezember 2026
4. [OpenClaw installieren und die Installation überprüfen](https://docs.openclaw.ai/de/install), abgerufen am 29. Dezember 2026
5. [OpenClaw mit Docker und Docker Compose betreiben (Englisch)](https://docs.openclaw.ai/install/docker), abgerufen am 29. Dezember 2026
6. [OpenClaw auf einem Linux-Server oder VPS betreiben (Englisch)](https://docs.openclaw.ai/vps), abgerufen am 29. Dezember 2026
7. [Sicherheitsprüfung und Zugriff auf das Gateway (Englisch)](https://docs.openclaw.ai/gateway/security), abgerufen am 29. Dezember 2026
8. [OpenClaw installieren und Node.js-Versionen prüfen (Englisch)](https://docs.openclaw.ai/install), abgerufen am 29. Dezember 2026
9. [OpenClaw deinstallieren und lokale Daten entfernen (Englisch)](https://docs.openclaw.ai/install/uninstall), abgerufen am 29. Dezember 2026

Die Preise lesen wir jeden Tag automatisch von den verlinkten Quellen ab. Ändert sich dort ein Preis, ändert er sich auch hier. Die Europreise für Claude stammen von einer unabhängigen Website, nicht von Anthropic. Den Text hat eine KI geschrieben, zwei weitere haben Sprache und Fakten geprüft. Fehler gefunden? hello@dusk.bot
