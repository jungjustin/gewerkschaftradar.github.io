<?php
// proxy.php
header('Content-Type: application/xml; charset=utf-8');
header('Access-Control-Allow-Origin: *');

$url = $_GET['url'] ?? '';

// Allowed feeds whitelist to prevent misuse
$allowed_feeds = [
    'https://www.dgb.de/news-rss-feed.xml',
    'https://www.dgb.de/pressemitteilungen-rss-feed.xml',
    'https://www.dgb.de/tarifmeldungen-rss-feed.xml'
];

if (in_array($url, $allowed_feeds)) {
    $content = file_get_contents($url);
    if ($content !== false) {
        echo $content;
    } else {
        http_response_code(500);
        echo '<error>Failed to fetch feed</error>';
    }
} else {
    http_response_code(400);
    echo '<error>Invalid feed URL</error>';
}
?>
