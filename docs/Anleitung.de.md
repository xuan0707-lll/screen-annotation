# 屏幕批注 – Anleitung

[简体中文](使用说明.md) · [English](Guide.en.md) · **Deutsch**

[**Mac mit Apple-Chip · v0.3.2 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.2/Screen-Annotation-v0.3.2-mac-arm64.zip) · [**Windows x64 · v0.3.2 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.2/Screen-Annotation-v0.3.2-win-x64.zip)

Drücke auf dem Mac **Control + S (⌃S)** oder unter Windows **Strg + S**, um die Werkzeugleiste zu öffnen. Möchtest du eine Textstelle ändern, kreise sie direkt auf dem Bildschirmfoto ein. Für einen ganzen Gesprächsverlauf wählst du „长截图“ (Scrollaufnahme). Eine Animation oder einen Arbeitsablauf kannst du mit „录屏“ (Bildschirmaufnahme) vorführen. Die App ist auf Chinesisch. Die Abbildungen in dieser Anleitung zeigen die Mac-Version.

Klicke anschließend auf die kleine schwebende Ablage am Bildschirmrand, um die Vorschau zu öffnen. Für ältere Dateien öffnest du das App-Menü auf dem Mac mit einem Klick auf das Symbol in der Menüleiste, unter Windows mit einem Rechtsklick auf das Symbol im Infobereich der Taskleiste. Wähle „设置…“ (Einstellungen) und klicke unter „文件与托盘“ (Dateien und Ablage) auf „打开文件夹“ (Ordner öffnen).

## Updates auf dem Mac und unter Windows

Ab v0.3.0 zeigt die Ablage bei einem verfügbaren Update „新版“ (Neue Version) an. Klicke darauf oder wähle „设置 → 软件更新 → 检查更新“ (Einstellungen → Softwareupdate → Nach Updates suchen). Bei älteren Versionen lädst du die ZIP-Datei oben herunter. Nach dem Download musst du das Update bei allen Versionen von Hand entpacken und installieren. Die laufende App sucht standardmäßig einmal täglich auf GitHub nach stabilen Versionen. Während einer Aufnahme oder Transkription wartet sie mit der automatischen Suche. Dabei liest sie öffentliche Versionsinformationen und überträgt keine Aufnahmen oder Notizen. Zum Abschalten deaktiviere „自动检查更新“ und klicke auf „保存设置“ (Einstellungen speichern).

Mit „下载更新“ (Update herunterladen) lädst du die passende ZIP-Datei herunter. Du kannst den Download abbrechen oder erneut starten. Nach der SHA-256-Prüfung markiert „显示文件“ (Datei anzeigen) die Datei im Downloadordner. Für die Suche und den Download brauchst du eine Verbindung zu GitHub. Eine Anmeldung ist nicht erforderlich.

Sichere zuerst vorübergehend gespeicherte Dateien und beende die App. Entpacke das Archiv auf dem Mac und ersetze „屏幕批注.app“ am bisherigen Speicherort. Bestätige die Berechtigungen erneut, falls macOS danach fragt. Wähle unter Windows „Alle extrahieren“ und starte Screen-Annotation.exe im neuen Ordner. Lass die zugehörigen Dateien dort und behalte die Schutzfunktionen des Systems bei, falls es den Start blockiert.

## Installation und Aufruf

### Mac

Für v0.3.2 brauchst du einen Mac mit Apple-Chip und macOS 26 oder neuer. Das Paket trägt eine Ad-hoc-Signatur und wurde von Apple nicht notarisiert. Prüfe vor dem Öffnen, woher die Datei stammt. Entpacke das ZIP-Archiv und kopiere „屏幕批注.app“ entweder in deinen persönlichen Programme-Ordner `~/Applications` oder in den systemweiten Ordner `/Applications`. Eine Kopie genügt. Öffne die App per Doppelklick und wähle über das Symbol in der Menüleiste „设置…“ (Einstellungen).

Mit der Berechtigung „屏幕录制“ (Bildschirmaufnahme) kann die App Bildschirminhalte aufnehmen. „辅助功能“ (Bedienungshilfen) ermöglicht es ihr, beim Aufnehmen zwischen einem Klick und einer Zeichenbewegung zu unterscheiden. Die Berechtigung „麦克风“ (Mikrofon) brauchst du für gesprochene Kommentare. Folge den Anweisungen von macOS und öffne die App erneut. Ob die Freigaben aktiv sind, siehst du oben in den Einstellungen. Das folgende Beispiel zeigt eine mögliche Konfiguration. Die Tonoptionen kannst du anpassen.

<p align="center">
  <a href="设置.png"><img src="设置.png" width="495" alt="Einstellungen für Berechtigungen, Kurzbefehle, Aufnahme und Kommentar sowie Dateien und Ablage"></a>
</p>

### Wenn die Freigaben nach einem Update nicht mehr funktionieren

Auf dem Mac lässt sich das Einstellungsfenster wieder öffnen und die App fragt nicht mehr wiederholt nach Berechtigungen. Mit „重新检测“ (Erneut prüfen) in den App-Einstellungen aktualisierst du den Status.

