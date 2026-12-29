# 屏幕批注 – Bildschirmkommentare für macOS und Windows

[简体中文](README.md) · [English](README.en.md) · **Deutsch**

[**Mac mit Apple-Chip · v0.3.1 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.1/Screen-Annotation-v0.3.1-mac-arm64.zip) · [**Windows x64 · v0.3.1 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.1/Screen-Annotation-v0.3.1-win-x64.zip)

Mit 屏幕批注 zeigst du der KI direkt am Bildschirm, was du ändern möchtest. Bei einer Aufnahme hält die App für jede Markierung ein Bild und den zugehörigen Zeitabschnitt fest. Lange Seiten kommentierst du beim Scrollen und speicherst sie als ein Bild. Bildschirmfotos aus mehreren Fenstern sammelst du in der schwebenden Ablage und ziehst sie gemeinsam in den Chat.

[Bildschirmaufnahme](#1-während-der-bildschirmaufnahme-markieren-und-erklären) · [Scrollaufnahme](#2-lange-seiten-beim-scrollen-kommentieren) · [Mehrere Fenster](#3-bildschirmfotos-aus-mehreren-fenstern-gemeinsam-weitergeben)

**[Mac v0.3.1](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.3.1)** · Für Macs mit Apple-Chip ab macOS 26. **Control + S** öffnet die Werkzeugleiste. Aufnahmen werden als MP4 gespeichert. Gesprochene Kommentare lassen sich lokal transkribieren.

**[Windows v0.3.1](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.3.1)** · Für Windows 11 x64 oder Windows 10 x64 ab Version 2004 (Build 19041). **Strg + S** öffnet die Werkzeugleiste. Die App speichert Aufnahmen als WebM und kann chinesische Kommentare offline transkribieren und den Markierungen zuordnen.

Die Oberfläche ist auf Chinesisch. Für Intel-Macs, Windows auf ARM, 32-Bit-Windows, Linux, Android und iOS/iPadOS gibt es keine unterstützte Version. Über die Versionsnummern oben gelangst du zu den SHA-256-Prüfsummen.

[Installation und Aufruf](#installation-und-aufruf) · [Bebilderte Anleitung](docs/Anleitung.de.md) · [Lokale Dateien verwalten](#lokale-dateien-verwalten) · [Versionshinweise](CHANGELOG.de.md)

**v0.3.1** Auf dem Mac und unter Windows funktioniert die Texteingabe jetzt auch, nachdem du ein Rechteck gezeichnet hast. Wähle T und klicke auf die gewünschte Stelle im Bildschirmfoto. Du kannst auch chinesische Zeichen eingeben. Mit Umschalt + Eingabetaste beginnst du eine neue Zeile, mit der Eingabetaste bestätigst du den Text. Auf dem Mac lässt sich das Einstellungsfenster wieder öffnen und die App fragt nicht mehr wiederholt nach Berechtigungen. Mit „重新检测“ (Erneut prüfen) in den App-Einstellungen aktualisierst du den Status.

Ab v0.3.0 sucht die laufende App standardmäßig einmal täglich nach Updates. Klicke neben dem Zahnrad in der Ablage auf „新版“ (Neue Version), dann auf „下载更新“ (Update herunterladen). Entpacke und installiere das Update von Hand. Unter „设置 → 软件更新“ (Einstellungen → Softwareupdate) kannst du auch selbst nach Updates suchen. Bei älteren Versionen lädst du die ZIP-Datei oben herunter.

## 1. Während der Bildschirmaufnahme markieren und erklären

Während der Aufnahme lassen sich Änderungen direkt auf dem Bildschirm markieren und über das Mikrofon erläutern. Die App erstellt zum Video ein Dokument mit dem Titel **„录屏说明“ (Aufnahmenotizen)**. Jeder Eintrag enthält ein markiertes Bildschirmfoto, den Zeitabschnitt und die zugehörige Erklärung.

### Nummerierte Markierungen während der Aufnahme

Drücke auf dem Mac **Control + S** oder unter Windows **Strg + S**. Wähle „录屏“ (Bildschirmaufnahme), lege den Aufnahmebereich fest, schalte das Mikrofon ein und klicke auf den roten Kreis. Mit einem Klick bedienst du die Seite, durch Ziehen mit gedrückter linker Maustaste zeichnest du.

Nach jeder Markierung erscheint oben rechts im Bereich „标记“ (Markierungen) ein nummeriertes Vorschaubild des jeweiligen Ausschnitts. Die Nummern **1, 2, 3 …** entsprechen der Reihenfolge der Markierungen. Die App speichert außerdem den gesamten Aufnahmebereich zu diesem Zeitpunkt.

Bis zu fünf Vorschaubilder sind gleichzeitig sichtbar. Über die Pfeile blätterst du durch die übrigen Markierungen. Du kannst den Bereich an der Titelleiste verschieben oder mit dem Minuszeichen einklappen. Im Video ist er nicht zu sehen.

### Gesprochene Erklärungen nach Markierungen aufteilen

**Auf dem Mac und unter Windows** aktivierst du unter „设置 → 录屏与讲解“ (Einstellungen → Aufnahme und Kommentar) die Option „按画面标记分段转写“ (Nach Markierungen transkribieren). Schalte vor der Aufnahme das Mikrofon ein und prüfe, ob „麦克风开 · 转写“ (Mikrofon an · Transkription) in der Leiste steht. Sobald du die Aufnahme mit dem roten Quadrat beendest, transkribiert die App den Mikrofonton lokal und ordnet den Text den Bildern zu.

Ein Abschnitt beginnt, sobald du eine Markierung ansetzt, und endet mit dem Beginn der nächsten. Sprechpausen unterteilen den Abschnitt nicht. Die letzte Markierung reicht bis zum Ende der Aufnahme.

<p align="center">
  <a href="docs/录屏讲解预览.png"><img src="docs/录屏讲解预览.png" width="840" alt="Mac-Vorschau mit der Produktseite links und den nummerierten Bildern, Zeitangaben und Transkripten rechts"></a>
</p>

Gesprochener Text vor der ersten Markierung steht unter „开场说明“ (Einleitung). Bei einer Aufnahme ohne Markierungen erscheint das gesamte Transkript unter „录屏口述“ (Gesprochener Kommentar).

**Das Windows-Paket** enthält whisper.cpp und eine quantisierte Version des mehrsprachigen Modells Whisper Base (`ggml-base-q5_1.bin`, etwa 57 MiB). Die Erkennung ist auf Chinesisch eingestellt. Nach dem Entpacken kannst du kostenlos offline transkribieren, ohne ein Modell nachzuladen, dich anzumelden oder einen API-Schlüssel einzugeben. Der zugeschaltete Systemton ist im Video zu hören. Für die Transkription verwendet die App nur den Mikrofoneingang.

### Aufnahmenotizen prüfen und bearbeiten

Öffne das Video in der schwebenden Ablage. Links läuft die Aufnahme, rechts stehen unter „标记与讲解“ (Markierungen und Erläuterungen) die nummerierten Einträge. Ein Klick auf das Vorschaubild zeigt den gesamten Aufnahmebereich. Über die Zeitangabe spielst du den Abschnitt ab.

Änderungen am Text werden automatisch gespeichert. Für zwei zusammengehörige Einträge wählst du im Menü „…“ des zweiten Eintrags „与上一条合并“ (Mit dem vorherigen Eintrag zusammenführen). Beide Bilder bleiben erhalten. Für eine Ergänzung hältst du das Video an der gewünschten Stelle an und klickst oben rechts auf „+“.

### Notizen und Bilder an die KI weitergeben

Die App speichert die Aufnahmenotizen lokal als Markdown-Datei mit Verweisen auf die markierten Bilder. Wähle „仅图文“ (Nur Bilder und Text) und ziehe „拖给 AI“ (Zur KI ziehen) in den Chat. Wenn der Ablauf oder das Tempo einer Animation wichtig ist, fügt „图文和视频“ (Bilder, Text und Video) die vollständige Aufnahme hinzu.

## 2. Lange Seiten beim Scrollen kommentieren

In einem langen Chat liegt die zu korrigierende Antwort oft mehrere Bildschirmlängen unter der ursprünglichen Anfrage. Markiere zuerst die Anfrage, scrolle zur Antwort und kennzeichne dort die betreffende Stelle. Beide Markierungen und der Text dazwischen bleiben in einem Bild erhalten.

### Aufnahmebereich auswählen

Scrolle zum Anfang des gewünschten Abschnitts. Drücke auf dem Mac **Control + S** oder unter Windows **Strg + S** und wähle „长截图“ (Scrollaufnahme). Mit „框选范围“ (Bereich auswählen) kannst du die feste Seitenleiste und das Eingabefeld aussparen. Klicke auf „开始长截图“ (Scrollaufnahme starten).

<p align="center">
  <a href="docs/长图采集中.png"><img src="docs/长图采集中.png" width="840" alt="Werkzeugleiste mit der aktuellen Bildhöhe und der Schaltfläche zum Abschließen"></a>
</p>

### Beim Scrollen markieren

Bewege den Zeiger über den Text und scrolle mit dem Trackpad oder Mausrad nach unten. Sobald die Seite stillsteht, kannst du Text unterstreichen oder mit gedrückter Zifferntaste **1 bis 5** einen farbigen Rahmen aufziehen. **Die Markierungen bewegen sich mit dem Inhalt**, wenn du zur nächsten Stelle scrollst.

An **„已截“** erkennst du, ob die App einen weiteren Abschnitt angefügt hat. Dann steigt die Bildhöhe in Pixeln. Scrolle in kleinen Schritten und lass ein paar Zeilen des vorherigen Ausschnitts sichtbar.

Bleibt die Seite unter Windows bei einer Scroll- oder Videoaufnahme stehen, lass die Maustaste los und bewege den Zeiger über den gewünschten Bereich. Halte beim Scrollen die **Leertaste** gedrückt, um die Seite direkt zu bedienen. Lass die Taste vor dem Zeichnen wieder los.

### Ergebnis speichern und prüfen

Mit „完成长截图“ (Scrollaufnahme abschließen) landet das kommentierte PNG in der Ablage. Öffne es zum Vergrößern oder Kopieren. Die vollständige Scrollaufnahme unten zeigt die Zeilen 001 bis 033. Der rote Strich unter Zeile 004 und der rote Rahmen um Zeile 012 bleiben beim Scrollen an den markierten Textstellen.

<p align="center">
  <a href="docs/长截屏实例.png"><img src="docs/长截屏实例.png" width="840" alt="Vollständige Scrollaufnahme der Storyboard-Notizen von Zeile 001 bis 033 mit einer roten Linie unter Zeile 004 und einem roten Rahmen um Zeile 012"></a>
</p>

**Speichere die Aufnahme vor dem Zurückscrollen.** Sobald die App den Ausschnitt wieder zuordnet, schneidet sie das Bild samt Markierungen unterhalb des sichtbaren Bereichs ab.

## 3. Bildschirmfotos aus mehreren Fenstern gemeinsam weitergeben

Du kannst nacheinander verschiedene Anwendungen aufnehmen und jedes Bild einzeln kommentieren. Beim Fensterwechsel bleiben die Bilder als separate PNG-Dateien in derselben Sammlung.

### Mehrere Fenster aufnehmen

Für den Vergleich einer Webseite mit ihrem Entwurf drücke im Browser auf dem Mac **Control + S** oder unter Windows **Strg + S**. Wähle „截区域“ (Ausschnitt), bestätige die Auswahl, zeige mit einem Pfeil auf die falsch platzierte Schaltfläche und klicke auf „完成“ (Fertig). Wechsle zum Entwurf und markiere mit demselben Kurzbefehl die gewünschte Position.

<p align="center">
  <a href="docs/主工具条.png"><img src="docs/主工具条.png" width="840" alt="Werkzeugleiste für Bildschirmfotos und Ausschnitte mit Zeichenwerkzeugen, Text und Mosaik"></a>
</p>

Für ein weiteres Bild kannst du den Dialog öffnen, der nach dem Klick erscheint. Auch das Pluszeichen oben links in der Ablage startet eine neue Aufnahme.

### Aufnahmen in der schwebenden Ablage prüfen und löschen

Die Zahl oben gibt den Gesamtbestand an. Darunter erscheinen die beiden jüngsten Vorschaubilder. „3 项“ bedeutet hier drei Einträge. Öffne ein Bild und blättere mit den Pfeilen durch die Sammlung. In der [Vorschau der Ablage](docs/批量截图预览.png) zeigt „2 / 3“ unten links an, dass du das zweite von drei Bildern siehst.

<p align="center">
  <a href="docs/批量截图托盘.png"><img src="docs/批量截图托盘.png" width="560" alt="Schwebende Ablage mit drei Einträgen, zwei Vorschaubildern und den Schaltflächen für Einstellungen und Aufnahme"></a>
</p>

[Ganze Scrollaufnahme (links)](docs/长截屏实例.png) · [Aufnahme mit Erklärungen in voller Größe (rechts)](docs/录屏讲解预览.png)

Klicke mit der rechten Maustaste auf ein Vorschaubild und wähle „删除这张“ (Dieses Bild löschen) oder „删除这段录屏“ (Diese Aufnahme löschen). **Die lokalen Originale werden direkt gelöscht, ohne in den Papierkorb zu gelangen.** Bei einer Aufnahme betrifft das auch die markierten Bilder, Notizen und Bearbeitungsdaten.

### Eine Datei oder die ganze Sammlung teilen

**Unter Windows** ziehst du ein Vorschaubild aus der kleinen Ablage in den Chat, um genau diese PNG- oder WebM-Datei anzuhängen. Das geht auch während der Transkription („转写中…“). Ab zwei Einträgen erscheint **„拖整批“** (Alle ziehen). Warte das Ende der Transkription ab und ziehe diese Schaltfläche in den Chat, um die ganze Sammlung samt Notizen und markierten Bildern anzuhängen. In der Videovorschau kannst du über „单拖视频“ (Nur Video) die WebM-Datei einzeln herausziehen. Sobald die Notizen gespeichert sind, kannst du auch eine einzelne Markierung als JPG aus der Vorschau ziehen.

**Auf dem Mac** ziehst du mit einem beliebigen Vorschaubild aus der kleinen Ablage die ganze Sammlung in den Chat, auch die gerade nicht sichtbaren Einträge. Für ein einzelnes Bild öffnest du die Vorschau und klickst auf „复制图片“ (Bild kopieren).

Nimmt ein Chat wie Doubao oder WorkBuddy mehrere Dateien oder ein WebM-Video nicht an, probiere es mit einem einzelnen Bild und füge den Text separat ein. Unter Windows kannst du dazu per Rechtsklick auf ein PNG-Vorschaubild „复制图片“ wählen und im Chat **Strg + V** drücken. „定位文件“ (Im Explorer anzeigen) führt dich für einen manuellen Upload zum Original. Prüfe vor dem Senden, welche Anhänge der Chat übernommen hat.

## Lokale Dateien verwalten

### Gespeicherte Aufnahmen finden

Standardmäßig bleiben die Dateien beim Schließen der Ablage auf dem Computer. Klicke oben links auf das Zahnrad und wähle **„设置 → 文件与托盘 → 打开文件夹“** (Einstellungen → Dateien und Ablage → Ordner öffnen). Bei geschlossener Ablage erreichst du die Einstellungen über das App-Symbol in der Mac-Menüleiste oder im Windows-Infobereich.

Mit einem Rechtsklick auf die Ablage und „找回最近的截图“ (Letztes Bildschirmfoto wieder anzeigen) oder „找回最近的录屏“ (Letzte Aufnahme wieder anzeigen) holst du den jüngsten gespeicherten Eintrag des jeweiligen Typs zurück. Ältere Dateien findest du im Speicherordner.

<p align="center">
  <a href="docs/设置.png"><img src="docs/设置.png" width="495" alt="Mac-Einstellungen mit Ordnerauswahl und automatischer Bereinigung unter Dateien und Ablage"></a>
</p>

### Manuell oder automatisch aufräumen

Zum manuellen Aufräumen verschiebst du entbehrliche Dateien im Speicherordner in den Papierkorb. Video, markierte Bilder, Erläuterungen und Bearbeitungsdaten einer Aufnahme tragen denselben Dateinamensanfang. Prüfe vor dem Löschen, welche Dateien zusammengehören.

**Die automatische Bereinigung ist zunächst ausgeschaltet.** Aktiviere „整批拖出或关闭托盘后清理临时原件“ (Temporäre Originale nach dem Ziehen der Sammlung oder Schließen der Ablage entfernen) und speichere die Einstellungen. Neue Aufnahmen landen im temporären Ordner. Beim Schließen der Ablage oder regulären Beenden der App werden diese temporären Dateien entfernt. Vorhandene Dateien unter „已保留“ (Aufbewahrt) bleiben erhalten.

Auf dem Mac werden temporäre Originale auch nach erfolgreicher Übergabe der gesamten Sammlung entfernt, wenn die Ablage nicht angeheftet ist. Hefte sie vor dem Ziehen an, um weiterzuarbeiten. Unter Windows bleibt die Ablage nach der Übergabe offen. Damit die empfangende App temporäre Dateien noch einlesen kann, legt 屏幕批注 dafür Hardlinks an. Beim nächsten Start nach Ablauf von 24 Stunden entfernt die App diese Hardlinks. Bereits versendete Anhänge bleiben davon unberührt.

[Standardordner und Begleitdateien](#wo-liegen-die-dateien) · [Details zur Bereinigung](docs/Anleitung.de.md#speicherorte-und-bereinigung)

## Tipps zur Bedienung

Halte während einer Scroll- oder Bildschirmaufnahme eine der Zifferntasten **1–5** gedrückt und ziehe mit der Maus, um einen farbigen Rahmen zu zeichnen. Während der Videoaufnahme bedienst du die Seite per Klick und zeichnest durch Ziehen. Um etwa den Abspielregler eines Videos zu verschieben, halte beim Ziehen auf dem Mac die **Wahltaste (Option)** gedrückt, unter Windows die **linke Alt-Taste** oder die **Leertaste**. Unter Windows kannst du mit der Leertaste auch direkt in der darunterliegenden App scrollen, falls die App auf normales Scrollen nicht reagiert.

Das automatische Anhalten und die kurze Objektverfolgung gibt es nur auf dem Mac. Wähle zum Anhalten in der Mac-Menüleiste „打开网页或视频讲解…“ (Webseite oder Video zum Kommentieren öffnen) oder verwende die mitgelieferte Chrome-Erweiterung. Das Anhalten und Fortsetzen wurde auf einer realen interaktiven Webseite mit einer Rotationsanimation getestet. Welche Inhalte sich steuern lassen und wie du die Verbindung herstellst, erfährst du unter [Bildschirmaufnahme mit Kommentar](docs/Anleitung.de.md#bildschirmaufnahme-mit-kommentar). Unter Windows kannst du die Wiedergabe selbst anhalten, bevor du zeichnest.

## Installation und Aufruf

### macOS

Version v0.3.1 läuft auf Macs mit Apple-Chip ab macOS 26. Lade `Screen-Annotation-v0.3.1-mac-arm64.zip` herunter, entpacke die Datei und verschiebe „屏幕批注.app“ in den Ordner „Programme“. Öffne die App per Doppelklick. Die chinesische Anleitung „屏幕批注使用说明.html“ lässt sich offline lesen, wenn sie neben dem Ordner `docs` liegt. Das Paket trägt eine Ad-hoc-Signatur und wurde von Apple nicht notarisiert. Prüfe die Downloadquelle oder erstelle die App aus dem Quellcode.

Öffne über das App-Symbol in der Mac-Menüleiste „设置…“ (Einstellungen) und erteile die angeforderten Berechtigungen für Bildschirmaufnahme und Bedienungshilfen. Das Mikrofon benötigst du erst für gesprochene Kommentare. Bewege den Mauszeiger auf den gewünschten Bildschirm und drücke **Control + S (⌃S)**.

Ist die Bildschirmaufnahme nicht freigegeben, drücke Control + S und wähle in der Bildschirmauswahl von macOS einen Bildschirm für ein einzelnes Bildschirmfoto. Dafür stehen „截全屏“ (Vollbild) und „截区域“ (Ausschnitt) zur Verfügung. Für Scrollaufnahmen und Videos musst du die Bildschirmaufnahme weiterhin in den Systemeinstellungen erlauben.

Nach einem Update kann macOS erneut um Freigabe bitten. Ist die Bildschirmaufnahme bereits erlaubt und funktioniert sie auch nach einem Neustart der App nicht, öffne unter „Systemeinstellungen → Datenschutz & Sicherheit“ die Liste für Bildschirmaufnahmen. Entferne nur den veralteten Eintrag für „屏幕批注“, füge „屏幕批注.app“ vom aktuellen Installationsort hinzu und aktiviere den Schalter. Beende die App, öffne sie erneut und klicke in „设置…“ (Einstellungen) auf „重新检测“ (Erneut prüfen). Fehlt der Zugriff auf die Bedienungshilfen, gehe unter „Datenschutz & Sicherheit → Bedienungshilfen“ genauso vor.

Damit der Kurzbefehl auch nach dem Beenden der App funktioniert, beende zuerst die Hauptanwendung und öffne „启用退出后快捷键.command“ im entpackten Ordner per Doppelklick. Ein separates Hilfsprogramm startet dann bei deiner Anmeldung. Ohne diesen Helfer funktioniert der Kurzbefehl nur, solange die App läuft.

### Windows

Beende vor einem Update die ältere Version. Entpacke **das gesamte ZIP-Archiv** mit „Alle extrahieren…“ und öffne `Screen-Annotation.exe` im entpackten Ordner. Die EXE benötigt die Dateien im selben Ordner. Die Windows-Version ist nicht digital signiert. Vergleiche vor dem ersten Start die Prüfsumme mit der Angabe auf der Veröffentlichungsseite.

Bewege den Zeiger auf den gewünschten Bildschirm und drücke **Strg + S**. **Dieser Kurzbefehl gilt systemweit.** Solange er aktiv ist, öffnet Strg + S die Werkzeugleiste, statt in der aktuellen App zu speichern. Möchtest du Strg + S zum Speichern behalten, klicke mit der rechten Maustaste auf das App-Symbol neben der Uhr und ändere die Belegung unter „设置… → 快捷键“ (Einstellungen → Kurzbefehle).

Drücke vor der Aufnahme die **rechte Alt-Taste und die rechte Strg-Taste** gleichzeitig, um den Modus zu wechseln. Im Videomodus startest du mit **Strg + Eingabetaste** und stoppst mit **Strg + Alt + Eingabetaste**.

Mit „关闭托盘并保留快捷键“ blendest du die schwebende Ablage aus und behältst den Kurzbefehl. Nach „退出屏幕批注“ (Beenden) musst du die EXE erneut starten. Im Notfall blendest du die Zeichenebene mit **Strg + Umschalt + F12** aus. Dabei können ungespeicherte Änderungen verloren gehen. Strg + Umschalt + Esc bleibt unter Windows dem Task-Manager vorbehalten.

## Wo liegen die Dateien?

Öffne in „设置…“ (Einstellungen) den Bereich „文件与托盘“ (Dateien und Ablage) und klicke auf „打开文件夹“ (Ordner öffnen). Standardmäßig bleiben die Originale auch nach dem Schließen der Ablage erhalten. Drücke auf dem **Mac** im Finder **Command + Shift + G** und füge diesen Pfad ein.

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/
```

Unter **Windows** kannst du diesen Pfad direkt in die Adressleiste des Explorers einfügen.

```text
%APPDATA%\screen-annotation-preview\annotation-tray\已保留
```

Für eine Aufnahme legt die App neben dem Video die markierten JPG-Bilder, die Erklärungen und die Bearbeitungsdaten ab. Auf dem Mac enden die Begleitdateien auf `.mp4.md` und `.mp4.json`, unter Windows auf `.webm.md` und `.webm.json`. Sichere die zusammengehörigen Dateien gemeinsam. Bei aktivierter automatischer Bereinigung ändern sich Speicherort und Aufbewahrungsdauer neuer Aufnahmen. Einzelheiten findest du unter [Speicherorte und Bereinigung](docs/Anleitung.de.md#speicherorte-und-bereinigung).

## Aus dem Quellcode starten

Für beide Systeme brauchst du Node.js ab Version 22.12 und npm. Öffne ein Terminal im Projektordner.

### Mac mit Apple-Chip

Zusätzlich brauchst du die Xcode-Kommandozeilentools mit dem SDK für macOS 26 oder neuer. Falls deine Node.js-Installation keine Headerdateien enthält, setze `NODE_HEADERS` auf das Verzeichnis, in dem `node_api.h` liegt.

```sh
npm ci
npm test
npm run build:native
npm start
```

Mit `npm run dist` erstellst du unter `release/` das Paket für Macs mit Apple-Chip. Es enthält die Offline-Anleitung, die Skripte zum Aktivieren und Deaktivieren des Kurzbefehl-Helfers und die optionale Chrome-Erweiterung. Beim Erstellen des Pakets wird der Helfer nicht installiert. Die Systemberechtigungen bleiben unverändert.

### Windows x64

Installiere zusätzlich die Visual Studio Build Tools mit der Workload „Desktopentwicklung mit C++“, CMake und PowerShell 7. Bereite im Projektordner die Komponenten für die Offline-Transkription vor und erstelle anschließend die portable Version.

```powershell
npm ci
pwsh -File scripts/prepare-whisper.ps1
npm run dist:win
```

Das portable ZIP-Archiv entsteht im Ordner `release/`. Nach der Vorbereitung der Transkriptionskomponenten kannst du die App mit `npm start` aus dem Quellcode starten.

## Lizenz

Copyright © 2026 xuan0707-lll

Der Projektcode steht unter der [GNU GPL Version 3](LICENSE) (GPL-3.0-only). Für Drittanbieterkomponenten wie Electron, Chromium und Koffi sowie für [whisper.cpp](https://github.com/ggml-org/whisper.cpp) und das Modell [OpenAI Whisper](https://github.com/openai/whisper) im Windows-Paket gelten die jeweiligen Lizenzen. Die Hinweise dazu sind im ZIP-Archiv enthalten.
