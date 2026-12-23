#!/usr/bin/env python3
"""股市雷達 模擬交易引擎（虛擬 100 萬台幣，台股上市標的）.

用法:
  python3 trade.py status              # 帳戶、庫存即時估值
  python3 trade.py screen [N]          # 掃描上市成交值前 N 檔（預設 120），列出評分最高者
  python3 trade.py quote CODE...       # 即時五檔
  python3 trade.py buy CODE SHARES "理由"
  python3 trade.py sell CODE SHARES "理由"
  python3 trade.py journal "今日觀點"
  python3 trade.py mark                # 以現價更新今日資產曲線
  python3 trade.py plan add < plan.json  # 新增交易預告（JSON 物件或陣列，欄位見 plan_add）
  python3 trade.py plan list           # 列出待執行預告與即時價、是否觸發
  python3 trade.py plan adjust ID '{"limit":..,"term":"近期"}' "原因"  # 滾動調整，保留調整紀錄
  python3 trade.py plan close ID 狀態 "說明" [交易編號]  # 狀態：已成交／已取消／已過期／部分成交
  python3 trade.py check CODE          # 下單前重新驗證：法人最近 3 日、相對大盤強弱、同業族群、短線過熱（12/22 健鼎檢討新增）
  python3 trade.py review              # 檢討：每筆交易至今 vs 加權指數，判對錯
  python3 trade.py track sync          # 讀使用者在 App「自選追蹤」的清單（共用後台），更新技術／籌碼數據，列出待分析
  python3 trade.py track set CODE '{"stance":"偏多","action":"分批布局","summary":"…","scores":{..},"why":{..},"levels":{"buy":..,"stop":..,"target":..},"refs":[{"k":"台指期","t":"夜盤 …"}]}' "今日重點"
                                       # 寫入滾動分析（每天一筆紀錄，同日覆蓋）；追蹤股優先列入交易預告
規則（比照台股）:
  手續費 0.1425%，無條件捨去，每筆最低 20 元；證交稅 賣出 0.3%（ETF 0.1%）；T+2 交割（帳上預先扣款）。
  交易時間 09:00–13:30；整股 1000 股一張，零股 1–999 股（盤中零股）；買用委賣一價、賣用委買一價成交；漲停買不到、跌停賣不掉。
"""
import json, math, os, sys, time, datetime as dt, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
LEDGER = os.path.join(HERE, "ledger.json")
TPE = dt.timezone(dt.timedelta(hours=8))
UA = {"User-Agent": "Mozilla/5.0", "Referer": "https://mis.twse.com.tw/stock/index.jsp"}
FEE, MIN_FEE, TAX, TAX_ETF = 0.001425, 20, 0.003, 0.001

BACKEND = "https://script.google.com/macros/s/AKfycbyiFcnKo278lb9UA6-ARwBi3RkPDd8UO_Fn_3WHGoMGrDktBkr07bQPANsIrIAS74NI/exec"
BKEY = "dcc389454491c11b2a7a6912"
OTC = set()   # 上櫃代號（報價用 otc_，Yahoo 用 .TWO）

