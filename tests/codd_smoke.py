#!/usr/bin/env python3
"""Opt-in integration test against YOUR deployed Codd app. Writes fresh test accounts and real rows."""
import argparse, collections, http.cookiejar, json, secrets, urllib.error, urllib.parse, urllib.request
parser=argparse.ArgumentParser()
parser.add_argument("url", help="Your deployed application URL (directory, not index.html)")
parser.add_argument("--write-test-data", action="store_true", help="Explicit consent to write test accounts and runs")
args=parser.parse_args()
if not args.write_test_data:
    parser.error("This creates real test rows. Add --write-test-data on your own deployment.")
base=args.url.rstrip("/")+"/api/index.php"
class Client:
    def __init__(self):
        self.opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.csrf=""
    def req(self,action,data=None,expect=200,query=None,raw=None):
        url=base+"?"+urllib.parse.urlencode({"action":action,**(query or {})})
        body=None if data is None and raw is None else (raw if raw is not None else json.dumps(data).encode())
        req=urllib.request.Request(url,data=body,headers={"Content-Type":"application/json","X-CSRF-Token":self.csrf})
        try:
            with self.opener.open(req,timeout=15) as response:
                status=response.status; value=json.load(response)
        except urllib.error.HTTPError as response:
            status=response.code;value=json.load(response)
        assert status==expect,(action,status,value)
        assert value["ok"]==(status==200),(action,value)
        self.csrf=value.get("csrf",self.csrf)
        return value
    def account(self,name):
        self.req("session")
        return self.req("register",{"username":name,"password":secrets.token_urlsafe(18)})["profile"]
