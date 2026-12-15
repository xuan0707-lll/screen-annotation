# 屏幕批注 – Anleitung

[简体中文](使用说明.md) · [English](Guide.en.md) · **Deutsch**

**Mit Control + S (⌃S) öffnest du 屏幕批注.** Möchtest du eine Textstelle ändern, kreise sie direkt auf dem Bildschirmfoto ein. Für einen ganzen Gesprächsverlauf wählst du „长截图“ (Scrollaufnahme). Eine Animation oder einen Arbeitsablauf kannst du mit „录屏“ (Bildschirmaufnahme) vorführen.

Klicke anschließend auf die kleine schwebende Ablage am Bildschirmrand, um die Vorschau zu öffnen. Ältere Dateien findest du über das App-Symbol in der Mac-Menüleiste. Wähle „设置…“ (Einstellungen) und klicke unter „文件与托盘“ (Dateien und Ablage) auf „打开文件夹“ (Ordner öffnen).

## Installation und Aufruf

### Erste Schritte

Für die zweite Version v0.2.0 brauchst du einen Mac mit Apple-Chip und macOS 26 oder neuer. Das Paket ist lokal signiert und wurde von Apple nicht notarisiert. Prüfe vor dem Öffnen, woher die Datei stammt. Entpacke das ZIP-Archiv und kopiere „屏幕批注.app“ entweder in deinen persönlichen Programme-Ordner `~/Applications` oder in den systemweiten Ordner `/Applications`. Eine Kopie genügt. Öffne die App per Doppelklick und wähle über das Symbol in der Menüleiste „设置…“ (Einstellungen).

Mit der Berechtigung „屏幕录制“ (Bildschirmaufnahme) kann die App Bildschirminhalte aufnehmen. „辅助功能“ (Bedienungshilfen) ermöglicht es ihr, beim Aufnehmen zwischen einem Klick und einer Zeichenbewegung zu unterscheiden. Die Berechtigung „麦克风“ (Mikrofon) brauchst du für gesprochene Kommentare. Folge den Anweisungen von macOS und öffne die App erneut. Ob die Freigaben aktiv sind, siehst du oben in den Einstellungen. Das folgende Beispiel zeigt eine mögliche Konfiguration. Die Tonoptionen kannst du anpassen.

![Einstellungen für Berechtigungen, Kurzbefehle, Aufnahme und Kommentar sowie Dateien und Ablage](设置.png)

### Den Kurzbefehl nach dem Beenden der App verwenden

Beende nach der Installation die Hauptanwendung über die Menüleiste und öffne **启用退出后快捷键.command** im entpackten Ordner per Doppelklick. Das Skript installiert ein separates Hilfsprogramm, das bei deiner Anmeldung startet. Öffne die App erneut. Zeigt das Menü „退出屏幕批注（保留快捷键）“ (App beenden und Kurzbefehl beibehalten), kannst du sie auch nach dem Beenden mit **Control + S** aufrufen. Die Option „登录时也启动主程序“ (Hauptanwendung ebenfalls bei der Anmeldung starten) kann ausgeschaltet bleiben.

Ohne das Hilfsprogramm funktioniert der Kurzbefehl nur, solange die App läuft. Wenn du die App verschiebst oder den Helfer aktualisierst, beende die Hauptanwendung und führe das Aktivierungsskript erneut aus. Um den Helfer zu deaktivieren, beende die Hauptanwendung und öffne **停用退出后快捷键.command** per Doppelklick. Deine gespeicherten Dateien und Einstellungen bleiben erhalten.

Wenn du von der ersten Version umsteigst, sichere zunächst alle Aufnahmen, die du behalten möchtest, und beende die alte App. Falls du den alten Starter für Control + X separat installiert hast, deaktiviere ihn in den Anmeldeobjekten. Prüfe die Berechtigungen für die neue Version gesondert. Die alten Dateien bleiben am bisherigen Speicherort.

## Bildschirmfotos und Markierungen

Bewege den Mauszeiger auf den gewünschten Bildschirm und drücke **Control + S**. Zunächst siehst du ein statisches Bildschirmfoto. Darauf kannst du zum Beispiel einen Satz, eine Schaltfläche oder einen zu großen Abstand markieren. Verdeckt die Werkzeugleiste eine wichtige Stelle, ziehe sie am Punktmuster links an einen anderen Bildschirmrand.

![Werkzeugleiste für den ganzen Bildschirm, einen Ausschnitt, eine Scrollaufnahme oder ein Video](主工具条.png)

