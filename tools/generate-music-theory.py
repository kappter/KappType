#!/usr/bin/env python3
"""Generate KappSight's original music-theory diagram bank; write JS to stdout.

Run with Python 3, Pillow, and DejaVu Sans installed:
  python3 tools/generate-music-theory.py > KappSight/assets/public-music-theory.js
No external assets, network requests, or copyrighted compositions are used.
"""
import base64
import csv
import io
import json
from PIL import Image, ImageDraw, ImageFont

WIDTH, HEIGHT = 640, 400
S = 2
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
BG, PANEL, INK, MUTED = "#f3f4f6", "#ffffff", "#26334b", "#586477"
BLUE, ROOT, PALE = "#2465c7", "#b44916", "#dbeafe"

def font(size, bold=False):
    return ImageFont.truetype(BOLD if bold else FONT, int(size*S))

def canvas(title, sub):
    im = Image.new("RGB", (WIDTH*S, HEIGHT*S), BG)
    d = ImageDraw.Draw(im)
    rect(d,(18,18,622,382), PANEL, radius=22)
    text(d,(36,37),title,16,MUTED,True)
    text(d,(36,64),sub,17,INK)
    line(d,(36,93,604,93),"#d6dce5",2)
    return im, d

def text(d,xy,value,size=22,color=INK,bold=False,anchor=None):
    d.text(tuple(int(x*S) for x in xy),str(value),font=font(size,bold),fill=color,anchor=anchor)

def rect(d,box,fill,outline=None,width=1,radius=0):
    box=tuple(round(x*S) for x in box)
    if radius:
        d.rounded_rectangle(box,radius=round(radius*S),fill=fill,outline=outline,width=round(width*S))
    else:
        d.rectangle(box,fill=fill,outline=outline,width=round(width*S))
def line(d,coords,fill=INK,width=3):
    d.line(tuple(round(x*S) for x in coords),fill=fill,width=round(width*S))
def ell(d,box,fill,outline=None,width=1):
    d.ellipse(tuple(round(x*S) for x in box),fill=fill,outline=outline,width=round(width*S))

def png(im):
    im=im.resize((WIDTH, HEIGHT),Image.Resampling.LANCZOS).quantize(colors=64)
    b=io.BytesIO()
    im.save(b,format="PNG",optimize=True)
    raw=b.getvalue()
    # Decode every generated diagram, not just its file signature.
    with Image.open(io.BytesIO(raw)) as decoded:
        decoded.load()
        assert decoded.size==(WIDTH, HEIGHT)
    return "data:image/png;base64,"+base64.b64encode(raw).decode("ascii")

# All modes use the user's G-major pitch collection and a different tonal center.
pitches=["G","A","B","C","D","E","F♯"]
modes=[
 ("Ionian mode","major mode|G Ionian","G Ionian has the major-scale sequence W W H W W W H.","Look for half steps after scale degrees 3 and 7."),
 ("Dorian mode","A Dorian","A Dorian is a minor mode with a natural sixth: W H W W W H W.","Minor third, but a natural sixth above the tonal center."),
 ("Phrygian mode","B Phrygian","B Phrygian has a minor second above its root: H W W W H W W.","Its first two notes are only one semitone apart."),
 ("Lydian mode","C Lydian","C Lydian is a major mode with a raised fourth: W W W H W W H.","Three consecutive whole steps open this bright-sounding mode."),
 ("Mixolydian mode","D Mixolydian","D Mixolydian is a major mode with a lowered seventh: W W H W W H W.","Its seventh sits a whole step below the root."),
 ("Aeolian mode","natural minor mode|E Aeolian","E Aeolian is the natural minor scale: W H W W H W W.","Both the third and sixth scale degrees are lowered relative to major."),
 ("Locrian mode","F# Locrian|F♯ Locrian","F-sharp Locrian has a minor second and diminished fifth: H W W H W W W.","Its root-to-fifth interval spans six semitones."),
]
whole_half=[2,2,1,2,2,2,1]
def mode_diagram(i):
    im,d=canvas("SCALE PATTERN","Read from the orange tonal center to its octave.")
    notes=[pitches[(i+j)%7] for j in range(8)]
    steps=[whole_half[(i+j)%7] for j in range(7)]
    xs=[60+j*74 for j in range(8)]
    for j,n in enumerate(notes):
        color=ROOT if j in (0,7) else BLUE
        ell(d,(xs[j]-23,160,xs[j]+23,206),color)
        text(d,(xs[j],183),n,20,"#ffffff",True,"mm")
        text(d,(xs[j],224),str(j+1),14,MUTED,False,"mm")
        if j<7:
            x=(xs[j]+xs[j+1])/2
            line(d,(xs[j]+24,183,xs[j+1]-24,183),"#8da1bd",2)
            text(d,(x,143),"W" if steps[j]==2 else "H",18,INK,True,"mm")
    text(d,(320,288),"W = whole step   •   H = half step",17,MUTED,False,"mm")
    text(d,(320,326),"All notes are from the same pitch collection.",16,MUTED,False,"mm")
    return im

