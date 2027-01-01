# 屏幕批注 – Versionshinweise

[简体中文](CHANGELOG.md) · [English](CHANGELOG.en.md) · **Deutsch**

[**Windows x64 · v0.3.2 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.2/Screen-Annotation-v0.3.2-win-x64.zip) · [**Mac mit Apple-Chip · v0.3.2 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.2/Screen-Annotation-v0.3.2-mac-arm64.zip)

## v0.3.2 · Aufnahmeleiste verschieben, Mikrofonstatus prüfen und unter Windows außerhalb des Aufnahmebereichs klicken

Verdeckt die obere Werkzeugleiste die Tabs im Browser oder das Pluszeichen für einen neuen Tab, ziehe sie an den sechs Punkten ganz links zur Seite. Du kannst dann den Tab wechseln oder einen neuen öffnen, während die Aufnahme weiterläuft.

Auf dem Mac und unter Windows zeigt das geöffnete Menü „声音“ (Ton) jetzt an, wenn du das Mikrofon in der Werkzeugleiste ein- oder ausschaltest. Wenn du deine Kommentare transkribieren möchtest, achte vor der Aufnahme auf die Anzeige „麦克风开 · 转写“ (Mikrofon an · Transkription).

Unter Windows kannst du während einer Bereichsaufnahme jetzt auch außerhalb des gewählten Ausschnitts auf die ursprüngliche Webseite klicken. Wenn du die Maus ziehst, eine Geste abbrichst oder die Maustaste jenseits der Auswahlgrenze loslässt, erhält die Webseite keinen Klick.

## v0.3.1 · Texteingabe auf Bildschirmfotos und Berechtigungen auf dem Mac

Auf dem Mac und unter Windows funktioniert die Texteingabe jetzt auch, nachdem du ein Rechteck gezeichnet hast. Wähle T und klicke auf die gewünschte Stelle im Bildschirmfoto. Du kannst auch chinesische Zeichen eingeben. Mit Umschalt + Eingabetaste beginnst du eine neue Zeile, mit der Eingabetaste bestätigst du den Text.

Auf dem Mac lässt sich das Einstellungsfenster wieder öffnen und die App fragt nicht mehr wiederholt nach Berechtigungen. Mit „重新检测“ (Erneut prüfen) in den App-Einstellungen aktualisierst du den Status.

Ist die Bildschirmaufnahme nicht freigegeben, drücke Control + S und wähle in der Bildschirmauswahl von macOS einen Bildschirm für ein einzelnes Bildschirmfoto. Dafür stehen „截全屏“ (Vollbild) und „截区域“ (Ausschnitt) zur Verfügung. Für Scrollaufnahmen und Videos musst du die Bildschirmaufnahme weiterhin in den Systemeinstellungen erlauben.

Die Mac-App trägt eine Ad-hoc-Signatur und wurde von Apple nicht notarisiert. Nach einem Update kann macOS erneut um Freigabe bitten. Ist die Bildschirmaufnahme bereits erlaubt und funktioniert sie auch nach einem Neustart der App nicht, öffne unter „Systemeinstellungen → Datenschutz & Sicherheit“ die Liste für Bildschirmaufnahmen. Entferne nur den veralteten Eintrag für „屏幕批注“, füge „屏幕批注.app“ vom aktuellen Installationsort hinzu und aktiviere den Schalter. Beende die App, öffne sie erneut und klicke in „设置…“ (Einstellungen) auf „重新检测“ (Erneut prüfen). Fehlt der Zugriff auf die Bedienungshilfen, gehe unter „Datenschutz & Sicherheit → Bedienungshilfen“ genauso vor.

Ab v0.3.0 sucht die laufende App standardmäßig einmal täglich nach Updates. Klicke neben dem Zahnrad in der Ablage auf „新版“ (Neue Version), dann auf „下载更新“ (Update herunterladen). Entpacke und installiere das Update von Hand. Unter „设置 → 软件更新“ (Einstellungen → Softwareupdate) kannst du auch selbst nach Updates suchen. Bei älteren Versionen lädst du die ZIP-Datei oben herunter.

## v0.3.0 · Updates direkt in der App auf Mac und Windows

Beide Plattformen haben jetzt dieselbe Versionsnummer. Die App sucht standardmäßig einmal täglich auf GitHub nach stabilen Versionen und zeigt „新版“ neben dem Zahnrad in der Ablage an. Unter „设置 → 软件更新“ kannst du manuell suchen oder die automatische Suche deaktivieren und die Einstellung speichern.

Die App zeigt den Fortschritt beim Herunterladen der passenden ZIP-Datei an. Du kannst den Download abbrechen oder erneut starten. Nach der Prüfung markiert „显示文件“ die Datei im Downloadordner. Bei älteren Versionen musst du v0.3.0 einmal von Hand herunterladen. Die Installation startest du weiterhin selbst.