Ist die Bildschirmaufnahme nicht freigegeben, drücke Control + S und wähle in der Bildschirmauswahl von macOS einen Bildschirm für ein einzelnes Bildschirmfoto. Dafür stehen „截全屏“ (Vollbild) und „截区域“ (Ausschnitt) zur Verfügung. Für Scrollaufnahmen und Videos musst du die Bildschirmaufnahme weiterhin in den Systemeinstellungen erlauben.

Nach einem Update kann macOS erneut um Freigabe bitten. Ist die Bildschirmaufnahme bereits erlaubt und funktioniert sie auch nach einem Neustart der App nicht, öffne unter „Systemeinstellungen → Datenschutz & Sicherheit“ die Liste für Bildschirmaufnahmen. Entferne nur den veralteten Eintrag für „屏幕批注“, füge „屏幕批注.app“ vom aktuellen Installationsort hinzu und aktiviere den Schalter. Beende die App, öffne sie erneut und klicke in „设置…“ (Einstellungen) auf „重新检测“ (Erneut prüfen). Fehlt der Zugriff auf die Bedienungshilfen, gehe unter „Datenschutz & Sicherheit → Bedienungshilfen“ genauso vor.

### Mac-Hilfsprogramm für den Kurzbefehl nach dem Beenden

Beende nach der Installation die Hauptanwendung über die Menüleiste und öffne **启用退出后快捷键.command** im entpackten Ordner per Doppelklick. Das Skript installiert ein separates Hilfsprogramm, das bei deiner Anmeldung startet. Öffne die App erneut. Zeigt das Menü „退出屏幕批注（保留快捷键）“ (App beenden und Kurzbefehl beibehalten), kannst du sie auch nach dem Beenden mit **Control + S** aufrufen. Die Option „登录时也启动主程序“ (Hauptanwendung ebenfalls bei der Anmeldung starten) kann ausgeschaltet bleiben.

Ohne das Hilfsprogramm funktioniert der Kurzbefehl nur, solange die App läuft. Wenn du die App verschiebst oder den Helfer aktualisierst, beende die Hauptanwendung und führe das Aktivierungsskript erneut aus. Um den Helfer zu deaktivieren, beende die Hauptanwendung und öffne **停用退出后快捷键.command** per Doppelklick. Deine gespeicherten Dateien und Einstellungen bleiben erhalten.

Wenn du von der ersten Version umsteigst, sichere zunächst alle Aufnahmen, die du behalten möchtest, und beende die alte App. Falls du den alten Starter für Control + X separat installiert hast, deaktiviere ihn in den Anmeldeobjekten. Prüfe die Berechtigungen für die neue Version gesondert. Die alten Dateien bleiben am bisherigen Speicherort.

### Windows

Die Windows-Version läuft auf Windows 11 x64 und Windows 10 x64 ab Version 2004 (Build 19041). Um deine Version zu prüfen, drücke **Windows-Taste + R**, gib `winver` ein und bestätige mit der Eingabetaste. Unter „Einstellungen → System → Info“ sollte bei „Systemtyp“ ein 64-Bit-Betriebssystem mit x64-basiertem Prozessor stehen. Für Windows auf ARM, 32-Bit-Windows, Intel-Macs, Linux, Android und iOS/iPadOS gibt es keine unterstützte Version.

Das ZIP-Archiv enthält die portable App. Die EXE ist nicht digital signiert. Öffne PowerShell im Downloadordner und vergleiche die Prüfsumme des Archivs mit dem SHA-256-Wert auf der Veröffentlichungsseite für [Windows v0.3.2](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.3.2). Weichen die Werte voneinander ab, öffne die heruntergeladene Datei nicht.

```powershell
Get-FileHash -Algorithm SHA256 -Path .\Screen-Annotation-v0.3.2-win-x64.zip
```

Beende vor einem Update die bisherige Version. Klicke im Explorer mit der rechten Maustaste auf das neue ZIP-Archiv und wähle **„Alle extrahieren…“**. Öffne im entpackten Ordner **`Screen-Annotation.exe`** per Doppelklick. Belasse die EXE zusammen mit den DLL-Dateien und Unterordnern an ihrem Platz. Für einen schnellen Start kannst du eine Verknüpfung auf dem Desktop anlegen.

Bewege den Mauszeiger auf den gewünschten Bildschirm und drücke **Strg + S**. **Solange dieser systemweite Kurzbefehl aktiv ist, öffnet Strg + S die Werkzeugleiste, statt in anderen Apps zu speichern.** Wenn du Strg + S zum Speichern behalten möchtest, klicke mit der rechten Maustaste auf das App-Symbol neben der Uhr und wähle „设置… → 快捷键“ (Einstellungen → Kurzbefehle). Klicke in das Feld „全局调起屏幕批注“, drücke die gewünschte Kombination und wähle „保存设置“ (Einstellungen speichern).

Drücke vor dem Start die **rechte Alt-Taste und die rechte Strg-Taste** gleichzeitig, um zwischen den Aufnahmemodi zu wechseln. Im Notfall blendest du die Zeichenebene mit **Strg + Umschalt + F12** aus. Dabei können ungespeicherte Inhalte verloren gehen. Strg + Umschalt + Esc bleibt unter Windows dem Task-Manager vorbehalten.

