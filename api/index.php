<?php
declare(strict_types=1);
require_once __DIR__.'/bootstrap.php';

function histories(PDO $db,int $uid): array {
    $rows=q($db,'SELECT performance FROM sw_skill WHERE user_id=? ORDER BY run_id DESC LIMIT 3',[$uid])->fetchAll();
    return array_reverse(array_map(static function($r){return (float)$r['performance'];},$rows));
}
function runView(PDO $db,int $uid,?int $id=null,bool $lock=false): ?array {
    $sql='SELECT r.*,p.board_size,p.difficulty,p.theme,p.initial_board,p.shuffle_steps FROM sw_runs r JOIN sw_puzzles p ON p.id=r.puzzle_id WHERE r.user_id=?';
    $params=[$uid];
    if($id!==null){$sql.=' AND r.id=?';$params[]=$id;}else{$sql.=" AND r.status='active' ORDER BY r.id DESC LIMIT 1";}
    if($lock)$sql.=' FOR UPDATE';
    $r=one($db,$sql,$params);if(!$r)return null;
    foreach(['id','board_size','difficulty','moves','hints','previews','revision','assisted','shuffle_steps','elapsed'] as $k)$r[$k]=(int)$r[$k];
    $r['board']=jsonArray($r['board']);
    $r['elapsed']=$r['status']==='active'?max(0,time()-strtotime($r['started_at'])):$r['elapsed'];
    $r['hint_limit']=limitFor($r['difficulty'],'hint');$r['preview_limit']=limitFor($r['difficulty'],'preview');
    unset($r['action_path'],$r['initial_board'],$r['user_id']);
    return $r;
}
function putPuzzle(PDO $db,int $n,int $d,string $theme): int {
    $g=generate($n,$d);
    q($db,'INSERT INTO sw_puzzles(board_size,difficulty,theme,initial_board,solution_path,shuffle_steps) VALUES(?,?,?,?,?,?)',[$n,$d,$theme,enc($g['board']),enc($g['path']),$g['steps']]);
    return (int)$db->lastInsertId();
}
function beginRun(PDO $db,int $uid,int $pid,?int $stage): array {
    q($db,"UPDATE sw_runs SET status='abandoned',finished_at=NOW(),elapsed=TIMESTAMPDIFF(SECOND,started_at,NOW()) WHERE user_id=? AND status='active'",[$uid]);
    $p=one($db,'SELECT initial_board FROM sw_puzzles WHERE id=?',[$pid]);
    q($db,"INSERT INTO sw_runs(user_id,puzzle_id,board,action_path,story_stage,started_at) VALUES(?,?,?,'[]',?,NOW())",[$uid,$pid,$p['initial_board'],$stage]);
    return runView($db,$uid,(int)$db->lastInsertId());
}
function summary(PDO $db,int $uid): array {
    $u=one($db,'SELECT id,username,magic,xp,theme,palette,story_stage,story_branch FROM sw_users WHERE id=?',[$uid]);
    if(!$u)fail(401,'Account unavailable.');
    $rows=q($db,'SELECT r.id,r.status,r.moves,r.elapsed,p.board_size,p.difficulty,p.theme,r.assisted,s.performance,s.predicted,s.next_difficulty FROM sw_runs r JOIN sw_puzzles p ON p.id=r.puzzle_id LEFT JOIN sw_skill s ON s.run_id=r.id WHERE r.user_id=? ORDER BY r.id DESC LIMIT 50',[$uid])->fetchAll();
    $stats=one($db,"SELECT COUNT(*) completed,COALESCE(AVG(moves),0) avg_moves,COALESCE(AVG(elapsed),0) avg_seconds FROM sw_runs WHERE user_id=? AND status='completed'",[$uid]);
    $eval=one($db,'SELECT COUNT(*) samples,AVG(ABS(performance-predicted)) model_mae,AVG(ABS(performance-1.0)) baseline_mae FROM sw_skill WHERE user_id=?',[$uid]);
    $gifts=q($db,'SELECT gift,shared,earned_at FROM sw_gifts WHERE user_id=? ORDER BY earned_at,gift',[$uid])->fetchAll();
    return ['user'=>$u,'stats'=>$stats,'prediction'=>prediction(histories($db,$uid)),'evaluation'=>$eval,'history'=>$rows,'gifts'=>$gifts,'run'=>runView($db,$uid)];
}
function friendAccepted(PDO $db,int $a,int $b): bool {
    return (bool)one($db,"SELECT sender FROM sw_friends WHERE status='accepted' AND ((sender=? AND receiver=?) OR (sender=? AND receiver=?))",[$a,$b,$b,$a]);
}
function finishRun(PDO $db,array $u,array $r,int $moves,int $elapsed,int $rev): array {
    $uid=(int)$u['id'];$id=$r['id'];$prior=histories($db,$uid);$pre=prediction($prior);
    $perf=performance($moves,$elapsed,$r['shuffle_steps']);$next=prediction(array_merge($prior,[$perf]));
    q($db,'INSERT INTO sw_skill(run_id,user_id,performance,predicted,next_difficulty) VALUES(?,?,?,?,?)',[$id,$uid,$perf,$pre['estimate'],$next['difficulty']]);
    q($db,'UPDATE sw_users SET magic=magic+4,xp=xp+100 WHERE id=?',[$uid]);
    q($db,"INSERT INTO sw_magic_events(user_id,run_id,revision,delta,reason) VALUES(?,?,?,4,'completion')",[$uid,$id,$rev]);
    $gifts=['First delivery'];
    if(!$r['assisted'])$gifts[]='Unassisted delivery';
    if($r['difficulty']===3)$gifts[]='Master artisan';
    foreach($gifts as $g)q($db,'INSERT INTO sw_gifts(user_id,gift,run_id) VALUES(?,?,?) ON DUPLICATE KEY UPDATE gift=gift',[$uid,$g,$id]);
    $stage=(int)$u['story_stage'];
    if($r['story_stage']!==null && (int)$r['story_stage']===$stage && in_array($stage,[0,2,4],true)){
        q($db,'UPDATE sw_users SET story_stage=story_stage+1 WHERE id=?',[$uid]);
    }
    return $next;
}
function collabView(PDO $db,int $uid,int $id,bool $lock=false): array {
    $c=one($db,'SELECT c.*,p.board_size,p.theme FROM sw_collabs c JOIN sw_puzzles p ON p.id=c.puzzle_id WHERE c.id=? AND (c.owner_id=? OR c.partner_id=?)'.($lock?' FOR UPDATE':''),[$id,$uid,$uid]);
    if(!$c)fail(404,'Challenge not found.');
    foreach(['id','owner_id','partner_id','moves','revision','board_size'] as $k)$c[$k]=(int)$c[$k];
    $c['board']=jsonArray($c['board']);return $c;
}
$db=null;
try {
    $method=$_SERVER['REQUEST_METHOD'];
    $action=$_GET['action']??'session';
    if(!is_string($action))fail(400,'Invalid action.');
    // Session bootstrap is available even when MySQL is down.
    if($method==='GET'&&$action==='session')respond(['ok'=>true,'csrf'=>$_SESSION['csrf'],'signedIn'=>isset($_SESSION['uid'])]);
    $readActions=['profile','leaderboard','social','collab'];
    $writeActions=['register','login','logout','preferences','start','reset','abandon','move','assist','story_choice','share_gift','friend_request','friend_accept','invite','collab_accept','collab_move'];
    if(!in_array($action,array_merge($readActions,$writeActions),true))fail(404,'Unknown action.');
    if(($method==='GET'&&!in_array($action,$readActions,true))||($method==='POST'&&!in_array($action,$writeActions,true))||!in_array($method,['GET','POST'],true))fail(405,'Method not allowed.');
    $p=[];
    if($method==='POST'){
        if(!hash_equals($_SESSION['csrf'],(string)($_SERVER['HTTP_X_CSRF_TOKEN']??'')))fail(403,'Invalid request token.');
        if(stripos($_SERVER['CONTENT_TYPE']??'','application/json')!==0)fail(415,'Send JSON.');
        $raw=file_get_contents('php://input',false,null,0,16385);
        if(strlen($raw)>16384)fail(413,'Request too large.');
        $decoded=json_decode($raw); if(json_last_error()!==JSON_ERROR_NONE||!is_object($decoded))fail(400,'Malformed JSON object.');
        $p=json_decode($raw,true);
        if($action==='logout'){$_SESSION=[];session_regenerate_id(true);$_SESSION['csrf']=bin2hex(random_bytes(32));respond(['ok'=>true,'csrf'=>$_SESSION['csrf']]);}
    }
    // Authenticate protected operations before opening a database connection.
    $uid=in_array($action,['register','login','leaderboard'],true)?0:userId();
    if(in_array($action,['register','login'],true)){
        $name=strField($p,'username',3,32);$pass=strField($p,'password',8,72);
        if(!preg_match('/^[a-zA-Z0-9_]+$/D',$name))fail(422,'Username: letters, digits and underscore only.');
    }
    $db=db();
    if($action==='register'){
        try{q($db,'INSERT INTO sw_users(username,password_hash) VALUES(?,?)',[$name,password_hash($pass,PASSWORD_DEFAULT)]);}
        catch(PDOException $e){if($e->getCode()==='23000')fail(409,'Username unavailable.');throw $e;}
        $uid=(int)$db->lastInsertId();
    } elseif($action==='login'){
        $u=one($db,'SELECT id,password_hash FROM sw_users WHERE username=?',[$name]);
        if(!$u||!password_verify($pass,$u['password_hash']))fail(401,'Invalid username or password.');
        $uid=(int)$u['id'];
    }
    if(in_array($action,['login','register'],true)){
        session_regenerate_id(true);$_SESSION['uid']=$uid;$_SESSION['csrf']=bin2hex(random_bytes(32));
        respond(['ok'=>true,'csrf'=>$_SESSION['csrf'],'profile'=>summary($db,$uid)]);
    }
    if($action==='profile')respond(['ok'=>true,'profile'=>summary($db,$uid)]);
    if($action==='leaderboard'){
        $n=filter_var($_GET['size']??4,FILTER_VALIDATE_INT);$d=filter_var($_GET['difficulty']??2,FILTER_VALIDATE_INT);$a=filter_var($_GET['assisted']??0,FILTER_VALIDATE_INT);
        if(!in_array($n,SIZES,true)||!in_array($d,[1,2,3],true)||!in_array($a,[0,1],true))fail(422,'Invalid leaderboard filter.');
        $r=q($db,"SELECT u.username,r.id,r.moves,r.elapsed,r.finished_at FROM sw_runs r JOIN sw_users u ON u.id=r.user_id JOIN sw_puzzles p ON p.id=r.puzzle_id WHERE r.status='completed' AND p.board_size=? AND p.difficulty=? AND r.assisted=? ORDER BY r.elapsed,r.moves,r.id LIMIT 20",[$n,$d,$a])->fetchAll();
        respond(['ok'=>true,'scores'=>$r]);
    }
    if($action==='social'){
        $friends=q($db,'SELECT f.sender,f.receiver,f.status,u.username, u.id FROM sw_friends f JOIN sw_users u ON u.id=IF(f.sender=?,f.receiver,f.sender) WHERE f.sender=? OR f.receiver=? ORDER BY u.username',[$uid,$uid,$uid])->fetchAll();
        $gifts=q($db,"SELECT u.username,g.gift,g.earned_at FROM sw_gifts g JOIN sw_users u ON u.id=g.user_id WHERE g.shared=1 AND EXISTS(SELECT 1 FROM sw_friends f WHERE f.status='accepted' AND ((f.sender=? AND f.receiver=g.user_id) OR (f.receiver=? AND f.sender=g.user_id))) ORDER BY g.earned_at DESC",[$uid,$uid])->fetchAll();
        $collabs=q($db,'SELECT c.id,c.owner_id,c.partner_id,c.status,a.username owner,b.username partner FROM sw_collabs c JOIN sw_users a ON a.id=c.owner_id JOIN sw_users b ON b.id=c.partner_id WHERE c.owner_id=? OR c.partner_id=? ORDER BY c.id DESC LIMIT 30',[$uid,$uid])->fetchAll();
        respond(['ok'=>true,'friends'=>$friends,'gifts'=>$gifts,'collabs'=>$collabs]);
    }
    if($action==='collab'){
        $id=filter_var($_GET['id']??0,FILTER_VALIDATE_INT);if(!$id||$id<1)fail(422,'Invalid challenge.');
        respond(['ok'=>true,'collab'=>collabView($db,$uid,$id)]);
    }
    $db->beginTransaction();$u=lockUser($db,$uid);$result=[];
    switch($action){
      case 'preferences':
        $theme=enumField($p,'theme',array_merge(['auto'],THEMES));$palette=enumField($p,'palette',['night','day']);
        q($db,'UPDATE sw_users SET theme=?,palette=? WHERE id=?',[$theme,$palette,$uid]);break;
      case 'start':
        $n=intField($p,'size',3,10);if(!in_array($n,SIZES,true))fail(422,'Unsupported board size.');
        $mode=enumField($p,'mode',['auto','santa','reindeer','elf']);
        $kind=enumField($p,'kind',['solo','story']);
        $d=prediction(histories($db,$uid))['difficulty'];
        $theme=themeFor($mode==='auto'?$u['theme']:$mode,$d);$stage=null;
        if($kind==='story'){
            $stage=(int)$u['story_stage'];if(!in_array($stage,[0,2,4],true))fail(409,'Choose the next available story route first.');
            $branch=$u['story_branch'];
            if($stage===0){$n=3;$theme='santa';}
            elseif($stage===2){$n=strpos($branch,'forest')===0?3:4;$theme=$n===3?'reindeer':'elf';}
            else {$n=substr($branch,-4)==='sled'?4:6;$theme=$n===4?'reindeer':'santa';}
        }
        $pid=putPuzzle($db,$n,$d,$theme);$result['run']=beginRun($db,$uid,$pid,$stage);break;
      case 'reset':
      case 'abandon':
      case 'move':
      case 'assist':
        $id=intField($p,'id',1,PHP_INT_MAX);$rev=intField($p,'revision',0,1000000);
        $r=runView($db,$uid,$id,true);if(!$r)fail(404,'Run not found.');
        if($r['status']!=='active'||$r['revision']!==$rev)fail(409,'Run changed or already closed. Refresh to recover.');
        $newRev=$rev+1;
        if($action==='abandon'){
            q($db,"UPDATE sw_runs SET status='abandoned',revision=?,finished_at=NOW(),elapsed=? WHERE id=?",[$newRev,$r['elapsed'],$id]);$result['run']=null;break;
        }
        if($action==='reset'){$result['run']=beginRun($db,$uid,(int)$r['puzzle_id'],$r['story_stage']===null?null:(int)$r['story_stage']);break;}
        if($action==='assist'){
            $kind=enumField($p,'kind',['hint','preview']);$cost=$kind==='hint'?2:3;
            $used=$kind==='hint'?$r['hints']:$r['previews'];
            if($used>=limitFor($r['difficulty'],$kind)||(int)$u['magic']<$cost)fail(409,'Not enough magic or allowance.');
            q($db,'UPDATE sw_users SET magic=magic-? WHERE id=?',[$cost,$uid]);
            q($db,'INSERT INTO sw_magic_events(user_id,run_id,revision,delta,reason) VALUES(?,?,?,?,?)',[$uid,$id,$newRev,-$cost,$kind]);
            $column=$kind==='hint'?'hints':'previews'; // fixed allowlist, never request SQL
            q($db,"UPDATE sw_runs SET $column=$column+1,assisted=1,revision=? WHERE id=?",[$newRev,$id]);
            if($kind==='hint')$result['hint']=hintIndex($r['board'],$r['board_size']);
            $result['run']=runView($db,$uid,$id);break;
        }
        $i=intField($p,'index',0,$r['board_size']*$r['board_size']-1);$b=slide($r['board'],$r['board_size'],$i);
        if($b===null)fail(422,'Tile is not in the blank row or column.');
        if(!validBoard($b,$r['board_size']))fail(500,'Board invariant failed.');
        $raw=one($db,'SELECT action_path FROM sw_runs WHERE id=?',[$id]);$path=jsonArray($raw['action_path']);$path[]=$i;
        $moves=$r['moves']+1;$win=$b===solved($r['board_size']);
        if($win){
            q($db,"UPDATE sw_runs SET board=?,action_path=?,moves=?,revision=?,status='completed',finished_at=NOW(),elapsed=? WHERE id=?",[enc($b),enc($path),$moves,$newRev,$r['elapsed'],$id]);
            $result['next']=finishRun($db,$u,$r,$moves,$r['elapsed'],$newRev);
        }else q($db,'UPDATE sw_runs SET board=?,action_path=?,moves=?,revision=? WHERE id=?',[enc($b),enc($path),$moves,$newRev,$id]);
        $result['run']=runView($db,$uid,$id);break;
      case 'story_choice':
        $stage=(int)$u['story_stage'];
        if($stage===1){$choice=enumField($p,'choice',['forest','toyshop']);$branch=$choice;}
        elseif($stage===3){$choice=enumField($p,'choice',['sled','lantern']);$branch=$u['story_branch'].'/'.$choice;}
        else fail(409,'Story choice is not unlocked.');
        q($db,'UPDATE sw_users SET story_branch=?,story_stage=story_stage+1 WHERE id=?',[$branch,$uid]);break;
      case 'share_gift':
        $gift=strField($p,'gift',1,40);$shared=intField($p,'shared',0,1);
        if(!one($db,'SELECT gift FROM sw_gifts WHERE user_id=? AND gift=?',[$uid,$gift]))fail(404,'Gift not earned.');
        q($db,'UPDATE sw_gifts SET shared=? WHERE user_id=? AND gift=?',[$shared,$uid,$gift]);break;
      case 'friend_request':
        $name=strField($p,'username',3,32);$f=one($db,'SELECT id FROM sw_users WHERE username=?',[$name]);
        if(!$f||(int)$f['id']===$uid)fail(422,'Choose another existing account.');
        $fid=(int)$f['id'];
        // Lock the other account for mutual invitation consistency. Opposite concurrent
        // requests may deadlock; rollback and refresh is safe, no partial invitation.
        q($db,'SELECT id FROM sw_users WHERE id=? FOR UPDATE',[$fid]);
        if(one($db,'SELECT sender FROM sw_friends WHERE (sender=? AND receiver=?) OR (sender=? AND receiver=?)',[$uid,$fid,$fid,$uid]))fail(409,'Friendship already exists.');
        q($db,'INSERT INTO sw_friends(sender,receiver) VALUES(?,?)',[$uid,$fid]);break;
      case 'friend_accept':
        $sender=intField($p,'sender',1,PHP_INT_MAX);
        if(q($db,"UPDATE sw_friends SET status='accepted' WHERE sender=? AND receiver=? AND status='pending'",[$sender,$uid])->rowCount()!==1)fail(409,'No pending invitation.');
        break;
      case 'invite':
        $fid=intField($p,'friend',1,PHP_INT_MAX);if(!friendAccepted($db,$uid,$fid))fail(403,'Accepted friendship required.');
        $pid=putPuzzle($db,3,1,'santa');$pr=one($db,'SELECT initial_board FROM sw_puzzles WHERE id=?',[$pid]);
        q($db,'INSERT INTO sw_collabs(owner_id,partner_id,puzzle_id,board) VALUES(?,?,?,?)',[$uid,$fid,$pid,$pr['initial_board']]);
        $result['collab']=collabView($db,$uid,(int)$db->lastInsertId());break;
      case 'collab_accept':
      case 'collab_move':
        $id=intField($p,'id',1,PHP_INT_MAX);$c=collabView($db,$uid,$id,true);
        if($action==='collab_accept'){
            if($c['partner_id']!==$uid||$c['status']!=='invited')fail(409,'Only the invited partner can accept.');
            q($db,"UPDATE sw_collabs SET status='active',revision=revision+1 WHERE id=?",[$id]);
        }else{
            $rev=intField($p,'revision',0,1000000);
            if($c['status']!=='active'||$c['revision']!==$rev)fail(409,'Stale or closed challenge. Refresh the board.');
            $i=intField($p,'index',0,$c['board_size']*$c['board_size']-1);$b=slide($c['board'],$c['board_size'],$i);
            if($b===null)fail(422,'Illegal collaborative move.');
            $status=$b===solved($c['board_size'])?'completed':'active';
            q($db,'UPDATE sw_collabs SET board=?,moves=moves+1,revision=revision+1,status=? WHERE id=?',[enc($b),$status,$id]);
            q($db,'INSERT INTO sw_collab_moves(collab_id,revision,user_id,tile_index) VALUES(?,?,?,?)',[$id,$rev+1,$uid,$i]);
        }
        $result['collab']=collabView($db,$uid,$id);break;
      default: fail(404,'Unknown action.');
    }
    $db->commit();
    // Profile is read after commit: if network/read fails, refresh rather than retry a write.
    $result['profile']=summary($db,$uid);
    respond(['ok'=>true]+$result);
} catch(ApiError $e){
    if($db&&$db->inTransaction())$db->rollBack();respond(['ok'=>false,'error'=>$e->getMessage()],$e->status);
} catch(PDOException $e){
    if($db&&$db->inTransaction())$db->rollBack();error_log('Santa Workshop DB operation failed: '.$e->getCode());
    respond(['ok'=>false,'error'=>'Database operation failed. Refresh before retrying; no save is confirmed.'],503);
} catch(Throwable $e){
    if($db&&$db->inTransaction())$db->rollBack();error_log('Santa Workshop unexpected API failure: '.get_class($e));
    respond(['ok'=>false,'error'=>'Unexpected server error.'],500);
}
