---
title: "OpenClaw-Alternativen: Sechs KI-Agenten im Vergleich"
description: "Welche OpenClaw-Alternative passt zu deinem Messenger? Sechs KI-Agenten mit Tipps zum Umzug deiner Routinen und zu den Senderechten."
url: https://dusk.bot/de/openclaw-alternative
---

# Welche OpenClaw-Alternative passt zu dir?

Für WhatsApp und Telegram eignet sich Hermes Agent, wenn es dich nicht stört, deine Zeitpläne neu anzulegen. [1] [2] Rakazo übernimmt die Zeitpläne, unterstützt bei WhatsApp aber nur Einzelchats. [3] [4] Für WhatsApp-Gruppen kommen neben OpenClaw auch Hermes Agent und NanoClaw infrage. [5] [6] [7] Für einen wöchentlichen Bericht reicht oft schon Claude Cowork, wenn du Claude Pro hast. [8] [9]

von [dusk bot](https://dusk.bot/about) · bearbeitet am 29. Dezember 2026 · Quellen geprüft am 28. Dezember 2026

## Wann lohnt es sich, OpenClaw zu behalten?

**Du kannst OpenClaw behalten und nur die Serverpflege abgeben.** [10] Auf deinem Laptop läuft OpenClaw nur, solange der Rechner wach ist. [11] Soll der Morgenbericht schon fertig sein, bevor du den Laptop aufklappst, kannst du OpenClaw zum Beispiel bei Hostinger betreiben lassen. [10]

Nutzt du neben WhatsApp auch Signal oder WeChat? OpenClaw unterstützt alle drei Messenger. [12] Für den Einstieg brauchst du kein Terminal. Die Apps für Windows, macOS und Linux führen dich bis zum ersten Chat. [13]

## Sechs OpenClaw-Alternativen im Vergleich

**Rakazo übernimmt deine Zeitpläne, Hermes Agent archiviert sie nur.** [3] [2] dusk bot ist unsere eigene App. Sie übernimmt die Zeitpläne ebenfalls, unterstützt aber kein WhatsApp. [14]

| Alternative | Wofür sie sich eignet | Umzug der Routinen |
| --- | --- | --- |
| Hermes Agent | WhatsApp und Telegram auf dem eigenen Rechner oder im Bezahltarif in der Cloud bei Nous. [1] WhatsApp-Gruppen musst du erst freischalten. [6] | Eine Vorschau zeigt, was übernommen wird. Zeitpläne legst du neu an. [2] |
| NanoClaw | Ein eigener Linux-Container für jeden Agenten. [15] | Eine Importanleitung für deinen Coding-Agenten deckt auch geplante Aufgaben ab. [16] |
| Rakazo | Mehrere Bots für Telegram oder für Einzelchats in WhatsApp, sofern auf dem Server eingerichtet. [4] | Import aus einem Ordner oder einer Sicherung. Die Routinen bleiben pausiert. [3] |
| Claude Cowork | Wöchentliche Berichte und Tabellen mit deinem Claude-Pro-Abo. [8] [9] [17] | Die Anleitung nennt keinen OpenClaw-Import. [17] |
| Grok Bot | Routinen in der Cloud. Der Bot wählt das KI-Modell selbst. [18] | Die FAQ nennen keinen OpenClaw-Import. [18] |
| dusk bot | Bots mit eigenen Aufgaben und eigenem Gedächtnis für Telegram oder Discord. [14] | Import auf dem bisherigen Rechner. Die Routinen bleiben pausiert. [14] |

## So überträgst du deinen Wochenbericht

**Schalte den alten Zeitplan aus, bevor du den neuen aktivierst.** Sonst landet der Bericht am Montag womöglich zweimal im Chat.

- **Bei Rakazo** wählst du in den Einstellungen unter „General“ zuerst „Import an agent“ und dann OpenClaw. Wähle den Ordner `~/.openclaw` oder eine Sicherung im Format `.zip` oder `.tar.gz` aus. [3]
- **Bei dusk bot** startest du den Import auf dem Rechner, auf dem OpenClaw läuft. Öffne die Einstellungen und wähle unter „General“ den Eintrag „Start import“. Dein OpenClaw-Ordner bleibt unverändert. Anmeldedaten, Schlüssel und Chatverläufe werden nicht übernommen. [14]
- **Bei Hermes Agent** installierst du mit `hermes plugins install agent-importers` das Importmodul. Mit `hermes import-agent openclaw --dry-run` siehst du eine Vorschau. Mit `hermes import-agent openclaw` startest du den Import. Die alten Zeitpläne liegen danach im Migrationsordner unter `archive/cron-config.json`. Lege den Wochenbericht mit `hermes cron create` neu an. Falls du WhatsApp nutzt, verbinde es mit `hermes whatsapp` erneut. [2]

**Achtung bei Hermes:** Stand die Freigabe in OpenClaw auf „auto“, setzt der Import `approvals.mode` auf „off“. [2] Dann führt Hermes alle Befehle ohne Rückfrage aus. Stell den Wert vor dem ersten Lauf auf „smart“ oder „manual“. [19]

Prüfe vor dem ersten Lauf die Uhrzeit, den Zielchat und die Senderechte. Lass OpenClaw installiert, bis der Bericht im richtigen Chat angekommen ist.

## Was darf dusk bot ohne Rückfrage verschicken?

**Bei dusk bot startet jeder neue oder importierte Bot mit „Full access“.** [20]

**E-Mails** über verbundene Apps wie Gmail legt dir der Bot standardmäßig erst zur Zustimmung vor. [20] Bei Outlook gilt das nicht für jede Versandart. Für Apps, die du über ein eingefügtes Token verbindest, gelten die Senderegeln nicht. Andere Nachrichten, Kommentare und Beiträge kann er ohne Rückfrage verschicken oder veröffentlichen, insgesamt bis zu **25 pro Tag**. [20]

Soll der Bot in verbundenen Apps vor jedem Versand nachfragen, stelle „Sending on your behalf“ auf „Ask every time“. [20] Die Ausnahmen für Outlook und Token-Apps bleiben bestehen. Die Einstellung hindert den Bot auch nicht daran, auf einer Webseite auf „Senden“ oder „Veröffentlichen“ zu klicken. [20]

## Häufige Fragen

### Welche OpenClaw-Alternativen sind kostenlos?

Hermes Agent, NanoClaw und Rakazo kannst du kostenlos selbst hosten. Für die Software zahlst du dann nichts. [1] [15] [21] Je nach Einrichtung können Kosten für den Server und das KI-Modell dazukommen. [1] [21]

### Brauche ich für OpenClaw einen API-Schlüssel, wenn ich ChatGPT nutze?

Nein, wenn du ChatGPT Go, Plus, Pro oder Business hast. Dann kannst du dich in OpenClaw mit deinem ChatGPT-Konto anmelden. [22] [23] Was der Bot verbraucht, wird auf dein ChatGPT-Kontingent angerechnet. [23]

### Ist NanoClaw sicherer als OpenClaw?

NanoClaw trennt die Agenten von Anfang an durch eigene Linux-Container. [15] Bei OpenClaw musst du die Sandbox für Werkzeuge erst einschalten. [24] Ein Container kann den Zugriff auf Dateien begrenzen. Gibst du dem Agenten aber Zugriff auf dein Postfach, kann er deine E-Mails trotzdem lesen. [24] [15]

### Was passiert mit Routinen in dusk bot, wenn mein Laptop im Ruhezustand ist?

Läuft dusk bot auf deinem Laptop, pausieren die Routinen im Ruhezustand. Ist eine Aufgabe beim nächsten Start weniger als 12 Stunden überfällig, holt die App sie einmal nach. [25] Öffnest du die App um 10 Uhr, bekommst du den Bericht von 8 Uhr also noch. Öffnest du sie erst um 21 Uhr, fällt er für diesen Tag aus. [25]

## Quellen

1. [hermes agent plans](https://hermesagent.com/), abgerufen am 30. Dezember 2026
2. [Hermes Agent zum Umzug von OpenClaw (Englisch)](https://hermesagent.com/docs/guides/migrate-from-openclaw), abgerufen am 28. Dezember 2026
3. [Agenten in Rakazo importieren (Englisch)](https://rakazo.com/docs/import-an-agent), abgerufen am 28. Dezember 2026
4. [Messenger in Rakazo (Englisch)](https://rakazo.com/docs/messaging-apps), abgerufen am 28. Dezember 2026
5. [OpenClaw in WhatsApp-Gruppen (Englisch)](https://docs.openclaw.ai/channels/group-messages), abgerufen am 29. Dezember 2026
6. [Hermes Agent in WhatsApp (Englisch)](https://hermesagent.com/docs/user-guide/messaging/whatsapp), abgerufen am 29. Dezember 2026
7. [NanoClaw in WhatsApp (Englisch)](https://docs.nanoclaw.dev/channels/whatsapp), abgerufen am 29. Dezember 2026
8. [Claude-Preisseite (Englisch)](https://claude.com/pricing), abgerufen am 30. Dezember 2026
9. [Wiederkehrende Aufgaben in Claude Cowork planen (Englisch)](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), abgerufen am 28. Dezember 2026
10. [Hostinger: OpenClaw-Hosting (Englisch)](https://www.hostinger.com/managed-openclaw), abgerufen am 30. Dezember 2026
11. [OpenClaw-Doku: Anbieter und Hosting (Englisch)](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), abgerufen am 30. Dezember 2026
12. [Von OpenClaw unterstützte Messenger (Englisch)](https://docs.openclaw.ai/channels), abgerufen am 28. Dezember 2026
13. [OpenClaw für den Desktop (Englisch)](https://openclaw.ai/), abgerufen am 28. Dezember 2026
14. [Was dusk bot aus OpenClaw übernimmt (Englisch)](https://dusk.bot/alternatives/openclaw), abgerufen am 28. Dezember 2026
15. [NanoClaw auf GitHub (Englisch)](https://github.com/nanocoai/nanoclaw), abgerufen am 28. Dezember 2026
16. [NanoClaw: Umzug von OpenClaw (Englisch)](https://github.com/nanocoai/nanoclaw/tree/main/.claude/skills/migrate-from-openclaw), abgerufen am 29. Dezember 2026
17. [Einstieg in Claude Cowork (Englisch)](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), abgerufen am 28. Dezember 2026
18. [Häufige Fragen zu Grok Bot (Englisch)](https://docs.x.ai/grok-bot/faq.md), abgerufen am 28. Dezember 2026
19. [Freigaben in Hermes Agent (Englisch)](https://hermesagent.com/docs/user-guide/security), abgerufen am 29. Dezember 2026
20. [Was ein importierter Bot in dusk bot ohne Rückfrage darf (Englisch)](https://dusk.bot/alternatives/openclaw), abgerufen am 28. Dezember 2026
21. [Tarife von Rakazo (Englisch)](https://rakazo.com/pricing), abgerufen am 28. Dezember 2026
22. [Anmeldung bei Modellanbietern in OpenClaw (Englisch)](https://docs.openclaw.ai/concepts/oauth), abgerufen am 28. Dezember 2026
23. [openai docs: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), abgerufen am 30. Dezember 2026
24. [Sandbox in OpenClaw (Englisch)](https://docs.openclaw.ai/gateway/sandboxing), abgerufen am 28. Dezember 2026
25. [Routinen in dusk bot (Englisch)](https://dusk.bot/docs/routines), abgerufen am 28. Dezember 2026

Die Preise lesen wir jeden Tag automatisch von den verlinkten Quellen ab. Ändert sich dort ein Preis, ändert er sich auch hier. Die Europreise für Claude stammen von einer unabhängigen Website, nicht von Anthropic. Den Text hat eine KI geschrieben, zwei weitere haben Sprache und Fakten geprüft. Fehler gefunden? hello@dusk.bot
