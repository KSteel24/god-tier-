import {mkdirSync,writeFileSync} from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
import {buildQr} from '../src/lib/qr';

type P=[number,number];
const DAYS:Record<string,P[]>={
 tokio:[[35.7148,139.7967],[35.6655,139.7707],[35.6595,139.7005],[35.6764,139.6993]],
 kyoto:[[35.0345,135.7185],[35.0050,135.7650],[34.9949,135.7850]],
 osaka:[[34.6687,135.5013],[34.6873,135.5262],[34.6525,135.5063]],
};
const url=(p:P[])=>'https://www.google.com/maps/dir/'+p.map(([a,b])=>a.toFixed(4)+','+b.toFixed(4)).join('/');
const QUIET=4,SCALE=8;

function chunk(type:string,data:Buffer):Buffer{
 const t=Buffer.from(type,'ascii'),len=Buffer.alloc(4);len.writeUInt32BE(data.length);
 const c=Buffer.alloc(4);c.writeUInt32BE(crc32(Buffer.concat([t,data]))>>>0);
 return Buffer.concat([len,t,data,c]);
}
function png(gray:Uint8Array,w:number,h:number):Buffer{
 const raw=Buffer.alloc((w+1)*h);
 for(let y=0;y<h;y++){raw[y*(w+1)]=0;Buffer.from(gray.buffer,y*w,w).copy(raw,y*(w+1)+1)}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=0;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}

mkdirSync(new URL('./out/',import.meta.url),{recursive:true});
const expected:Record<string,string>={};
for(const [name,pts] of Object.entries(DAYS)){
 const text=url(pts),q=buildQr(text,'M'),dim=(q.size+2*QUIET)*SCALE,gray=new Uint8Array(dim*dim).fill(255);
 q.modules.forEach((row,y)=>row.forEach((on,x)=>{if(!on)return;for(let dy=0;dy<SCALE;dy++)for(let dx=0;dx<SCALE;dx++)gray[((y+QUIET)*SCALE+dy)*dim+(x+QUIET)*SCALE+dx]=0}));
 writeFileSync(new URL(`./out/${name}.png`,import.meta.url),png(gray,dim,dim));
 expected[name]=text;
 console.log(name,'Version',q.version,q.size+'x'+q.size,'Bytes',text.length);
}
writeFileSync(new URL('./out/expected.json',import.meta.url),JSON.stringify(expected,null,1));
