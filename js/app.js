'use strict';
const R=window.PuzzleRules,$=id=>document.getElementById(id);
const names=['','Easy','Normal','Hard'];
const picture=t=>'assets/images/'+(['santa','reindeer','elf'].includes(t)?t:'santa')+'.webp';
let csrf='',profile=null,run=null,runTime=performance.now(),busy=false,practice=false,practiceInitial=null,localMagic=6,localXP=0;
let localHistory=[],localSkill=[],hintTimer=null,previewTimer=null,collab=null,collabBusy=false,collabPoll=null,music=false;
const notice=(s)=>{$('notice').textContent=s;};
const text=(id,value)=>{$(id).textContent=value;};
const selectedMode=()=>document.querySelector('input[name=mode]:checked').value;
class ApiError extends Error{constructor(message,status){super(message);this.status=status;}}
async function api(action,p=null,query={}){
 const u=new URL('api/index.php',location.href);u.searchParams.set('action',action);Object.entries(query).forEach(([k,v])=>u.searchParams.set(k,v));
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),7000);
 try{
  const res=await fetch(u,{method:p===null?'GET':'POST',credentials:'same-origin',headers:p===null?{}:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:p===null?undefined:JSON.stringify(p),signal:ctrl.signal});
  let data;try{data=await res.json();}catch(e){throw new ApiError('PHP API unavailable or returned non-JSON.',503);}
  if(!res.ok||!data.ok)throw new ApiError(data.error||'Request failed.',res.status);
  if(data.csrf)csrf=data.csrf;return data;
 }catch(e){if(e instanceof ApiError)throw e;throw new ApiError(e.name==='AbortError'?'Request timed out; refresh before retrying.':'Network unavailable; refresh before retrying.',503);}
 finally{clearTimeout(timeout);}
}
function showFailure(e){notice(e.message);if(e.status===503){text('connection','Codd unavailable — saved state not confirmed. Visit-only practice is available.');}}
async function locked(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){showFailure(e);if(e.status===409&&!practice&&profile){try{const d=await api('profile');applyProfile(d.profile,true);}catch(_){}}}finally{busy=false;controls();}}
function setRun(r){clearAssist();run=r;runTime=performance.now();render();}
function clearAssist(){clearTimeout(hintTimer);clearTimeout(previewTimer);$('previewOverlay').hidden=true;document.querySelectorAll('.hinted').forEach(x=>x.classList.remove('hinted'));}
function elapsed(){return run?Number(run.elapsed)+(run.status==='active'?Math.max(0,Math.floor((performance.now()-runTime)/1000)):0):0;}
function clock(){const t=elapsed();text('timer',String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'));if(music){const a=$('background');const intensity=run&&run.status==='active'?Math.min(1,(t+run.moves*2)/90):0;a.volume=.16+.30*intensity;a.playbackRate=1+.10*intensity;}}
function sound(id){if(music){const a=$(id);a.currentTime=0;a.volume=.35;a.play().catch(()=>{});}}
$('music').addEventListener('click',async()=>{const bg=$('background');if(music){music=false;['background','click','shuffle','win'].forEach(id=>{$(id).pause();$(id).currentTime=0;});}else{try{bg.volume=.18;await bg.play();music=true;}catch(e){notice('Audio could not start. Check browser audio permissions.');}}$('music').setAttribute('aria-pressed',String(music));text('music',music?'♫ Stop music':'♫ Start music');});
function fillBoard(el,b,n,theme,active,onMove){
 const key=n+':'+theme;const old=el.dataset.key;
 el.style.setProperty('--n',n);el.dataset.size=String(n);
 if(old!==key||el.children.length!==n*n-1){
  el.replaceChildren();el.dataset.key=key;
  for(let tile=1;tile<n*n;tile++){
   const btn=document.createElement('button');btn.type='button';btn.className='tile';btn.dataset.tile=tile;
   btn.style.backgroundImage='url('+picture(theme)+')';
   btn.style.backgroundPosition=((tile-1)%n*100/(n-1))+'% '+(Math.floor((tile-1)/n)*100/(n-1))+'%';
   const num=document.createElement('span');num.textContent=tile;btn.append(num);
   btn.addEventListener('click',()=>onMove(Number(btn.dataset.index)));
   el.append(btn);
  }
 }
 const legal=active?R.options(b,n):[];
 for(const btn of el.children){
  const i=b.indexOf(Number(btn.dataset.tile));btn.dataset.index=i;btn.style.setProperty('--x',i%n);btn.style.setProperty('--y',Math.floor(i/n));btn.setAttribute('aria-disabled',String(!legal.includes(i)));
  btn.setAttribute('aria-label','Tile '+btn.dataset.tile+', row '+(Math.floor(i/n)+1)+', column '+(i%n+1)+(legal.includes(i)?', movable':''));
 }
}
function render(){
 const n=run?Number(run.board_size):Number($('size').value);
 const d=run?Number(run.difficulty):getPrediction().difficulty;
 const theme=run?run.theme:(selectedMode()==='auto'?['santa','reindeer','elf'][d-1]:selectedMode());
 fillBoard($('board'),run?run.board:R.solved(n),n,theme,run?.status==='active',move);
 text('moves',run?.moves??0);text('difficulty',names[d]);text('runTag',run?(practice?'Practice · ': 'Saved run #'+run.id+' · ')+run.status:'Ready');
 text('hintCount',run?Math.max(0,R.limit(d,'hint')-run.hints):'–');
 text('previewCount',run?Math.max(0,R.limit(d,'preview')-run.previews):'–');
 clock();controls();renderPrediction();
}
function controls(){
 const active=run?.status==='active';
 $('start').disabled=busy||!profile;$('practice').disabled=busy;$('reset').disabled=busy||!active;$('abandon').disabled=busy||!active;
 $('hint').disabled=busy||!active||run.hints>=R.limit(Number(run.difficulty),'hint')||magic()<2;
 $('preview').disabled=busy||!active||run.previews>=R.limit(Number(run.difficulty),'preview')||magic()<3;
 $('savePrefs').disabled=busy||!profile;$('storyPlay').disabled=busy||!profile||![0,2,4].includes(Number(profile.user.story_stage));
}
function magic(){return practice?localMagic:Number(profile?.user.magic??0);}
function getPrediction(){return practice?R.prediction(localSkill):profile?.prediction||R.prediction([]);}
function renderPrediction(){const p=getPrediction();text('nextDifficulty',names[p.difficulty]);text('predictionText',(practice?'Visit-only: ':'')+'Estimate '+Number(p.estimate).toFixed(2)+' • '+p.sample+' completed run(s) in window.');$('meterFill').style.width=(p.difficulty/3*100)+'%';text('magic',practice?localMagic:profile?.user.magic??'–');text('xp',practice?localXP:profile?.user.xp??'–');}
function el(tag,content){const node=document.createElement(tag);if(content!==undefined)node.textContent=content;return node;}
function button(label,handler){const b=el('button',label);b.type='button';b.className='quiet';b.addEventListener('click',handler);return b;}
function emptyList(id,msg){$(id).replaceChildren();const l=el('li',msg);l.className='empty';$(id).append(l);}
function row(parent,values){const tr=el('tr');for(const v of values)tr.append(el('td',v));parent.append(tr);}
function historyRow(h){return [h.id,h.status,h.board_size+'×'+h.board_size,names[Number(h.difficulty)],h.moves,h.elapsed,Number(h.assisted)?'Yes':'No',h.performance===null||h.performance===undefined?'–':Number(h.performance).toFixed(3)];}
function renderHistory(){
 const hist=practice?localHistory.slice().reverse():profile?.history||[];
 const done=localHistory.filter(h=>h.status==='completed');
 const stats=practice?{completed:done.length,avg_moves:done.length?done.reduce((s,h)=>s+h.moves,0)/done.length:0,avg_seconds:done.length?done.reduce((s,h)=>s+h.elapsed,0)/done.length:0}:profile?.stats;
 text('profileTag',practice?'Visit-only practice':profile?'Codd MySQL records':'Not signed in');
 text('completed',stats?.completed??0);text('avgMoves',Number(stats?.completed)?Number(stats.avg_moves).toFixed(1):'–');text('avgTime',Number(stats?.completed)?Number(stats.avg_seconds).toFixed(1):'–');
 const evaluation=profile?.evaluation;const scored=practice?done.filter(h=>h.predicted!==undefined):[];
 const mae=practice?(scored.length?scored.reduce((a,h)=>a+Math.abs(h.performance-h.predicted),0)/scored.length:null):evaluation?.model_mae;
 const baseline=practice?(scored.length?scored.reduce((a,h)=>a+Math.abs(h.performance-1),0)/scored.length:null):evaluation?.baseline_mae;
 text('modelError',mae==null?'–':Number(mae).toFixed(3));text('baseline','Baseline: '+(baseline==null?'–':Number(baseline).toFixed(3))+' • n='+ (practice?scored.length:evaluation?.samples??0));
 $('history').replaceChildren();if(!hist.length)row($('history'),['No runs','–','–','–','–','–','–','–']);else hist.forEach(h=>row($('history'),historyRow(h)));
}
function renderGifts(){
 const gifts=profile?.gifts||[];if(!gifts.length){emptyList('gifts','No saved gifts yet.');return;}
 $('gifts').replaceChildren();for(const g of gifts){const li=el('li');li.append(el('span','✦ '+g.gift),button(Number(g.shared)?'Unshare':'Share',()=>locked(async()=>{const d=await api('share_gift',{gift:g.gift,shared:Number(g.shared)?0:1});applyProfile(d.profile);notice('Gift sharing preference saved.');})));$('gifts').append(li);}
}
function renderStory(){
 $('storyChoices').replaceChildren();const stage=Number(profile?.user.story_stage??-1),branch=profile?.user.story_branch||'';
 const messages={0:'The workshop is quiet. Finish the first 3×3 delivery to open the forest and toyshop routes.',1:'Two paths open: help the reindeer in the forest or sort enchanted toys in the shop.',2:'Route selected: '+branch+'. Finish its picture puzzle to choose the final delivery.',3:'Choose a sled rescue (4×4) or lantern trail (6×6). Your selection changes the final puzzle.',4:'Your route: '+branch+'. Complete the final delivery.',5:'All deliveries complete! Your Christmas story is saved.'};
 text('storyText',messages[stage]||'Sign in to resume your workshop story.');
 const choices=stage===1?['forest','toyshop']:stage===3?['sled','lantern']:[];
 for(const c of choices)$('storyChoices').append(button(c[0].toUpperCase()+c.slice(1),()=>locked(async()=>{const d=await api('story_choice',{choice:c});applyProfile(d.profile);notice('Story choice saved: '+c); })));
}
function applyProfile(p,resume=false){
 profile=p;text('accountName',p?'Welcome, '+p.user.username:'Your workshop account');$('authForm').hidden=!!p;$('logout').hidden=!p;
 if(p){text('connection','Connected • Codd MySQL account');if(resume){practice=false;document.querySelector('input[name=mode][value='+p.user.theme+']').checked=true;setPalette(p.user.palette);setRun(p.run);}}
 else {text('connection','Not signed in. Practice is visit-only.');}
 renderPrediction();renderHistory();renderGifts();renderStory();controls();
}
async function reconnect(){
 const d=await api('session');if(d.signedIn){const p=await api('profile');applyProfile(p.profile,true);notice('Account and latest saved state loaded.');await loadSocial();}else{applyProfile(null);notice('Sign in to save results, or start visit-only practice.');}
 await loadScores();
}
$('authForm').addEventListener('submit',e=>{e.preventDefault();const action=e.submitter?.value||'login';const fields=new FormData(e.currentTarget);locked(async()=>{if(!csrf)await api('session');const d=await api(action,{username:fields.get('username'),password:fields.get('password')});$('authForm').reset();applyProfile(d.profile,true);notice('Signed in. Your workshop is ready.');await loadSocial();await loadScores();});});
$('refresh').onclick=()=>locked(reconnect);
$('logout').onclick=()=>locked(async()=>{await api('logout',{});closeCollab();practice=false;setRun(null);applyProfile(null);emptyList('friendList','Sign in to manage friends.');emptyList('friendGifts','Sign in to compare gifts.');emptyList('challenges','Sign in to open challenges.');notice('Signed out.');});
$('size').onchange=()=>{if(!run||run.status!=='active')render();else notice('Board size applies to the next delivery.');};
document.querySelectorAll('input[name=mode]').forEach(r=>r.onchange=()=>{if(!run||run.status!=='active')render();else notice('Picture selection applies to the next delivery.');});
// Remember the page palette in this browser so guests keep it across reloads; signed-in users still save it to MySQL.
function storedPalette(){try{const v=localStorage.getItem('sw-palette');return v==='day'||v==='night'?v:null;}catch(e){return null;}}
function setPalette(v){document.documentElement.dataset.palette=v;$('palette').value=v;try{localStorage.setItem('sw-palette',v);}catch(e){}}
$('palette').onchange=()=>setPalette($('palette').value);
if(storedPalette())setPalette(storedPalette());
$('savePrefs').onclick=()=>locked(async()=>{const d=await api('preferences',{theme:selectedMode(),palette:$('palette').value});applyProfile(d.profile);notice('Appearance saved to your account.');});
async function startSaved(kind='solo'){
 if(run?.status==='active'&&!confirm('Start a new delivery? The active run will be abandoned.'))return;
 const d=await api('start',{size:Number($('size').value),mode:selectedMode(),kind});
 practice=false;applyProfile(d.profile);setRun(d.run);sound('shuffle');notice('New saved delivery started. Run #'+d.run.id+'.');text('boardStatus','Slide highlighted picture tiles along the blank row or column.');
}
$('start').onclick=()=>locked(()=>startSaved());
$('storyPlay').onclick=()=>locked(()=>startSaved('story'));
function endLocal(status){
 if(!run||run.status!=='active')return;run.elapsed=elapsed();runTime=performance.now();run.status=status;
 if(status==='completed'){run.predicted=R.prediction(localSkill).estimate;run.performance=R.performance(run.moves,run.elapsed,run.shuffle_steps);localSkill.push(run.performance);localMagic+=4;localXP+=100;}
 localHistory.push({...run,board:run.board.slice()});renderHistory();
}
function practiceStart(reset=false){
 if(run?.status==='active'&&!practice&&!confirm('Switch to practice? Your saved run remains on Codd; reconnect to resume it.'))return;
 if(practice&&run?.status==='active')endLocal('abandoned');
 practice=true;const n=reset?practiceInitial.board_size:Number($('size').value),d=reset?practiceInitial.difficulty:R.prediction(localSkill).difficulty;
 const selected=selectedMode();const t=reset?practiceInitial.theme:selected==='auto'?['santa','reindeer','elf'][d-1]:selected;
 const g=reset?{board:practiceInitial.board.slice(),steps:practiceInitial.shuffle_steps}:R.generate(n,d);
 const r={id:'P'+(localHistory.length+1),board_size:n,difficulty:d,theme:t,board:g.board,moves:0,hints:0,previews:0,assisted:0,revision:0,elapsed:0,status:'active',shuffle_steps:g.steps};
 practiceInitial={...r,board:r.board.slice()};setRun(r);renderHistory();sound('shuffle');notice('Visit-only practice: nothing here is saved to MySQL.');text('boardStatus','Slide highlighted tiles. One chain slide counts as one move.');
}
$('practice').onclick=()=>{if(!busy)practiceStart();};
$('reset').onclick=()=>locked(async()=>{if(!run||run.status!=='active')return;if(practice){practiceStart(true);return;}const d=await api('reset',{id:run.id,revision:run.revision});applyProfile(d.profile);setRun(d.run);notice('Exact starting picture restored; old run marked abandoned.');});
$('abandon').onclick=()=>locked(async()=>{if(!run||run.status!=='active')return;if(practice){endLocal('abandoned');setRun(null);notice('Practice abandoned; prediction unchanged.');return;}const d=await api('abandon',{id:run.id,revision:run.revision});applyProfile(d.profile);setRun(null);notice('Run abandoned in MySQL. Skill history unchanged.');});
function alignScores(){if(!run)return;$('scoreSize').value=String(run.board_size);$('scoreDifficulty').value=String(run.difficulty);$('scoreAssisted').value=String(run.assisted?1:0);}
function celebrate(){const b=$('board');b.classList.remove('win');void b.offsetWidth;b.classList.add('win');setTimeout(()=>b.classList.remove('win'),2200);sound('win');text('boardStatus','Picture complete! Excellent delivery.');}
function move(i){if(busy||!run||run.status!=='active')return;locked(async()=>{
 if(!R.options(run.board,Number(run.board_size)).includes(i)){text('boardStatus','Illegal move. Board and move count unchanged.');return;}
 if(practice){run.board=R.slide(run.board,Number(run.board_size),i);run.moves++;run.revision++;sound('click');if(R.isSolved(run.board,Number(run.board_size))){endLocal('completed');celebrate();notice('Practice complete — visit-only result.');alignScores();loadScores();}else{text('boardStatus','Legal slide accepted.');}render();return;}
 const d=await api('move',{id:run.id,revision:run.revision,index:i});applyProfile(d.profile);setRun(d.run);sound('click');if(run.status==='completed'){celebrate();notice('Completed run #'+run.id+' saved to Codd MySQL. Next difficulty: '+names[d.next.difficulty]+'.');alignScores();await loadScores();}else text('boardStatus','Legal slide saved.');});}
function showAssist(kind,index){
 if(kind==='hint'){clearTimeout(hintTimer);document.querySelectorAll('.hinted').forEach(b=>b.classList.remove('hinted'));const tile=$('board').querySelector('[data-index="'+index+'"]');if(tile){tile.classList.add('hinted');hintTimer=setTimeout(()=>tile.classList.remove('hinted'),3000);}text('boardStatus','A greedy Manhattan suggestion is highlighted for 3 seconds; not guaranteed optimal.');}
 else{clearTimeout(previewTimer);$('previewImage').src=picture(run.theme);$('previewOverlay').hidden=false;previewTimer=setTimeout(()=>{$('previewOverlay').hidden=true;},3000);text('boardStatus','Solved picture preview for 3 seconds.');}
}
function assist(kind){locked(async()=>{
 if(!run||run.status!=='active')return;
 const cost=kind==='hint'?2:3,field=kind==='hint'?'hints':'previews';
 if(practice){if(localMagic<cost||run[field]>=R.limit(run.difficulty,kind)){notice('Magic or allowance exhausted.');return;}localMagic-=cost;run[field]++;run.assisted=1;run.revision++;render();showAssist(kind,kind==='hint'?R.hint(run.board,run.board_size):null);return;}
 const d=await api('assist',{id:run.id,revision:run.revision,kind});applyProfile(d.profile);setRun(d.run);showAssist(kind,d.hint);notice('Magic spent and allowance saved.');});}
$('hint').onclick=()=>assist('hint');$('preview').onclick=()=>assist('preview');
async function loadScores(){
 const size=Number($('scoreSize').value),difficulty=Number($('scoreDifficulty').value),assisted=Number($('scoreAssisted').value);
 $('scoresBody').replaceChildren();
 try{const d=await api('leaderboard',null,{size,difficulty,assisted});text('scoreStatus','Codd MySQL • '+size+'×'+size+' • '+names[difficulty]+' • '+(assisted?'assisted':'unassisted')+' • time, then moves, then run ID.');d.scores.forEach((s,i)=>row($('scoresBody'),[i+1,s.username,s.elapsed,s.moves,s.id]));if(!d.scores.length)row($('scoresBody'),['–','No saved scores','–','–','–']);}
  catch(e){text('scoreStatus','Server unavailable. Visit-only practice results below; not saved to MySQL. '+e.message);const scores=localHistory.filter(s=>s.status==='completed'&&s.board_size===size&&s.difficulty===difficulty&&s.assisted===assisted).sort((a,b)=>a.elapsed-b.elapsed||a.moves-b.moves||Number(a.id.slice(1))-Number(b.id.slice(1)));scores.forEach((s,i)=>row($('scoresBody'),[i+1,'Practice',s.elapsed,s.moves,s.id]));if(!scores.length)row($('scoresBody'),['–','No visit-only scores in this filter','–','–','–']);}
}
$('scoreRefresh').onclick=loadScores;['scoreSize','scoreDifficulty','scoreAssisted'].forEach(id=>$(id).onchange=loadScores);
async function socialAction(action,data){await locked(async()=>{const d=await api(action,data);applyProfile(d.profile);await loadSocial();if(d.collab)openCollab(d.collab);notice('Social action saved.');});}
async function loadSocial(){
 if(!profile){['friendList','friendGifts','challenges'].forEach(id=>emptyList(id,'Sign in to use shared features.'));return;}
 try{
  const s=await api('social');const uid=Number(profile.user.id);
  emptyList('friendList','No friends yet.');if(s.friends.length)$('friendList').replaceChildren();
  for(const f of s.friends){const li=el('li');li.append(el('span',f.username+' • '+f.status));if(f.status==='pending'&&Number(f.receiver)===uid)li.append(button('Accept',()=>socialAction('friend_accept',{sender:Number(f.sender)})));if(f.status==='accepted')li.append(button('Invite to puzzle',()=>socialAction('invite',{friend:Number(f.id)})));$('friendList').append(li);}
  emptyList('friendGifts','No shared gifts yet.');if(s.gifts.length)$('friendGifts').replaceChildren();for(const g of s.gifts)$('friendGifts').append(el('li',g.username+' — '+g.gift));
  emptyList('challenges','No challenges yet.');if(s.collabs.length)$('challenges').replaceChildren();
  for(const c of s.collabs){const li=el('li');li.append(el('span','#'+c.id+' • '+c.owner+' & '+c.partner+' • '+c.status));if(c.status==='invited'&&Number(c.partner_id)===uid)li.append(button('Accept challenge',()=>socialAction('collab_accept',{id:Number(c.id)})));li.append(button('Open board',async()=>{try{openCollab((await api('collab',null,{id:c.id})).collab);}catch(e){showFailure(e);}}));$('challenges').append(li);}
 }catch(e){showFailure(e);}
}
$('friendForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget);socialAction('friend_request',{username:f.get('friend')});};
$('socialRefresh').onclick=loadSocial;
function renderCollab(){if(!collab)return;fillBoard($('collabBoard'),collab.board,collab.board_size,collab.theme,collab.status==='active',collabMove);text('collabTitle','Shared puzzle #'+collab.id);text('collabStatus',collab.status+' • '+collab.moves+' moves • revision '+collab.revision);}
function startCollabPoll(){clearInterval(collabPoll);collabPoll=setInterval(refreshCollab,1800);}
function openCollab(c){closeCollab();collab=c;$('collabPanel').hidden=false;renderCollab();if(!document.hidden)startCollabPoll();}
function closeCollab(){clearInterval(collabPoll);collab=null;$('collabPanel').hidden=true;}
$('closeCollab').onclick=closeCollab;
// Pause shared-board polling while the tab is hidden; fetch the latest board as soon as it is visible again.
document.addEventListener('visibilitychange',()=>{if(!collab)return;if(document.hidden)clearInterval(collabPoll);else{refreshCollab();startCollabPoll();}});
async function refreshCollab(){if(!collab||collabBusy)return;const id=collab.id;try{const d=await api('collab',null,{id});if(collab?.id===id&&d.collab.revision>=collab.revision){collab=d.collab;renderCollab();}}catch(e){text('collabStatus',e.message);}}
async function collabMove(index){if(!collab||collabBusy||collab.status!=='active')return;collabBusy=true;try{const d=await api('collab_move',{id:collab.id,revision:collab.revision,index});collab=d.collab;renderCollab();if(collab.status==='completed')sound('win');}catch(e){text('collabStatus',e.message);notice(e.message);}finally{collabBusy=false;await refreshCollab();}}
setInterval(clock,250);
render();renderHistory();renderGifts();renderStory();loadSocial();locked(reconnect);
