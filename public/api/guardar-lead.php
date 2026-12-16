<?php

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'method_not_allowed']);
    exit;
}

$config = require __DIR__ . '/config.php';

$datos = json_decode(file_get_contents('php://input'), true);
if (!is_array($datos)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'invalid_body']);
    exit;
}

// Honeypot: un bot que autollena todos los campos cae aquí; a la persona
// real este campo le queda oculto. Respondemos ok sin guardar nada.
if (!empty($datos['sitio_web'])) {
    echo json_encode(['ok' => true]);
    exit;
}

$campo = fn($nombre) => trim((string) ($datos[$nombre] ?? ''));

$nombre = $campo('nombre');
$telefono = $campo('telefono');
$correo = $campo('correo');

if ($nombre === '' || $telefono === '' || $correo === '' || !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'campos_invalidos']);
    exit;
}

$piezas = $campo('piezas');

try {
    $pdo = new PDO(
        "mysql:host={$config['host']};dbname={$config['dbname']};charset=utf8mb4",
        $config['user'],
        $config['pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );

    $stmt = $pdo->prepare(
        'INSERT INTO leads (nombre, empresa, telefono, correo, necesidad, piezas, ciudad, mensaje, pagina_origen, ip, creado_en)
         VALUES (:nombre, :empresa, :telefono, :correo, :necesidad, :piezas, :ciudad, :mensaje, :pagina_origen, :ip, NOW())'
    );

    $stmt->execute([
        ':nombre' => $nombre,
        ':empresa' => $campo('empresa') ?: null,
        ':telefono' => $telefono,
        ':correo' => $correo,
        ':necesidad' => $campo('necesidad') ?: null,
        ':piezas' => $piezas !== '' ? (int) $piezas : null,
        ':ciudad' => $campo('ciudad') ?: null,
        ':mensaje' => $campo('mensaje') ?: null,
        ':pagina_origen' => $campo('pagina_origen') ?: null,
        ':ip' => $_SERVER['REMOTE_ADDR'] ?? null,
    ]);

    echo json_encode(['ok' => true]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'guardado_fallido']);
}
