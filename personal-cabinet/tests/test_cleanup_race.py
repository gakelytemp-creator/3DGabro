import pymysql, threading, time
import os
SOCK=os.environ.get('SNARK_DB_SOCK','/tmp/db/s.sock')   # TEST database only: snark_test
def conn(): return pymysql.connect(unix_socket=SOCK,user='root',database='snark_test',autocommit=False)
def setup():
    c=conn();cur=c.cursor();cur.execute("delete from records")
    cur.execute("insert into records(owner_id,kind,data,updated_at) values('u1','thread','{}',now(6)-interval 31 day)");tid=cur.lastrowid;c.commit();c.close();return tid
CL={}
def cleanup(tid):
  try: _cleanup(tid);CL['r']='done'
  except pymysql.err.OperationalError as e: CL['r']='cleanup DEADLOCK %d, rolled back'%e.args[0]
def _cleanup(tid):
    c=conn();cur=c.cursor();c.begin()
    cur.execute("select updated_at from records where id=%s and kind='thread' for update",(tid,))
    cur.execute("select count(*) from records where id=%s and updated_at< now(6)-interval 30 day",(tid,))
    if cur.fetchone()[0]:
        time.sleep(0.5)
        cur.execute("delete from records where kind='message' and parent_id=%s",(tid,));cur.execute("delete from records where id=%s",(tid,))
    c.commit();c.close()
def append(tid,order):
    c=conn();cur=c.cursor();c.begin()
    if order=='message-first':
        cur.execute("insert into records(owner_id,kind,parent_id,data) values('u2','message',%s,'{\"text\":\"hi\"}')",(tid,))
        n=cur.execute("update records set updated_at=now(6) where id=%s and kind='thread'",(tid,))
        c.commit();res='committed, thread rows updated=%d'%n
    else:   # lock the thread first; if it is gone, refuse
        n=cur.execute("select id from records where id=%s and kind='thread' for update",(tid,))
        if not n: c.rollback();res='refused: thread is gone'
        else:
            cur.execute("insert into records(owner_id,kind,parent_id,data) values('u2','message',%s,'{\"text\":\"hi\"}')",(tid,))
            cur.execute("update records set updated_at=now(6) where id=%s",(tid,));c.commit();res='committed'
    c.close();return res
for order in ['message-first','thread-first']:
    tid=setup();out={}
    a=threading.Thread(target=cleanup,args=(tid,));a.start();time.sleep(0.15)
    b=threading.Thread(target=lambda:out.setdefault('r',append(tid,order)));b.start();a.join();b.join()
    c=conn();cur=c.cursor();cur.execute("select count(*) from records where kind='thread' and id=%s",(tid,));th=cur.fetchone()[0]
    cur.execute("select count(*) from records where kind='message' and parent_id=%s",(tid,));m=cur.fetchone()[0];c.close()
    print(f"{order:14s} cleanup: {CL['r']:30s} append: {out['r']:32s} thread left: {th}  messages left: {m}  {'ORPHAN MESSAGE' if m and not th else 'ok'}")