Mit „关闭托盘并保留快捷键“ (Ablage schließen und Kurzbefehl beibehalten) läuft die App im Hintergrund weiter. Wenn du „退出屏幕批注“ (Beenden) wählst, funktioniert der Kurzbefehl erst wieder, wenn du `Screen-Annotation.exe` erneut öffnest. Über „登录时也启动主程序“ (App bei Anmeldung starten) kannst du sie bei jeder Windows-Anmeldung automatisch starten lassen.

## Bildschirmfotos und Markierungen

Bewege den Mauszeiger auf den gewünschten Bildschirm und drücke **Control + S** (Mac) oder **Strg + S** (Windows). Zunächst siehst du ein statisches Bildschirmfoto. Darauf kannst du zum Beispiel einen Satz, eine Schaltfläche oder einen zu großen Abstand markieren. Verdeckt die Werkzeugleiste eine wichtige Stelle, ziehe sie am Punktmuster links an einen anderen Bildschirmrand.

<p align="center">
  <a href="主工具条.png"><img src="主工具条.png" width="840" alt="Werkzeugleiste für den ganzen Bildschirm, einen Ausschnitt, eine Scrollaufnahme oder ein Video"></a>
</p>

Du kannst direkt auf dem ganzen Bildschirmfoto zeichnen. Brauchst du nur einen Teil, klicke auf „截区域“ (Ausschnitt), ziehe ein Rechteck auf und klicke auf „确认选区“ (Auswahl bestätigen). Wähle in der Leiste Stift, Rechteck, Ellipse oder Pfeil und anschließend die Farbe. Ziehe mit gedrückter linker Maustaste. Für Text wählst du T und klickst an die gewünschte Stelle. Hier kannst du auch chinesische Zeichen eingeben. Mit der Eingabetaste bestätigst du den Text, mit Shift + Eingabetaste fügst du eine neue Zeile ein. Private Bereiche des Bildschirmfotos kannst du vor dem Teilen mit dem Mosaikwerkzeug verpixeln.

Du kannst einen Schritt rückgängig machen oder mit dem Radiergummi einzelne Striche entfernen. Mit „完成“ (Fertig) legst du das Bild in der schwebenden Ablage ab. Wechsle bei Bedarf zu einem anderen Fenster und drücke die Tastenkombination erneut, um weitere Bilder hinzuzufügen. Um nur ein Bild zu verwenden, öffne es in der Ablage und wähle „复制图片“ (Bild kopieren).

## Lange Seiten beim Scrollen aufnehmen

Ein Chatfenster zeigt zum Beispiel links die Gesprächsliste und rechts einen langen Verlauf. Scrolle zunächst dorthin, wo das Bild beginnen soll. Öffne die Werkzeugleiste und wähle „长截图“ (Scrollaufnahme). Standardmäßig wird der aktuelle Bildschirm erfasst. Klicke für den Chatverlauf allein auf „框选范围“ (Bereich auswählen) und rahme den Text rechts ein. Lass die feste Seitenleiste und das Eingabefeld unten möglichst außerhalb des Rahmens.

Klicke auf „开始长截图“ (Scrollaufnahme starten). Sobald rechts „完成长截图“ (Scrollaufnahme abschließen) steht, bewege den Mauszeiger über den Text und scrolle mit zwei Fingern oder dem Mausrad nach unten. Die Pixelzahl in der Leiste zeigt die Höhe des bereits zusammengesetzten Bildes.

**Prüfe unter Windows, ob sich die Seite bewegt und die Zahl neben „已截“ steigt.** Bewegt sich der Text, ohne dass das Bild länger wird, scrolle in kleineren Schritten und lass jeweils ein paar Zeilen sichtbar. Bleibt die Seite selbst stehen, lass die Maustaste los, zeige auf den Text und halte beim Scrollen die **Leertaste** gedrückt. Damit bedienst du das Fenster unter der Zeichenebene direkt. Das funktioniert auch bei der Videoaufnahme. Zum Zeichnen lässt du die Leertaste wieder los.

<p align="center">
  <a href="长图采集中.png"><img src="长图采集中.png" width="840" alt="Die Leiste zeigt die bisherige Bildhöhe und die Schaltfläche zum Abschließen der Scrollaufnahme"></a>
</p>

Warte, bis die Seite zum Stillstand gekommen ist. Ziehe mit gedrückter linker Maustaste, um zu zeichnen. Nach dem Loslassen kannst du weiterscrollen. Für einen einzelnen Rahmen **halte zuerst eine Zifferntaste gedrückt, ziehe von einer Ecke zur gegenüberliegenden und lass die Maustaste los**. Beim Trackpad drückst du es zum Ziehen herunter. Die Farben der einzelnen Zifferntasten findest du am Ende der Anleitung.

