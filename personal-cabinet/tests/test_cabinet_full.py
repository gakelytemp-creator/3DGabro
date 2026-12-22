"""Integration test for new password accounts + private SNARK drawing storage.
TEST server ONLY. Requires the two SQL files, private drawing_dir, dev_login=false/true either.
Use SNARK_API=http://127.0.0.1:8088/api.php python3 test_cabinet_full.py
"""
import os, uuid, requests
URL=os.environ.get('SNARK_API','http://127.0.0.1:8088/api.php')
s=requests.Session()
def hit(name, payload=None):
    r=s.post(URL+'?a='+name,json=payload or {},timeout=15)
    try: body=r.json()
    except Exception: raise AssertionError((name,r.status_code,r.text[:300]))
    return r.status_code,body
def ensure(ok,name,detail=None):
    if not ok: raise AssertionError((name,detail))
    print('OK',name)
email='snark-test-'+uuid.uuid4().hex[:12]+'@example.org'
ensure(hit('drawing_list')[0] in (401,403),'guest cannot list drawings')
ensure(hit('register',{'email':email,'password':'test-password-long-123'})[0]==200,'register')
code,me=hit('me')
ensure(code==200 and me['balance']=='200.000000','initial balance once',me)
csrf=me['csrf']
def auth(name,payload=None):
    r=s.post(URL+'?a='+name,json=payload or {},headers={'X-CSRF':csrf},timeout=15)
    return r.status_code,r.json()
sample='{"format":"snark2d","version":1,"objs":[],"count":{},"lay":{"fg":[1],"bg":[]}}'
code,saved=auth('drawing_save',{'title':'test-part','format':'snark2d','content':sample})
ensure(code==200 and 'id' in saved,'save drawing',saved)
did=saved['id']
ensure(any(d['id']==did for d in auth('drawing_list')[1]['drawings']),'list saved drawing')
code,loaded=auth('drawing_get',{'id':did})
ensure(code==200 and loaded['content']==sample,'byte-for-byte drawing load',loaded)
# another account can neither read nor delete it
other=requests.Session()
other.post(URL+'?a=register',json={'email':'other-'+uuid.uuid4().hex[:12]+'@example.org','password':'other-password-long-123'},timeout=15)
oc=other.post(URL+'?a=me',json={},timeout=15).json()['csrf']
ensure(other.post(URL+'?a=drawing_get',json={'id':did},headers={'X-CSRF':oc},timeout=15).status_code==404,"another account cannot open it")
ensure(other.post(URL+'?a=drawing_delete',json={'id':did},headers={'X-CSRF':oc},timeout=15).status_code==404,"another account cannot delete it")
ensure(not any(d['id']==did for d in other.post(URL+'?a=drawing_list',json={},headers={'X-CSRF':oc},timeout=15).json()['drawings']),"not in another account's list")
ensure(auth('drawing_delete',{'id':did})[0]==200,'delete drawing')
ensure(auth('drawing_get',{'id':did})[0]==404,'deleted drawing unavailable')
ensure(auth('logout')[0]==200,'logout')
ensure(hit('login_password',{'email':email,'password':'wrong-pass'})[0]==401,'bad password rejected')
ensure(hit('login_password',{'email':email,'password':'test-password-long-123'})[0]==200,'login password')
ensure(hit('me')[1]['balance']=='200.000000','second login does not grant credits')
# guessing a password: a fresh cookie each try must not help
for i in range(8):
    requests.post(URL+'?a=login_password',json={'email':email,'password':'guess-%d'%i},timeout=15)
code=requests.post(URL+'?a=login_password',json={'email':email,'password':'guess-x'},timeout=15).status_code
ensure(code==429,'9th wrong try from a new session is stopped',code)
code=requests.post(URL+'?a=login_password',json={'email':email,'password':'test-password-long-123'},timeout=15).status_code
ensure(code==429,'while stopped, even the right password waits',code)
print('ALL PASSED')
