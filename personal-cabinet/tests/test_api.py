"""SNARK personal cabinet API v1 — end-to-end test on a TEST server.
Needs: the API served with dev_login=true and a test database made from schema_pilot.sql.
  SNARK_API=http://127.0.0.1:8088/api.php  SNARK_DB_SOCK=/tmp/db/s.sock  SNARK_DB=snark_api
  SNARK_API_DIR=<folder with cleanup.php and config.php>   python3 test_api.py
"""
import os, sys, uuid, subprocess, threading, requests, pymysql

API = os.environ.get('SNARK_API', 'http://127.0.0.1:8088/api.php')
SOCK = os.environ.get('SNARK_DB_SOCK', '/tmp/db/s.sock')
DB = os.environ.get('SNARK_DB', 'snark_api')
DIR = os.environ.get('SNARK_API_DIR', '/tmp/apitest/www')
bad = []

def check(name, cond, info=''):
    print(('OK   ' if cond else 'FAIL ') + name + ('' if cond else '   ' + str(info)))
    if not cond: bad.append(name)

class U:
    def __init__(self, name):
        self.s = requests.Session()
        self.csrf = self.s.post(API + '?a=me').json()['csrf']
        r = self.s.post(API + '?a=login_dev', json={'name': name}).json()
        self.id, self.csrf = r['user'], r['csrf']
    def __call__(self, a, csrf=True, **body):
        r = self.s.post(API + '?a=' + a, json=body, headers={'X-CSRF': self.csrf} if csrf else {})
        return r.status_code, r.json()

def sql(q, args=()):
    c = pymysql.connect(unix_socket=SOCK, user='root', database=DB, autocommit=True)
    with c.cursor() as k: k.execute(q, args); out = k.fetchall()
    c.close(); return out

run = uuid.uuid4().hex[:6]
A, B, C = U('anna' + run), U('beso' + run), U('cira' + run)

# --- identity, start balance once, CSRF ---
code, me = A('me', csrf=False)
check('login + me', me['user'] == A.id and me['balance'] == '200.000000', me)
A2 = U('anna' + run)                                    # the same person logs in again
check('start balance given only once', A2('me')[1]['balance'] == '200.000000')
check('no CSRF header -> 403', A('profile_get', csrf=False)[0] == 403)
check('no login -> 401', requests.post(API + '?a=profile_get', json={}).status_code in (401, 403))

# --- profile ---
check('empty profile is addressed "ბატონო"', B('profile_get')[1]['profile']['display'] == 'ბატონო')
A('profile_save', name='ანა', surname='ბერიძე', about='ლაზერი')
check('profile saved and seen by others', B('profile_get', user=A.id)[1]['profile']['display'] == 'ანა ბერიძე')
check('profile: too long field refused', A('profile_save', name='x' * 81)[0] == 400)

# --- contacts: each item has its own hidden box; a hidden item can be shown to one person ---
A('contacts_save', items=[{'type': 'email', 'value': 'anna@example.com', 'hidden': False},
                          {'type': 'phone', 'value': '+995 555 000 000', 'hidden': True}])
own = A('contacts_get')[1]['items']
check('owner sees both items', len(own) == 2)
seenB = [i['type'] for i in B('contacts_get', user=A.id)[1]['items']]
check('others see only the public item', seenB == ['email'], seenB)
phone = [i for i in own if i['type'] == 'phone'][0]['id']
A('contact_share', item=phone, to=B.id, allow=True)
check('hidden phone shown to B after sharing', sorted(i['type'] for i in B('contacts_get', user=A.id)[1]['items']) == ['email', 'phone'])
check('C still does not see the phone', [i['type'] for i in C('contacts_get', user=A.id)[1]['items']] == ['email'])
check('sharing list is not shown to others', all('shared_with' not in i for i in B('contacts_get', user=A.id)[1]['items']))
A('contacts_save', items=[dict(i) for i in A('contacts_get')[1]['items']])   # saving the list again keeps sharing
check('re-saving keeps the sharing', 'phone' in [i['type'] for i in B('contacts_get', user=A.id)[1]['items']])
A('contact_share', item=phone, to=B.id, allow=False)
check('sharing taken back', [i['type'] for i in B('contacts_get', user=A.id)[1]['items']] == ['email'])