Lass beim Scrollen jeweils etwas vom vorherigen Ausschnitt sichtbar. So kann die App aufeinanderfolgende Abschnitte leichter zusammenfügen. **Wenn du zurückscrollst und die App den Ausschnitt wieder zuordnen kann, kürzt sie das Bild an der Unterkante des sichtbaren Bereichs. Dabei entfernt sie auch die Markierungen darunter.** Möchtest du den unteren Teil behalten, speichere das Bild zuerst mit „完成长截图“ und scrolle erst danach zurück. Auch der erste Ausschnitt allein lässt sich als PNG speichern.

Beim Wechsel zu einer anderen App wird die Zeichenebene der Scrollaufnahme ausgeblendet. Kehre zur ursprünglichen Seite zurück und drücke den Kurzbefehl zum Aufrufen der App, um weiterzuarbeiten. Schließe die aktuelle Aufnahme ab oder brich sie ab, bevor du eine neue beginnst.

## Bildschirmaufnahme mit Kommentar

### Bildausschnitt und Ton wählen

Öffne die Werkzeugleiste und wähle „录屏“ (Bildschirmaufnahme). Wenn du sofort startest, nimmst du den aktuellen Bildschirm auf. Um nur ein Fenster zu zeigen, klicke zuerst auf „框选范围“ (Bereich auswählen) und lass andere Fenster und Mitteilungen außerhalb der Auswahl. Auch die Bilder zu den einzelnen Markierungen zeigen den gesamten ausgewählten Aufnahmebereich.

<p align="center">
  <a href="录屏准备.png"><img src="录屏准备.png" width="840" alt="Vorbereitung der Aufnahme mit eingeschaltetem Mikrofon und aktivierter Transkription"></a>
</p>

Mikrofon und Systemton sind anfangs ausgeschaltet. Klicke auf „麦克风关“ (Mikrofon aus), um deine Stimme aufzunehmen. Unter „声音“ (Ton) kannst du mit „系统声音“ (Systemton) die Tonwiedergabe des Computers dazuschalten. Prüfe vor der Aufnahme, ob andere Apps vertrauliche Inhalte wiedergeben.

Bei aktivierter Transkription steht **„麦克风开 · 转写“** (Mikrofon an · Transkription) in der Leiste. Unter „声音“ (Ton) kannst du „讲解转文字“ (Kommentar transkribieren) für diese Aufnahme ein- oder ausschalten. Für die Transkription verwendet die App nur den Mikrofoneingang.

**Unter Windows** ist die Transkription nach der ersten Installation standardmäßig aktiviert. Um die Voreinstellung zu ändern, öffne „设置… → 录屏与讲解“ (Einstellungen → Aufnahme und Kommentar), ändere „按画面标记分段转写“ (Nach Markierungen transkribieren) und speichere die Einstellungen. Das ZIP-Archiv enthält whisper.cpp und eine quantisierte Version des mehrsprachigen Modells Whisper Base. Die Erkennung ist auf Chinesisch eingestellt und läuft kostenlos offline. Du brauchst weder ein weiteres Modell herunterzuladen noch dich anzumelden oder einen API-Schlüssel einzugeben.

Die Windows-Version speichert das Video mit dem ausgewählten Ton als WebM. Wenn deine Stimme fehlt, prüfe in den Windows-Einstellungen den Mikrofonzugriff für Desktop-Apps und das gewählte Eingabegerät.

Klicke auf den roten Kreis oder drücke **Command + Eingabetaste** (Mac) bzw. **Strg + Eingabetaste** (Windows). Beginne mit deiner Erklärung, sobald die Zeit läuft. Die Pegelanzeige neben dem Mikrofon reagiert auf deine Stimme. Mit der Pausentaste neben der Zeitanzeige unterbrichst du die Aufnahme von Bild und Ton. Dabei gibt die App das Mikrofon frei. Beim Fortsetzen verbindet sie es wieder, sofern es für diese Aufnahme eingeschaltet war.

Beende die Aufnahme mit dem roten Quadrat oder drücke **Option + Command + Eingabetaste** (Mac) bzw. **Strg + Alt + Eingabetaste** (Windows). Die App transkribiert anschließend den aufgezeichneten Mikrofonton. Die Dauer hängt vom Computer und der Länge der Aufnahme ab. Das Mikrofon bleibt auch dann frei, wenn du die Ablage öffnest oder auf die Transkription wartest.

<p align="center">
  <a href="录制中.png"><img src="录制中.png" width="840" alt="Laufende Bildschirmaufnahme mit Zeitangabe, Pausen- und Stopptaste rechts"></a>
</p>

### Während der Bedienung zeichnen

Verdeckt die obere Werkzeugleiste die Tabs im Browser oder das Pluszeichen für einen neuen Tab, ziehe sie an den sechs Punkten ganz links zur Seite. Du kannst dann den Tab wechseln oder einen neuen öffnen, während die Aufnahme weiterläuft. Zum Andocken ziehst du die sechs Punkte an einen Bildschirmrand und lässt dort die Maustaste los. Beim nächsten Öffnen erscheint die Leiste wieder an dem Rand, an dem du sie zuletzt angedockt hast.

