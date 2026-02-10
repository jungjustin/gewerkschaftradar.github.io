Live-Demo: https://jungjustin.github.io/gewerkschaft-radar/

# Gewerkschaft Radar

Gewerkschaft Radar ist eine moderne, responsive Web-App, die aktuelle Nachrichten, Pressemitteilungen und Tarif-Updates des DGB (Deutscher Gewerkschaftsbund) bündelt.

## Funktionen

- **Nachrichten-Feeds**: Aktuelle RSS-Feeds von dgb.de (News, Presse, Tarif).
- **Responsive Design**: Optimiert für Smartphones und Desktop.
- **Theming**: Unterstützt Hell-, Dunkel- und Barrierefrei-Modus (High Contrast).
- **In-App Lesen**: Artikel können direkt in der App gelesen werden.
- **Datenschutzfreundlich**: Transparenter Hinweis auf genutzte Dienste (Google Fonts, Local Storage).

## Installation

Da die App RSS-Feeds von externen Quellen lädt, wird ein lokaler Server benötigt (um CORS-Richtlinien mittels PHP-Proxy zu umgehen).

1. Klone das Repository oder lade den Ordner herunter.
2. Öffne ein Terminal im Projektordner.
3. Starte den PHP-Server:
   ```bash
   php -S localhost:8000
   ```
4. Öffne `http://localhost:8000` in deinem Browser.

## Technologien

- **Frontend**: HTML5, CSS3 (Vanilla), JavaScript (Vanilla)
- **Backend (Proxy)**: PHP
- **Fonts**: Google Fonts (Outfit, Material Icons)

## Lizenz

Entwickelt von **Justin Jung**.
Nutzung nur unter Namensnennung erlaubt. Siehe [LICENSE.md](LICENSE.md).
