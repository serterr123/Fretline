"""Existing editor tests start with a saved, single-guitar 0.3 library."""
from pathlib import Path
tabs=(Path(__file__).resolve().parents[1]/'web/tabs.js').read_text()
editor_session="""(()=>{
 localStorage.setItem('fretline-tour-seen','1')
 localStorage.setItem('fretline-launch','sheet')
 if(!localStorage.getItem('fretline-v1')){
 """+tabs+"""
 localStorage.setItem('fretline-v1',JSON.stringify({songs:[demo()],active:0}))
 }
})()"""