Mit einem einfachen Klick bedienst du die darunterliegende Oberfläche und kannst zum Beispiel ein Video anhalten. Ziehe mit gedrückter linker Maustaste, um zu zeichnen. Mit zwei Fingern oder dem Mausrad kannst du wie gewohnt scrollen. Möchtest du Text auswählen, die Wiedergabeposition ändern oder einen Gegenstand verschieben, halte beim Ziehen auf dem Mac die **Wahltaste (Option)** und unter Windows die **linke Alt-Taste** oder die **Leertaste** gedrückt. Direkt nach der Auswahl eines Zeichenwerkzeugs hat die Markierung beim ersten Klick Vorrang.

Halte eine Zifferntaste gedrückt und klicke einmal, um einen Punkt zu markieren. Ziehe mit gedrückter Zifferntaste einen rechteckigen Rahmen auf oder wähle für andere Formen die Ellipse oder den Pfeil. Auf dem Mac versuchen Rechtecke und Ellipsen, dem bewegten Objekt etwa drei Sekunden lang zu folgen, und blenden dann aus. Wird das Objekt verdeckt, kann die Verfolgung früher enden. Unter Windows bleiben die Markierungen kurz an ihrer Bildschirmposition und verschwinden dann.

Die nummerierten Vorschaubilder oben rechts zeigen die bereits markierten Stellen. Ziehe die Leiste an „标记“ (Markierungen) an eine andere Position oder klappe sie mit dem Minuszeichen ein. Im fertigen Video ist die Leiste nicht zu sehen.

### Eine Webseite oder ein Video beim Markieren anhalten

**Auf dem Mac** kannst du eine unterstützte Webseite oder ein Video mit der App verbinden. Um ein bewegtes Objekt in Ruhe einzurahmen, wähle vor der Aufnahme in der Menüleiste „打开网页或视频讲解…“ (Webseite oder Video zum Kommentieren öffnen). Füge die Adresse ein und klicke auf „打开网页“ (Webseite öffnen) oder wähle „从电脑选择视频…“ (Video auf dem Mac auswählen). Das Fenster läuft unabhängig von deinem gewohnten Browser. Für Seiten, auf denen du angemeldet sein möchtest, kannst du die unten beschriebene Chrome-Erweiterung verwenden.

Bewege den Zeiger in den Aufnahmebereich und halte eine Zifferntaste von 1 bis 5 gedrückt. Sobald „画面已暂停“ (Wiedergabe angehalten) erscheint, kannst du in Ruhe ein Rechteck aufziehen. Beim Loslassen der Maustaste kehrt der Inhalt zum vorherigen Wiedergabestatus zurück. Ein zuvor angehaltenes Video bleibt pausiert. **Während du die Stelle anvisierst, laufen Bildschirmaufnahme und Kommentar weiter.** Der Inhalt lässt sich jeweils bis zu etwa einer Minute anhalten. Wenn du die Zifferntaste ohne Mausklick wieder loslässt, entsteht keine Markierung.

Das Pausieren und Fortsetzen wurde auf einer realen interaktiven Webseite mit Rotationsanimation getestet. Auch gewöhnliche Apps und Webseiten ohne diese Steuerungsmöglichkeit kannst du aufnehmen und kommentieren. Ihre Wiedergabe läuft dabei weiter. Für ein bestimmtes Einzelbild kannst du vorher die Pausentaste des jeweiligen Players verwenden.

**Unter Windows** läuft der Inhalt beim Zeichnen weiter. Wenn du einen bestimmten Moment markieren möchtest, halte das Video über die Wiedergabesteuerung des Players an. So kannst du in Ruhe zeichnen, während die Aufnahme deines Kommentars weiterläuft.

### Optionale Chrome-Erweiterung für den Mac

Möchtest du im aktuellen Tab angemeldet bleiben, öffne in Chrome `chrome://extensions`. Aktiviere den Entwicklermodus, klicke auf „Entpackte Erweiterung laden“ und wähle den Ordner „网页联动“ aus dem entpackten Paket. Lass diesen Ordner am selben Ort, solange du die Erweiterung verwendest.

Öffne zuerst 屏幕批注 und wechsle zurück zur gewünschten Webseite. Klicke einmal auf das Erweiterungssymbol. Sobald dort „待“ (wartet) steht, hast du zwei Minuten, um die Aufnahme zu starten. „连“ bedeutet verbunden, „停“ steht für angehaltene Wiedergabe. Die Steuersignale werden über eine lokale Adresse auf deinem Mac übertragen. Die Verbindung endet mit der Aufnahme. Wenn du den Tab wechselst oder die Seite neu lädst, verbinde die gewünschte Seite erneut.

## Aufnahmen prüfen und teilen

### Die letzten Aufnahmen finden

Nach einem Bildschirmfoto oder einer Videoaufnahme zeigt die schwebende Ablage die beiden neuesten Einträge. Öffne einen davon und blättere mit den Pfeilen nach links und rechts durch die übrigen Aufnahmen der aktuellen Sammlung. Die Ablage lässt sich über „显示批注托盘“ (Ablage einblenden) im App-Menü wieder anzeigen. Unter Windows genügt auch ein Klick auf das Symbol neben der Uhr.

