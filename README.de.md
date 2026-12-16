# 屏幕批注 – Bildschirmkommentare für Windows und macOS

[简体中文](README.md) · [English](README.en.md) · **Deutsch**

[**Windows x64 · v0.2.1 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.1/Screen-Annotation-v0.2.1-win-x64.zip) · [**Mac mit Apple-Chip · v0.2.0 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.0/Screen-Annotation-v0.2.0-mac-arm64.zip)

Zeige einer KI direkt auf dem Bildschirm, was du ändern möchtest. Mit 屏幕批注 kannst du beim Scrollen Stellen auf einer langen Seite markieren oder einen ganzen Ablauf aufnehmen. Zu jeder Markierung speichert die App ein Bild mit Zeitangabe. Unter Windows trägst du deine Erklärung beim Ansehen des Videos ein. Auf dem Mac kannst du sie automatisch transkribieren lassen. Ziehe anschließend die kommentierten Bilder mit oder ohne Video in den Chat.

| System | Systemvoraussetzungen | App aufrufen | Video und Kommentar |
| --- | --- | --- | --- |
| Windows | Windows 11 x64 oder Windows 10 x64 ab Version 2004 (Build 19041) | **Strg + S** | WebM mit Markierungen, Text von Hand ergänzen |
| macOS | Mac mit Apple-Chip, macOS 26 oder neuer | **Control + S** | MP4 mit Markierungen und optionaler lokaler Transkription |

Die Oberfläche ist auf Chinesisch. Für Windows auf ARM, 32-Bit-Windows, Intel-Macs, Linux, Android und iOS/iPadOS gibt es keine unterstützte Version. Die SHA-256-Prüfsummen stehen auf den jeweiligen Veröffentlichungsseiten für [Windows v0.2.1](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.1) und [Mac v0.2.0](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.0).