Du kannst direkt auf dem ganzen Bildschirmfoto zeichnen. Brauchst du nur einen Teil, klicke auf „截区域“ (Ausschnitt), ziehe ein Rechteck auf und klicke auf „确认选区“ (Auswahl bestätigen). Wähle in der Leiste Stift, Rechteck, Ellipse oder Pfeil und anschließend die Farbe. Ziehe mit gedrückter linker Maustaste. Für Text wählst du das Textwerkzeug und klickst an die gewünschte Stelle. Mit der Eingabetaste bestätigst du den Text, mit Shift + Eingabetaste fügst du eine neue Zeile ein. Private Bereiche des Bildschirmfotos kannst du vor dem Teilen mit dem Mosaikwerkzeug verpixeln.

Du kannst einen Schritt rückgängig machen oder mit dem Radiergummi einzelne Striche entfernen. Mit „完成“ (Fertig) legst du das Bild in der schwebenden Ablage ab. Wechsle bei Bedarf zu einem anderen Fenster und drücke erneut ⌃S, um weitere Bilder hinzuzufügen. Um nur ein Bild zu verwenden, öffne es in der Ablage und wähle „复制图片“ (Bild kopieren).

## Lange Seiten beim Scrollen aufnehmen

Ein Chatfenster zeigt zum Beispiel links die Gesprächsliste und rechts einen langen Verlauf. Scrolle zunächst dorthin, wo das Bild beginnen soll. Drücke ⌃S und wähle „长截图“ (Scrollaufnahme). Standardmäßig wird der aktuelle Bildschirm erfasst. Klicke für den Chatverlauf allein auf „框选范围“ (Bereich auswählen) und rahme den Text rechts ein. Lass die feste Seitenleiste und das Eingabefeld unten möglichst außerhalb des Rahmens.

Klicke auf „开始长截图“ (Scrollaufnahme starten). Sobald rechts „完成长截图“ (Scrollaufnahme abschließen) steht, bewege den Mauszeiger über den Text und scrolle wie gewohnt mit zwei Fingern oder dem Mausrad nach unten. Die Pixelzahl in der Leiste zeigt die Höhe des bereits zusammengesetzten Bildes.

![Die Leiste zeigt die bisherige Bildhöhe und die Schaltfläche zum Abschließen der Scrollaufnahme](长图采集中.png)

Warte, bis die Seite zum Stillstand gekommen ist. Ziehe mit gedrückter linker Maustaste, um zu zeichnen. Nach dem Loslassen kannst du weiterscrollen. Für einen einzelnen Rahmen **halte zuerst eine Zifferntaste gedrückt, ziehe von einer Ecke zur gegenüberliegenden und lass die Maustaste los**. Beim Trackpad drückst du es zum Ziehen herunter. Die Farben der einzelnen Zifferntasten findest du am Ende der Anleitung.

Lass beim Scrollen jeweils etwas vom vorherigen Ausschnitt sichtbar. So kann die App aufeinanderfolgende Abschnitte leichter zusammenfügen. **Wenn du zurückscrollst und die App den Ausschnitt wieder zuordnen kann, kürzt sie das Bild an der Unterkante des sichtbaren Bereichs. Dabei entfernt sie auch die Markierungen darunter.** Möchtest du den unteren Teil behalten, speichere das Bild zuerst mit „完成长截图“ und scrolle erst danach zurück. Auch der erste Ausschnitt allein lässt sich als PNG speichern.

Beim Wechsel zu einer anderen App wird die Zeichenebene der Scrollaufnahme ausgeblendet. Kehre zur ursprünglichen Seite zurück und drücke ⌃S, um weiterzuarbeiten. Schließe die aktuelle Aufnahme ab oder brich sie ab, bevor du eine neue beginnst.

## Bildschirmaufnahme mit Kommentar

### Bildausschnitt und Ton wählen

Drücke ⌃S und wähle „录屏“ (Bildschirmaufnahme). Wenn du sofort startest, nimmst du den aktuellen Bildschirm auf. Um nur ein Fenster zu zeigen, klicke zuerst auf „框选范围“ (Bereich auswählen) und lass andere Fenster und Mitteilungen außerhalb der Auswahl. Auch die Bilder zu den einzelnen Markierungen zeigen den gesamten ausgewählten Aufnahmebereich.

![Vorbereitung der Aufnahme mit eingeschaltetem Mikrofon und aktivierter Transkription](录屏准备.png)