Hast du die Ablage geschlossen oder die App neu gestartet, wähle im selben Menü „找回最近的录屏“ (letzte Bildschirmaufnahme zurückholen) oder „找回最近的截图“ (letztes Bildschirmfoto zurückholen). Damit öffnest du jeweils die neueste noch vorhandene Datei der gewählten Art. Ältere Aufnahmen findest du im Speicherordner.

<p align="center">
  <a href="托盘.png"><img src="托盘.png" width="560" alt="Ein langes Bildschirmfoto und eine Bildschirmaufnahme während der Transkription in der Ablage"></a>
</p>

### Welche Erklärung gehört zu welchem Bild?

**Ein neuer Abschnitt beginnt erst, wenn du die nächste Markierung zeichnest.** Auf der Produktseite im Beispiel rahmst du bei 01:01 das automatisch rotierende Objekt ein und sagst „Halte es in der Seitenansicht kurz an, damit man die Dicke erkennt.“ Erst bei 02:02 kreist du rechts die Farbauswahl ein und sagst „Verschiebe diese Farben unter das Vorschaubild.“ Auch bei einer langen Sprechpause gehört alles zwischen 01:01 und 02:02 zur ersten Markierung.

<p align="center">
  <a href="录屏讲解预览.png"><img src="录屏讲解预览.png" width="840" alt="Auf der Produktseite betrifft die erste Markierung die Drehgeschwindigkeit, die zweite die Position der Farbauswahl"></a>
</p>

Der letzte Abschnitt reicht bis zum Ende der Aufnahme. Bei der automatischen Transkription steht gesprochener Text vor der ersten Markierung unter „开场说明“ (Einleitung). Wenn du nur sprichst und nichts markierst, erscheint der gesamte Text unter „录屏口述“ (Kommentar zur Aufnahme).

Klicke in der Ablage auf das Video, um „标记与讲解“ (Markierungen und Erklärungen) zu öffnen. Klicke auf ein Vorschaubild, um den ganzen Aufnahmebereich zu sehen, oder auf eine Zeitangabe, um zum entsprechenden Abschnitt zu springen. Nach der Transkription kannst du den Text direkt unter dem Bild bearbeiten. Bei ausgeschalteter Transkription kannst du ihn dort selbst eingeben. Änderungen werden automatisch gespeichert.

Gehören zwei Markierungen zusammen, klicke beim zweiten Eintrag auf „…“ und wähle „与上一条合并“ (mit dem vorigen Eintrag zusammenführen). Beide Bilder bleiben erhalten. Hier kannst du auch die Zeitangaben ändern oder eine Erklärung löschen. Für eine Ergänzung hältst du das Video an der passenden Stelle an und klickst oben rechts auf das Pluszeichen.

Auf dem Mac ist standardmäßig „保留全部文字“ (gesamten Text behalten) ausgewählt. Unter „设置… → 录屏与讲解“ (Einstellungen → Aufnahme und Kommentar) kannst du „本机 AI 整理“ (mit lokaler KI strukturieren) wählen. Die Spracherkennung benötigt eine vom System unterstützte Sprache und lokale Ressourcen, die beim ersten Einsatz eventuell heruntergeladen werden. Für die Strukturierung ist außerdem ein lokales Sprachmodell erforderlich. Ist es nicht verfügbar, bleibt das Transkript im Wortlaut erhalten. Die Option zum Strukturieren mit lokaler KI gibt es nur auf dem Mac. Höre vor dem Senden besonders bei Eigennamen und Zahlen noch einmal nach.

### Material an eine KI übergeben

| Was du teilen möchtest | Vorgehen | Inhalt |
| --- | --- | --- |
| Änderungswünsche zu einer Aufnahme | Wähle in der Videovorschau „仅图文“ (nur Bilder und Text) und ziehe „拖给 AI“ (zur KI ziehen) unten rechts in den Chat. | Markdown-Datei mit deinen Erklärungen und die markierten JPG-Bilder dieser Aufnahme |
| Die vollständige Vorführung samt Bewegungen | Wähle dort „图文和视频“ (Bilder, Text und Video) und ziehe die Dateien in den Chat. | Zusätzlich zu Bildern und Text das Video als MP4 (Mac) oder WebM (Windows) |
| Ein Bildschirmfoto oder Video unter Windows | Ziehe das Vorschaubild aus der kleinen Ablage. In der großen Vorschau kannst du das Bild selbst oder die Schaltfläche „单拖视频“ (Nur Video) ziehen. | Eine einzelne PNG- oder WebM-Datei ohne Begleitdateien |
| Eine einzelne Markierung unter Windows | Ziehe nach Abschluss der Transkription und des Speicherns das Vorschaubild neben der Markierung aus der Videovorschau. | Das markierte Bild als JPG |
| Die ganze Sammlung | Schließe die Vorschau und warte das Ende der Transkription ab. Ziehe unter Windows **„拖整批“** (Alle ziehen) aus der kleinen Ablage. Die Schaltfläche erscheint ab zwei Einträgen. Auf dem Mac ziehst du ein beliebiges Vorschaubild aus der kleinen Ablage. | Alle Einträge, auch die gerade nicht sichtbaren, samt Notizen und markierten Bildern zu den Videos |
| Nur die Erklärungen als Text | Klicke in der Videovorschau auf „复制文字“ (Text kopieren). | Den Text zum Einfügen in den Chat |

