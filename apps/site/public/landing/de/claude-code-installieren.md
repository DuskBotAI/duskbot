---
title: "Claude Code installieren unter Windows, macOS und Linux"
description: "So installierst du Claude Code unter Windows, macOS und Linux. Mit Befehlen für PowerShell, CMD und WSL, Anleitung zur Anmeldung und Hilfe bei Startfehlern."
url: https://dusk.bot/de/claude-code-installieren
---

# Claude Code installieren und zum ersten Mal starten

Auf dem Mac, unter Linux und in WSL installierst du Claude Code mit `curl -fsSL https://claude.ai/install.sh | bash` im Terminal. Unter Windows führst du `irm https://claude.ai/install.ps1 | iex` in PowerShell aus. [1] Öffne danach ein neues Terminal im Projektordner, prüfe mit `claude --version` die Installation und starte mit `claude` die Anmeldung im Browser. [2]

von [dusk bot](https://dusk.bot/about) · bearbeitet am 29. Dezember 2026 · Quellen geprüft am 29. Dezember 2026

## Was du für Claude Code brauchst

**Wenn du bereits Claude Pro hast, kannst du dir ein weiteres Abo sparen.** [1]

Claude Code ist in Pro, Max, Ultra, Team und Enterprise enthalten. Mit dem kostenlosen Claude-Konto hast du keinen Zugriff. [1] Nutzt deine Firma Team oder Enterprise, melde dich mit dem Konto an, an das ihre Einladung ging. [3]

Ohne Abo kannst du über die Claude Console vorab API-Guthaben kaufen. [2] Wenn du nur gelegentlich programmierst, vergleiche vor dem Abschluss eines Abos die [Claude-Tarife](https://dusk.bot/de/claude-kosten) mit den [Kosten für Claude Code über die API](https://dusk.bot/de/claude-code-kosten).

Dein Rechner braucht mindestens 4 GB Arbeitsspeicher, einen x64- oder ARM64-Prozessor und eine Internetverbindung. Anthropic muss Claude Code in deinem Land anbieten. [1]

| System | Mindestversion |
| --- | --- |
| macOS | 13.0 |
| Windows 10 | 1809 |
| Windows Server | 2019 |
| Ubuntu | 20.04 |
| Debian | 10 |
| Alpine Linux | 3.19 |

Diese Mindestversionen nennt Anthropic in den Systemanforderungen für Claude Code. [1]

## Der passende Installationsbefehl für dein System

**Wähle einen dieser fünf Wege. Anthropic empfiehlt die native Installation.** [1]

Anthropic bietet außerdem Pakete für apt, dnf und apk unter Debian, Fedora, RHEL und Alpine sowie ein npm-Paket an. [1]

Die ersten drei Befehle sind die native Installation. Während des Downloads siehst du keinen Fortschrittsbalken. Warte, bis das Installationsprogramm fertig ist. [1]

**macOS, Linux und WSL** verwenden denselben Befehl. Für WSL öffnest du deine Linux-Distribution. Unter Alpine installierst du vorab mit `apk add bash curl` die benötigten Programme. [1]

```
curl -fsSL https://claude.ai/install.sh | bash
```

**Windows PowerShell** erkennst du am `PS` vor dem Verzeichnispfad. Du brauchst für die Installation keine Administratorrechte. [1]

```
irm https://claude.ai/install.ps1 | iex
```

**Windows-Eingabeaufforderung (CMD)** zeigt den Pfad ohne vorangestelltes `PS` an. Kopiere hier die komplette Zeile. [4]

```
curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd
```

**Homebrew auf dem Mac** installiert mit diesem Befehl die stabile Version. Sie liegt üblicherweise etwa eine Woche hinter der neuesten Ausgabe. Homebrew-Installationen aktualisieren sich nicht automatisch. [1]

```
brew install --cask claude-code
```

**WinGet unter Windows** installiert Claude Code über die Windows-Paketverwaltung. WinGet-Installationen aktualisieren sich nicht automatisch. [1]

```
winget install Anthropic.ClaudeCode
```

## Installation prüfen und bei Claude anmelden

**Eine Versionsnummer zeigt dir, dass das Terminal Claude Code findet.** [1]

Öffne ein neues Terminalfenster im Ordner deines Projekts. Führe die beiden Prüfungen nacheinander aus. [1]

```
claude --version
claude doctor
```

Der erste Befehl gibt die Versionsnummer mit dem Zusatz `(Claude Code)` aus. Der zweite prüft auch die Einstellungen und schlägt bei Problemen Lösungen vor. Dabei startet noch keine Sitzung. [1]

Gib jetzt im selben Fenster den Startbefehl ein. [2]

```
claude
```

1. Melde dich beim ersten Start im Browser mit deinem Claude- oder Console-Konto an. [3]
2. Öffnet sich kein Browserfenster, drücke im Terminal `c`, um die Anmeldeadresse zu kopieren, und füge sie im Browser ein. [3]
3. Zeigt der Browser einen Code an, füge ihn im Terminal bei „Paste code here if prompted“ ein. [3]
4. Sobald „Login successful“ erscheint, drücke die Eingabetaste. [3]

Über dem Eingabefeld siehst du jetzt das Arbeitsverzeichnis. Prüfe, ob es der richtige Ordner ist. Ein guter erster Prompt lautet „In welcher Datei startet die Anwendung? Erkläre mir den Aufbau des Projekts, ohne Dateien zu ändern.“ Claude liest die benötigten Dateien selbst. [2]

## Claude Code in VS Code oder ohne Terminal nutzen

**Für den Chat in VS Code genügt die Claude-Code-Erweiterung.** [4]

Die Erweiterung bringt eine eigene Kopie des Kommandozeilenprogramms mit. Sie trägt diese allerdings nicht in den Suchpfad `PATH` ein. Deshalb kann der Chat im Editor funktionieren, obwohl das integrierte Terminal den Befehl `claude` nicht kennt. [4]

Willst du Claude Code zusätzlich im Terminal starten, führe einen der Installationsbefehle oben aus. Beende anschließend VS Code vollständig und öffne den Editor erneut, damit das integrierte Terminal den neuen Suchpfad übernimmt. [4]

Wenn du ganz ohne Terminal arbeiten möchtest, lade für macOS oder Windows die Claude-Desktop-App herunter. Unter Linux bietet Anthropic die App über die Paketverwaltung `apt` an. [4]

## Fünf häufige Fehler bei der Installation

**Öffne bei einem unbekannten Befehl zuerst ein neues Terminalfenster.** [4]

| Fehlermeldung | Was hilft |
| --- | --- |
| `command not found: claude` | Prüfe den Suchpfad wie unten beschrieben. [4] |
| `irm` unbekannt | Führe den Befehl in PowerShell aus. [1] |
| `&&` unzulässig | Öffne für diese Zeile die Eingabeaufforderung (CMD). [1] |
| `403` beim Download | Prüfe Länderfreigabe, Proxy und Firewall. [4] |
| `That code wasn't accepted` | Melde dich erneut an und füge den neuen Code ein. [4] |

**Fehlt der Eintrag im Suchpfad?** Nach einer nativen Installation prüfst du auf dem Mac oder unter Linux mit `ls -la ~/.local/bin/claude` zuerst, ob die Datei vorhanden ist. Fehlt ihr Ordner im Suchpfad, ergänze ihn einmalig. [4]

Für Zsh, die Standardshell auf dem Mac, verwendest du diese Zeilen. [4]

```
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

Unter Linux mit Bash schreibst du die Zeile in die Datei `~/.bashrc`. Nutzt du Bash auf dem Mac, nimm stattdessen `~/.bash_profile`. [4]

```
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
```

Unter Windows prüfst du in PowerShell, ob die native Installation vorhanden ist. [4]

```
Test-Path "$env:USERPROFILE\.local\bin\claude.exe"
```

Bei `True` ist die Datei da. Fehlt der Ordner im Suchpfad, ergänze `%USERPROFILE%\.local\bin` in der Benutzervariablen `Path` und starte das Terminal neu. Bei `False` gibt es keine native Installation. Prüfe, ob du bisher nur die VS-Code-Erweiterung oder Claude Code über npm oder WinGet installiert hast. [4]

## Claude Code aktualisieren und deinstallieren

**Die native Installation aktualisiert sich automatisch im Hintergrund.** [1]

Die neue Version wird beim nächsten Start aktiv. Mit `claude update` kannst du das Update sofort anstoßen. Installationen über Homebrew und WinGet aktualisierst du standardmäßig von Hand. [1]

- **Homebrew:** Mit `brew upgrade claude-code` aktualisierst du die stabile Version. Zum Entfernen führst du `brew uninstall --cask claude-code` aus. [1] [4]
- **WinGet:** Mit `winget upgrade Anthropic.ClaudeCode` aktualisierst du Claude Code. Zum Entfernen führst du `winget uninstall Anthropic.ClaudeCode` aus. [1] [4]

Bei einer nativen Installation entfernst du auf dem Mac, unter Linux und in WSL die Datei `~/.local/bin/claude` und den kompletten Ordner `~/.local/share/claude`. Unter Windows löschst du `claude.exe` im Ordner `%USERPROFILE%\.local\bin` und zusätzlich den Ordner `%USERPROFILE%\.local\share\claude`. Deine Einstellungen in `~/.claude` bleiben dabei erhalten. [5]

## Häufige Fragen

### Brauche ich Node.js oder npm für Claude Code?

Nein. Die native Version läuft ohne Node.js. Nur wenn du Claude Code über npm installieren möchtest, brauchst du Node.js ab Version 18. Anthropic rät davon ab, die npm-Installation mit `sudo` auszuführen. [5]

### Muss ich unter Windows Git Bash oder WSL installieren?

Nein. Ohne Git für Windows führt Claude Code Befehle über PowerShell aus. Mit Git für Windows kann es zusätzlich Git Bash nutzen. WSL 2 lohnt sich, wenn du mit Linux-Werkzeugen arbeitest oder Befehle in einer Sandbox ausführen möchtest. Installiere und starte Claude Code dann direkt in WSL. [1]

### Warum fragt Claude Code trotz Pro-Abo nach einem API-Schlüssel?

Ist die Umgebungsvariable `ANTHROPIC_API_KEY` gesetzt, fragt Claude Code beim interaktiven Start, ob es den Schlüssel verwenden soll. Lehne ab, wenn du dein Abo nutzen möchtest. Hast du schon zugestimmt, schalte unter `/config` die Option „Use custom API key“ aus. Bist du noch nicht mit deinem Abo angemeldet, melde dich mit `/login` an. [3]

### Wie öffne ich meine letzte Claude-Code-Sitzung wieder?

Öffne das Terminal im selben Projektordner und führe `claude -c` aus. Damit setzt du das letzte Gespräch in diesem Ordner fort. Innerhalb einer laufenden Sitzung kannst du mit `/resume` eine frühere Unterhaltung aufrufen. [2]

## Quellen

1. [Anthropic: Systemanforderungen, Installation und Updates von Claude Code](https://code.claude.com/docs/de/setup), abgerufen am 29. Dezember 2026
2. [Anthropic: Schnellstart und erste Sitzung mit Claude Code (Englisch)](https://code.claude.com/docs/en/quickstart), abgerufen am 29. Dezember 2026
3. [Anthropic: Anmeldung, Kontotypen und API-Schlüssel für Claude Code (Englisch)](https://code.claude.com/docs/en/authentication), abgerufen am 29. Dezember 2026
4. [Anthropic: Fehler bei der Installation und Anmeldung beheben (Englisch)](https://code.claude.com/docs/en/troubleshoot-install), abgerufen am 29. Dezember 2026
5. [Anthropic: Installationsverfahren und Voraussetzungen für npm (Englisch)](https://code.claude.com/docs/en/setup), abgerufen am 29. Dezember 2026

Die Preise lesen wir jeden Tag automatisch von den verlinkten Quellen ab. Ändert sich dort ein Preis, ändert er sich auch hier. Die Europreise für Claude stammen von einer unabhängigen Website, nicht von Anthropic. Den Text hat eine KI geschrieben, zwei weitere haben Sprache und Fakten geprüft. Fehler gefunden? hello@dusk.bot