# The keyboard has a full C-to-C octave. Active pitches are labeled, not the answer.
white=[0,2,4,5,7,9,11,12]
black=[1,3,6,8,10]
white_xy={p:40+i*70 for i,p in enumerate(white)}
black_xy={p:white_xy[p-1]+49 for p in black}
def keyboard(kind, active):
    title="PITCH DISTANCE" if kind=="interval" else "PITCH COLLECTION"
    sub="Identify the interval between the two marked notes." if kind=="interval" else "Identify the chord formed by the marked notes together."
    im,d=canvas(title,sub)
    y0,y1=120,286
    def color(p,default): return ROOT if p==0 else BLUE if p in active else default
    for p,x in white_xy.items():
        rect(d,(x,y0,x+70,y1),color(p,"#fafafa"),"#34445c",2,0)
    for p,x in black_xy.items():
        rect(d,(x,y0,x+42,219),color(p,"#273347"),"#101827",2,3)
    for p,name in active.items():
        if p in white_xy:
            x=white_xy[p]+35; y=263
        else:
            x=black_xy[p]+21; y=197
        text(d,(x,y),name,19,"#ffffff",True,"mm")
    text(d,(320,322),"Orange = root     Blue = "+("upper note" if kind=="interval" else "other chord tones"),17,MUTED,False,"mm")
    return im