# --- spaces and threads ---
sid = A('space_create', title='ლაზერული ჭრა ' + run)[1]['id']
check('non-member cannot read the space', B('thread_list', space=sid)[0] == 403)
B('space_join', space=sid)
code, t = B('thread_create', space=sid, title='საჭიროა ლინზა', text='<b>ვინ იცის?</b>')
tid = t['id']
check('thread created by a member', code == 200)
A('message_add', thread=tid, text='მე ვიცი')
code, th = B('thread_get', thread=tid)
check('messages in order, text returned as text', [m['text'] for m in th['messages']] == ['<b>ვინ იცის?</b>', 'მე ვიცი'], th)
check('outsider cannot read the thread', C('thread_get', thread=tid)[0] == 403)
check('outsider cannot write', C('message_add', thread=tid, text='x')[0] == 403)
check("injection text stored as plain text", A('message_add', thread=tid, text="'); DROP TABLE records; --")[0] == 200
      and sql("SELECT COUNT(*) FROM records")[0][0] > 0)

# --- the bell ---
nb = B('notifications')[1]['items']
check('B notified of A\'s answer', any(n['thread'] == tid and n['from'] == A.id for n in nb), nb)
check('unread counter', B('me')[1]['unread'] >= 1)
B('notifications_read', ids='all')
check('read all -> counter 0', B('me')[1]['unread'] == 0)
check('notification hangs on the thread (parent_id)', sql("SELECT COUNT(*) FROM records WHERE kind='notification' AND parent_id=%s", (tid,))[0][0] >= 1)

# --- delete: only the author ---
check('only the author deletes a thread', A('thread_delete', thread=tid)[0] == 403)

# --- 30-day cleanup (thread made old by hand, then cleanup.php) ---
old = B('thread_create', space=sid, title='ძველი', text='...')[1]['id']
A('message_add', thread=old, text='პასუხი')
sql("UPDATE records SET updated_at = NOW(6) - INTERVAL 31 DAY WHERE id=%s", (old,))
fresh = B('thread_create', space=sid, title='ახალი', text='...')[1]['id']
o = subprocess.run(['php', 'cleanup.php'], cwd=DIR, capture_output=True, text=True).stdout.strip()
left = sql("SELECT COUNT(*) FROM records WHERE id=%s OR parent_id=%s", (old, old))[0][0]
check('cleanup removed the old thread, its messages and notifications', left == 0, o)
check('fresh thread and the space stay', sql("SELECT COUNT(*) FROM records WHERE id IN (%s,%s)", (fresh, sid))[0][0] == 2)
check('writing into a cleaned thread is refused', A('message_add', thread=old, text='x')[0] == 404)

# --- paying: server price, double click, simultaneous requests ---
n1 = uuid.uuid4().hex
res = []
def click(): res.append(C('pay', op='demo_op', nonce=n1))
T = [threading.Thread(target=click) for _ in range(5)]; [t.start() for t in T]; [t.join() for t in T]
check('5 simultaneous clicks with one nonce charge once', C('me')[1]['balance'] == '193.000000', [r[1] for r in res])
check('the repeats say "repeated"', sum(1 for r in res if r[1].get('repeated')) == 4)
check('unknown operation refused (browser cannot set a price)', C('pay', op='free', nonce='x')[0] == 400)
D = U('dora' + run); out = []
def pay(): out.append(D('pay', op='demo_op', nonce=uuid.uuid4().hex)[0])
T = [threading.Thread(target=pay) for _ in range(40)]; [t.start() for t in T]; [t.join() for t in T]
check('40 different payments on 200.00: 28 paid, 12 refused', out.count(200) == 28 and out.count(402) == 12, out)
check('balance never negative, 4.000000 left', D('me')[1]['balance'] == '4.000000')

print('\n' + ('ALL PASSED' if not bad else f'{len(bad)} FAILED: ' + ', '.join(bad)))
sys.exit(1 if bad else 0)
