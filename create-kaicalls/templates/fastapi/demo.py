import sys, hmac, secrets, json, time, sqlite3, tempfile
from pathlib import Path
from contextlib import closing
sys.path.insert(0,str(Path(__file__).resolve().parent))
from receiver import receive

if not __debug__:
    raise RuntimeError('Enable Python assertions')
secret = secrets.token_hex()
now = int(time.time())
event = dict(event="call.completed", business_id="harbor", data=dict(business_id="harbor",call_id="test_001"))
with tempfile.TemporaryDirectory() as folder:
    path = Path(folder)/"test.sqlite"
    def send(obj=event, t=now, edit=False):
        raw = json.dumps(obj,indent=2).encode()
        mac = hmac.digest(secret.encode(),str(t).encode()+b"."+raw,"sha256").hex()
        return receive(raw + (b" " if edit else b""),f"t={t},v1={mac}","harbor",secret,path)
    assert send()==201 and send()==200
    assert send(edit=True)==401 and send(t=now-360)==401
    assert send(dict(event,business_id="other"))==403
    assert send(dict(event,data=dict(business_id="other",call_id="bad")))==403
    assert send(dict(event,event="lead.created"))==204
    assert send(dict(event,data={}))==400
    with closing(sqlite3.connect(path)) as db:
        assert db.execute("SELECT * FROM inbox").fetchall()==[("harbor","test_001","review")]
        print("Offline sample: test_001 created 1 pending review. Retry kept 1. Edited, expired and wrong-business events rejected.")
        assert send(dict(event,data=dict(call_id="test_002")))==201
        assert db.execute("SELECT count(*) FROM inbox").fetchone()[0]==2
        print("Second distinct call created a second review. No live connection or customer contact.")
