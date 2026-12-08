# 產生 live/database.rules.json 裡 reg（報名系統）的規則：python3 make_rules.py ../../live/database.rules.json
import json, sys
p = sys.argv[1]
d = json.load(open(p))
A = "auth != null && auth.token.email_verified == true && ((auth.token.email == 'nctugtt@gmail.com' || auth.token.email == 'nctuttc@gmail.com') || root.child('admins').child(auth.token.email.replace('.', ',')).child('until').val() > now)"
V = "auth != null && auth.token.email_verified == true"
ME = "auth.token.email.toLowerCase().replace('.', ',')"
ACL = lambda base: f"{base}.child('acl').child($rid)"
MEMBER = f"root.child('reg').child($ed).child('acl').child($rid).child({ME}).exists()"
OWNER_NEW = f"newData.parent().parent().child('acl').child($rid).child({ME}).child('r').val() == 'o'"
TL = lambda k: f"root.child('reg').child($ed).child('tl').child('{k}').val()"
OPEN = f"({TL('open')} <= now && now <= {TL('close')})"
EDIT = f"({TL('open')} <= now && now <= {TL('edit')})"
S = lambda n: f"newData.isString() && newData.val().length <= {n}"
imm = lambda: f"({A}) || !data.exists() || newData.val() == data.val()"
names = {"$i": {".validate": S(30)}}
r14 = {
  "settings": {".read": True, ".write": A, ".validate": S(300000)},
  "staff": {".read": A, ".write": A, ".validate": S(5000)},
  "tl": {".read": True, ".write": A, "$k": {".validate": "newData.isNumber()"}},
  "rl": {".write": A, "$uid": {".write": f"{V} && $uid == auth.uid", ".validate": "newData.val() == now && (!data.exists() || now - data.val() >= 30000)"}},
  "mine": {".read": A, ".write": A, "$key": {
    ".read": f"{V} && $key == {ME}",
    "$rid": {
      ".write": f"{V} && (({A}) || ($key == {ME} && newData.parent().parent().parent().child('acl').child($rid).child($key).exists()) || root.child('reg').child($ed).child('acl').child($rid).child({ME}).child('r').val() == 'o' || ($key == {ME} && !newData.exists()))",
      ".validate": "newData.val() == true"}}},
  "acl": {".read": A, ".write": A, "$rid": {
    ".read": f"{V} && data.child({ME}).exists()",
    ".write": f"({A}) || ({V} && !data.exists() && newData.child({ME}).child('r').val() == 'o' && newData.parent().parent().child('rl').child(auth.uid).val() == now && {OPEN})",
    "$key": {
      ".write": f"{V} && ((data.parent().child({ME}).child('r').val() == 'o' && $key != {ME}) || ($key == {ME} && data.child('r').val() == 'e' && !newData.exists()))",
      ".validate": f"newData.hasChildren(['r', 'm']) && newData.child('m').isString() && newData.child('m').val().length <= 100 && newData.child('m').val().toLowerCase().replace('.', ',') == $key && (newData.child('r').val() == 'e' || (newData.child('r').val() == 'o' && (data.exists() ? data.child('r').val() == 'o' : (!data.parent().exists() && $key == {ME}))))",
      "$o": {".validate": "$o == 'r' || $o == 'm'"}}}},
  "pub": {".read": True, ".write": A, "$rid": {
    ".write": f"({A}) || ({V} && !data.exists() && {OWNER_NEW} && {OPEN})",
    ".validate": "newData.hasChildren(['g', 'u', 'by', 'c'])",
    "g": {".validate": f"newData.isString() && newData.val().matches(/^(M|W|S)$/) && ({imm()})"},
    "u": {".validate": f"{S(30)} && newData.val().length >= 1 && ({imm()})"},
    "by": {".validate": f"{S(20)} && ({imm()}) && (newData.val() == $rid || root.child('reg').child($ed).child('acl').child(newData.val()).child({ME}).child('r').val() == 'o' || newData.parent().parent().parent().child('acl').child(newData.val()).child({ME}).child('r').val() == 'o' || ({A}))"},
    "c": {".validate": f"newData.isNumber() && (data.exists() ? (newData.val() == data.val() || ({A})) : (newData.val() == now || ({A})))"},
    "pay": {".write": f"{V} && {MEMBER} && !data.exists()", ".validate": f"newData.isNumber() && (newData.val() == now || ({A}))"},
    "fin": {".validate": "newData.hasChildren(['s'])",
      "s": {".validate": "newData.isString() && (newData.val() == '' || newData.val().matches(/^(received|mismatch)$/))"},
      "at": {".validate": "newData.isNumber()"},
      "$o": {".validate": False}},
    "e": {"$eid": {
      ".write": f"{V} && {MEMBER} && newData.exists() && {EDIT}",
      ".validate": f"newData.hasChildren(['ev', 'ts']) && (!data.child('out').exists() || newData.child('out').val() == data.child('out').val() || ({A})) && (!data.child('p').exists() || newData.child('p').val() == data.child('p').val() || ({A}))",
      "ev": {".validate": f"newData.isString() && (newData.val() == '男團' || newData.val() == '女團' || newData.val() == '社團' || newData.val() == '男單' || newData.val() == '女單' || newData.val() == '男雙' || newData.val() == '女雙') && ({imm()}) && ((newData.parent().parent().parent().child('g').val() == 'M' && newData.val().beginsWith('男')) || (newData.parent().parent().parent().child('g').val() == 'W' && newData.val().beginsWith('女')) || (newData.parent().parent().parent().child('g').val() == 'S' && newData.val() == '社團'))"},
      "ts": {".validate": f"newData.isNumber() && (({A}) || (data.exists() ? newData.val() == data.val() : (newData.val() == now && now <= {TL('close')})))"},
      "out": {".validate": f"newData.isNumber() && (({A}) || (data.exists() ? newData.val() == data.val() : newData.val() == now))"},
      "p": {".validate": f"newData.isNumber() && (({A}) || newData.val() == data.val())"},
      "due": {".validate": f"{S(20)} && (({A}) || newData.val() == data.val())"},
      "$o": {".validate": False}}},
    "$o": {".validate": False}}},
  "priv": {".read": A, ".write": A, "$rid": {
    ".read": f"{V} && {MEMBER}",
    ".write": f"({A}) || ({V} && !data.exists() && {OWNER_NEW} && newData.parent().parent().child('pub').child($rid).exists() && {OPEN})",
    "contact": {".write": f"{V} && {MEMBER} && {EDIT}", ".validate": "newData.hasChildren(['name', 'email'])",
      "name": {".validate": S(30)}, "email": {".validate": S(100)}, "phone": {".validate": S(20)}, "$o": {".validate": False}},
    "note": {".write": f"{V} && {MEMBER} && {EDIT}", ".validate": S(300)},
    "parking": {".write": f"{V} && {MEMBER} && {EDIT}", ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 30"},
    "createdAt": {".validate": f"newData.isNumber() && (data.exists() ? newData.val() == data.val() : newData.val() == now) || ({A})"},
    "updatedAt": {".write": f"{V} && {MEMBER}", ".validate": f"newData.isNumber() && (newData.val() == now || ({A}))"},
    "ent": {"$eid": {
      ".write": f"{V} && {MEMBER} && newData.exists() && {EDIT}",
      ".validate": "newData.parent().parent().parent().parent().child('pub').child($rid).child('e').child($eid).exists()",
      "name": {".validate": S(30)}, "coach": {".validate": S(30)}, "leader": {".validate": S(30)}, "captain": {".validate": S(30)},
      "lineup": {".validate": "newData.isString() && newData.val().matches(/^(online|paper)$/)"},
      "members": {"$i": {".validate": "$i.matches(/^([0-9]|1[01])$/) && " + S(30)}}, "players": {"$i": {".validate": "$i.matches(/^[01]$/) && " + S(30)}},
      "$o": {".validate": False}}},
    "log": {"$lid": {".write": f"{V} && {MEMBER} && !data.exists()", ".validate": "newData.hasChildren(['ts', 'by', 'text'])",
      "ts": {".validate": f"newData.val() == now || ({A})"}, "by": {".validate": f"newData.val() == auth.token.email || ({A})"},
      "text": {".validate": S(1000)}, "$o": {".validate": False}}},
    "pays": {"$pid": {".write": f"{V} && {MEMBER} && !data.exists()", ".validate": "newData.hasChildren(['amount', 'time', 'last5', 'ts'])",
      "amount": {".validate": "newData.isNumber() && newData.val() > 0 && newData.val() < 1000000"}, "time": {".validate": S(20)},
      "last5": {".validate": "newData.isString() && newData.val().matches(/^[0-9]{5}$/)"}, "ts": {".validate": f"newData.val() == now || ({A})"}, "$o": {".validate": False}}},
    "finNote": {".validate": S(300)}, "finBy": {".validate": S(100)},
    "$o": {".validate": False}}},
}
d['rules'].pop('r14', None)
# 每一屆的報名資料放在 reg/屆別（例 reg/r14），換屆只要改 live/js/config.js 的 REG_ROOT，規則不用改
d['rules']['reg'] = {"$ed": r14}
open(p, 'w').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
