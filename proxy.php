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
    if (function_exists('curl_init')) {
        // Use cURL if available (preferred for web hosters)
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_USERAGENT, 'GewerkschaftRadar/1.0');
        curl_setopt($ch, CURLOPT_TIMEOUT, 10);

        // curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false); 

        $content = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $error = curl_error($ch);
        curl_close($ch);

        if ($httpCode === 200 && $content !== false) {
            echo $content;
        } else {
            http_response_code(500);
            echo '<error>Failed to fetch feed via cURL. HTTP Code: ' . $httpCode . '. Error: ' . $error . '</error>';
        }
    } else {
        // Fallback to file_get_contents (for local dev without cURL or restrictive hosts)
        $options = [
            'http' => [
                'method' => 'GET',
                'header' => "User-Agent: GewerkschaftRadar/1.0\r\n"
            ]
        ];
        $context = stream_context_create($options);
        $content = @file_get_contents($url, false, $context);

        if ($content !== false) {
            echo $content;
        } else {
            http_response_code(500);
            echo '<error>Failed to fetch feed via file_get_contents. Ensure allow_url_fopen is enabled.</error>';
        }
    }
} else {
    http_response_code(400);
    echo '<error>Invalid feed URL</error>';
}
?>