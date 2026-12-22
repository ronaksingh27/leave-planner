"""One-off: OCR page images of the notifications into data/raw/ocr/*.txt (grid lines removed first).
Usage: python3 scripts/ocr_pages.py <image-dir>. The text files are committed; CI compares them with data/holidays."""
import sys,glob,cv2,numpy as np,pytesseract
P={"central":"c6osjc 30w3m4 7gkk4a c5rd3y x692g3","tamil-nadu":"gskbyx kxce29","gujarat":"hxs3mq psjqhj c4r1zb","west-bengal":"f9pn6e b50rug 0lxqf3 agjpit",
"kerala":"ushc3r ki3k3f","karnataka":"u0quob f52ovn tmp51d","haryana":"yvkb53 j1f9k2 blp3ag zvbwwi","delhi":"x1cntp gprf9w pa72i4"}
for slug,ids in P.items():
    out=[]
    for i in ids.split():
        f=glob.glob(f"{sys.argv[1]}/*-{i}-*")[0]; im=cv2.imread(f,0); s=im.shape[1]/1211
        im=im[int(68*s):,int(364*s):int(1184*s)]; im=cv2.resize(im,None,fx=3,fy=3,interpolation=cv2.INTER_CUBIC)
        bw=255-cv2.threshold(im,0,255,cv2.THRESH_BINARY+cv2.THRESH_OTSU)[1]
        for k in ((150,1),(1,90)):
            ln=cv2.morphologyEx(bw,cv2.MORPH_OPEN,np.ones((k[1],k[0]),np.uint8)); bw=cv2.subtract(bw,cv2.dilate(ln,np.ones((5,5),np.uint8)))
        for psm in (6,4,11): out.append(f"### page {i} psm {psm}\n"+pytesseract.image_to_string(255-bw,config=f"--psm {psm} -c preserve_interword_spaces=1"))
    if slug in("central","delhi","kerala"):  # hard-to-read scans: also read each table row on its own
        for i in ids.split():
            f=glob.glob(f"{sys.argv[1]}/*-{i}-*")[0]; g=cv2.imread(f,0); s=g.shape[1]/1211; g=g[int(68*s):,int(364*s):int(1184*s)]
            for dy in range(0,g.shape[0]-int(40*s),int(11*s)):
                r=cv2.copyMakeBorder(cv2.resize(g[dy:dy+int(34*s)],None,fx=3,fy=3,interpolation=cv2.INTER_CUBIC),20,20,20,20,cv2.BORDER_CONSTANT,value=255)
                t=pytesseract.image_to_string(r,config="--psm 6").strip().replace("\n","\n")
                if t: out.append(t)
    open(f"data/raw/ocr/{slug}.txt","w").write("\n".join(out))
