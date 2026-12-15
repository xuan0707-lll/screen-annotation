# 屏幕批注 – Bildschirmkommentare für den Mac

[简体中文](README.md) · [English](README.en.md) · **Deutsch**

[**Mac-App herunterladen (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.0/Screen-Annotation-v0.2.0-mac-arm64.zip) · [Installation und Aufruf](#installation-und-aufruf) · [Version und Prüfsumme](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.0)

Zeige einer KI direkt auf dem Bildschirm, was du ändern möchtest. Mit 屏幕批注 kannst du beim Scrollen Stellen auf einer langen Seite markieren oder einen ganzen Ablauf aufnehmen. Bei jeder neuen Markierung hält die App das aktuelle Bild fest und ordnet ihm deine anschließende Erklärung zu. Nach der Aufnahme kannst du die einzelnen Texte bearbeiten und die Bilder mit den Erklärungen bei Bedarf zusammen mit dem Video in den Chat ziehen.

[Bebilderte Anleitung](docs/Anleitung.de.md) · [Speicherorte](docs/Anleitung.de.md#speicherorte-und-bereinigung) · [Neues in der zweiten Version](CHANGELOG.de.md)

## Wie lassen sich mehrere Änderungswünsche in einer Aufnahme erklären?

Auf einer Produktseite dreht sich ein Dekoobjekt automatisch. Du ziehst einen Rahmen um das Objekt und sagst „Halte die Drehung in der Seitenansicht kurz an, damit man die Dicke erkennt.“ Dann kreist du die Farbfelder rechts ein und sagst „Verschiebe diese Farben unter das Vorschaubild.“ Auch wenn du zwischendurch überlegst, endet die erste Erklärung erst mit dem Beginn der zweiten Markierung.

Öffne anschließend das Video. Rechts siehst du, welche Erklärung zu welchem Bild gehört. Ein Klick auf das Vorschaubild öffnet die gesamte Ansicht zum Zeitpunkt der Markierung. Über die Zeitangabe kannst du die entsprechende Stelle abspielen.

![Links die Produktseite, rechts die markierten Bilder mit Zeitangaben und Kommentaren](docs/录屏讲解预览.png)

Für eine Layoutänderung wählst du „仅图文“ (nur Bilder und Text) und ziehst „拖给 AI“ (zur KI ziehen) unten rechts in den Chat. Soll auch die Geschwindigkeit der Drehung samt Pause zu sehen sein, wähle „图文和视频“ (Bilder, Text und Video). Die Dateien liegen zunächst auf deinem Mac. Du prüfst die Anhänge und sendest sie selbst ab.

## Installation und Aufruf

Die zweite Version v0.2.0 läuft auf Macs mit Apple-Chip ab macOS 26. Lade `Screen-Annotation-v0.2.0-mac-arm64.zip` herunter, entpacke die Datei und verschiebe „屏幕批注.app“ in den Ordner „Programme“. Öffne die App per Doppelklick. Die chinesische Anleitung „屏幕批注使用说明.html“ lässt sich offline lesen, wenn sie neben dem Ordner `docs` liegt. Das Paket ist lokal signiert und wurde von Apple nicht notarisiert. Prüfe die Downloadquelle oder erstelle die App aus dem Quellcode.

Öffne über das App-Symbol in der Mac-Menüleiste „设置…“ (Einstellungen) und erteile die angeforderten Berechtigungen für Bildschirmaufnahme und Bedienungshilfen. Das Mikrofon benötigst du erst für gesprochene Kommentare. Bewege den Mauszeiger auf den gewünschten Bildschirm und drücke **Control + S (⌃S)**.

Damit der Kurzbefehl auch nach dem Beenden der App funktioniert, beende zuerst die Hauptanwendung und öffne „启用退出后快捷键.command“ im entpackten Ordner per Doppelklick. Ein separates Hilfsprogramm startet dann bei deiner Anmeldung. Ohne diesen Helfer funktioniert der Kurzbefehl nur, solange die App läuft.

## Welche Aufnahme passt zu deinem Vorhaben?

| Was du zeigen möchtest | So gehst du vor | Ergebnis |
| --- | --- | --- |
| Eine Stelle oder einen Text auf der Oberfläche | Zeichne direkt auf dem Bildschirmfoto oder grenze den Bereich mit „截区域“ (Ausschnitt) ein. Klicke dann auf „完成“ (Fertig). | PNG mit Markierungen |
| Einen ganzen Chatverlauf oder einen langen Text | Wähle „长截图“ (Scrollaufnahme), rahme den Text ein und klicke auf „开始长截图“ (Scrollaufnahme starten). Scrolle mit zwei Fingern oder dem Mausrad, halte zum Zeichnen an und scrolle dann weiter. | Ein zusammenhängendes langes PNG |
| Eine Abfolge von Aktionen oder eine Animation | Wähle „录屏“ (Bildschirmaufnahme), aktiviere Mikrofon und Transkription und klicke auf den roten Kreis. Sobald die Zeit läuft, kannst du den Ablauf zeigen und kommentieren. Beende die Aufnahme mit dem roten Quadrat. | MP4, Bilder der Markierungen und Erklärungen mit Zeitangaben |

Halte während einer Scroll- oder Bildschirmaufnahme eine der Zifferntasten **1–5** gedrückt und ziehe mit der Maus, um einen farbigen Rahmen zu zeichnen. Während der Videoaufnahme bedienst du die Seite per Klick und zeichnest durch Ziehen. Um etwa den Abspielregler eines Videos zu verschieben, halte beim Ziehen die **Wahltaste (Option)** gedrückt.

Damit bewegte Inhalte beim Markieren kurz anhalten, wähle in der Menüleiste „打开网页或视频讲解…“ (Webseite oder Video zum Kommentieren öffnen) oder verwende die mitgelieferte Chrome-Erweiterung. Das Anhalten und Fortsetzen wurde auf einer realen interaktiven Webseite mit einer Rotationsanimation getestet. Welche Inhalte sich steuern lassen und wie du die Verbindung herstellst, erfährst du unter [Bildschirmaufnahme mit Kommentar](docs/Anleitung.de.md#bildschirmaufnahme-mit-kommentar).

## Wo liegen die Dateien?

Öffne in „设置…“ (Einstellungen) den Bereich „文件与托盘“ (Dateien und Ablage) und klicke auf „打开文件夹“ (Ordner öffnen). Standardmäßig bleiben die Originale auch nach dem Schließen der Ablage erhalten. Drücke im Finder **Command + Shift + G** und füge diesen Pfad ein.

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/
```

Die MP4-Datei, die markierten JPG-Bilder, die Erklärungen in `.mp4.md` und die Bearbeitungsdaten in `.mp4.json` haben denselben Namensanfang. Sichere die zusammengehörigen Dateien gemeinsam. Bei aktivierter automatischer Bereinigung ändern sich Speicherort und Aufbewahrungsdauer neuer Aufnahmen. Einzelheiten findest du unter [Speicherorte und Bereinigung](docs/Anleitung.de.md#speicherorte-und-bereinigung).

## Aus dem Quellcode starten

Du brauchst die Xcode-Kommandozeilentools mit dem SDK für macOS 26 oder neuer, Node.js ab Version 22.12 und npm. Falls deine Node.js-Installation keine Headerdateien enthält, setze `NODE_HEADERS` auf das Verzeichnis, in dem `node_api.h` liegt.

```sh
npm ci
npm test
npm run build:native
npm start
```

Mit `npm run dist` erstellst du unter `release/` das Paket für Macs mit Apple-Chip. Es enthält die Offline-Anleitung, die Skripte zum Aktivieren und Deaktivieren des Kurzbefehl-Helfers und die optionale Chrome-Erweiterung. Beim Erstellen des Pakets wird der Helfer nicht installiert. Die Systemberechtigungen bleiben unverändert.

## Lizenz

Copyright © 2026 xuan0707-lll

Der Projektcode steht unter der [GNU GPL Version 3](LICENSE) (GPL-3.0-only). Für Drittanbieterkomponenten wie Electron und Chromium gelten die jeweiligen Lizenzen. Die Hinweise dazu sind im ZIP-Archiv enthalten.
