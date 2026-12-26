PROJEKTTIME – Offline-Projektzeiterfassung

Enthalten:
- Projekte anlegen und bearbeiten
- Timer mit Start und Stopp
- Manuelle Zeiteinträge mit Datum, Uhrzeit und Pause
- Summen heute, diese Woche und insgesamt
- Projektzusammenfassung mit allen Zeiteinträgen und Gesamtzeit
- Zusammenfassung drucken bzw. als PDF sichern
- CSV-Export pro Projekt
- Lokale Speicherung per IndexedDB
- Service Worker für Offline-Nutzung

WICHTIG ZUR INSTALLATION AUF DEM IPHONE:
iOS benötigt für die Installation als PWA eine sichere HTTPS-Adresse. Ein bloßes Öffnen der index.html aus Dateien oder per file:// ermöglicht keine vollständige Offline-PWA-Installation.
1. Lade den gesamten Ordner auf einen statischen HTTPS-Webhost (z. B. GitHub Pages oder einen anderen HTTPS-Host).
2. Öffne die HTTPS-Adresse einmal in Safari auf dem iPhone.
3. Safari: Teilen > Zum Home-Bildschirm > Hinzufügen.
4. Öffne ProjektTime über das neue Symbol und lasse die erste Ansicht vollständig laden.
5. Danach kann die App offline verwendet werden. Die Daten bleiben lokal auf diesem iPhone.

DATENHINWEIS:
Die Daten liegen im Browser-Speicher dieses Geräts. Safari/Web-App-Daten nicht löschen, sonst können Einträge verloren gehen. Nutze regelmäßig den CSV-Export als Sicherung. Der CSV-Export ist je Projekt. Ein späterer JSON-Gesamtsicherungs-/Importdialog kann ergänzt werden.

Die PWA synchronisiert nicht automatisch zwischen Geräten.
