---
title: "Was kostet Claude Code in Deutschland? Abo und API im Vergleich"
description: "Was Claude Code in Deutschland inklusive Mehrwertsteuer kostet, warum /usage einen Betrag anzeigt und wie du Zusatzkosten vermeidest."
url: https://dusk.bot/de/claude-code-kosten
---

# Was kostet Claude Code in Deutschland?

In Deutschland bekommst du Claude Code mit Claude Pro für 21,42 € im Monat, inklusive 19 % Mehrwertsteuer. Diesen Preis nennt gradually.ai. [1] Pro ist das günstigste Abo mit Claude Code. [2] Wenn du schon Pro, Max oder Ultra hast, melde dich in Claude Code mit deinem Claude-Konto an. Mit einem API-Schlüssel zahlst du separat pro Token, auch wenn das Kontingent deines Abos noch nicht ausgeschöpft ist. [3]

von [dusk bot](https://dusk.bot/about) · bearbeitet am 29. Dezember 2026 · Quellen geprüft am 28. Dezember 2026

## Was kosten Pro, Max und Ultra mit Mehrwertsteuer?

**Claude Code ist in jedem bezahlten Abo für Einzelpersonen enthalten.** [2] Bei Pro kannst du monatlich oder jährlich zahlen. Max und Ultra gibt es nur im Monatsabo. [2]

| Abo mit Claude Code | Deutschland mit MwSt. [1] | Listenpreis ohne Steuern [2] |
| --- | --- | --- |
| Pro, monatlich | 21,42 € | 20 $ |
| Pro, jährlich | 214,20 € im Jahr | 200 $ im Jahr |
| Max, monatlich | 107,10 € | 100 $ |
| Ultra, monatlich | 214,20 € | 200 $ |

Die Europreise stammen von gradually.ai, das als Quelle die deutsche Preisseite von Anthropic angibt. [1] Als wir diese Seite aus Deutschland abgerufen haben, standen dort nur Dollarpreise ohne Steuern. [2] Für Pro im Jahresabo ergeben sich rechnerisch 17,85 € im Monat. Du zahlst das ganze Jahr im Voraus. [1]

Bei Claude Team reicht für Claude Code ein Standardplatz. [4] Bei Enterprise deckt der Preis pro Platz nur den Zugang ab. Die Nutzung rechnet Anthropic extra ab, und zwar zu API-Preisen. [5]

## Abo oder API-Schlüssel?

**Mit Pro, Max oder Ultra brauchst du für Claude Code keinen API-Schlüssel.** [3] Melde dich im Terminal und in der Erweiterung für VS Code mit deinem Claude-Konto an. Beide nutzen das Kontingent deines Abos. [3]

Ohne Abo kannst du Claude Code mit einem API-Schlüssel nach Verbrauch bezahlen. [6] Je nach Modell gelten unterschiedliche Preise für Eingabe- und Ausgabetoken. Für Eingaben aus dem Cache zahlst du weniger. [7]

Das monatliche API-Guthaben von Max und Ultra ist für eigene Anwendungen gedacht. Du kannst damit weder Claude Code bezahlen noch dein Nutzungsguthaben aufladen. [3]

## Warum zeigt /usage trotz Abo Kosten an?

**„Estimated cost“ zeigt bei Pro, Max und Ultra, was deine Sitzung zu API-Preisen kosten würde.** Auch wenn dein Abo die ganze Sitzung abdeckt, kann dort ein Betrag stehen. An den Balken unter `/usage` erkennst du, wie viel von deinem Kontingent du verbraucht hast. [6]

Mit `/usage-credits` öffnest du „Einstellungen > Nutzung“. Dort siehst du, wie viel du diesen Monat tatsächlich für Nutzungsguthaben ausgegeben hast. Hast du keine monatliche Obergrenze festgelegt, zeigt `/usage` diese Summe nicht an. [6]

## So vermeidest du Zusatzkosten

**Prüfe vor dem Start, ob in deinem Terminal die Umgebungsvariable `ANTHROPIC_API_KEY` gesetzt ist.** Wenn ja, hat der API-Schlüssel Vorrang vor deinem Abo. [3]

- Entferne die Variable für diese Terminalsitzung, bevor du Claude Code startest. Falls du über die Claude Console angemeldet bist, gib in Claude Code `/login` ein und wähle dein Abo. [3]
- Lass das Nutzungsguthaben unter „Einstellungen > Nutzung“ ausgeschaltet. Mit aktivem Guthaben zahlst du nach Erreichen des Limits zu API-Preisen. [8]
- Wähle bei Pro ein Modell wie Sonnet. Für Fable brauchst du schon ab der ersten Anfrage kostenpflichtiges Nutzungsguthaben. [2]
- Wenn du dein Limit erreichst, lehne den Wechsel zur API-Abrechnung ab und warte, bis dein Kontingent wieder verfügbar ist. [3] [9]

## Wie lange reicht Claude Pro zum Programmieren?

**Eine feste Zahl an Programmierstunden gibt es bei Pro nicht.** [2] Mit deiner ersten Nachricht beginnt ein Zeitfenster von fünf Stunden. [9] Wie schnell du das Limit erreichst, hängt unter anderem vom Modell, der Länge des Chats und der Größe deiner Dateien ab. [2]

Lässt du dir im Chat eine Fehlermeldung erklären und behebst den Fehler danach mit Claude Code, zählt beides zum selben Kontingent. [9]

Unter „Einstellungen > Nutzung“ siehst du, wann dein Sitzungslimit und dein [Wochenlimit](https://dusk.bot/de/claude-limit) zurückgesetzt werden. Sind beide Kontingente aufgebraucht, musst du bis zum späteren der beiden Zeitpunkte warten. [9]

## Häufige Fragen

### Ist Claude Code kostenlos?

Nein. Im kostenlosen Tarif Claude Free kannst du im Chat Code ausführen, aber Claude Code ist erst ab Pro dabei. [2] Du kannst Claude Code auch ohne Abo nutzen. Dann zahlst du über die API nach Verbrauch. [6]

### Was ist der Unterschied zwischen Claude und Claude Code?

Claude ist ein KI-Assistent für Fragen, Texte und Programmieraufgaben. [10] Claude Code ist das Programmierwerkzeug von Anthropic. Damit kannst du direkt im Terminal oder in deinem Editor am Projekt arbeiten. [11]

### Warum ist Claude so teuer?

Bei Max und Ultra zahlst du vor allem für höhere Limits. Laut Preisliste kostet Max im Monat 5-mal so viel wie Pro. Das Kontingent pro Sitzung und pro Woche ist jeweils 5-mal so groß. [2] Bei Ultra ist das Wochenkontingent 10-mal so groß wie bei Pro. Für verifizierte Ultra-Konten entfällt außerdem das Fünf-Stunden-Limit. [2]

### Ist Claude günstiger als ChatGPT?

Für Claude Pro nennt gradually.ai in Deutschland 21,42 € im Monat inklusive Mehrwertsteuer. [1] Für ChatGPT Plus gibt OpenAI 23 € an, ohne zu sagen, ob die Mehrwertsteuer enthalten ist. [12] Mit [ChatGPT Free](https://dusk.bot/de/chatgpt-kosten) kannst du das Programmierwerkzeug Codex auf dem Desktop in begrenztem Umfang kostenlos nutzen. [12]

## Quellen

1. [gradually.ai: Claude-Preise in Deutschland mit Mehrwertsteuer (nicht von Anthropic)](https://www.gradually.ai/claude-preise/), abgerufen am 28. Dezember 2026
2. [Claude-Preisseite auf Deutsch](https://claude.com/de/pricing), abgerufen am 28. Dezember 2026
3. [Claude-Hilfe: Claude Code mit dem Abo nutzen (Englisch)](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), abgerufen am 28. Dezember 2026
4. [Claude-Code-Produktseite (Englisch)](https://claude.com/product/claude-code), abgerufen am 28. Dezember 2026
5. [Claude-Hilfe: Enterprise-Abrechnung (Englisch)](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan), abgerufen am 28. Dezember 2026
6. [Claude-Code-Doku: Kosten (Englisch)](https://code.claude.com/docs/en/costs), abgerufen am 28. Dezember 2026
7. [Claude-API-Preise (Englisch)](https://platform.claude.com/docs/en/about-claude/pricing.md), abgerufen am 28. Dezember 2026
8. [Claude-Hilfe: Nutzungsguthaben (Englisch)](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), abgerufen am 28. Dezember 2026
9. [Claude-Hilfe zu Nutzungs- und Längenbeschränkungen](https://support.claude.com/de/articles/11647753-wie-funktionieren-nutzungs-und-langenbeschrankungen), abgerufen am 28. Dezember 2026
10. [Anthropics Produktübersicht zu Claude (Englisch)](https://claude.com/product/overview), abgerufen am 28. Dezember 2026
11. [Claude-Code-Doku (Englisch)](https://code.claude.com/docs/en/overview), abgerufen am 28. Dezember 2026
12. [ChatGPT-Preisseite für Deutschland](https://chatgpt.com/de-DE/pricing/), abgerufen am 28. Dezember 2026

Die Preise lesen wir jeden Tag automatisch von den verlinkten Quellen ab. Ändert sich dort ein Preis, ändert er sich auch hier. Die Europreise für Claude stammen von einer unabhängigen Website, nicht von Anthropic. Den Text hat eine KI geschrieben, zwei weitere haben Sprache und Fakten geprüft. Fehler gefunden? hello@dusk.bot
