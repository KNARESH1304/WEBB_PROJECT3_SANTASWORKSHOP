<?php
declare(strict_types=1);
const SIZES = [3,4,6,8,10];
const THEMES = ['santa','reindeer','elf'];
function solved(int $n): array { return array_merge(range(1,$n*$n-1),[0]); }
function validBoard(array $b,int $n): bool {
    if(count($b)!==$n*$n) return false;
    $c=$b; sort($c,SORT_NUMERIC); return $c===range(0,$n*$n-1);
}
function options(array $b,int $n): array {
    $z=array_search(0,$b,true); $out=[];
    foreach($b as $i=>$v) if($v!==0 && (intdiv($i,$n)===intdiv($z,$n)||$i%$n===$z%$n)) $out[]=$i;
    return $out;
}
// A chain slide is a sequence of adjacent swaps; one user action.
function slide(array $b,int $n,int $i): ?array {
    if(!in_array($i,options($b,$n),true)) return null;
    $z=array_search(0,$b,true);
    $step=intdiv($i,$n)===intdiv($z,$n)?($i>$z?1:-1):($i>$z?$n:-$n);
    while($z!==$i){ $next=$z+$step; $b[$z]=$b[$next]; $b[$next]=0; $z=$next; }
    return $b;
}
function manhattan(array $b,int $n): int {
    $sum=0; foreach($b as $i=>$v) if($v) $sum+=abs(intdiv($i,$n)-intdiv($v-1,$n))+abs($i%$n-($v-1)%$n);
    return $sum;
}
function generate(int $n,int $d): array {
    $b=solved($n); $path=[]; $prev=-1; $steps=($d===1?3:($d===2?6:10)) + max(0,$n-4);
    for($k=0;$k<$steps;$k++){
        $z=array_search(0,$b,true);
        $choices=array_values(array_diff(options($b,$n),[$prev]));
        $i=$choices[random_int(0,count($choices)-1)];
        $b=slide($b,$n,$i); $path[]=$z; $prev=$z;
    }
    if($b===solved($n)){ $z=array_search(0,$b,true); $b=slide($b,$n,options($b,$n)[0]); $path[]=$z; }
    return ['board'=>$b,'path'=>array_reverse($path),'steps'=>count($path)];
}
function limitFor(int $d,string $kind): int {return $kind==='hint'?[3,2,1][$d-1]:[2,1,1][$d-1];}
function performance(int $moves,int $elapsed,int $steps): float {
    return round(min(10,0.65*$moves/max(1,$steps)+0.35*$elapsed/max(1,$steps*12)),4);
}
function prediction(array $history): array {
    $h=array_slice($history,-3);
    $p=count($h)?array_sum($h)/count($h):1.0;
    return ['estimate'=>round($p,4),'difficulty'=>$p<=0.85?3:($p<=1.45?2:1),'sample'=>count($h)];
}
function hintIndex(array $b,int $n): int {
    $best=-1;$score=PHP_INT_MAX;
    foreach(options($b,$n) as $i){$s=manhattan(slide($b,$n,$i),$n); if($s<$score){$score=$s;$best=$i;}}
    return $best;
}
function themeFor(string $pref,int $difficulty): string {
    return $pref==='auto'?['santa','reindeer','elf'][$difficulty-1]:$pref;
}