Bei der ersten Installation sind Mikrofon und Systemton ausgeschaltet. Für bebilderte Erklärungen klicke auf „麦克风关“ (Mikrofon aus). In der Leiste sollte jetzt **„麦克风开 · 转写“** (Mikrofon an · Transkription) stehen. Unter „声音“ (Ton) kannst du Mikrofon, Systemton und „讲解转文字“ (Kommentar transkribieren) einzeln einstellen. Mit „系统声音“ (Systemton) zeichnest du zusätzlich die Tonwiedergabe deines Mac auf. Die automatische Transkription verwendet nur die Mikrofonspur.

Klicke auf den roten Kreis oder drücke **Command + Eingabetaste**. Beginne mit deiner Erklärung, sobald die Zeit läuft. Die Pegelanzeige neben dem Mikrofon reagiert auf deine Stimme. Mit der Pausentaste neben der Zeitanzeige unterbrichst du die Aufnahme von Bild und Ton. Dabei gibt die App das Mikrofon frei. Beim Fortsetzen verbindet sie es wieder, sofern es für diese Aufnahme eingeschaltet war.

Beende die Aufnahme mit dem roten Quadrat oder mit **Option + Command + Eingabetaste**. Für die anschließende Transkription liest die App die aufgezeichnete Tonspur. Das Mikrofon bleibt auch dann frei, wenn du die Ablage öffnest oder auf die Transkription wartest.

![Laufende Bildschirmaufnahme mit Zeitangabe, Pausen- und Stopptaste rechts](录制中.png)

### Während der Bedienung zeichnen

Mit einem einfachen Klick bedienst du die darunterliegende Oberfläche und kannst zum Beispiel ein Video anhalten. Ziehe mit gedrückter linker Maustaste, um zu zeichnen. Mit zwei Fingern oder dem Mausrad kannst du wie gewohnt scrollen. Möchtest du Text auswählen, die Wiedergabeposition ändern oder einen Gegenstand verschieben, halte beim Ziehen **Option** gedrückt. Direkt nach der Auswahl eines Zeichenwerkzeugs hat die Markierung beim ersten Klick Vorrang.

Halte eine Zifferntaste gedrückt und klicke einmal, um einen Punkt zu markieren. Ziehe mit gedrückter Zifferntaste einen rechteckigen Rahmen auf oder wähle für andere Formen die Ellipse oder den Pfeil. Rechtecke und Ellipsen versuchen, dem bewegten Objekt etwa drei Sekunden lang zu folgen, und blenden dann aus. Wird das Objekt verdeckt, kann die Verfolgung früher enden.

Die nummerierten Vorschaubilder oben rechts zeigen die bereits markierten Stellen. Ziehe die Leiste an „标记“ (Markierungen) an eine andere Position oder klappe sie mit dem Minuszeichen ein. Im fertigen Video ist die Leiste nicht zu sehen.

### Eine Webseite oder ein Video beim Markieren anhalten

Um ein bewegtes Objekt in Ruhe einzurahmen, wähle vor der Aufnahme in der Menüleiste „打开网页或视频讲解…“ (Webseite oder Video zum Kommentieren öffnen). Füge die Adresse ein und klicke auf „打开网页“ (Webseite öffnen) oder wähle „从电脑选择视频…“ (Video auf dem Mac auswählen). Das Fenster läuft unabhängig von deinem gewohnten Browser. Für Seiten, auf denen du angemeldet sein möchtest, kannst du die unten beschriebene Chrome-Erweiterung verwenden.

Bewege den Zeiger in den Aufnahmebereich und halte eine Zifferntaste von 1 bis 5 gedrückt. Sobald „画面已暂停“ (Wiedergabe angehalten) erscheint, kannst du in Ruhe ein Rechteck aufziehen. Beim Loslassen der Maustaste kehrt der Inhalt zum vorherigen Wiedergabestatus zurück. Ein zuvor angehaltenes Video bleibt pausiert. **Während du die Stelle anvisierst, laufen Bildschirmaufnahme und Kommentar weiter.** Der Inhalt lässt sich jeweils bis zu etwa einer Minute anhalten. Wenn du die Zifferntaste ohne Mausklick wieder loslässt, entsteht keine Markierung.

Das Pausieren und Fortsetzen wurde auf einer realen interaktiven Webseite mit Rotationsanimation getestet. Auch gewöhnliche Apps und Webseiten ohne diese Steuerungsmöglichkeit kannst du aufnehmen und kommentieren. Ihre Wiedergabe läuft dabei weiter. Für ein bestimmtes Einzelbild kannst du vorher die Pausentaste des jeweiligen Players verwenden.

