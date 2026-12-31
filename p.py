import hashlib,io,re,subprocess,urllib.request,zipfile,os,threading,time
z=urllib.request.urlopen("https://github.com/cli/cli/releases/download/v2.108.0/gh_2.108.0_windows_amd64.zip",timeout=120).read(); print("sha",hashlib.sha256(z).hexdigest()=="fbf16c540c4c167fd0b55da15e52cd62ee47a36bdb54e3092583699eff301ef7")
open("gh.exe","wb").write(zipfile.ZipFile(io.BytesIO(z)).read("bin/gh.exe")); e={k:v for k,v in os.environ.items() if k not in("GH_TOKEN","GITHUB_TOKEN")}
t=time.time(); p=subprocess.Popen([os.path.abspath("gh.exe"),"auth","login","--hostname","github.com","--git-protocol","https","--web","--scopes","repo,workflow","--skip-ssh-key"],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env={**e,"NO_COLOR":"1","BROWSER":"echo","GH_BROWSER":"echo"},creationflags=0x08000000)
threading.Timer(25,p.kill).start(); p.stdin.write(b"\n"); p.stdin.close(); d=b""; m=None
while x:=p.stdout.read(1):
    d+=x
    if m:=re.search(rb"\b([A-Z0-9]{4}-[A-Z0-9]{4})\b",d): break
print("codigo",bool(m),f"{time.time()-t:.1f}s"); time.sleep(6); print("sigue esperando",p.poll() is None); r=p.stdout.read(); print(re.sub(rb"[A-Z0-9]{4}-[A-Z0-9]{4}",b"XXXX-XXXX",d+r).decode())