[Installation und Aufruf](#installation-und-aufruf) · [Bebilderte Anleitung](docs/Anleitung.de.md) · [Speicherorte](docs/Anleitung.de.md#speicherorte-und-bereinigung) · [Versionshinweise](CHANGELOG.de.md)

## Wie lassen sich mehrere Änderungswünsche in einer Aufnahme erklären?

Auf einer Produktseite dreht sich ein Dekoobjekt automatisch. Du ziehst einen Rahmen um das Objekt und sagst „Halte die Drehung in der Seitenansicht kurz an, damit man die Dicke erkennt.“ Dann kreist du die Farbfelder rechts ein und sagst „Verschiebe diese Farben unter das Vorschaubild.“ Auch wenn du zwischendurch überlegst, endet die erste Erklärung erst mit dem Beginn der zweiten Markierung.

Öffne anschließend das Video. Rechts siehst du die einzelnen Bilder mit Zeitangaben und kannst zu jedem Bild eine Erklärung eintragen oder bearbeiten. Das Beispiel zeigt die Mac-Version mit Transkription. Ein Klick auf das Vorschaubild öffnet die gesamte Ansicht zum Zeitpunkt der Markierung. Über die Zeitangabe kannst du die entsprechende Stelle abspielen.

![Links die Produktseite, rechts die markierten Bilder mit Zeitangaben und Kommentaren](docs/录屏讲解预览.png)

Für eine Layoutänderung wählst du „仅图文“ (nur Bilder und Text) und ziehst „拖给 AI“ (zur KI ziehen) unten rechts in den Chat. Soll auch die Geschwindigkeit der Drehung samt Pause zu sehen sein, wähle „图文和视频“ (Bilder, Text und Video). Die Dateien liegen zunächst auf deinem Computer. Du prüfst die Anhänge und sendest sie selbst ab.

## Installation und Aufruf

### Windows

Entpacke **das gesamte ZIP-Archiv** mit „Alle extrahieren…“ und öffne `Screen-Annotation.exe` im entpackten Ordner. Die EXE benötigt die Dateien im selben Ordner. Die Windows-Version ist nicht digital signiert. Vergleiche vor dem ersten Start die Prüfsumme mit der Angabe auf der Veröffentlichungsseite.

Bewege den Zeiger auf den gewünschten Bildschirm und drücke **Strg + S**. **Dieser Kurzbefehl gilt systemweit.** Solange er aktiv ist, öffnet Strg + S die Werkzeugleiste, statt in der aktuellen App zu speichern. Möchtest du Strg + S zum Speichern behalten, klicke mit der rechten Maustaste auf das App-Symbol neben der Uhr und ändere die Belegung unter „设置… → 快捷键“ (Einstellungen → Kurzbefehle).

Drücke vor der Aufnahme die **rechte Alt-Taste und die rechte Strg-Taste** gleichzeitig, um den Modus zu wechseln. Im Videomodus startest du mit **Strg + Eingabetaste** und stoppst mit **Strg + Alt + Eingabetaste**.

Mit „关闭托盘并保留快捷键“ blendest du die schwebende Ablage aus und behältst den Kurzbefehl. Nach „退出屏幕批注“ (Beenden) musst du die EXE erneut starten. Im Notfall blendest du die Zeichenebene mit **Strg + Umschalt + F12** aus. Dabei können ungespeicherte Änderungen verloren gehen. Strg + Umschalt + Esc bleibt unter Windows dem Task-Manager vorbehalten.

### macOS

Die zweite Version v0.2.0 läuft auf Macs mit Apple-Chip ab macOS 26. Lade `Screen-Annotation-v0.2.0-mac-arm64.zip` herunter, entpacke die Datei und verschiebe „屏幕批注.app“ in den Ordner „Programme“. Öffne die App per Doppelklick. Die chinesische Anleitung „屏幕批注使用说明.html“ lässt sich offline lesen, wenn sie neben dem Ordner `docs` liegt. Das Paket ist lokal signiert und wurde von Apple nicht notarisiert. Prüfe die Downloadquelle oder erstelle die App aus dem Quellcode.

Öffne über das App-Symbol in der Mac-Menüleiste „设置…“ (Einstellungen) und erteile die angeforderten Berechtigungen für Bildschirmaufnahme und Bedienungshilfen. Das Mikrofon benötigst du erst für gesprochene Kommentare. Bewege den Mauszeiger auf den gewünschten Bildschirm und drücke **Control + S (⌃S)**.

Damit der Kurzbefehl auch nach dem Beenden der App funktioniert, beende zuerst die Hauptanwendung und öffne „启用退出后快捷键.command“ im entpackten Ordner per Doppelklick. Ein separates Hilfsprogramm startet dann bei deiner Anmeldung. Ohne diesen Helfer funktioniert der Kurzbefehl nur, solange die App läuft.

## Welche Aufnahme passt zu deinem Vorhaben?

| Was du zeigen möchtest | So gehst du vor | Ergebnis |
| --- | --- | --- |
| Eine Stelle oder einen Text auf der Oberfläche | Zeichne direkt auf dem Bildschirmfoto oder grenze den Bereich mit „截区域“ (Ausschnitt) ein. Klicke dann auf „完成“ (Fertig). | PNG mit Markierungen |
| Einen ganzen Chatverlauf oder einen langen Text | Wähle „长截图“ (Scrollaufnahme), rahme den Text ein und klicke auf „开始长截图“ (Scrollaufnahme starten). Scrolle mit zwei Fingern oder dem Mausrad, halte zum Zeichnen an und scrolle dann weiter. | Ein zusammenhängendes langes PNG |
| Eine Abfolge von Aktionen oder eine Animation | Wähle „录屏“ (Bildschirmaufnahme), aktiviere bei Bedarf das Mikrofon und klicke auf den roten Kreis. Sobald die Zeit läuft, kannst du den Ablauf zeigen und kommentieren. Beende die Aufnahme mit dem roten Quadrat. | WebM (Windows) oder MP4 (Mac), Bilder der Markierungen und Erklärungen mit Zeitangaben |

Halte während einer Scroll- oder Bildschirmaufnahme eine der Zifferntasten **1–5** gedrückt und ziehe mit der Maus, um einen farbigen Rahmen zu zeichnen. Während der Videoaufnahme bedienst du die Seite per Klick und zeichnest durch Ziehen. Um etwa den Abspielregler eines Videos zu verschieben, halte beim Ziehen unter Windows die **linke Alt-Taste** oder die **Leertaste** gedrückt, auf dem Mac die **Wahltaste (Option)**. Unter Windows kannst du mit der Leertaste auch direkt in der darunterliegenden App scrollen, falls die App auf normales Scrollen nicht reagiert.

Wenn der Bildinhalt während des Zeichnens stillstehen soll, pausiere die Wiedergabe unter Windows zuerst selbst. Das automatische Anhalten und die kurze Objektverfolgung gibt es nur auf dem Mac. Wähle zum Anhalten in der Mac-Menüleiste „打开网页或视频讲解…“ (Webseite oder Video zum Kommentieren öffnen) oder verwende die mitgelieferte Chrome-Erweiterung. Das Anhalten und Fortsetzen wurde auf einer realen interaktiven Webseite mit einer Rotationsanimation getestet. Welche Inhalte sich steuern lassen und wie du die Verbindung herstellst, erfährst du unter [Bildschirmaufnahme mit Kommentar](docs/Anleitung.de.md#bildschirmaufnahme-mit-kommentar).

## Wo liegen die Dateien?

Öffne in „设置…“ (Einstellungen) den Bereich „文件与托盘“ (Dateien und Ablage) und klicke auf „打开文件夹“ (Ordner öffnen). Standardmäßig bleiben die Originale auch nach dem Schließen der Ablage erhalten. Unter **Windows** kannst du diesen Pfad direkt in die Adressleiste des Explorers einfügen.

```text
%APPDATA%\screen-annotation-preview\annotation-tray\已保留
```

Drücke auf dem **Mac** im Finder **Command + Shift + G** und füge diesen Pfad ein.

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/
```

Für eine Aufnahme legt die App neben dem Video die markierten JPG-Bilder, die Erklärungen und die Bearbeitungsdaten ab. Unter Windows enden die Begleitdateien auf `.webm.md` und `.webm.json`, auf dem Mac auf `.mp4.md` und `.mp4.json`. Sichere die zusammengehörigen Dateien gemeinsam. Bei aktivierter automatischer Bereinigung ändern sich Speicherort und Aufbewahrungsdauer neuer Aufnahmen. Einzelheiten findest du unter [Speicherorte und Bereinigung](docs/Anleitung.de.md#speicherorte-und-bereinigung).

## Aus dem Quellcode starten

Für beide Systeme brauchst du Node.js ab Version 22.12 und npm. Öffne ein Terminal im Projektordner.

### Windows x64

```sh
npm ci
npm run dist:win
```

Das portable ZIP-Archiv entsteht im Ordner `release/`. Zum Entwickeln startest du die App nach `npm ci` mit `npm start`.

### Mac mit Apple-Chip

Zusätzlich brauchst du die Xcode-Kommandozeilentools mit dem SDK für macOS 26 oder neuer. Falls deine Node.js-Installation keine Headerdateien enthält, setze `NODE_HEADERS` auf das Verzeichnis, in dem `node_api.h` liegt.

```sh
npm ci
npm test
npm run build:native
npm start
```

Mit `npm run dist` erstellst du unter `release/` das Paket für Macs mit Apple-Chip. Es enthält die Offline-Anleitung, die Skripte zum Aktivieren und Deaktivieren des Kurzbefehl-Helfers und die optionale Chrome-Erweiterung. Beim Erstellen des Pakets wird der Helfer nicht installiert. Die Systemberechtigungen bleiben unverändert.

## Lizenz

Copyright © 2026 xuan0707-lll

Der Projektcode steht unter der [GNU GPL Version 3](LICENSE) (GPL-3.0-only). Für Drittanbieterkomponenten wie Electron, Chromium und Koffi gelten die jeweiligen Lizenzen. Die Hinweise dazu sind im ZIP-Archiv enthalten.