### Optionale Chrome-Erweiterung

Möchtest du im aktuellen Tab angemeldet bleiben, öffne in Chrome `chrome://extensions`. Aktiviere den Entwicklermodus, klicke auf „Entpackte Erweiterung laden“ und wähle den Ordner „网页联动“ aus dem entpackten Paket. Lass diesen Ordner am selben Ort, solange du die Erweiterung verwendest.

Öffne zuerst 屏幕批注 und wechsle zurück zur gewünschten Webseite. Klicke einmal auf das Erweiterungssymbol. Sobald dort „待“ (wartet) steht, hast du zwei Minuten, um die Aufnahme zu starten. „连“ bedeutet verbunden, „停“ steht für angehaltene Wiedergabe. Die Steuersignale werden über eine lokale Adresse auf deinem Mac übertragen. Die Verbindung endet mit der Aufnahme. Wenn du den Tab wechselst oder die Seite neu lädst, verbinde die gewünschte Seite erneut.

## Aufnahmen prüfen und teilen

### Die letzten Aufnahmen finden

Nach einem Bildschirmfoto oder einer Videoaufnahme zeigt die schwebende Ablage die beiden neuesten Einträge. Öffne einen davon und blättere mit den Pfeilen nach links und rechts durch die übrigen Aufnahmen der aktuellen Sammlung. Die Ablage lässt sich über „显示批注托盘“ (Ablage einblenden) in der Menüleiste wieder anzeigen.

Hast du die Ablage geschlossen oder die App neu gestartet, wähle im selben Menü „找回最近的录屏“ (letzte Bildschirmaufnahme zurückholen) oder „找回最近的截图“ (letztes Bildschirmfoto zurückholen). Damit öffnest du jeweils die neueste noch vorhandene Datei der gewählten Art. Ältere Aufnahmen findest du im Speicherordner.

![Ein langes Bildschirmfoto und eine Bildschirmaufnahme während der Transkription in der Ablage](托盘.png)

### Welche Erklärung gehört zu welchem Bild?

**Ein neuer Abschnitt beginnt erst, wenn du die nächste Markierung zeichnest.** Auf der Produktseite im Beispiel rahmst du bei 01:01 das automatisch rotierende Objekt ein und sagst „Halte es in der Seitenansicht kurz an, damit man die Dicke erkennt.“ Erst bei 02:02 kreist du rechts die Farbauswahl ein und sagst „Verschiebe diese Farben unter das Vorschaubild.“ Auch bei einer langen Sprechpause gehört alles zwischen 01:01 und 02:02 zur ersten Markierung.

![Auf der Produktseite betrifft die erste Markierung die Drehgeschwindigkeit, die zweite die Position der Farbauswahl](录屏讲解预览.png)

Gesprochener Text vor der ersten Markierung steht unter „开场说明“ (Einleitung). Der letzte Abschnitt reicht bis zum Ende der Aufnahme. Wenn du nur sprichst und nichts markierst, erscheint der gesamte Text unter „录屏口述“ (Kommentar zur Aufnahme).

Klicke in der Ablage auf das Video, um „标记与讲解“ (Markierungen und Erklärungen) zu öffnen. Schon während der Transkription kannst du auf ein Vorschaubild klicken, um den ganzen Aufnahmebereich zu sehen, oder über eine Zeitangabe zum entsprechenden Abschnitt springen. Anschließend kannst du den Text direkt bearbeiten. Änderungen werden automatisch gespeichert.

Gehören zwei Markierungen zusammen, klicke beim zweiten Eintrag auf „…“ und wähle „与上一条合并“ (mit dem vorigen Eintrag zusammenführen). Beide Bilder bleiben erhalten. Hier kannst du auch die Zeitangaben ändern oder eine Erklärung löschen. Für eine Ergänzung hältst du das Video an der passenden Stelle an und klickst oben rechts auf das Pluszeichen.

Standardmäßig ist „保留全部文字“ (gesamten Text behalten) ausgewählt. Unter „设置… → 录屏与讲解“ (Einstellungen → Aufnahme und Kommentar) kannst du „本机 AI 整理“ (mit lokaler KI strukturieren) wählen. Die Spracherkennung benötigt eine vom System unterstützte Sprache und lokale Ressourcen, die beim ersten Einsatz eventuell heruntergeladen werden. Für die Strukturierung ist außerdem ein lokales Sprachmodell erforderlich. Ist es nicht verfügbar, bleibt das Transkript im Wortlaut erhalten. Höre vor dem Senden besonders bei Eigennamen und Zahlen noch einmal nach.

