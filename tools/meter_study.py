"""Generate an original GP5 regression score using PyGuitarPro 0.11."""
from pathlib import Path
import guitarpro as gp
from guitarpro import models as m
score=m.Song(tempo=120)
for i in range(3):score.newMeasure()
for j,bar in enumerate(score.tracks[0].measures):
 v=bar.voices[0]
 bar.header.number=j+1
 if j==0:bar.header.isRepeatOpen=True
 if j==1:bar.header.repeatClose=1;bar.header.repeatAlternative=1
 if j==2:bar.header.repeatAlternative=2
 num=[4,3,7,6][j]
 den=[4,4,8,8][j]
 bar.header.timeSignature=m.TimeSignature(num,m.Duration(den))
 for k in range(num):
  beat=m.Beat(v,duration=m.Duration(den),status=m.BeatStatus.normal)
  n=m.Note(beat,value=k,string=2,type=m.NoteType.normal)
  if k==0 and j in [1,2]:beat.effect.mixTableChange=m.MixTableChange(tempo=m.MixTableItem(90 if j==1 else 150))
  beat.notes.append(n);v.beats.append(beat)
gp.write(score,str(Path(__file__).resolve().parents[1]/'build'/'mixed.gp5'),version=(5,1,0))