intervals=[
 (1,"D♭","Minor second","semitone|half step|minor 2nd","One semitone separates the pitches, C to D-flat.","The very next chromatic key."),
 (2,"D","Major second","whole tone|whole step|major 2nd","Two semitones separate the pitches, C to D.","There is one unplayed semitone between these notes."),
 (3,"E♭","Minor third","minor 3rd","Three semitones separate C and E-flat.","The lower third in a minor triad."),
 (4,"E","Major third","major 3rd","Four semitones separate C and E.","The third of a major triad."),
 (5,"F","Perfect fourth","perfect 4th","Five semitones separate C and F.","The inversion of a perfect fifth."),
 (6,"F♯","Tritone","augmented fourth|augmented 4th","Six semitones separate C and F-sharp, an augmented fourth or tritone. A diminished fifth sounds the same in equal temperament.","Exactly half an octave."),
 (7,"G","Perfect fifth","perfect 5th","Seven semitones separate C and G.","The consonant outer interval of major and minor triads."),
 (8,"A♭","Minor sixth","minor 6th","Eight semitones separate C and A-flat.","The inversion of a major third."),
 (9,"A","Major sixth","major 6th","Nine semitones separate C and A.","The inversion of a minor third."),
 (10,"B♭","Minor seventh","minor 7th","Ten semitones separate C and B-flat.","A whole step short of an octave."),
 (11,"B","Major seventh","major 7th","Eleven semitones separate C and B.","A half step short of an octave."),
 (12,"C","Perfect octave","octave|perfect 8th","Twelve semitones separate two Cs; they have the same pitch class.","The same letter name at the next register."),
]
chords=[
 ({0:"C",4:"E",7:"G"},"Major triad","major chord|C major","A root, major third, and perfect fifth: C E G.","The lower third spans four semitones."),
 ({0:"C",3:"E♭",7:"G"},"Minor triad","minor chord|C minor","A root, minor third, and perfect fifth: C E-flat G.","The lower third spans three semitones."),
 ({0:"C",3:"E♭",6:"G♭"},"Diminished triad","diminished chord|C diminished","A root, minor third, and diminished fifth: C E-flat G-flat.","Stack two minor thirds."),
 ({0:"C",4:"E",8:"G♯"},"Augmented triad","augmented chord|C augmented","A root, major third, and augmented fifth: C E G-sharp.","Stack two major thirds."),
 ({0:"C",4:"E",7:"G",10:"B♭"},"Dominant seventh chord","dominant seventh|C7","A major triad plus a minor seventh: C E G B-flat.","The upper pitch is a whole step below the root octave."),
 ({0:"C",4:"E",7:"G",11:"B"},"Major seventh chord","major seventh harmony|Cmaj7","A major triad plus a major seventh: C E G B.","A major triad with the next leading tone at the top."),
 ({0:"C",3:"E♭",7:"G",10:"B♭"},"Minor seventh chord","minor seventh harmony|Cm7","A minor triad plus a minor seventh: C E-flat G B-flat.","Both the third and seventh are lowered relative to major."),
]
# Single symbols at the same staff position to isolate note value.
durations=[
 ("Whole note","semibreve","In common time, a whole note lasts four quarter-note beats.","Open notehead and no stem."),
 ("Half note","minim","A half note lasts two quarter-note beats.","Open notehead with a stem."),
 ("Quarter note","crotchet","A quarter note lasts one beat when the quarter note is the beat unit.","Solid notehead with a stem."),
 ("Eighth note","quaver","An eighth note is half the duration of a quarter note.","One flag on the stem."),
]
def note_diagram(i):
    im,d=canvas("RHYTHMIC NOTATION","Identify the duration shown by the single note symbol.")
    for y in (143,175,207,239,271):
        line(d,(100,y,540,y),"#6b778c",2)
    # Mid-staff head; draw with a stem to its right where required.
    ell(d,(288,191,348,223),INK if i>=2 else PANEL,INK,4)
    if i:
        line(d,(346,205,346,121),INK,5)
    if i==3:
        d.line(tuple(round(x*S) for x in (346,121,366,145,379,164,380,183,371,196)),fill=INK,width=round(6*S),joint="curve")
    text(d,(320,332),"Read shape, fill, stem and flag.",17,MUTED,False,"mm")
    return im

def csv_bank(rows,identifier,label,description):
    assert len(rows)==30 and len({r[0] for r in rows})==len({r[1] for r in rows})==30
    buf=io.StringIO(newline="")
    writer=csv.writer(buf,lineterminator="\r\n")
    writer.writerow(["term","photo","aliases","definition","hint"])
    writer.writerows(rows)
    return {"id":identifier,"label":label,"count":len(rows),"description":description,"csvText":buf.getvalue()}

rows=[]
def add(term,im,aliases,definition,hint):
    rows.append([term,png(im),aliases,definition,hint])
for i,(term,aliases,definition,hint) in enumerate(modes):
    add(term,mode_diagram(i),aliases,definition,hint)
for p,pitch,term,aliases,definition,hint in intervals:
    add(term,keyboard("interval",{0:"C",p:pitch}),aliases,definition,hint)
for active,term,aliases,definition,hint in chords:
    add(term,keyboard("chord",active),aliases,definition,hint)
for i,(term,aliases,definition,hint) in enumerate(durations):
    add(term,note_diagram(i),aliases,definition,hint)
fundamentals=csv_bank(rows,"music-theory-fundamentals","Music Theory — Fundamentals",
    "Original diagrams: 7 G-family modes, 12 intervals, 7 chord qualities, 4 rhythmic symbols")