### Material an eine KI übergeben

| Was du teilen möchtest | Vorgehen | Inhalt |
| --- | --- | --- |
| Änderungswünsche zu einer Aufnahme | Wähle in der Videovorschau „仅图文“ (nur Bilder und Text) und ziehe „拖给 AI“ (zur KI ziehen) unten rechts in den Chat. | Markdown-Datei mit deinen Erklärungen und die markierten JPG-Bilder dieser Aufnahme |
| Die vollständige Vorführung samt Bewegungen | Wähle dort „图文和视频“ (Bilder, Text und Video) und ziehe die Dateien in den Chat. | Zusätzlich zu Bildern und Text das MP4-Video |
| Mehrere Bildschirmfotos und Videos | Ziehe ein Vorschaubild direkt aus der kleinen Ablage. | Die ganze Sammlung in der Ablage, einschließlich weiterer Seiten und der Begleitdateien zu den Videos |
| Nur den gesprochenen Text | Klicke in der Videovorschau auf „复制文字“ (Text kopieren). | Den Text zum Einfügen in den Chat |

**Jedes markierte JPG zeigt den gesamten Aufnahmebereich zum Zeitpunkt der Markierung.** Wenn du nur einen Ausschnitt teilen möchtest, grenze ihn vor Beginn der Aufnahme ein. Manche Apps nehmen nur bestimmte Dateiformate an. Prüfe die Anhänge im Chat, bevor du sie selbst absendest. 屏幕批注 verschickt nichts automatisch. Beim Ziehen aus der Vorschau bleiben die lokalen Bearbeitungsdaten auf deinem Mac.

## Speicherorte und Bereinigung

### Speicherordner öffnen

Am schnellsten geht es über „设置… → 文件与托盘 → 打开文件夹“ (Einstellungen → Dateien und Ablage → Ordner öffnen). Du kannst auch im Finder **Command + Shift + G** drücken, einen der folgenden Pfade vollständig einfügen und mit der Eingabetaste bestätigen. Die Tilde `~` steht für deinen Benutzerordner.

Bei der ersten Installation ist die automatische Bereinigung ausgeschaltet. Bildschirmfotos, Scrollaufnahmen, Videos und Begleitdateien landen im **Standardordner**. Dort findest du sie auch nach dem Schließen der Ablage, dem Herausziehen der gesamten Sammlung oder dem Beenden der App.

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/
```

Mit der Option „整批拖出或关闭托盘后清理临时原件“ (temporäre Originale nach dem Herausziehen der ganzen Sammlung oder Schließen der Ablage entfernen) landen neue Aufnahmen im folgenden **Ordner für temporäre Dateien**. Die bereits in „已保留“ gespeicherten Dateien bleiben erhalten.

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/
```

Wenn du v0.1.0 verwendet hast, findest du noch vorhandene Bilder im **Ordner der ersten Version**. Die neue Version verschiebt diese Dateien nicht automatisch.

```text
~/Library/Application Support/inspiration-annotation/annotation-tray/
```

### Welche Dateien entstehen bei einer Aufnahme?

Die zusammengehörigen Dateien einer Aufnahme haben denselben Namensanfang. In den Beispielen steht „批注-时间戳-编号“ für das Präfix mit Zeitstempel und Kennung.

| Beispielname | Inhalt |
| --- | --- |
| `批注-时间戳-编号.png` | Einzelnes Bildschirmfoto oder Scrollaufnahme einschließlich der eingezeichneten Markierungen |
| `批注-时间戳-编号.mp4` | Vollständiges Video mit den ausgewählten Tonspuren |
| `批注-时间戳-编号-标记1.jpg` | Gesamter Aufnahmebereich bei einer Markierung. Nach dem Zusammenführen mehrerer Bilder erhalten die Dateinamen eine zusätzliche Bildnummer. |
| `批注-时间戳-编号.mp4.md` | Lesbare Erklärungen im Markdown-Format mit Zeitangaben und Verweisen auf die Bilder im selben Ordner |
| `批注-时间戳-编号.mp4.json` | Zeitangaben, Texte und Bilddaten für die weitere Bearbeitung in der Vorschau. Die Datei kann private Inhalte enthalten. |

