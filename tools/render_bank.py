"""Rebuild web/vendor/fluid.bank from the MIT-licensed FluidR3_GM.sf2.
Usage: python3 tools/render_bank.py path/to/FluidR3_GM.sf2
Requires libfluidsynth 3, ffmpeg and numpy. Not needed for normal builds.
"""
import ctypes as C
import json
from pathlib import Path
import subprocess
import sys
import numpy as np

rate=32000
lib=C.CDLL('libfluidsynth.so.3')
P,I,S,F=C.c_void_p,C.c_int,C.c_char_p,C.c_double
def api(name,out,*args):
    f=getattr(lib,name)
    f.restype,f.argtypes=out,list(args)
    return f

settings=api('new_fluid_settings',P)()
for key in [b'synth.reverb.active',b'synth.chorus.active']:
    api('fluid_settings_setint',I,P,S,I)(settings,key,0)
api('fluid_settings_setnum',I,P,S,F)(settings,b'synth.sample-rate',rate)
synth=api('new_fluid_synth',P,P)(settings)
bank=api('fluid_synth_sfload',I,P,S,I)(synth,sys.argv[1].encode(),1)
assert bank>=0
select=api('fluid_synth_program_select',I,P,I,I,I,I)
silence=api('fluid_synth_all_sounds_off',I,P,I)
note=api('fluid_synth_noteon',I,P,I,I,I)
render=api('fluid_synth_write_float',I,P,I,P,I,I,P,I,I)
def sample(pitch,seconds):
    silence(synth,0)
    assert note(synth,0,pitch,104)==0
    data=np.zeros((round(rate*seconds),2),dtype=np.float32)
    assert render(synth,len(data),data.ctypes.data,0,2,data.ctypes.data,1,2)==0
    mono=data.mean(axis=1)
    peak=np.max(abs(mono))
    level=np.sqrt(np.mean(mono[:rate//3]**2))
    if peak<0.00001: return None
    mono*=min(.85/peak,.14/max(level,.0001))
    mono[-2400:]*=np.linspace(1,0,2400)
    return mono
index=[]
data=bytearray()
for program in range(129):
    assert select(synth,0,bank,128 if program==128 else 0,program%128)==0
    if program==128: keys,span=range(35,82),1.75
    elif 24<=program<32: keys,span=range(36,89,4),3.25
    elif 32<=program<40: keys,span=range(24,69,4),2.75
    elif program in (0,4): keys,span=range(24,97,6),3.25
    else: keys,span=range(36,85,12),2.5
    samples={k:x for k in keys if (x:=sample(k,span)) is not None}
    if not samples: raise ValueError(program)
    raw=np.concatenate(list(samples.values()))
    encoded=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(rate),'-ac','1','-i','-',
        '-c:a','libvorbis','-q:a','4','-f','ogg','-'],input=raw.tobytes(),stdout=subprocess.PIPE,check=True).stdout
    index.append([len(data),len(encoded),list(samples),span])
    data.extend(encoded)
    if program%20==0:print(program,len(data),flush=True)
target=Path(__file__).resolve().parents[1]/'web/vendor/fluid.bank'
target.write_bytes(json.dumps(index,separators=(',',':')).encode()+b'\n'+data)
print(target,len(data))
