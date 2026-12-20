"""Generate an original GP5 exercise with PyGuitarPro 0.11."""
from pathlib import Path
import guitarpro as gp
from guitarpro import models as m
score=m.Song(title='Rapid picking',tempo=100)
lead=score.tracks[0]
lead.name='Lead'
lead.channel.instrument=30
v=lead.measures[0].voices[0]
def add(fret,length,**kwargs):
 beat=m.Beat(v,duration=m.Duration(length),status=m.BeatStatus.normal)
 n=m.Note(beat,value=fret,string=2,type=m.NoteType.normal)
 for k,x in kwargs.items():setattr(n.effect,k,x)
 beat.notes.append(n)
 v.beats.append(beat)
add(5,4,trill=m.TrillEffect(8,m.Duration(32)))
add(7,4,tremoloPicking=m.TremoloPickingEffect(m.Duration(16)))
for f in [5,7,8,7,5,7,8,10]:add(f,32)
add(8,8,vibrato=True)
add(7,16,ghostNote=True)
add(5,16,letRing=True)
path=Path(__file__).resolve().parents[1]/'build'/'rapid.gp5'
gp.write(score,str(path),version=(5,1,0))
# The second file tests a percussive dead string alongside pitched notes.
v.beats[2].notes[0].type=m.NoteType.dead
gp.write(score,str(path.with_name('dead.gp5')),version=(5,1,0))
