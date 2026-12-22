"""Second, independent transcription: rows are re-read from the OCR text by this script and compared
with data/holidays. A date+weekday pair read by OCR that is missing from the data, or a central row
not found by OCR, fails the build."""
import re,json,sys,datetime as D
MON="january february march april may june july august september october november december".split()
WD="monday tuesday wednesday thursday friday saturday sunday".split()
SAKA="chaitra vaisakha jyaishtha ashadha sravana bhadra asvina kartika agrahayana pausha magha phalguna".split()
bad=0
def rows(t):
    got={}
    for ln in t.lower().splitlines():
        ln=re.sub(r"[|\[\]{}()_~=—«»\"']"," ",ln); w=next((i for i,x in enumerate(WD) if x in ln or (x=="thursday" and "thrusday" in ln)),None)
        m=re.search(r"\b(%s)\W{0,8}(\d{1,2})\b"%"|".join(MON),ln); d=None
        if m: d=(int(m[2]),MON.index(m[1])+1)
        else:
            m=re.search(r"\b(\d{1,2})\s?(?:st|nd|rd|th|[^\w\s]{1,3}|%%|\")?\W{0,3}(%s)"%"|".join(MON),ln)
            if m: d=(int(m[1]),MON.index(m[2])+1)
            else:
                m=re.search(r"\b(\d{1,2})[.\-](\d{1,2})[.\-]2027",ln)
                if m: d=(int(m[1]),int(m[2]))
        if not d: continue
        try: x=D.date(2027,d[1],d[0])
        except ValueError: continue
        s=re.search(r"(%s)\D{0,8}(\d{1,2})\b"%"|".join(SAKA),ln)
        got.setdefault(x.isoformat(),[]).append((w,(s[1].capitalize()+" "+str(int(s[2]))) if s else None))
    return got
for slug in "central delhi tamil-nadu gujarat west-bengal kerala karnataka haryana".split():
    data=json.load(open(f"data/holidays/{slug}.json"))["holidays"]; got=rows(open(f"data/raw/ocr/{slug}.txt").read())
    dates={}; [dates.setdefault(h["date"],[]).append(h) for h in data]
    # confirmed = OCR read this date together with its true weekday
    conf={d for d,v in got.items() if any(w==D.date.fromisoformat(d).weekday() for w,_ in v)}
    if slug=="karnataka": conf=set(got)  # weekdays are printed in Kannada, so dates only
    if slug=="karnataka": conf-={"2027-01-24","2027-03-07","2027-03-21","2027-03-27","2027-04-11","2027-11-14"}  # restricted festivals the annexure note says are left off the list (Sundays / 4th Saturday)
    miss=sorted(set(dates)-conf); extra=sorted(conf-set(dates)-{"2027-04-01"})  # 1 April is the bank-closing day, left out on purpose
    sk=[(d,s) for d in conf&set(dates) for _,s in got[d] if s and any("saka" in h for h in dates[d]) and s in [h.get("saka") for h in dates[d]]]
    print(f"{slug:12} dates in data {len(dates):3}  confirmed by OCR {len(set(dates)&conf):3}  Saka date also confirmed {len({d for d,_ in sk}):3}  not read {miss}  extra {extra}")
    if extra or (slug=="central" and miss): bad=1
# Telangana: text layer of the order itself, not OCR
t=open("data/raw/telangana.txt").read(); data=json.load(open("data/holidays/telangana.json"))["holidays"]
a={(m[1],m[2]) and f"2027-{m[2]}-{m[1]}" for m in re.finditer(r"\b(\d\d)[-.](\d\d)[-.]2027",t)}; b={h["date"] for h in data}
print("telangana    text layer dates",len(a),"data",len(b),"difference",sorted(a^b)); bad|=bool(a^b)
sys.exit(bad)