## v0.2.3 · Unter Windows scrollen und einzelne Dateien teilen

In Chromium-basierten Browsern und Apps leitet die Windows-Version das Scrollen an die Seite unter der Zeichenebene weiter. Halte den Zeiger bei einer Scrollaufnahme über den Text und achte darauf, dass die Bildhöhe neben „已截“ steigt. Bleibt die Seite stehen, halte beim Scrollen die **Leertaste** gedrückt und lass sie zum Zeichnen wieder los. Das funktioniert auch während einer Videoaufnahme.

Ziehe ein Vorschaubild aus der Windows-Ablage, um eine einzelne PNG- oder WebM-Datei zu teilen. Das geht auch während der Transkription. Für die ganze Sammlung wartest du das Ende der Transkription ab und ziehst **„拖整批“** (Alle ziehen) in den Chat. In der Videovorschau kannst du über „单拖视频“ (Nur Video) das WebM-Video einzeln teilen oder das Vorschaubild einer gespeicherten Markierung als JPG herausziehen.

Nimmt der Chat die Datei nicht an, kannst du nach einem Rechtsklick auf ein Bildschirmfoto „复制图片“ (Bild kopieren) wählen und es mit **Strg + V** einfügen. „定位文件“ (Im Explorer anzeigen) führt dich für einen manuellen Upload zum Original. Für die lokale Transkription chinesischer Kommentare ist Whisper Base weiterhin enthalten.