# A two-octave piano view with NO pitch names or answer text.
# The tonic and doubled octave get a white ring; the other six scale degrees
# get a small white dot, so the distinction does not depend on color alone.
# Each pitch is determined by the parent major collection, not hand-entered
# note positions. All roots are chosen from sharp-only major collections.
PC_NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"]
MAJOR=[0,2,4,5,7,9,11]
MODE_NAMES=["Ionian","Dorian","Phrygian","Lydian","Mixolydian","Aeolian","Locrian"]
PARENTS=[7,0,2,9,4] # G, C, D, A, E
def modal_diagram(root,i):
    steps=whole_half[i:]+whole_half[:i]
    offsets=[0]
    for step in steps: offsets.append(offsets[-1]+step)
    assert sum(steps)==12 and len(set(offsets))==8
    active={root+offset for offset in offsets}
    tonic={root,root+12}
    im,d=canvas("ROOT + MODE","Name the tonic and mode represented by the marked scale.")
    whites=[p for p in range(25) if p%12 in (0,2,4,5,7,9,11)]
    blacks=[p for p in range(25) if p%12 in (1,3,6,8,10)]
    x0=35; w=38; bh=95
    wx={p:x0+j*w for j,p in enumerate(whites)}
    bx={p:wx[p-1]+w*0.70 for p in blacks}
    def color(p,default): return ROOT if p in tonic else BLUE if p in active else default
    for p,x in wx.items():
        rect(d,(x,130,x+w,290),color(p,"#fafafa"),"#34445c",1.6)
    for p,x in bx.items():
        rect(d,(x,130,x+w*0.60,130+bh),color(p,"#273347"),"#101827",1.7,2)
    for p in sorted(active):
        x=wx[p]+w/2 if p in wx else bx[p]+w*0.30
        y=273 if p in wx else 211
        if p in tonic:
            ell(d,(x-8,y-8,x+8,y+8),None,"#ffffff",3)
        else:
            ell(d,(x-3.8,y-3.8,x+3.8,y+3.8),"#ffffff")
    ell(d,(66,323,94,351),ROOT)
    ell(d,(72,329,88,345),None,"#ffffff",3)
    text(d,(106,337),"Tonic + octave",16,INK,False,"lm")
    ell(d,(350,323,378,351),BLUE)
    ell(d,(360,333,368,341),"#ffffff")
    text(d,(390,337),"Other scale tones",16,INK,False,"lm")
    return im

rows=[]
for family in PARENTS:
    for i,offset in enumerate(MAJOR):
        if len(rows)>=30: break
        root=(family+offset)%12
        mode=MODE_NAMES[i]
        rootname=PC_NAMES[root]
        term=rootname+" "+mode
        spellings=[rootname+" "+mode+" mode"]
        if "#" in rootname: spellings.append(term.replace("#","♯"))
        if i==0: spellings.append(rootname+" major")
        if i==5: spellings.append(rootname+" natural minor")
        # Romanized spellings/aliases don't reveal answers in the question.
        defn=term+" is relative to "+PC_NAMES[family]+" major. Its ascending whole/half step pattern is "+" ".join("W" if step==2 else "H" for step in whole_half[i:]+whole_half[:i])+"."
        add(term,modal_diagram(root,i),"|".join(spellings),defn,
            "Find the circled tonal center using the black-key groups. Then count semitones between the marked keys through the upper circle.")
assert len(rows)==30
root_modes=csv_bank(rows,"music-theory","Music Theory — Root + Mode",
    "30 unlabeled piano diagrams with a marked tonal center; identify both the root and the mode")

print("/* Original educational diagrams. Regenerate with tools/generate-music-theory.py. */")
print("(window.KAPPSIGHT_PUBLIC_SETS = window.KAPPSIGHT_PUBLIC_SETS || []).push("+
      json.dumps(root_modes,ensure_ascii=False,separators=(",",":"))+","+
      json.dumps(fundamentals,ensure_ascii=False,separators=(",",":"))+");")
