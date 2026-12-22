import pymysql, threading, sys
import os
SOCK=os.environ.get('SNARK_DB_SOCK','/tmp/db/s.sock')   # TEST database only: snark_test
from decimal import Decimal
def conn(): return pymysql.connect(unix_socket=SOCK,user='root',database='snark_test',autocommit=False)
c=conn();cur=c.cursor();cur.execute("delete from account_balances");cur.execute("insert into account_balances values('user-1',200),('__snark_platform__',0)");c.commit()
ok=[0];fail=[0];err=[]
def pay(cost=Decimal('7')):
    c=conn();cur=c.cursor()
    try:
        c.begin()
        for a in sorted(['user-1','__snark_platform__']):            # step 2: lock both rows, fixed order
            cur.execute("select balance_usd from account_balances where account_id=%s for update",(a,))
        cur.execute("select balance_usd from account_balances where account_id='user-1'");b=cur.fetchone()[0]
        if b<cost: c.rollback();fail[0]+=1;return                        # step 3
        cur.execute("update account_balances set balance_usd=balance_usd-%s where account_id='user-1'",(cost,))
        cur.execute("update account_balances set balance_usd=balance_usd+%s where account_id='__snark_platform__'",(cost,))
        c.commit();ok[0]+=1
    except Exception as e: c.rollback();err.append(repr(e))
    finally: c.close()
T=[threading.Thread(target=pay) for _ in range(40)];[t.start() for t in T];[t.join() for t in T]
cur.execute("select account_id,balance_usd from account_balances order by account_id");c.commit()
print('succeeded',ok[0],'refused',fail[0],'errors',len(err),set(err) if err else '');print(cur.fetchall())