**Jedes markierte JPG zeigt den gesamten Aufnahmebereich zum Zeitpunkt der Markierung.** Wenn du nur einen Ausschnitt teilen möchtest, grenze ihn vor Beginn der Aufnahme ein. Manche Apps nehmen nur bestimmte Dateiformate an. Prüfe die Anhänge im Chat, bevor du sie selbst absendest. 屏幕批注 verschickt nichts automatisch. Beim Ziehen aus der Vorschau bleiben die lokalen Bearbeitungsdaten auf deinem Computer.

### Wenn der Chat unter Windows keine Dateien annimmt

Auch solange **„转写中…“** (Transkription läuft) zu sehen ist, kannst du einzelne Videos oder Bildschirmfotos aus der Ablage ziehen. Möchtest du die Notizen mitgeben, warte mit „拖给 AI“ (Zur KI ziehen), bis der Text vorliegt und deine Änderungen gespeichert sind.

Nimmt Doubao, WorkBuddy oder ein anderer Chat mehrere Dateien auf einmal nicht an, versuche es zunächst mit einer einzelnen PNG-Datei. Klicke mit der rechten Maustaste auf das Bildschirmfoto in der Ablage und wähle **„复制图片“** (Bild kopieren). Klicke in das Eingabefeld im Chat und drücke **Strg + V**. Wenn der neueste Eintrag ein Bildschirmfoto ist, kannst du dieses direkt über **„复制“** (Kopieren) in der kleinen Ablage kopieren.

Für einen manuellen Upload wählst du nach einem Rechtsklick auf das Vorschaubild **„定位文件“** (Im Explorer anzeigen). Die gleiche Schaltfläche findest du in der großen Vorschau. Der Explorer zeigt dir das ausgewählte Original. Lade über die Anhangsfunktion des Chats eine unterstützte Datei hoch. Nimmt der Chat keine WebM-Datei an, kannst du die passenden JPGs einzeln anhängen und die über „复制文字“ (Text kopieren) kopierten Erläuterungen einfügen.

## Speicherorte und Bereinigung

### Speicherordner öffnen

Am schnellsten geht es über „设置… → 文件与托盘 → 打开文件夹“ (Einstellungen → Dateien und Ablage → Ordner öffnen). Auf dem Mac drückst du im Finder **Command + Shift + G** und fügst den Mac-Pfad ein. Die Tilde `~` steht für deinen Benutzerordner. Unter Windows kannst du die folgenden Windows-Pfade direkt in die Adressleiste des Explorers einfügen.

Bei der ersten Installation ist die automatische Bereinigung ausgeschaltet. Bildschirmfotos, Scrollaufnahmen, Videos und Begleitdateien landen im **Standardordner**. Dort findest du sie auch nach dem Schließen der Ablage, dem Herausziehen der gesamten Sammlung oder dem Beenden der App.

**Mac**

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/
```

**Windows**

```text
%APPDATA%\screen-annotation-preview\annotation-tray\已保留
```

Mit der Option „整批拖出或关闭托盘后清理临时原件“ (temporäre Originale nach dem Herausziehen der ganzen Sammlung oder Schließen der Ablage entfernen) landen neue Aufnahmen im folgenden **Ordner für temporäre Dateien**. Die bereits in „已保留“ gespeicherten Dateien bleiben erhalten.

**Mac**

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/
```

**Windows**

```text
%APPDATA%\screen-annotation-preview\annotation-tray
```

Wenn du auf dem Mac v0.1.0 verwendet hast, findest du noch vorhandene Bilder im **Ordner der ersten Version**. Die neue Version verschiebt diese Dateien nicht automatisch.

```text
~/Library/Application Support/inspiration-annotation/annotation-tray/
```

### Welche Dateien entstehen bei einer Aufnahme?

Die zusammengehörigen Dateien einer Aufnahme haben denselben Namensanfang. In den Beispielen steht „批注-时间戳-编号“ für das Präfix mit Zeitstempel und Kennung.

| Beispielname | Inhalt |
| --- | --- |
| `批注-时间戳-编号.png` | Einzelnes Bildschirmfoto oder Scrollaufnahme einschließlich der eingezeichneten Markierungen |
| `批注-时间戳-编号.mp4` (Mac) oder `批注-时间戳-编号.webm` (Windows) | Vollständiges Video mit dem ausgewählten Ton |
| `批注-时间戳-编号-标记1.jpg` | Gesamter Aufnahmebereich bei einer Markierung. Nach dem Zusammenführen mehrerer Bilder erhalten die Dateinamen eine zusätzliche Bildnummer. |
| `批注-时间戳-编号.mp4.md` oder `批注-时间戳-编号.webm.md` | Lesbare Erklärungen im Markdown-Format mit Zeitangaben und Verweisen auf die Bilder im selben Ordner |
| `批注-时间戳-编号.mp4.json` oder `批注-时间戳-编号.webm.json` | Zeitangaben, Texte und Bilddaten für die weitere Bearbeitung in der Vorschau. Die Datei kann private Inhalte enthalten. |

