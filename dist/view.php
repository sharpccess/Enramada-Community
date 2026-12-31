<?php
/**
 * Enramada Community — vista de solo lectura de un mapa guardado en este servidor.
 * Sirve el shell de la aplicación con ?id=<mapa>; la app carga el mapa y lo
 * muestra en modo lectura con el pie «Hecho con Enramada».
 */
declare(strict_types=1);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store, max-age=0');

function view_valid_id($raw): ?string {
    if (!is_string($raw)) return null;
    $id = strtolower(trim($raw));
    return preg_match('/^[a-z0-9]{8,32}$/', $id) ? $id : null;
}

$id = view_valid_id(isset($_GET['id']) ? $_GET['id'] : (isset($_GET['view']) ? $_GET['view'] : null));
$dataDir = getenv('ENRAMADA_DATA_DIR');
if ((!is_string($dataDir) || trim($dataDir) === '') && isset($_SERVER['ENRAMADA_DATA_DIR'])) $dataDir = $_SERVER['ENRAMADA_DATA_DIR'];
if ((!is_string($dataDir) || trim($dataDir) === '') && isset($_ENV['ENRAMADA_DATA_DIR'])) $dataDir = $_ENV['ENRAMADA_DATA_DIR'];
if (!is_string($dataDir) || trim($dataDir) === '') $dataDir = __DIR__ . DIRECTORY_SEPARATOR . 'data';
$file = $id !== null ? rtrim($dataDir, "/\\") . DIRECTORY_SEPARATOR . 'maps' . DIRECTORY_SEPARATOR . $id . '.enramada' : '';
if ($id === null || $file === '' || !is_file($file)) {
    http_response_code(404);
    echo '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mapa no encontrado — Enramada Community</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#100a28;color:#fff7fb;font-family:system-ui,sans-serif;padding:24px}main{max-width:520px;text-align:center}a{color:#ffd27a}</style></head><body><main><h1>Mapa no encontrado</h1><p>Este mapa no está guardado en este servidor.</p><p><a href="./">Ir a la portada de Enramada Community</a></p></main></body></html>';
    exit;
}
$shell = __DIR__ . DIRECTORY_SEPARATOR . 'index.html';
if (!is_file($shell)) {
    http_response_code(500);
    echo 'Falta index.html en la raíz de la instalación.';
    exit;
}
readfile($shell);