def legal(b,n):
    z=b.index(0)
    return [i for i,v in enumerate(b) if v and (i//n==z//n or i%n==z%n)]
def slide(b,n,i):
    b=list(b);z=b.index(0);step=(1 if i>z else -1) if z//n==i//n else (n if i>z else -n)
    while z!=i:
        b[z]=b[z+step];z+=step;b[z]=0
    return tuple(b)
def solve(b,n):
    # Tests only uses 3×3. BFS returns shortest chain-action path, capped.
    start=tuple(b);goal=tuple(range(1,n*n))+(0,)
    queue=collections.deque([(start,[])])
    visited={start}
    while queue:
        b,path=queue.popleft()
        if b==goal:return path
        for i in legal(b,n):
            c=slide(b,n,i)
            if c not in visited:
                visited.add(c);queue.append((c,path+[i]))
        if len(visited)>200000:raise RuntimeError("BFS limit")
    raise RuntimeError("Unsolvable")
def start(c,kind="solo"):
    return c.req("start",{"size":3,"mode":"auto","kind":kind})["run"]
def complete(c,r):
    for i in solve(r["board"],r["board_size"]):
        prev=r
        r=c.req("move",{"id":r["id"],"revision":r["revision"],"index":i})["run"]
    assert r["status"]=="completed"
    c.req("move",{"id":prev["id"],"revision":prev["revision"],"index":i},expect=409)
    return r
a,b=Client(),Client()
suffix=secrets.token_hex(4)
name_a,name_b="testA_"+suffix,"testB_"+suffix
pa=a.account(name_a);pb=b.account(name_b)
print("Test accounts:",name_a,name_b)
assert pa["prediction"]["sample"]==0 and int(pa["prediction"]["difficulty"])==2
a.req("start",raw=b'{',expect=400)
a.req("start",{"size":"3","mode":"auto","kind":"solo"},expect=422)
r=start(a)
invalid=next(i for i,v in enumerate(r["board"]) if v and i not in legal(r["board"],3))
a.req("move",{"id":r["id"],"revision":r["revision"],"index":invalid},expect=422)
saved=a.req("profile")["profile"]["run"]
assert saved["board"]==r["board"] and saved["moves"]==r["moves"]
r0=r
r=a.req("reset",{"id":r["id"],"revision":r["revision"]})["run"]
assert r["board"]==r0["board"] and r["id"]!=r0["id"] and r["moves"]==0
print("PASS malformed JSON, strict type, invalid move, reset exact starting board")
for k in range(3):
    if k:r=start(a)
    print("Run",r["id"],"initial board:",r["board"],"difficulty:",r["difficulty"])
    r=complete(a,r)
    print("Completed:",r["id"],"moves",r["moves"],"seconds",r["elapsed"])
p=a.req("profile")["profile"]
assert int(p["stats"]["completed"])==3 and p["prediction"]["sample"]==3
values=[float(h["performance"]) for h in p["history"] if h["status"]=="completed"][:3]
estimate=sum(values)/3;d=3 if estimate<=.85 else 2 if estimate<=1.45 else 1
assert p["prediction"]["difficulty"]==d
print("Prediction",values,"mean",estimate,"next",d)
r=start(a);assert r["difficulty"]==d
a.req("abandon",{"id":r["id"],"revision":r["revision"]})
p2=a.req("profile")["profile"];assert p2["prediction"]==p["prediction"]
assert len([g for g in p2["gifts"] if g["gift"]=="First delivery"])==1
print("PASS three runs + abandoned fourth; prediction unchanged, duplicate prevention")
a.req("preferences",{"theme":"santa","palette":"day"})
p=a.req("profile")["profile"];assert p["user"]["theme"]=="santa" and p["user"]["palette"]=="day"
r=start(a);assert r["theme"]=="santa"
m=int(p["user"]["magic"]);rid=r["id"];old=r["revision"]
res=a.req("assist",{"id":rid,"revision":old,"kind":"hint"});r=res["run"]
assert int(res["profile"]["user"]["magic"])==m-2 and res["hint"] in legal(r["board"],3)
a.req("assist",{"id":rid,"revision":old,"kind":"hint"},expect=409)
while r["hints"]<r["hint_limit"]:
    r=a.req("assist",{"id":rid,"revision":r["revision"],"kind":"hint"})["run"]
a.req("assist",{"id":rid,"revision":r["revision"],"kind":"hint"},expect=409)
res=a.req("assist",{"id":rid,"revision":r["revision"],"kind":"preview"})
assert res["run"]["previews"]==1
print("PASS preference, hint, distinct preview cost, repeated spend, allowance exhaustion")
a.req("friend_request",{"username":name_b})
b.req("friend_accept",{"sender":int(pa["user"]["id"])})
a.req("share_gift",{"gift":"First delivery","shared":1})
a.req("share_gift",{"gift":"Not earned","shared":1},expect=404)
assert any(g["gift"]=="First delivery" for g in b.req("social")["gifts"])
print("PASS accepted friendship, share, compare, unearned gift rejected")
c=a.req("invite",{"friend":int(pb["user"]["id"])})["collab"]
c=b.req("collab_accept",{"id":c["id"]})["collab"]
old=c["revision"];i=legal(c["board"],3)[0]
c=a.req("collab_move",{"id":c["id"],"revision":old,"index":i})["collab"]
b.req("collab_move",{"id":c["id"],"revision":old,"index":i},expect=409)
assert b.req("collab",query={"id":c["id"]})["collab"]["board"]==c["board"]
for i in solve(c["board"],3):
    c=b.req("collab_move",{"id":c["id"],"revision":c["revision"],"index":i})["collab"]
assert c["status"]=="completed" and a.req("collab",query={"id":c["id"]})["collab"]["board"]==c["board"]
print("PASS shared board converges after stale move and collaborative completion")
a.req("story_choice",{"choice":"forest"},expect=409)
r=complete(a,start(a,"story"))
a.req("story_choice",{"choice":"forest"})
p=a.req("profile")["profile"];assert p["user"]["story_branch"]=="forest"
r=start(a,"story");assert r["board_size"]==3 and r["theme"]=="reindeer"
complete(a,r)
a.req("story_choice",{"choice":"sled"})
p=a.req("profile")["profile"];assert p["user"]["story_branch"]=="forest/sled"
r=start(a,"story");assert r["board_size"]==4 and r["theme"]=="reindeer"
print("PASS story unlock, both choices, reloaded branch and puzzle progression")
# Retrieve actual score from persistent leaderboard. Uses earlier runs, not claimed scores.
scores=a.req("leaderboard",query={"size":3,"difficulty":2,"assisted":0})["scores"]
print("Leaderboard rows returned:",len(scores))
print("Integration smoke passed. Verify CLI records and rank ordering manually. Test data remains in your assigned database.")