Sichere die Aufnahme erst, wenn die App mit dem Speichern und gegebenenfalls mit der Transkription fertig ist. Kopiere alle Dateien mit demselben Namensanfang unter ihren ursprünglichen Namen in einen gemeinsamen Ordner. Um nur die bebilderte Erklärung anzusehen, reichen die Markdown-Datei und die zugehörigen JPG-Bilder. Bearbeite den Text in der Videovorschau, wenn die Änderungen auch in der Ablage erscheinen sollen. Externe Änderungen an der Markdown-Datei liest die App nicht zurück.

### Die Ablage schließen oder Dateien löschen

In der Standardeinstellung blendet das Schließen der Ablage die aktuelle Sammlung lediglich aus. Um einen Eintrag zu löschen, klicke mit der rechten Maustaste auf das Vorschaubild und wähle „删除这张“ (dieses Bild löschen) oder „删除这段录屏“ (diese Aufnahme löschen). **Beim Löschen aus der Ablage werden die Originale und bei Videos auch die Begleitdateien direkt gelöscht. Sie gelangen nicht in den Papierkorb.** Möchtest du Dateien später wiederherstellen können, warte gegebenenfalls das Ende der Transkription ab, beende die App und verschiebe die zusammengehörigen Dateien im Explorer oder Finder in den Papierkorb.

Bei eingeschalteter automatischer Bereinigung entfernt die App temporäre Originale beim Schließen der Ablage oder beim regulären Beenden. Auf dem Mac geschieht das auch, sobald eine andere App die gesamte Sammlung aus der nicht angehefteten Ablage entgegengenommen hat. Mit der Stecknadel hältst du die Ablage nach dem Herausziehen der Sammlung offen. Auch beim Ziehen über „拖给 AI“ aus der Videovorschau bleibt die Sammlung erhalten. Möchtest du temporäre Dateien in der noch offenen Ablage dauerhaft behalten, schalte zuerst die automatische Bereinigung aus, speichere die Einstellungen und schließe erst dann die Ablage.

Unter Windows legt die App beim Herausziehen temporärer Dateien Hardlinks in einem Unterordner mit dem Präfix `.handoff-win-` im temporären Ordner an. So kann die empfangende App die Dateien nach dem Schließen der Ablage noch einlesen. Sie können daher weiterhin Speicherplatz belegen. Ist der Unterordner älter als 24 Stunden, entfernt 屏幕批注 die Hardlinks beim nächsten Start. Wird eine Datei noch verwendet, versucht es die App beim darauffolgenden Start erneut. Bewahre benötigte Dateien separat auf.

Auf dem Mac können beim Ziehen in andere Apps im Ordner für temporäre Dateien versteckte Unterordner mit dem Präfix `.handoff-` entstehen. Im Finder kannst du sie mit **Command + Shift + .** ein- und ausblenden. Sie enthalten lokale Dateiverknüpfungen für die empfangende App. Dadurch kann auch nach dem Löschen der Originale noch Speicher belegt sein. Manche Chats greifen beim Öffnen von Anhängen auf diese Verknüpfungen zurück. Verschiebe die entsprechenden Unterordner erst dann in den Papierkorb, wenn die Anhänge hochgeladen, anderweitig gespeichert oder entbehrlich sind. Lass die Einstellungsdatei und das Hilfsprogramm im übergeordneten Ordner unangetastet.

## Kurzbefehle auf einen Blick

| Aktion | Mac | Windows |
| --- | --- | --- |
| Werkzeugleiste aufrufen | **Control + S** (⌃S) | **Strg + S** |
| Vor dem Start den Modus wechseln | Rechte Option- und rechte Command-Taste gleichzeitig | Rechte Alt-Taste + rechte Strg-Taste |
| Darunterliegende App direkt bedienen | Beim Ziehen während der Aufnahme Option gedrückt halten | Linke Alt-Taste oder Leertaste gedrückt halten |
| Videoaufnahme starten | Command + Eingabetaste | Strg + Eingabetaste |
| Aufnahme pausieren oder fortsetzen | Taste neben der Zeitanzeige | Taste neben der Zeitanzeige |
| Aufnahme beenden | Option + Command + Eingabetaste | Strg + Alt + Eingabetaste |
| Zeichenebene im Notfall ausblenden | **Control + Shift + Esc** | **Strg + Umschalt + F12** |

Für einen farbigen Rahmen hältst du bei einer Scroll- oder Videoaufnahme eine Zifferntaste gedrückt und ziehst mit der linken Maustaste. **1** ergibt Rot, **2** Blau, **3** Violett, **4** Grün und **5** Gelb. „紧急收起批注层“ (Zeichenebene sofort ausblenden) findest du auch im App-Menü.

Um den Aufruf oder die Aufnahmefunktionen anders zu belegen, öffne „设置… → 快捷键“ (Einstellungen → Kurzbefehle). Klicke in das entsprechende Feld, drücke die neue Kombination und wähle „保存设置“ (Einstellungen sichern). Beim sofortigen Schließen der Zeichenebene können ungespeicherte Inhalte verloren gehen. Zum Speichern verwende „完成长截图“ (Scrollaufnahme abschließen) oder die rote Stopptaste.