[Windows-Version und Prüfsumme](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.3) · [Aufnahmen prüfen und teilen](docs/Anleitung.de.md#aufnahmen-prüfen-und-teilen)

## v0.2.2 · Chinesische Kommentare unter Windows offline transkribieren

Beende die bisherige Version, entpacke das neue ZIP-Archiv vollständig und starte `Screen-Annotation.exe` aus dem entpackten Ordner. Das Paket enthält whisper.cpp und eine quantisierte Version des mehrsprachigen Modells Whisper Base. Die Erkennung ist auf Chinesisch eingestellt und läuft lokal ohne Anmeldung oder API-Schlüssel.

Schalte das Mikrofon ein und prüfe, ob die Leiste „麦克风开 · 转写“ (Mikrofon an · Transkription) anzeigt. Nach der Aufnahme ordnet die App deinen Kommentar anhand der Zeitangaben den markierten Bildern zu. Sobald die Transkription abgeschlossen ist, kannst du den Text prüfen und bearbeiten. Wenn du nur deine Stimme aufnehmen möchtest, deaktiviere „讲解转文字“ (Kommentar transkribieren) unter „声音“ (Ton). Die WebM-Datei kann auch den Systemton enthalten. Für die Transkription zählt nur der Mikrofoneingang.

[Windows-Version und Prüfsumme](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.2) · [Windows-Anleitung](docs/Anleitung.de.md#windows)

## v0.2.1 · Erste Windows-Version

Unter Windows 11 x64 und Windows 10 x64 ab Version 2004 (Build 19041) kannst du Bildschirmfotos markieren, lange Seiten beim Scrollen aufnehmen und Abläufe als Video festhalten. Mikrofon und Systemton kannst du nach Bedarf zuschalten. Entpacke das ganze ZIP-Archiv und starte `Screen-Annotation.exe` direkt im entpackten Ordner. Die Windows-Datei hat keine digitale Signatur. Die Prüfsumme findest du unter [Windows v0.2.1](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.1).

Mit **Strg + S** öffnest du die Werkzeugleiste. Dieser systemweite Kurzbefehl belegt die übliche Tastenkombination zum Speichern in anderen Apps. Unter „设置… → 快捷键“ (Einstellungen → Kurzbefehle) kannst du eine andere Kombination wählen.

Drücke die **rechte Alt-Taste und die rechte Strg-Taste** gleichzeitig, um den Modus zu wechseln. Im Videomodus startest du mit **Strg + Eingabetaste** und stoppst mit **Strg + Alt + Eingabetaste**. Für einen farbigen Rahmen hältst du eine Zifferntaste von **1 bis 5** gedrückt und ziehst mit der Maus. Mit gedrückter **linker Alt-Taste** oder **Leertaste** kannst du während der Scroll- oder Videoaufnahme die darunterliegende Anwendung direkt bedienen.

Die WebM-Aufnahme enthält die eingezeichneten Markierungen. Für jede Markierung speichert die App zusätzlich das passende Bild und die Zeitangabe. In der Vorschau ergänzt du den Text von Hand. Automatische Transkription, Objektverfolgung und das automatische Anhalten von Webseiten und Videos bleiben der Mac-Version vorbehalten.

Ein Rechtsklick auf das App-Symbol im Infobereich der Taskleiste öffnet das Menü. Wähle „关闭托盘并保留快捷键“, wenn du die Ablage schließen und die Tastenkombination weiterverwenden möchtest. Nach dem vollständigen Beenden musst du das Programm neu starten. **Strg + Umschalt + F12** blendet die Zeichenebene im Notfall aus. Strg + Umschalt + Esc bleibt unter Windows dem Task-Manager vorbehalten.

Der Download für Macs mit Apple-Chip ab macOS 26 bleibt bei [Mac v0.2.0](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.0). Für Windows auf ARM, 32-Bit-Windows, Intel-Macs, Linux, Android und iOS/iPadOS gibt es keine unterstützte Version. Weitere Hinweise findest du unter [Installation und Aufruf](docs/Anleitung.de.md#installation-und-aufruf).

## v0.2.0 · Mac-Aufnahmen kommentieren und einzelne Stellen anhand der Bilder wiederfinden

Mit der zweiten Version kannst du aus einer einzigen Vorführung mehrere bebilderte Anmerkungen erstellen. Kreise eine Stelle ein und erkläre in Ruhe, was du ändern möchtest. Erst wenn du die nächste Markierung beginnst, ordnet die App deinen weiteren Kommentar dem nächsten Bild zu.

### Bildschirmaufnahme mit Kommentar

Während du den ganzen Bildschirm oder einen Ausschnitt aufnimmst, kannst du die Seite mit einem Klick bedienen und durch Ziehen zeichnen. Mikrofon und Systemton lassen sich getrennt ein- und ausschalten. Wenn du die Aufnahme pausierst oder beendest, gibt die App das Mikrofon frei. Bei aktivierter Transkription verarbeitet sie die bereits aufgenommene Tonspur direkt auf deinem Mac und ordnet deine Erklärungen den Markierungen zu.

Für bewegte Inhalte kannst du eine unterstützte Webseite oder ein Video mit der App verbinden. Hältst du zum Anvisieren eine Zifferntaste gedrückt, versucht die App, den Inhalt anzuhalten. Sobald du die Maustaste loslässt, kehrt er zum vorherigen Wiedergabestatus zurück. Dein Kommentar wird währenddessen weiter aufgezeichnet. Rechtecke und Ellipsen können einem bewegten Objekt kurz folgen. Nummerierte Vorschaubilder in einer Bildschirmecke zeigen dir, welche Stellen du bereits besprochen hast.

Schon während der Transkription kannst du dir die Markierungen ansehen und über die Zeitangaben zum jeweiligen Abschnitt springen. Anschließend kannst du die Texte einzeln bearbeiten oder benachbarte Markierungen zum selben Thema zusammenführen. Mit „仅图文“ (nur Bilder und Text) ziehst du die Erklärungen samt markierten Bildern in den Chat. Soll auch der Bewegungsablauf zu sehen sein, wähle „图文和视频“ (Bilder, Text und Video).

### Scrollaufnahmen und schwebende Ablage

Auf langen Seiten kannst du beim Scrollen anhalten, eine Stelle markieren und weiterscrollen. Am Ende erhältst du ein zusammenhängendes Bildschirmfoto mit allen Markierungen. Bei Scrollaufnahmen und Videos kannst du eine Zifferntaste von 1 bis 5 gedrückt halten und mit der Maus einen farbigen Rahmen aufziehen.

Die schwebende Ablage zeigt die beiden neuesten Einträge nebeneinander. In der Vorschau kannst du durch die ganze Sammlung blättern. Über die Menüleiste kannst du nach dem Schließen der Ablage das zuletzt gespeicherte Bildschirmfoto oder Video zurückholen. Unter „设置… → 文件与托盘“ (Einstellungen → Dateien und Ablage) kannst du auch den Speicherordner öffnen.

### Umstieg von der ersten Version

Der Standardkurzbefehl hat sich von Control + X auf **Control + S** geändert. Wenn du das mitgelieferte Hilfsprogramm aktivierst, öffnet dieser Kurzbefehl 屏幕批注 auch nach dem Beenden der Hauptanwendung.

Für die zweite Version brauchst du einen Mac mit Apple-Chip und macOS 26 oder neuer. Sichere vor dem Wechsel alle weiterhin benötigten Aufnahmen, beende die alte Version und deaktiviere gegebenenfalls den separat installierten alten Starter. Prüfe beim ersten Öffnen der neuen Version die angeforderten Berechtigungen. Die bisherigen Aufnahmen bleiben im alten Ordner. Mehr dazu unter [Installation und Aufruf](docs/Anleitung.de.md#installation-und-aufruf) und [Speicherorte und Bereinigung](docs/Anleitung.de.md#speicherorte-und-bereinigung).

## v0.1.0 · Bildschirmfotos mit Anmerkungen und schwebende Ablage

In der ersten Version konntest du auf Bildschirmfotos zeichnen, Text hinzufügen und mehrere Bilder aus der schwebenden Ablage auf einmal in andere Apps ziehen.