def now(): return dt.datetime.now(TPE)
def get(url, data=None, headers=UA, timeout=20):
    for i in range(3):
        try:
            req = urllib.request.Request(url, data=data, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as r: return r.read().decode("utf-8")
        except Exception as e:
            if i == 2: raise
            time.sleep(1 + i)

def load():
    if os.path.exists(LEDGER): return json.load(open(LEDGER, encoding="utf-8"))
    return {"initial": 1000000, "cash": 1000000, "start": now().date().isoformat(), "positions": {}, "trades": [], "journal": [], "equity": [], "realized": 0}
def save(L):
    L["updated"] = now().isoformat(timespec="seconds")
    json.dump(L, open(LEDGER, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

def is_etf(code): return code.startswith("00")
def fnum(s):
    try: v = float(str(s).replace(",", "")); return v if v > 0 else None
    except: return None

def quotes(codes):
    out = {}
    for i in range(0, len(codes), 40):
        part = codes[i:i+40]
        q = urllib.parse.quote("|".join(f"{'otc' if c in OTC else 'tse'}_{c}.tw" for c in part))
        j = json.loads(get(f"https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch={q}&json=1&delay=0&_={int(time.time()*1000)}"))
        for m in j.get("msgArray", []):
            asks = [fnum(x) for x in m.get("a", "").split("_") if fnum(x)]
            bids = [fnum(x) for x in m.get("b", "").split("_") if fnum(x)]
            prev = fnum(m.get("y"))
            last = fnum(m.get("z")) or fnum(m.get("pz")) or (asks[0] if asks else None) or prev
            out[m["c"]] = dict(code=m["c"], name=m.get("n"), last=last, prev=prev, ask=asks[0] if asks else None, bid=bids[0] if bids else None,
                               up=fnum(m.get("u")), down=fnum(m.get("w")), date=m.get("d"), time=m.get("t"), vol=fnum(m.get("v")))
    return out

def market_open():
    t = now()
    if t.weekday() >= 5: return False, "週末休市"
    if not (dt.time(9, 0) <= t.time() <= dt.time(13, 30)): return False, "非交易時間（09:00–13:30）"
    q = quotes(["2330"]).get("2330")
    if not q or q["date"] != t.strftime("%Y%m%d"): return False, "今日休市（證交所無今日資料）"
    return True, ""

def fees(side, code, amount):
    fee = max(MIN_FEE, math.floor(amount * FEE))
    tax = math.floor(amount * (TAX_ETF if is_etf(code) else TAX)) if side == "賣" else 0
    return fee, tax

def settle_date(d):
    n = 0
    while n < 2:
        d += dt.timedelta(days=1)
        if d.weekday() < 5: n += 1
    return d.isoformat()

def order(side, code, shares, reason):
    ok, why = market_open()
    if not ok: sys.exit("不能下單：" + why)
    L = load(); shares = int(shares)
    if shares <= 0: sys.exit("股數需 > 0")
    q = quotes([code]).get(code)
    if not q or not q["last"]: sys.exit(f"{code} 查無上市報價")
    pos = L["positions"].get(code)
    if side == "賣" and (not pos or pos["shares"] < shares): sys.exit("庫存不足")
    price = q["ask"] if side == "買" else q["bid"]
    if price is None:
        sys.exit(("漲停鎖死買不到" if side == "買" else "跌停鎖死賣不掉") if q["last"] in (q["up"], q["down"]) else "無委託價，稍後再試")
    legs = []
    lots, odd = divmod(shares, 1000)
    if lots: legs.append(("整股", lots * 1000))
    if odd: legs.append(("零股", odd))
    t = now()
    try: twii = quotes(["t00"]).get("t00", {}).get("last")
    except Exception: twii = None
    for board, n in legs:
        amount = round(price * n)
        fee, tax = fees(side, code, amount)
        net = -(amount + fee) if side == "買" else amount - fee - tax
        if side == "買" and L["cash"] + net < 0: sys.exit(f"現金不足：需 {amount + fee:,}，可用 {L['cash']:,}")
        L["cash"] += net
        tr = dict(id=len(L["trades"]) + 1, time=t.isoformat(timespec="seconds"), side=side, code=code, name=q["name"], board=board,
                  shares=n, price=price, amount=amount, fee=fee, tax=tax, net=net, settle=settle_date(t.date()), reason=reason, twii=twii)
        if side == "買":
            p = L["positions"].setdefault(code, dict(name=q["name"], shares=0, cost=0))
            p["shares"] += n; p["cost"] += amount + fee
        else:
            p = L["positions"][code]
            c = p["cost"] * n / p["shares"]
            tr["pnl"] = round(net - c); L["realized"] = L.get("realized", 0) + tr["pnl"]
            p["cost"] -= c; p["shares"] -= n
            if p["shares"] == 0: del L["positions"][code]
        L["trades"].append(tr)
        print(f"成交 {side}{board} {q['name']}({code}) {n} 股 @ {price}  金額 {amount:,} 手續費 {fee} 稅 {tax} 交割 {net:+,}（{tr['settle']}）")
    mark(L); save(L)

def mark(L=None, quiet=True):
    own = L is None
    L = L or load()
    codes = list(L["positions"])
    q = quotes(codes + ["t00"]) if codes else {}
    mv = sum(L["positions"][c]["shares"] * (q.get(c, {}).get("last") or 0) for c in codes)
    try: twii = quotes(["t00"]).get("t00", {}).get("last")
    except Exception: twii = None
    eq = round(L["cash"] + mv)
    d = now().date().isoformat()
    L["equity"] = [e for e in L["equity"] if e["date"] != d] + [dict(date=d, equity=eq, cash=round(L["cash"]), mv=round(mv), twii=twii)]
    if own: save(L)
    return eq, mv, q

def status():
    L = load()
    eq, mv, q = mark(L); save(L)
    print(f"總資產 {eq:,}  現金 {round(L['cash']):,}  市值 {round(mv):,}  累計報酬 {(eq / L['initial'] - 1) * 100:+.2f}%  已實現 {L.get('realized', 0):+,}")
    for c, p in L["positions"].items():
        last = q.get(c, {}).get("last") or 0
        val = p["shares"] * last
        sell_cost = sum(fees("賣", c, val))
        pnl = val - sell_cost - p["cost"]
        print(f"  {p['name']}({c}) {p['shares']} 股 成本均價 {p['cost'] / p['shares']:.2f} 現價 {last} 市值 {val:,.0f} 未實現(含賣出費稅) {pnl:+,.0f} ({pnl / p['cost'] * 100:+.2f}%)")
    print("近期交易:")
    for t in L["trades"][-8:]: print(f"  {t['time'][:16]} {t['side']} {t['name']} {t['shares']}股 @{t['price']} {t.get('pnl', '')} — {t['reason']}")

# ---------- screening ----------
def sma(x, n): return sum(x[-n:]) / n if len(x) >= n else None
def rsi(x, n=14):
    if len(x) <= n: return None
    g = l = 0.0
    for i in range(1, n + 1):
        d = x[i] - x[i - 1]; g += max(d, 0); l += max(-d, 0)
    g /= n; l /= n
    for i in range(n + 1, len(x)):
        d = x[i] - x[i - 1]; g = (g * (n - 1) + max(d, 0)) / n; l = (l * (n - 1) + max(-d, 0)) / n
    return 100.0 if l == 0 else 100 - 100 / (1 + g / l)
def ema(x, n):
    k = 2 / (n + 1); o = []
    for i, v in enumerate(x): o.append(v if i == 0 else v * k + o[-1] * (1 - k))
    return o

def daily(code):
    j = json.loads(get(f"https://query1.finance.yahoo.com/v8/finance/chart/{code}.{'TWO' if code in OTC else 'TW'}?range=1y&interval=1d", headers={"User-Agent": "Mozilla/5.0"}))
    r = j["chart"]["result"][0]; qq = r["indicators"]["quote"][0]
    return [(c, h, l, v) for c, h, l, v in zip(qq["close"], qq["high"], qq["low"], qq["volume"]) if c]

def t86_latest():
    for k in range(0, 8):
        d = now().date() - dt.timedelta(days=k)
        if d.weekday() >= 5: continue
        try:
            j = json.loads(get(f"https://www.twse.com.tw/rwd/zh/fund/T86?date={d:%Y%m%d}&selectType=ALLBUT0999&response=json"))
            if j.get("stat") == "OK":
                f = j["fields"]; i_f = f.index("外陸資買賣超股數(不含外資自營商)"); i_t = f.index("投信買賣超股數")
                return d, {r[0].strip(): (int(r[i_f].replace(",", "")) // 1000, int(r[i_t].replace(",", "")) // 1000) for r in j["data"]}
        except Exception: pass
    return None, {}

def score(code, bars):
    c = [b[0] for b in bars]; v = [b[3] or 0 for b in bars]
    if len(c) < 70: return None
    p = c[-1]; m20, m60 = sma(c, 20), sma(c, 60); m20p = sum(c[-25:-5]) / 20; m240 = sma(c, min(240, len(c)))
    e12, e26 = ema(c, 12), ema(c, 26); dif = [a - b for a, b in zip(e12, e26)]; dea = ema(dif, 9); hist = [(a - b) * 2 for a, b in zip(dif, dea)]
    r = rsi(c); s = 50; why = []
    s += 5 if p > m20 else -5; s += 4 if p > m60 else -4; s += 3 if m20 > m60 else -3; s += 2 if m20 > m20p else -2; s += 4 if p > m240 else -4
    s += 3 if hist[-1] > 0 else -3
    if hist[-1] > hist[-2] and hist[-1] > 0: s += 2
    if r: s += -5 if r >= 80 else -2 if r >= 70 else 3 if r >= 55 else 3 if r <= 25 else -2 if r <= 40 else 0
    vr = v[-1] / (sum(v[-21:-1]) / 20 or 1)
    if vr > 1.8: s += 3 if c[-1] >= c[-2] else -4
    hi = max(b[1] for b in bars[-250:]); lo = min(b[2] for b in bars[-250:])
    return dict(code=code, score=max(5, min(95, s)), price=round(p, 2), rsi=r and round(r), ma20=round(m20, 2), ma60=round(m60, 2), pos52=round((p - lo) / (hi - lo) * 100) if hi > lo else 50,
                chg5=round((p / c[-6] - 1) * 100, 1), volr=round(vr, 2))

def screen(n=120):
    rows = json.loads(get("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL"))
    rows = [r for r in rows if (len(r["Code"]) == 4 and r["Code"][0] != "0") or r["Code"] in ("0050", "0056", "00878", "00919", "00929", "006208", "00981A")]
    rows.sort(key=lambda r: -(fnum(r["TradeValue"]) or 0))
    rows = rows[:int(n)]; names = {r["Code"]: r["Name"] for r in rows}
    def one(code):
        try: return score(code, daily(code))
        except Exception: return None
    with ThreadPoolExecutor(8) as ex: res = [x for x in ex.map(one, names) if x]
    d, chips = t86_latest()
    for x in res:
        f, t = chips.get(x["code"], (0, 0)); x["foreign"] = f; x["trust"] = t
        x["score"] += (2 if f > 0 else -2 if f < 0 else 0) + (2 if t > 0 else -2 if t < 0 else 0)
        x["name"] = names[x["code"]]
    res.sort(key=lambda x: -x["score"])
    print(f"掃描 {len(res)} 檔（法人資料日 {d}）。評分最高：")
    for x in res[:25]: print(f"  {x['score']:3d} {x['name']}({x['code']}) {x['price']} RSI {x['rsi']} 5日 {x['chg5']:+}% 52週位置 {x['pos52']}% 量比 {x['volr']} 外資 {x['foreign']:+} 投信 {x['trust']:+}")
    print("評分最低：")
    for x in res[-8:]: print(f"  {x['score']:3d} {x['name']}({x['code']}) {x['price']} RSI {x['rsi']} 5日 {x['chg5']:+}%")
    L = load()
    if L["positions"]:
        print("庫存檢查：")
        for c in L["positions"]:
            x = next((y for y in res if y["code"] == c), None) or (lambda s: s and {**s, "name": L["positions"][c]["name"]})(score(c, daily(c)))
            if x: print(f"  {x['score']:3d} {x.get('name')}({c}) {x['price']} RSI {x['rsi']} 月線 {x['ma20']} 季線 {x['ma60']}")

PLAN_KEYS = ("技術面", "籌碼面", "基本面", "消息面", "國際盤", "風險")

def plan_add(items):
    """每筆預告欄位：side 買/賣、code、shares、limit（限價：買進≤／賣出≥）、cond（觸發條件）、when（預計時間）、
    term 期別（近期＝今日或下一個交易日要做；中期＝1–4 週內、等條件；遠期＝1–3 個月以上的布局或目標）、
    until（有效至 YYYY-MM-DD）、batch（如「第1批／共3批」）、stop、target、why{技術面,籌碼面,基本面,消息面,國際盤,風險}、summary（一句話）、kind（停損賣單填 "stop"：價格 ≤ limit 才觸發）、
    scores{技術面,籌碼面,基本面,消息面,國際盤: −3～+3 對該股偏空／偏多的程度（不是對這筆交易）, 風險: −1 低／−2 中／−3 高}。"""
    L = load(); P = L.setdefault("plans", [])
    if isinstance(items, dict): items = [items]
    q = quotes([i["code"] for i in items])
    for it in items:
        for k in ("side", "code", "shares", "limit", "cond", "until", "why", "term", "scores"):
            if k not in it: sys.exit(f"預告缺少欄位 {k}")
        it = dict(it); it["id"] = max([p["id"] for p in P] + [0]) + 1
        it["created"] = now().isoformat(timespec="seconds"); it["status"] = "待執行"
        it.setdefault("name", (q.get(it["code"]) or {}).get("name", it["code"]))
        it["ref"] = (q.get(it["code"]) or {}).get("last")
        P.append(it)
        print(f"預告 #{it['id']} {it['side']} {it['name']}({it['code']}) {it['shares']} 股 限價 {it['limit']}（{it['cond']}）至 {it['until']}")
    save(L)

def plan_list():
    L = load(); P = [p for p in L.get("plans", []) if p["status"] in ("待執行", "部分成交")]
    if not P: print("沒有待執行的預告"); return
    q = quotes(sorted({p["code"] for p in P})); today = now().date().isoformat()
    for p in P:
        x = q.get(p["code"]) or {}; last = x.get("last")
        below = p["side"] == "買" or p.get("kind") == "stop"   # 停損賣單：跌到限價以下才觸發
        hit = last is not None and (last <= p["limit"] if below else last >= p["limit"])
        exp = p["until"] < today
        print(f"[{p.get('term', '?')}] #{p['id']} {p['side']} {p['name']}({p['code']}) {p['shares']} 股 限價 {p['limit']} 現價 {last} 委買 {x.get('bid')} 委賣 {x.get('ask')} "
              f"{'【已觸價】' if hit else ''}{'【已過期】' if exp else ''} 條件：{p['cond']} 停損 {p.get('stop')} 目標 {p.get('target')}")

def plan_adjust(pid, changes, note):
    L = load()
    for p in L.get("plans", []):
        if p["id"] == int(pid):
            before = {k: p.get(k) for k in changes}
            p.update(changes)
            p.setdefault("history", []).append(dict(time=now().isoformat(timespec="seconds"), before=before, after=changes, note=note))
            save(L); print(f"#{pid} 調整 {before} → {changes}：{note}"); return
    sys.exit("找不到預告 #" + str(pid))

def plan_close(pid, status, note, trade_id=None):
    L = load()
    for p in L.get("plans", []):
        if p["id"] == int(pid):
            p["status"] = status; p["result"] = note; p["closed"] = now().isoformat(timespec="seconds")
            if trade_id: p.setdefault("trades", []).append(int(trade_id))
            save(L); print(f"#{pid} → {status}"); return
    sys.exit("找不到預告 #" + str(pid))

PEERS = {  # 同業族群：族群領頭羊重挫時，個股很難獨強
    "PCB": ["3044", "2383", "3037", "8046", "3189", "6213", "2368", "3715"],
    "半導體": ["2330", "2454", "2303", "3711", "2379"],
    "電信": ["2412", "3045", "4904"],
    "網通": ["6285", "2345", "3704", "5388"],
}

def t86_days(n=3):
    out = []
    for k in range(0, 12):
        d = now().date() - dt.timedelta(days=k)
        if d.weekday() >= 5: continue
        try:
            j = json.loads(get(f"https://www.twse.com.tw/rwd/zh/fund/T86?date={d:%Y%m%d}&selectType=ALLBUT0999&response=json"))
            if j.get("stat") == "OK":
                f = j["fields"]; i_f = f.index("外陸資買賣超股數(不含外資自營商)"); i_t = f.index("投信買賣超股數"); i_a = f.index("三大法人買賣超股數")
                out.append((d, {r[0].strip(): tuple(int(r[i].replace(",", "")) // 1000 for i in (i_f, i_t, i_a)) for r in j["data"]}))
                if len(out) >= n: break
        except Exception: pass
    return out

def check(code, quiet=False):
    """回傳警示清單；≥2 個警示就不執行買進預告（或只買一半並寫明原因）。"""
    warn, info = [], []
    bars = daily(code); cl = [b[0] for b in bars]
    tw = json.loads(get("https://query1.finance.yahoo.com/v8/finance/chart/%5ETWII?range=1mo&interval=1d", headers={"User-Agent": "Mozilla/5.0"}))
    twc = [c for c in tw["chart"]["result"][0]["indicators"]["quote"][0]["close"] if c]
    q = quotes([code, "t00"]); last = (q.get(code) or {}).get("last") or cl[-1]
    tlast = (q.get("t00") or {}).get("last") or twc[-1]; tprev = (q.get("t00") or {}).get("prev") or twc[-2]
    prev = (q.get(code) or {}).get("prev") or cl[-2]
    # 1. 前一交易日相對強弱
    s1 = (prev / cl[-3] - 1) * 100 if len(cl) > 3 else 0; m1 = (tprev / twc[-3] - 1) * 100 if len(twc) > 3 else 0
    info.append(f"前一日 個股 {s1:+.1f}% vs 大盤 {m1:+.1f}%")
    if m1 > 1 and s1 - m1 < -2: warn.append(f"大盤大漲 {m1:+.1f}% 時個股只有 {s1:+.1f}%，相對弱勢（可能有人趁強出貨）")
    # 2. 今日大盤與個股
    s0 = (last / prev - 1) * 100; m0 = (tlast / tprev - 1) * 100
    info.append(f"今日 個股 {s0:+.1f}% vs 大盤 {m0:+.1f}%")
    if m0 < -1: warn.append(f"大盤當下 {m0:+.1f}%，跌逾 1%")
    # 3. 法人最近 3 日
    days = t86_days(3); ch = [(d, t.get(code)) for d, t in days if t.get(code)]
    if ch:
        info.append("法人（張）" + "；".join(f"{d:%m/%d} 外{x[0]:+,} 投{x[1]:+,} 合{x[2]:+,}" for d, x in ch))
        if ch[0][1][2] < 0: warn.append(f"最近一日（{ch[0][0]:%m/%d}）三大法人轉賣超 {ch[0][1][2]:,} 張")
        if ch[0][1][1] < 0 and any(x[1] > 0 for _, x in ch[1:]): warn.append("投信由買轉賣")
    # 4. 短線過熱
    if len(cl) > 21:
        g5 = (last / cl[-6] - 1) * 100; ma20 = sum(cl[-20:]) / 20; hi20 = max(cl[-20:])
        info.append(f"5 日 {g5:+.1f}%，距月線 {ma20:.1f} {(last / ma20 - 1) * 100:+.1f}%")
        if g5 > 10 and last > ma20 * 1.04: warn.append(f"5 日漲 {g5:.1f}% 且高於月線 {(last / ma20 - 1) * 100:.1f}%，過熱，等回月線附近")
    # 5. 同業族群
    for name, peers in PEERS.items():
        if code in peers:
            pq = quotes([p for p in peers if p != code]); ch = []
            for p, x in pq.items():
                if x.get("last") and x.get("prev"): ch.append((x["name"], (x["last"] / x["prev"] - 1) * 100))
            if ch:
                ch.sort(key=lambda t: t[1]); avg = sum(c for _, c in ch) / len(ch)
                info.append(f"{name}族群平均 {avg:+.1f}%（最弱 {ch[0][0]} {ch[0][1]:+.1f}%）")
                if avg < -2 or ch[0][1] < -6: warn.append(f"{name}族群轉弱：平均 {avg:+.1f}%，{ch[0][0]} {ch[0][1]:+.1f}%")
    if not quiet:
        print(f"== {code} 下單前檢查")
        for i in info: print("  ・" + i)
        for w in warn: print("  ⚠ " + w)
        print("  結論：" + ("可執行" if not warn else "只買一半" if len(warn) == 1 else "暫停執行，寫明原因"))
    return warn

def review():
    """每筆交易至今的結果：個股漲跌 vs 加權指數，判定對錯，供找原因寫進 lessons.md。"""
    L = load()
    if not L["trades"]: print("尚無交易"); return
    codes = sorted({t["code"] for t in L["trades"]})
    q = quotes(codes + ["t00"]); tw = q.get("t00", {}).get("last")
    eqtw = {e["date"]: e.get("twii") for e in L["equity"]}
    print(f"加權指數現在 {tw}")
    for t in L["trades"]:
        last = q.get(t["code"], {}).get("last")
        base = t.get("twii") or eqtw.get(t["time"][:10])
        if not last: continue
        r = (last / t["price"] - 1) * 100
        m = (tw / base - 1) * 100 if tw and base else 0.0
        ex = r - m
        good = ex > 0 if t["side"] == "買" else ex < 0
        days = (now().date() - dt.date.fromisoformat(t["time"][:10])).days
        print(f"#{t['id']} {t['time'][:16]} {t['side']} {t['name']}({t['code']}) @{t['price']} → {last}  個股 {r:+.2f}% 大盤 {m:+.2f}% 超額 {ex:+.2f}%  {days}天  {'✓ 對' if good else '✗ 錯'}")
        print(f"    理由：{t['reason']}")
    for c, p in L["positions"].items():
        last = q.get(c, {}).get("last")
        if last: print(f"庫存 {p['name']}({c}) 成本 {p['cost']/p['shares']:.2f} 現價 {last} 報酬 {(last*p['shares']/p['cost']-1)*100:+.2f}%")

def t86_publish(n=5):
    """把最近 n 個交易日的三大法人（全部上市股，精簡版）存到 trading/t86/，App 連不上證交所時用這份。"""
    d0 = os.path.join(HERE, "t86"); os.makedirs(d0, exist_ok=True); got = 0
    for k in range(0, 12):
        d = now().date() - dt.timedelta(days=k)
        if d.weekday() >= 5: continue
        fn = os.path.join(d0, f"{d:%Y%m%d}.json")
        if os.path.exists(fn): got += 1
        else:
            try:
                time.sleep(2.2)
                j = json.loads(get(f"https://www.twse.com.tw/rwd/zh/fund/T86?date={d:%Y%m%d}&selectType=ALLBUT0999&response=json"))
                if j.get("stat") != "OK": continue
                f = j["fields"]; ix = lambda name: f.index(name)
                iF, iD, iT, iE, iA = ix("外陸資買賣超股數(不含外資自營商)"), ix("外資自營商買賣超股數"), ix("投信買賣超股數"), ix("自營商買賣超股數"), ix("三大法人買賣超股數")
                n_ = lambda v: int(v.replace(",", ""))
                rows = [[r[0].strip(), n_(r[iF]) + n_(r[iD]), n_(r[iT]), n_(r[iE]), n_(r[iA])] for r in j["data"]]
                json.dump({"stat": "OK", "date": f"{d:%Y%m%d}", "fields": ["證券代號", "外陸資買賣超股數", "投信買賣超股數", "自營商買賣超股數", "三大法人買賣超股數"], "data": rows},
                          open(fn, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
                got += 1
            except Exception as e: print(f"T86 {d} 失敗：{e}")
        if got >= n: break
    for old in sorted(os.listdir(d0))[:-10]: os.remove(os.path.join(d0, old))

def track_remote():
    s = get(f"{BACKEND}?key={BKEY}&type=kv_get&app=StockRadar&name=track.json&t={int(time.time())}", headers={"User-Agent": "Mozilla/5.0"}).strip()
    if s == "none": return []
    if s.startswith("<") or s.startswith("error"): raise RuntimeError("後台讀取失敗：" + s[:80])
    return json.loads(s).get("list", [])

NEWS_Q = {"0050": "0050 元大台灣50", "2330": "台積電", "2412": "中華電", "2327": "國巨"}
def gnews(q, days=5, n=6):
    import re, html, email.utils
    x = get("https://news.google.com/rss/search?q=" + urllib.parse.quote(q + f" when:{days}d") + "&hl=zh-TW&gl=TW&ceid=TW:zh-Hant", headers={"User-Agent": "Mozilla/5.0"})
    out = []
    for it in re.findall(r"<item>(.*?)</item>", x, re.S)[:n]:
        t = html.unescape(re.search(r"<title>(.*?)</title>", it, re.S).group(1))
        src = re.search(r"<source[^>]*>(.*?)</source>", it, re.S); src = html.unescape(src.group(1)) if src else ""
        if src and t.endswith(" - " + src): t = t[: -len(src) - 3]
        t = t.strip().split("\n")[0][:80]
        pd = re.search(r"<pubDate>(.*?)</pubDate>", it); d = email.utils.parsedate_to_datetime(pd.group(1)).astimezone(TPE).isoformat(timespec="minutes") if pd else ""
        out.append(dict(k="新聞", t=t, s=src, d=d))
    return out

def market_refs():
    refs = []
    for sym, nm in (("^SOX", "費城半導體"), ("^IXIC", "那斯達克"), ("^GSPC", "標普500"), ("TSM", "台積電ADR"), ("^VIX", "VIX")):
        try:
            j = json.loads(get(f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?range=5d&interval=1d", headers={"User-Agent": "Mozilla/5.0"}))
            c = [v for v in j["chart"]["result"][0]["indicators"]["quote"][0]["close"] if v]
            refs.append(dict(k="美股", t=f"{nm} {c[-1]:,.1f}（前日 {(c[-1]/c[-2]-1)*100:+.1f}%，5 日 {(c[-1]/c[0]-1)*100:+.1f}%）"))
        except Exception: pass
    try:
        q = quotes(["t00"]).get("t00") or {}
        if q.get("last") and q.get("prev"): refs.append(dict(k="台股", t=f"加權指數 {q['last']:,.0f}（{(q['last']/q['prev']-1)*100:+.2f}%）"))
    except Exception: pass
    return refs

def track_sync():
    try: t86_publish()
    except Exception as e: print("T86 備份失敗：", e)
    items = track_remote()
    L = load(); T = L.setdefault("track", {})
    codes = [i["c"] for i in items]
    for c in list(T):
        if c not in codes: del T[c]
    for i in items:
        if i.get("m") == "otc": OTC.add(i["c"])
    if not items:
        save(L); print("自選追蹤清單是空的"); return
    d, chips = t86_latest(); q = quotes(codes)
    days = t86_days(3); mrefs = market_refs()
    try: pe = {r["Code"]: r for r in json.loads(get("https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL"))}
    except Exception: pe = {}
    try: rev = {r.get("公司代號"): r for r in json.loads(get("https://openapi.twse.com.tw/v1/opendata/t187ap05_L"))}
    except Exception: rev = {}
    print(f"自選追蹤 {len(items)} 檔（法人資料日 {d}）。這些要優先分析並優先考慮列入交易預告：")
    for i in items:
        c = i["c"]
        x = T.setdefault(c, {"history": []})
        x.update(name=(i.get("n") or "").rstrip("*") or x.get("name") or c, added=i.get("added", ""), tradable=i.get("m", "tse") == "tse")
        try: s = score(c, daily(c)) or {}
        except Exception as e: s = {}; print(f"  {c} 走勢讀取失敗：{e}")
        f, t = chips.get(c, (None, None)); last = (q.get(c) or {}).get("last") or s.get("price")
        x["metrics"] = {k: v for k, v in dict(score=s.get("score"), price=last, rsi=s.get("rsi"), pos52=s.get("pos52"), chg5=s.get("chg5"),
                                               ma20=s.get("ma20"), ma60=s.get("ma60"), volr=s.get("volr"), foreign=f, trust=t).items() if v is not None}
        refs = []
        try: refs += gnews(NEWS_Q.get(c) or f"{x['name']} {c}")
        except Exception: pass
        refs += mrefs
        ch3 = [(dd, t.get(c)) for dd, t in days if t.get(c)]
        if ch3: refs.append(dict(k="法人", t="；".join(f"{dd:%m/%d}({'一二三四五六日'[dd.weekday()]}) 外資{v[0]:+,} 投信{v[1]:+,} 合計{v[2]:+,} 張" for dd, v in ch3)))
        p_, r_ = pe.get(c, {}), rev.get(c, {})
        if p_.get("PEratio"): refs.append(dict(k="基本面", t=f"本益比 {p_['PEratio']}、殖利率 {p_.get('DividendYield')}%、股價淨值比 {p_.get('PBratio')}"))
        if r_.get("資料年月"):
            try: refs.append(dict(k="基本面", t=f"{r_['資料年月'][:-2]}/{r_['資料年月'][-2:]} 月營收 年增 {float(r_['營業收入-去年同月增減(%)']):+.1f}%、累計年增 {float(r_['累計營業收入-前期比較增減(%)']):+.1f}%"))
            except Exception: pass
        if s: refs.append(dict(k="技術面", t=f"收 {s.get('price')}、月線 {s.get('ma20')}、季線 {s.get('ma60')}、RSI {s.get('rsi')}、52 週位置 {s.get('pos52')}%、5 日 {s.get('chg5'):+}%、量比 {s.get('volr')}"))
        x["auto_refs"] = refs
        pl = [p for p in L.get("plans", []) if p["code"] == c and p["status"] in ("待執行", "部分成交")]
        pos = L["positions"].get(c)
        m = x["metrics"]
        print(f"  {x['name']}({c}){'' if x['tradable'] else ' 上櫃・只分析'} 現價 {last} 技術 {m.get('score')} RSI {m.get('rsi')} 52週 {m.get('pos52')}% 5日 {m.get('chg5')}% "
              f"月線 {m.get('ma20')} 季線 {m.get('ma60')} 外資 {f} 投信 {t}"
              + (f" 庫存 {pos['shares']} 股" if pos else "") + (" 預告 " + ",".join(f"#{p['id']}{p['side']}≤{p['limit']}" if p['side'] == '買' else f"#{p['id']}{p['side']}{p['limit']}" for p in pl) if pl else "")
              + f"  上次分析 {x.get('updated', '—')[:16]} {x.get('stance', '')}{x.get('action', '')}")
    try:
        r = get(f"{BACKEND}?key={BKEY}&type=kv_get&app=StockRadar&name=analyze_request.json&t={int(time.time())}", headers={"User-Agent": "Mozilla/5.0"}).strip()
        if r.startswith("{"):
            r = json.loads(r); last = L.get("track_request_seen", "")
            if r.get("codes") and r.get("at", "") > last:
                print(f"★ 使用者 {r['at'][5:16].replace('T', ' ')} 在 App 按了「立即分析」：{', '.join(r.get('codes', []))} → 這次要完整重新分析這些股票並用 track set 更新")
                L["track_request_seen"] = r["at"]
    except Exception: pass
    save(L)

def track_set(code, ch, note):
    L = load(); x = L.setdefault("track", {}).get(code)
    if x is None: print(f"{code} 不在追蹤清單，先跑 track sync"); return
    for k in ("stance", "action", "summary", "scores", "why", "levels"):
        if k in ch: x[k] = ch[k]
    # 參考資料：track sync 自動收集的新聞／美股／法人／基本面／技術面，加上分析時另外參考的（ch["refs"]，如台指夜盤、法說會、同業）
    x["refs"] = x.get("auto_refs", []) + ch.get("refs", [])
    x["refs_at"] = now().isoformat(timespec="minutes")
    x["updated"] = now().isoformat(timespec="seconds"); d = now().date().isoformat()
    h = dict(date=d, stance=x.get("stance", ""), action=x.get("action", ""), price=(x.get("metrics") or {}).get("price"), note=note)
    x["history"] = [e for e in x.get("history", []) if e["date"] != d] + [h]
    save(L); print(f"已更新 {x['name']}({code})：{x.get('stance')} {x.get('action')}")

if __name__ == "__main__":
    a = sys.argv[1:]
    if not a or a[0] == "status": status()
    elif a[0] == "screen": screen(a[1] if len(a) > 1 else 120)
    elif a[0] == "quote": print(json.dumps(quotes(a[1:]), ensure_ascii=False, indent=1))
    elif a[0] in ("buy", "sell"): order("買" if a[0] == "buy" else "賣", a[1], a[2], " ".join(a[3:]) or "—")
    elif a[0] == "journal":
        L = load(); d = now().date().isoformat()
        L["journal"] = [j for j in L["journal"] if j["date"] != d] + [dict(date=d, text=" ".join(a[1:]))]; save(L)
    elif a[0] == "review": review()
    elif a[0] == "check": [check(c) for c in a[1:]]
    elif a[0] == "plan":
        if a[1] == "add": plan_add(json.load(sys.stdin))
        elif a[1] == "list": plan_list()
        elif a[1] == "adjust": plan_adjust(a[2], json.loads(a[3]), a[4] if len(a) > 4 else "")
        elif a[1] == "close": plan_close(a[2], a[3], a[4] if len(a) > 4 else "", a[5] if len(a) > 5 else None)
    elif a[0] == "mark": print(mark()[0])
    elif a[0] == "track":
        if a[1] == "sync": track_sync()
        elif a[1] == "set": track_set(a[2], json.loads(a[3]), a[4] if len(a) > 4 else "")
    else: print(__doc__)
