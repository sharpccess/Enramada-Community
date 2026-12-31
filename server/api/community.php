<?php
/**
 * Enramada Community — almacenamiento local de mapas (sin base de datos).
 *
 * Guarda cada mapa como archivo .enramada dentro de data/maps en el propio
 * servidor. Un solo usuario local, sin cuentas ni servicios externos.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');

function community_json(int $status, array $body): void {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function community_data_dir(): string {
    $env = getenv('ENRAMADA_DATA_DIR');
    if ((!is_string($env) || trim($env) === '') && isset($_SERVER['ENRAMADA_DATA_DIR'])) $env = $_SERVER['ENRAMADA_DATA_DIR'];
    if ((!is_string($env) || trim($env) === '') && isset($_ENV['ENRAMADA_DATA_DIR'])) $env = $_ENV['ENRAMADA_DATA_DIR'];
    if (is_string($env) && trim($env) !== '') return rtrim(trim($env), "/\\");
    return dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data';
}

function community_maps_dir(): string {
    $base = community_data_dir();
    $maps = $base . DIRECTORY_SEPARATOR . 'maps';
    if (!is_dir($maps)) {
        @mkdir($maps, 0775, true);
    }
    if (is_dir($base)) {
        $ht = $base . DIRECTORY_SEPARATOR . '.htaccess';
        if (!file_exists($ht)) {
            @file_put_contents($ht, "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
        }
    }
    return $maps;
}

function community_valid_id($raw): ?string {
    if (!is_string($raw)) return null;
    $id = strtolower(trim($raw));
    if (!preg_match('/^[a-z0-9]{8,32}$/', $id)) return null;
    return $id;
}

function community_title_of($doc): string {
    if (!is_array($doc)) return 'Mapa sin título';
    $title = '';
    if (isset($doc['meta']) && is_array($doc['meta']) && isset($doc['meta']['title']) && is_string($doc['meta']['title'])) {
        $title = trim($doc['meta']['title']);
    }
    if ($title === '' && isset($doc['nodes']) && is_array($doc['nodes'])) {
        foreach ($doc['nodes'] as $node) {
            if (!is_array($node)) continue;
            if (array_key_exists('parentId', $node) && $node['parentId'] === null && isset($node['title']) && is_string($node['title'])) {
                $title = trim($node['title']);
                break;
            }
        }
        if ($title === '' && isset($doc['nodes'][0]['title']) && is_string($doc['nodes'][0]['title'])) {
            $title = trim($doc['nodes'][0]['title']);
        }
    }
    if ($title === '') $title = 'Mapa sin título';
    if (function_exists('mb_substr')) $title = mb_substr($title, 0, 160, 'UTF-8');
    else $title = substr($title, 0, 160);
    return $title;
}

function community_read_body(): array {
    $len = isset($_SERVER['CONTENT_LENGTH']) ? (int)$_SERVER['CONTENT_LENGTH'] : 0;
    if ($len > 96 * 1024 * 1024) {
        community_json(413, ['ok' => false, 'error' => 'too_large', 'message' => 'El mapa supera el tamaño máximo permitido.']);
    }
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') community_json(400, ['ok' => false, 'error' => 'empty_body']);
    if (strlen($raw) > 96 * 1024 * 1024) community_json(413, ['ok' => false, 'error' => 'too_large']);
    $data = json_decode($raw, true);
    if (!is_array($data)) community_json(400, ['ok' => false, 'error' => 'invalid_json']);
    return $data;
}

function community_map_meta(string $id, string $file): array {
    $size = @filesize($file);
    $mtime = @filemtime($file);
    $title = 'Mapa sin título';
    $raw = @file_get_contents($file);
    if (is_string($raw)) {
        $doc = json_decode($raw, true);
        if (is_array($doc)) $title = community_title_of($doc);
    }
    return [
        'id' => $id,
        'title' => $title,
        'updatedAt' => $mtime ? ((int)$mtime * 1000) : 0,
        'size' => $size ? (int)$size : 0,
        'viewUrl' => 'view.php?id=' . rawurlencode($id),
    ];
}

$method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string)$_SERVER['REQUEST_METHOD']) : 'GET';
$action = isset($_GET['action']) ? (string)$_GET['action'] : '';
$mapsDir = community_maps_dir();
if (!is_dir($mapsDir) || !is_writable($mapsDir)) {
    community_json(500, ['ok' => false, 'error' => 'data_not_writable', 'message' => 'La carpeta data/ no se puede escribir. Da permisos de escritura al servidor web.']);
}

if ($method === 'GET') {
    if ($action === 'list' || $action === '') {
        $maps = [];
        $files = @glob($mapsDir . DIRECTORY_SEPARATOR . '*.enramada');
        if (is_array($files)) {
            foreach ($files as $file) {
                $id = basename($file, '.enramada');
                if (community_valid_id($id) === null) continue;
                $maps[] = community_map_meta($id, $file);
            }
        }
        usort($maps, function ($a, $b) { return ($b['updatedAt'] <=> $a['updatedAt']) ?: strcmp($a['title'], $b['title']); });
        community_json(200, ['ok' => true, 'maps' => $maps]);
    }
    if ($action === 'get') {
        $id = community_valid_id(isset($_GET['id']) ? $_GET['id'] : null);
        if ($id === null) community_json(400, ['ok' => false, 'error' => 'invalid_id']);
        $file = $mapsDir . DIRECTORY_SEPARATOR . $id . '.enramada';
        if (!is_file($file)) community_json(404, ['ok' => false, 'error' => 'not_found']);
        $content = @file_get_contents($file);
        if ($content === false) community_json(500, ['ok' => false, 'error' => 'read_failed']);
        $doc = json_decode($content, true);
        community_json(200, [
            'ok' => true,
            'id' => $id,
            'title' => is_array($doc) ? community_title_of($doc) : 'Mapa sin título',
            'updatedAt' => @filemtime($file) ? ((int)@filemtime($file) * 1000) : 0,
            'content' => $content,
            'viewUrl' => 'view.php?id=' . rawurlencode($id),
        ]);
    }
    community_json(400, ['ok' => false, 'error' => 'unknown_action']);
}

if ($method === 'POST') {
    $body = community_read_body();
    $postAction = $action !== '' ? $action : (isset($body['action']) ? (string)$body['action'] : '');
    if ($postAction === 'save') {
        $id = community_valid_id(isset($body['id']) ? $body['id'] : null);
        $content = null;
        if (isset($body['content']) && is_string($body['content'])) $content = $body['content'];
        elseif (isset($body['doc'])) {
            $docIn = $body['doc'];
            if (is_string($docIn)) $content = $docIn;
            elseif (is_array($docIn)) $content = json_encode($docIn, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
        if (!is_string($content) || trim($content) === '') community_json(400, ['ok' => false, 'error' => 'missing_content']);
        if (strlen($content) > 80 * 1024 * 1024) community_json(413, ['ok' => false, 'error' => 'too_large']);
        $doc = json_decode($content, true);
        if (!is_array($doc)) community_json(400, ['ok' => false, 'error' => 'invalid_map_json']);
        if ($id === null) {
            $id = 'm' . bin2hex(random_bytes(8));
        }
        $title = community_title_of($doc);
        $file = $mapsDir . DIRECTORY_SEPARATOR . $id . '.enramada';
        $tmp = @tempnam($mapsDir, 'enr');
        if ($tmp === false) community_json(500, ['ok' => false, 'error' => 'write_failed']);
        $ok = @file_put_contents($tmp, $content, LOCK_EX);
        if ($ok === false) { @unlink($tmp); community_json(500, ['ok' => false, 'error' => 'write_failed']); }
        @chmod($tmp, 0644);
        if (!@rename($tmp, $file)) { @unlink($tmp); community_json(500, ['ok' => false, 'error' => 'write_failed']); }
        $mtime = @filemtime($file);
        community_json(200, [
            'ok' => true,
            'id' => $id,
            'title' => $title,
            'updatedAt' => $mtime ? ((int)$mtime * 1000) : 0,
            'size' => (int)strlen($content),
            'viewUrl' => 'view.php?id=' . rawurlencode($id),
        ]);
    }
    if ($postAction === 'delete') {
        $id = community_valid_id(isset($body['id']) ? $body['id'] : (isset($_GET['id']) ? $_GET['id'] : null));
        if ($id === null) community_json(400, ['ok' => false, 'error' => 'invalid_id']);
        $file = $mapsDir . DIRECTORY_SEPARATOR . $id . '.enramada';
        if (!is_file($file)) community_json(404, ['ok' => false, 'error' => 'not_found']);
        if (!@unlink($file)) community_json(500, ['ok' => false, 'error' => 'delete_failed']);
        community_json(200, ['ok' => true, 'id' => $id]);
    }
    community_json(400, ['ok' => false, 'error' => 'unknown_action']);
}

community_json(405, ['ok' => false, 'error' => 'method_not_allowed']);