Warte für eine Sicherung, bis Transkription und Speichern abgeschlossen sind. Kopiere alle Dateien mit demselben Namensanfang unter ihren ursprünglichen Namen in einen gemeinsamen Ordner. Um nur die bebilderte Erklärung anzusehen, reichen die Markdown-Datei und die zugehörigen JPG-Bilder. Bearbeite den Text in der Videovorschau, wenn die Änderungen auch in der Ablage erscheinen sollen. Externe Änderungen an der Markdown-Datei liest die App nicht zurück.

### Die Ablage schließen oder Dateien löschen

In der Standardeinstellung blendet das Schließen der Ablage die aktuelle Sammlung lediglich aus. Um einen Eintrag zu löschen, klicke mit der rechten Maustaste auf das Vorschaubild und wähle „删除这张“ (dieses Bild löschen) oder „删除这段录屏“ (diese Aufnahme löschen). **Beim Löschen aus der Ablage werden die Originale und bei Videos auch die Begleitdateien direkt gelöscht. Sie gelangen nicht in den Papierkorb.** Möchtest du Dateien später wiederherstellen können, warte das Ende der Transkription ab, beende die App und verschiebe die zusammengehörigen Dateien im Finder in den Papierkorb.

Bei eingeschalteter automatischer Bereinigung entfernt die App die temporären Originale, sobald eine andere App die gesamte Sammlung aus der nicht angehefteten Ablage entgegengenommen hat. Die Bereinigung erfolgt auch beim Schließen der Ablage oder beim regulären Beenden der App. Mit der Stecknadel hältst du die Ablage nach dem Herausziehen der Sammlung offen. Auch beim Ziehen über „拖给 AI“ aus der Videovorschau bleibt die Sammlung erhalten. Möchtest du temporäre Dateien in der noch offenen Ablage dauerhaft behalten, schalte zuerst die automatische Bereinigung aus, speichere die Einstellungen und schließe erst dann die Ablage.

Beim Ziehen in andere Apps können im Ordner für temporäre Dateien versteckte Unterordner mit dem Präfix `.handoff-` entstehen. Im Finder kannst du sie mit **Command + Shift + .** ein- und ausblenden. Sie enthalten lokale Dateiverknüpfungen für die empfangende App. Dadurch kann auch nach dem Löschen der Originale noch Speicher belegt sein. Manche Chats greifen beim Öffnen von Anhängen auf diese Verknüpfungen zurück. Verschiebe die entsprechenden Unterordner erst dann in den Papierkorb, wenn die Anhänge hochgeladen, anderweitig gespeichert oder entbehrlich sind. Lass die Einstellungsdatei und das Hilfsprogramm im übergeordneten Ordner unangetastet.

## Kurzbefehle auf einen Blick

| Aktion | Standardkurzbefehl oder Geste |
| --- | --- |
| App systemweit aufrufen | **Control + S** (⌃S). ⌘S bleibt zum Speichern verfügbar. |
| Vor der Aufnahme den Modus wechseln | Rechte Option- und rechte Command-Taste gleichzeitig drücken, um zwischen Vollbildfoto, Ausschnitt, Scrollaufnahme und Video zu wechseln. |
| Einzelnen farbigen Rahmen zeichnen | Bei Scrollaufnahmen und Videos zuerst die Zifferntaste gedrückt halten und mit der linken Maustaste ziehen. 1 Rot, 2 Blau, 3 Violett, 4 Grün, 5 Gelb. |
| Vorübergehend die darunterliegende Seite bedienen | Während der Videoaufnahme Option gedrückt halten und ziehen. |
| Aufnahme starten | Im Modus „录屏“ Command + Eingabetaste drücken. |
| Aufnahme pausieren oder fortsetzen | Die Taste neben der Zeitanzeige anklicken. Standardmäßig ist kein Kurzbefehl zugewiesen. |
| Aufnahme beenden | Option + Command + Eingabetaste |
| Zeichenebene im Notfall schließen | **Control + Shift + Esc** oder in der Menüleiste „紧急收起批注层“ (Zeichenebene sofort ausblenden) wählen. |

Um den Aufruf oder die Aufnahmefunktionen anders zu belegen, öffne „设置… → 快捷键“ (Einstellungen → Kurzbefehle). Klicke in das entsprechende Feld, drücke die neue Kombination und wähle „保存设置“ (Einstellungen sichern). Beim sofortigen Schließen der Zeichenebene können ungespeicherte Inhalte verloren gehen. Zum Speichern verwende „完成长截图“ (Scrollaufnahme abschließen) oder die rote Stopptaste.
