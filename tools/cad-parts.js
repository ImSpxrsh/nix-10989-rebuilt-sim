// List CAD parts (world bbox, mm) under a subassembly path regex:  node tools/cad-parts.js <glb> <pathRegex>
const fs=require('fs');const b=fs.readFileSync(process.argv[2]);const jl=b.readUInt32LE(12);const g=JSON.parse(b.slice(20,20+jl));const RE=new RegExp(process.argv[3]||'.');
const mul=(a,b)=>{const o=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[j*4+i]+=a[k*4+i]*b[j*4+k];return o};
const trs=n=>{if(n.matrix)return n.matrix;const t=n.translation||[0,0,0],[x,y,z,w]=n.rotation||[0,0,0,1],s=n.scale||[1,1,1];return[(1-2*(y*y+z*z))*s[0],(2*(x*y+z*w))*s[0],(2*(x*z-y*w))*s[0],0,(2*(x*y-z*w))*s[1],(1-2*(x*x+z*z))*s[1],(2*(y*z+x*w))*s[1],0,(2*(x*z+y*w))*s[2],(2*(y*z-x*w))*s[2],(1-2*(x*x+y*y))*s[2],0,t[0],t[1],t[2],1]};
const agg={};
function walk(i,M,p,part){const n=g.nodes[i],W=mul(M,trs(n));const nm=(n.name||'');let q=p;if(n.name&&!/^occurrence/.test(n.name)&&(n.children||[]).length)q=p.concat(nm);let pt=part;if(/^occurrence of/.test(nm))pt=i+':'+nm.slice(14);
 if(n.mesh!=null&&RE.test(q.join('>'))){const a=agg[pt]=agg[pt]||{b:[1e9,1e9,1e9,-1e9,-1e9,-1e9],t:0,path:q.slice(1).join('>')};for(const pr of g.meshes[n.mesh].primitives){const pa=g.accessors[pr.attributes.POSITION];a.t+=pr.indices!=null?g.accessors[pr.indices].count/3:0;for(let k=0;k<8;k++){const v=[k&1?pa.max[0]:pa.min[0],k&2?pa.max[1]:pa.min[1],k&4?pa.max[2]:pa.min[2]];for(let x=0;x<3;x++){const r=(W[x]*v[0]+W[4+x]*v[1]+W[8+x]*v[2]+W[12+x])*1000;a.b[x]=Math.min(a.b[x],r);a.b[x+3]=Math.max(a.b[x+3],r)}}}}
 for(const c of n.children||[])walk(c,W,q,pt)}
walk(0,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],[],'');
for(const [k,a] of Object.entries(agg))console.log(k.slice(0,60).padEnd(60),String(a.t|0).padStart(7),a.b.map(v=>v.toFixed(0)).join(','));
