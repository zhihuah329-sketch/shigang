const fs=require('fs'),{createCanvas}=require('../kit/node_modules/@napi-rs/canvas')
const sizes=[16,20,24,32,40,48,64,96,128,256]
function logo(size){
 const canvas=createCanvas(size,size),g=canvas.getContext('2d')
 g.scale(size/256,size/256)
 const base=g.createLinearGradient(25,0,225,252)
 base.addColorStop(0,'#18baa3');base.addColorStop(.58,'#087e79');base.addColorStop(1,'#06434f')
 g.beginPath();g.roundRect(3,3,250,250,59);g.fillStyle=base;g.fill();g.clip()
 function shape(color,pts){
  g.beginPath();for(const [x,y] of pts)g.lineTo(x,y)
  g.closePath();g.fillStyle=color;g.fill()
 }
 shape('#0a445538',[[208,44],[270,117],[270,268],[194,268],[93,163]])
 shape('#d5fff7',[[32,110],[214,44],[154,217],[111,150]])
 shape('#fff',[[32,110],[214,44],[98,136]])
 shape('#64e6cf',[[98,136],[214,44],[122,153],[98,189]])
 shape('#269d9b',[[98,189],[122,153],[132,172]])
 shape('#fff',[[122,153],[214,44],[154,217]])
 shape('#ffe29b',[[67,42],[73,58],[89,64],[73,70],[67,86],[61,70],[45,64],[61,58]])
 return canvas.toBuffer('image/png')
}
const header=Buffer.alloc(6+16*sizes.length),parts=[]
header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
let offset=header.length
sizes.forEach((s,i)=>{
 const p=logo(s),a=6+16*i;header[a]=header[a+1]=s%256
 header.writeUInt16LE(1,a+4);header.writeUInt16LE(32,a+6)
 header.writeUInt32LE(p.length,a+8);header.writeUInt32LE(offset,a+12)
 parts.push(p);offset+=p.length
})
fs.writeFileSync('Shigang.ico',Buffer.concat([header,...parts]))
fs.writeFileSync('Shigang.png',parts.at(-1))
module.exports='data:image/png;base64,'+parts.at(-1).toString('base64')
