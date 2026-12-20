// The sheet and mixer use written steps. The seek bar and audio clock use
// elapsed steps, including repeat passes. No duplication of editable notes.
let elapsedStep=0
function playLength(){
 const width=groups()*gridWidth()
 return length()+(song.repeats||[]).reduce((sum,[a,b,n])=>sum+(b-a+1)*width*(n-1),0)
}
function writtenAt(position){
 if(!song.repeats)return position
 const width=groups()*gridWidth()
 for(const [a,b,n] of song.repeats){
  const first=a*width,span=(b-a+1)*width
  if(position<first)break
  if(position<first+n*span)return first+(position-first)%span
  position-=span*(n-1)
 }
 return position
}
function firstPass(position){
 const width=groups()*gridWidth()
 return position+(song.repeats||[]).reduce((sum,[a,b,n])=>sum+(position>=(b+1)*width?(b-a+1)*width*(n-1):0),0)
}
function repeatBadge(block){
 if(!song.repeats)return ''
 const marks=[]
 for(const [a,b,n] of song.repeats){
  if(block===a*groups())marks.push('Repeat start')
  if(block===(b+1)*groups()-1)marks.push('↶ '+(a+1)+' ×'+n)
 }
 return marks.length?'<span class="repeatBadge">'+marks.join(' ')+'</span>':''
}
