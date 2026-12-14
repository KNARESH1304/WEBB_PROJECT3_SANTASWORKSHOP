<?php
declare(strict_types=1);
require_once __DIR__.'/rules.php';
ini_set('display_errors','0');
date_default_timezone_set('UTC');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
session_set_cookie_params(['httponly'=>true,'secure'=>!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off','samesite'=>'Strict','path'=>dirname(dirname($_SERVER['SCRIPT_NAME'])) ?: '/']);
session_name('SantaWorkshopSession');
session_start();
if(!isset($_SESSION['csrf'])) $_SESSION['csrf']=bin2hex(random_bytes(32));
class ApiError extends RuntimeException {public $status; public function __construct(int $status,string $message){parent::__construct($message);$this->status=$status;}}
function fail(int $s,string $m): void {throw new ApiError($s,$m);}
function respond(array $data,int $status=200): void {http_response_code($status); echo json_encode($data,JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE); exit;}
function db(): PDO {
    $file=getenv('SW_CONFIG') ?: dirname(__DIR__,3).'/sw-config.php';
    // Default assumes ~/public_html/Project3/api; override SW_CONFIG if deployed elsewhere.
    $c=is_readable($file)?require $file:[];
    if(!empty($c['simulate_failure'])||getenv('SW_SIMULATE_FAILURE')==='1') fail(503,'Database temporarily unavailable.');
    $name=getenv('SW_DB_NAME')?:($c['database']??'');
    if(!$name) fail(503,'Database is not configured.');
    $pdo = new PDO('mysql:host='.(getenv('SW_DB_HOST')?:($c['host']??'localhost')).';dbname='.$name.';charset=utf8mb4',
        getenv('SW_DB_USER')?:($c['username']??''),getenv('SW_DB_PASSWORD')?:($c['password']??''),
        [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_TIMEOUT=>5]);
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}
function q(PDO $db,string $sql,array $params=[]): PDOStatement {$s=$db->prepare($sql);$s->execute($params);return $s;}
function one(PDO $db,string $sql,array $params=[]): ?array {$r=q($db,$sql,$params)->fetch(); return $r?:null;}
function userId(): int {if(!isset($_SESSION['uid'])) fail(401,'Sign in first.'); return (int)$_SESSION['uid'];}
function intField(array $p,string $k,int $min,int $max): int {if(!isset($p[$k])||!is_int($p[$k])||$p[$k]<$min||$p[$k]>$max) fail(422,'Invalid '.$k.'.');return $p[$k];}
function enumField(array $p,string $k,array $allowed): string {if(!isset($p[$k])||!is_string($p[$k])||!in_array($p[$k],$allowed,true)) fail(422,'Invalid '.$k.'.');return $p[$k];}
function strField(array $p,string $k,int $min,int $max): string {if(!isset($p[$k])||!is_string($p[$k])||strlen($p[$k])<$min||strlen($p[$k])>$max) fail(422,'Invalid '.$k.'.');return $p[$k];}
function lockUser(PDO $db,int $uid): array { $u=one($db,'SELECT * FROM sw_users WHERE id=? FOR UPDATE',[$uid]);if(!$u)fail(401,'Account unavailable.');return $u;}
function jsonArray(string $s): array {return json_decode($s,true,512,JSON_THROW_ON_ERROR);}
function enc(array $a): string {return json_encode($a,JSON_THROW_ON_ERROR);}
