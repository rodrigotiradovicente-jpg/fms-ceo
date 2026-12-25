// Pruebas del guardado en la cuenta, con una cuenta y unos aparatos de mentira.  node --test cuenta/nube.test.js   (SEMILLAS=1-60 alarga la prueba al azar)
const test=require('node:test'), assert=require('node:assert/strict');
const {crearNube, huella, codifica, decodifica, fusiona}=require('./nube.js');

/* ---------- mundo de mentira ---------- */
let comprimiendo=0; { const ab=Response.prototype.arrayBuffer; Response.prototype.arrayBuffer=function(){ comprimiendo++; return ab.call(this).finally(()=>{ comprimiendo--; }); }; }   // va por otro hilo: el reloj de mentira espera a que acabe
function mundo(){
  const docs=new Map(), oyentes=new Set(); let ahora=Date.UTC(2026,11,25); const cuentas={set:0,get:0,delete:0};
  const plan=[]; let nt=0;
  const reloj={ahora:()=>ahora, espera:(f,ms)=>{ plan.push({id:++nt,t:ahora+ms,f}); return nt; }, quita:id=>{ const i=plan.findIndex(x=>x.id===id); if(i>=0) plan.splice(i,1); }};
  const respira=async()=>{ do{ for(let i=0;i<60;i++) await new Promise(setImmediate); }while(comprimiendo); };
  async function avanza(ms){ const fin=ahora+ms; await respira(); for(;;){ plan.sort((a,b)=>a.t-b.t); if(!plan.length||plan[0].t>fin) break; const x=plan.shift(); ahora=Math.max(ahora,x.t); x.f(); await respira(); } ahora=fin; await respira(); }
  const congela=o=>{ if(o&&typeof o==='object'){ Object.freeze(o); Object.values(o).forEach(congela); } return o; };
  const foto=p=>({id:p.split('/').pop(), exists:docs.has(p), data:()=>docs.has(p)?congela(structuredClone(docs.get(p))):undefined, metadata:{fromCache:false,hasPendingWrites:false}});
  const reparte=p=>oyentes.forEach(o=>{ if(o.p===p) o.debe=true; });
  const entrega=async()=>{ for(const o of [...oyentes]) if(o.debe&&!o.red.cortada){ o.debe=false; o.cb(foto(o.p)); } };
  function red(){   // la conexión de un aparato
    const r={cortada:false, falla:null};
    const paso=async(op,p)=>{ await new Promise(setImmediate); if(r.pausa) await r.pausa(op,p); if(r.cortada||(r.falla&&r.falla(op,p))) throw {code:'unavailable',message:'sin red'}; cuentas[op]++; };
    r.db={ doc(p){ assert.equal(p.split('/').length%2,0,'ruta de documento: '+p); assert.match(p,/^[\w\-.~:@+/]+$/);
      return { path:p,
        get:async()=>{ await paso('get',p); return r.antigua ? {id:'x',exists:false,data:()=>undefined,metadata:{fromCache:true,hasPendingWrites:false}} : foto(p); },
        set:async o=>{ await paso('set',p); if(JSON.stringify(o).length>256*1024) throw {code:'invalid_argument',message:'grande'}; if(w.alEscribir) w.alEscribir(p,docs.get(p)); docs.set(p,structuredClone(o)); reparte(p); if(r.despues&&r.despues('set',p)) throw {code:'unavailable',message:'respuesta perdida'}; setImmediate(entrega); },
        delete:async()=>{ await paso('delete',p); docs.delete(p); reparte(p); setImmediate(entrega); },
        onSnapshot(cb){ const o={p,cb,red:r,debe:true}; oyentes.add(o); if(r.antigua) setImmediate(()=>cb({id:'x',exists:false,data:()=>undefined,metadata:{fromCache:true,hasPendingWrites:false}})); setImmediate(entrega); return ()=>oyentes.delete(o); } }; } };
    r.vuelve=()=>{ r.cortada=false; return entrega(); };
    return r;
  }
  const w={docs,reloj,avanza,respira,red,cuentas,alEscribir:null,get ahora(){return ahora;}}; return w;
}
function disco({limite=Infinity,bloqueado=false}={}){ const m=new Map(); const mal=()=>{ if(d.bloqueado) throw new Error('SecurityError'); };
  const d={ m,limite,bloqueado, getItem(k){ mal(); return m.has(k)?m.get(k):null; }, setItem(k,v){ mal(); let n=String(v).length; m.forEach((x,c)=>{ if(c!==k) n+=x.length; }); if(n>d.limite) throw new Error('QuotaExceededError'); m.set(k,String(v)); }, removeItem(k){ mal(); m.delete(k); }, key(i){ mal(); return [...m.keys()][i]??null; }, get length(){ mal(); return m.size; } };
  return d; }
let nAp=0;
function aparato(w,o={}){ const a={avisos:[], libre:true, red:o.red||w.red(), disco:o.disco||disco(), nombre:o.nombre||('Aparato '+(++nAp))};
  a.nube=crearNube({db:o.sinCuenta?null:a.red.db, uid:o.sinCuenta?null:(o.uid||'u_1'), disco:a.disco, aparato:{id:o.id||'ap'+(++nAp),nombre:a.nombre}, avisa:(t,d)=>a.avisos.push([t,d]), volcar:()=>a.volcar&&a.volcar(), libre:()=>a.libre, reloj:w.reloj});
  a.lee=k=>a.nube.almacen.getItem('fms_ceo_'+k); a.pon=(k,v)=>a.nube.almacen.setItem('fms_ceo_'+k,v); a.quita=k=>a.nube.almacen.removeItem('fms_ceo_'+k);
  a.juega=(slot,dia,{nombre='Mi liga',temp=1,extra=''}={})=>{ a.pon('slot_'+slot, JSON.stringify({company:{name:nombre},dia,temp,extra})); a.pon('slotmeta_'+slot, JSON.stringify({name:nombre,mode:'empresario',seasons:temp,d:dia,t:w.ahora})); };
  a.dia=slot=>{ const v=a.lee('slot_'+slot); return v?JSON.parse(v).dia:null; };
  a.choques=()=>a.nube.estado().conflictos.map(x=>x.g); return a; }
const abre=async(w,o)=>{ const a=aparato(w,o); await a.nube.iniciar(); await w.respira(); return a; };
const indice=(w,g,uid='u_1')=>w.docs.get(`data/users/${uid}/ix-${g}`);
const trozos=(w,g)=>[...w.docs.keys()].filter(k=>k.includes('/c-'+g+'-'));
// todo lo que un índice nombra existe
function completo(w,g){ const ix=indice(w,g); if(!ix) return; for(const k of [ix.k,ix.pre&&ix.pre.k]) for(const [h,n] of Object.values(k||{})) for(let i=0;i<n;i++) assert.ok(w.docs.has(`data/users/u_1/c-${g}-${h}-${i}`),`falta un trozo de ${g}`); }

/* ---------- lo básico ---------- */
test('un texto comprimido vuelve igual letra por letra', async()=>{
  const raro='LZ1:'+Array.from({length:50000},(_,i)=>String.fromCharCode(32+(i*7919)%32768)).join('')+'\uFEFF ñ 🎤 \u0000 fin';
  for(const t of ['','a',raro,JSON.stringify({a:[1,2,{b:'ü'}]})]){ const c=await codifica(t); assert.equal(await decodifica(c.trozos,c.z),t); }
  assert.notEqual(huella('a'),huella('b')); assert.equal(huella(raro),huella(raro)); });

test('lo que guardas en un aparato sale igual en otro', async()=>{ const w=mundo(); const pc=await abre(w,{nombre:'Ordenador'});
  pc.juega(1,31,{extra:'ñ🎤'}); pc.pon('slot_1_s0','LZ1:'+String.fromCharCode(32,900,32000)); pc.pon('custom_fs','[{"cid":"cu1","name":"Yo"}]'); pc.pon('lastslot','1'); await w.avanza(20000);
  assert.equal(pc.nube.estado().pendiente,false); assert.equal(pc.nube.estado().modo,'cuenta');
  const mo=await abre(w,{nombre:'Móvil'}); for(const k of ['slot_1','slot_1_s0','slotmeta_1','custom_fs','lastslot']) assert.equal(mo.lee(k),pc.lee(k),k); completo(w,'s1'); });

test('sigue la partida en el otro aparato y la primera se pone al día sola', async()=>{ const w=mundo(); const pc=await abre(w,{nombre:'Ordenador'}); pc.juega(1,10); await w.avanza(20000);
  const mo=await abre(w,{nombre:'Móvil'}); mo.juega(1,25); await w.avanza(20000); assert.equal(pc.dia(1),25); assert.deepEqual(pc.choques(),[]); assert.ok(pc.avisos.some(([t,d])=>t==='cambio'&&d.g==='s1'&&d.de==='Móvil')); });

test('sin cambios no escribe nada, y que solo cambie la hora de la ficha no cuenta', async()=>{ const w=mundo(); const a=await abre(w); a.juega(1,5); await w.avanza(20000); const n=w.cuentas.set;
  a.juega(1,5); a.pon('slotmeta_1',JSON.stringify({name:'Mi liga',t:w.ahora+5})); await w.avanza(60000); await a.nube.subirYa(); assert.equal(w.cuentas.set,n);
  const b=await abre(w,{disco:a.disco}); await w.avanza(30000); assert.equal(w.cuentas.set,n); assert.equal(b.dia(1),5); });

test('muchos cambios seguidos se agrupan en pocas subidas', async()=>{ const w=mundo(); const a=await abre(w); for(let i=0;i<60;i++){ a.juega(1,i); await w.avanza(500); } await w.avanza(20000); assert.equal(indice(w,'s1').rev<=6,true,'rev '+indice(w,'s1').rev); assert.equal(JSON.parse(a.lee('slot_1')).dia,59); });

test('una temporada cerrada se sube una sola vez y no queda basura', async()=>{ const w=mundo(); const a=await abre(w); a.pon('slot_1_s0','vieja'.repeat(2000)); a.juega(1,1); await w.avanza(20000);
  const s0=indice(w,'s1').k.fms_ceo_slot_1_s0[0]; let veces=0; const sd=a.red.db.doc; a.red.falla=(op,p)=>{ if(op==='set'&&p.includes(s0)) veces++; return false; };
  for(let i=2;i<12;i++){ a.juega(1,i); await w.avanza(90000); } assert.equal(veces,0); completo(w,'s1'); assert.ok(trozos(w,'s1').length<=5,'quedan '+trozos(w,'s1').length+' trozos'); });

test('una partida enorme se parte y vuelve igual', async()=>{ const w=mundo(); const a=await abre(w); let s=''; let x=7; while(s.length<900000){ x=(x*48271)%2147483647; s+=x.toString(36); } a.juega(1,3,{extra:s}); await w.avanza(20000);
  assert.ok(indice(w,'s1').k.fms_ceo_slot_1[1]>1); const b=await abre(w); assert.equal(b.lee('slot_1'),a.lee('slot_1')); });

/* ---------- dos aparatos por separado ---------- */
async function separados(w){ const pc=await abre(w,{nombre:'Ordenador'}), mo=await abre(w,{nombre:'Móvil'}); pc.juega(1,10); await w.avanza(20000); assert.equal(mo.dia(1),10); mo.red.cortada=true; mo.juega(1,50); pc.juega(1,20); await w.avanza(30000); return {pc,mo}; }
test('si avanza en dos sitios, pregunta y no toca nada', async()=>{ const w=mundo(); const {pc,mo}=await separados(w); assert.equal(mo.nube.estado().pendiente,true); await mo.red.vuelve(); await w.avanza(90000);
  assert.deepEqual(mo.choques(),['s1']); assert.equal(mo.dia(1),50); assert.equal(pc.dia(1),20); const c=mo.nube.estado().conflictos[0]; assert.equal(c.aqui.d,50); assert.equal(c.cuenta.d,20); assert.equal(c.de,'Ordenador'); await w.avanza(300000); assert.equal(mo.dia(1),50); assert.equal(pc.dia(1),20); });
for(const cual of ['aqui','cuenta']) test('elegir «'+cual+'»: los dos quedan igual y la otra se puede recuperar', async()=>{ const w=mundo(); const {pc,mo}=await separados(w); await mo.red.vuelve(); await w.avanza(90000);
  await mo.nube.resolver('s1',cual); await w.avanza(30000); const gana=cual==='aqui'?50:20, otra=70-gana; assert.equal(mo.dia(1),gana); assert.equal(pc.dia(1),gana); assert.deepEqual(mo.choques(),[]); assert.equal(mo.nube.estado().pendiente,false); completo(w,'s1');
  assert.equal(mo.nube.copia('s1').meta.d,otra); await pc.nube.recuperar('s1'); await w.avanza(30000); assert.equal(pc.dia(1),otra); assert.equal(mo.dia(1),otra); assert.equal(pc.nube.copia('s1').meta.d,gana); completo(w,'s1'); });
test('si la red se corta al elegir la de la cuenta, vuelve a preguntar y no pisa la otra', async()=>{ const w=mundo(); const {pc,mo}=await separados(w); await mo.red.vuelve(); await w.avanza(90000); const main=indice(w,'s1').k.fms_ceo_slot_1[0];
  mo.red.falla=(op,p)=>op==='get'&&p.includes(main); await mo.nube.resolver('s1','cuenta').catch(()=>{}); await w.avanza(5000); assert.equal(mo.dia(1),50); mo.red.falla=null; await w.avanza(200000); assert.equal(pc.dia(1),20); assert.equal(JSON.parse(JSON.stringify(indice(w,'s1').meta)).d,20); assert.deepEqual(mo.choques(),['s1']); await mo.nube.resolver('s1','cuenta'); await w.avanza(20000); assert.equal(mo.dia(1),20); });
test('los dos guardan en el mismo instante: ninguno pierde lo suyo en silencio', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(1,10); await w.avanza(20000); pc.juega(1,20); mo.juega(1,50); await Promise.all([pc.nube.subirYa(),mo.nube.subirYa()]); await w.avanza(60000);
  assert.equal(pc.dia(1),20); assert.equal(mo.dia(1),50); assert.equal(pc.choques().length+mo.choques().length,1); });
test('una carrera perdida justo al escribir también se detecta', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(1,10); await w.avanza(20000); pc.juega(1,20); await pc.nube.subirYa(); await w.respira();
  // la cuenta acaba con una versión que no viene de la de pc (como si las dos escrituras se hubieran cruzado)
  const ix=structuredClone(indice(w,'s1')); mo.red.cortada=true; await w.avanza(20000); ix.id='cruzada'; ix.hist=ix.hist.filter(x=>x!==ix.id).slice(0,-1); const otra=JSON.stringify({dia:33}); const c=await codifica(otra); const h=huella(otra); w.docs.set(`data/users/u_1/c-s1-${h}-0`,{d:c.trozos[0]}); ix.k={fms_ceo_slot_1:[h,1,c.z]}; ix.meta={name:'Mi liga',seasons:1,d:33}; await mo.red.vuelve(); await pc.red.db.doc('data/users/u_1/ix-s1').set(ix); await w.avanza(30000);
  assert.equal(pc.dia(1),20); assert.deepEqual(pc.choques(),['s1']); });
test('mientras sube, otro aparato termina antes: no lo pisa y pregunta', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(1,10); await w.avanza(20000); pc.juega(1,20); mo.juega(1,50); let suelta; const tapon=new Promise(r=>suelta=r);
  pc.red.pausa=(op,p)=>op==='set'&&p.includes('/c-')?tapon:null; const sube=pc.nube.subirYa(); await w.respira(); await mo.nube.subirYa(); const suya=indice(w,'s1').id; suelta(); pc.red.pausa=null; await sube; await w.avanza(1000); assert.equal(indice(w,'s1').id,suya); assert.deepEqual(pc.choques(),['s1']); assert.deepEqual(mo.choques(),[]); assert.equal(pc.dia(1),20); assert.equal(mo.dia(1),50); });
test('si sigues jugando mientras se cambia a la de la cuenta, no se pisa ninguna', async()=>{ const w=mundo(); const {pc,mo}=await separados(w); await mo.red.vuelve(); await w.avanza(90000); let una=true; mo.red.despues=(op,p)=>{ if(una&&op==='set'&&p.endsWith('ix-s1')){ una=false; mo.juega(1,51); } return false; };
  await assert.rejects(mo.nube.resolver('s1','cuenta'),{code:'cambio'}); await w.avanza(90000); for(let i=0;i<2;i++){ assert.equal(mo.dia(1),51); assert.equal(pc.dia(1),20); assert.equal(indice(w,'s1').meta.d,20); assert.deepEqual(mo.choques(),['s1']); await mo.nube.revisarTodo(); await w.avanza(90000); } });
test('dos guardados cruzados no dejan la partida incompleta', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.pon('slot_1_s0','cerrada '.repeat(300)); pc.juega(1,10); await w.avanza(20000); pc.pon('slot_1_s0','corregida '.repeat(300)); pc.juega(1,20); mo.juega(1,50);
  let suelta; const tapon=new Promise(r=>suelta=r); mo.red.pausa=(op,p)=>op==='set'&&p.endsWith('ix-s1')?tapon:null; const sube=mo.nube.subirYa(); await w.respira(); await pc.nube.subirYa(); await w.respira(); suelta(); mo.red.pausa=null; await sube; await w.avanza(1000);
  completo(w,'s1'); assert.equal(indice(w,'s1').meta.d,50); assert.deepEqual(pc.choques(),['s1']); await pc.nube.resolver('s1','aqui'); await w.avanza(300000); completo(w,'s1'); assert.equal(mo.dia(1),20); assert.equal(mo.lee('slot_1_s0'),pc.lee('slot_1_s0')); });
test('la misma partida abierta y sin cambios se pone al día aunque haya pasado mucho', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(1,1); await w.avanza(20000); pc.red.cortada=true; for(let i=2;i<70;i++){ mo.juega(1,i); await w.avanza(15000); } await pc.red.vuelve(); await w.avanza(20000); assert.equal(pc.dia(1),69); assert.deepEqual(pc.choques(),[]); });

/* ---------- borrar, sobrescribir y recuperar ---------- */
test('borrar una partida llega al otro aparato y se puede recuperar', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.pon('slot_1_s0','antigua'); pc.juega(1,40); await w.avanza(20000); ['slot_1','slotmeta_1','slot_1_s0'].forEach(pc.quita); await w.avanza(20000);
  assert.equal(mo.lee('slot_1'),null); assert.equal(mo.lee('slotmeta_1'),null); assert.equal(mo.nube.copia('s1').meta.d,40); await mo.nube.recuperar('s1'); await w.avanza(20000); assert.equal(mo.dia(1),40); assert.equal(pc.dia(1),40); assert.equal(pc.lee('slot_1_s0'),'antigua'); assert.equal(mo.nube.copia('s1'),null); });
test('empezar otra encima guarda copia de la anterior durante un día', async()=>{ const w=mundo(); const a=await abre(w); a.juega(1,200,{nombre:'Vieja',temp:4}); await w.avanza(20000); a.quita('slot_1'); a.quita('slotmeta_1'); for(let i=0;i<8;i++){ a.juega(1,i,{nombre:'Nueva'}); await w.avanza(60000); }
  assert.equal(a.nube.copia('s1').meta.name,'Vieja'); await a.nube.recuperar('s1'); await w.avanza(20000); assert.equal(a.dia(1),200); assert.equal(a.nube.copia('s1').meta.name,'Nueva'); });
test('si aquí la borras y allí siguió, no se pierde lo de allí', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(2,10); await w.avanza(20000); pc.red.cortada=true; pc.quita('slot_2'); pc.quita('slotmeta_2'); mo.juega(2,30); await w.avanza(20000); await pc.red.vuelve(); await w.avanza(90000); assert.equal(pc.dia(2),30); assert.equal(mo.dia(2),30); });
test('si allí se borró y aquí siguió, no se pierde lo de aquí', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(2,10); await w.avanza(20000); mo.red.cortada=true; mo.juega(2,30); pc.quita('slot_2'); pc.quita('slotmeta_2'); await w.avanza(20000); await mo.red.vuelve(); await w.avanza(90000); assert.equal(pc.dia(2),30); assert.equal(mo.dia(2),30); });

/* ---------- lo tuyo: fotos, competidores, logros ---------- */
test('fotos, competidores y logros puestos en dos sitios se juntan sin preguntar', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.pon('custom_fs',JSON.stringify([{cid:'a',name:'A'}])); await w.avanza(20000); mo.red.cortada=true;
  mo.pon('custom_fs',JSON.stringify([{cid:'a',name:'A'},{cid:'b',name:'B'}])); mo.pon('db_edits',JSON.stringify({Lowje:{photo:'data:x'},Raider:{nivel:80}})); mo.pon('ach',JSON.stringify({uno:5})); pc.pon('custom_fs',JSON.stringify([{cid:'a',name:'A2'},{cid:'c',name:'C'}])); pc.pon('db_edits',JSON.stringify({Raider:{photo:'data:y'}})); pc.pon('ach',JSON.stringify({uno:9,dos:3})); await w.avanza(20000); await mo.red.vuelve(); await w.avanza(90000);
  for(const a of [pc,mo]){ assert.deepEqual(JSON.parse(a.lee('custom_fs')).map(x=>x.cid).sort(),['a','b','c']); assert.deepEqual(JSON.parse(a.lee('db_edits')),{Raider:{photo:'data:y',nivel:80},Lowje:{photo:'data:x'}}); assert.deepEqual(JSON.parse(a.lee('ach')),{uno:5,dos:3}); assert.deepEqual(a.choques(),[]); } });
test('mezclar aguanta datos rotos', ()=>{ const r=fusiona({fms_ceo_ach:'{mal',fms_ceo_custom_fs:'null'},{fms_ceo_ach:'{"a":1}',fms_ceo_custom_fs:'[{"cid":"z"}]',fms_ceo_otro:'q'}); assert.equal(r.fms_ceo_ach,'{"a":1}'); assert.equal(r.fms_ceo_custom_fs,'[{"cid":"z"}]'); assert.equal(r.fms_ceo_otro,'q'); });

/* ---------- cuando algo falla ---------- */
test('sin conexión se sigue jugando y se sube al volver, aunque cierres', async()=>{ const w=mundo(); const a=await abre(w); a.juega(1,1); await w.avanza(20000); a.red.cortada=true; a.juega(1,9); await w.avanza(60000); assert.equal(a.nube.estado().pendiente,true); assert.ok(a.nube.estado().error);
  const b=aparato(w,{disco:a.disco}); b.red.cortada=true; await b.nube.iniciar(); assert.equal(b.dia(1),9); await b.red.vuelve(); await w.avanza(90000); assert.equal(indice(w,'s1').meta.d,9); assert.equal(b.nube.estado().pendiente,false); assert.equal(b.nube.estado().error,null); });
for(let n=1;n<=9;n++) test('la red se corta en el paso '+n+' de una subida: la cuenta conserva una partida completa', async()=>{ const w=mundo(); const a=await abre(w); a.pon('slot_1_s0','cerrada'); a.juega(1,1); await w.avanza(20000); let k=0; a.red.falla=()=>++k>=n; a.pon('slot_1_s1','otra cerrada'); a.juega(1,2); await w.avanza(4000);
  completo(w,'s1'); const b=await abre(w); assert.ok([1,2].includes(b.dia(1)),'dia '+b.dia(1)); a.red.falla=null; await w.avanza(200000); assert.equal(indice(w,'s1').meta.d,2); assert.deepEqual(a.choques(),[]); completo(w,'s1'); await w.avanza(20000); assert.equal(b.dia(1),2); assert.equal(b.lee('slot_1_s1'),'otra cerrada'); });
test('si la cuenta guardó pero la respuesta se perdió, no pregunta por su propia versión', async()=>{ const w=mundo(); const a=await abre(w); a.juega(1,1); await w.avanza(20000); let una=true; a.red.despues=(op,p)=>{ if(una&&p.endsWith('ix-s1')){ una=false; return true; } }; a.juega(1,2); await w.avanza(4000); a.juega(1,3); await w.avanza(200000); assert.deepEqual(a.choques(),[]); assert.equal(indice(w,'s1').meta.d,3); });
test('si a la cuenta le falta un trozo, se queda con la de aquí', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(1,10); await w.avanza(20000); mo.red.cortada=true; pc.juega(1,20); await w.avanza(20000); trozos(w,'s1').filter(p=>p.includes(indice(w,'s1').k.fms_ceo_slot_1[0])).forEach(p=>w.docs.delete(p)); await mo.red.vuelve(); await w.avanza(30000);
  assert.equal(mo.dia(1),10); assert.equal(mo.nube.estado().error,'incompleta'); pc.juega(1,21); await w.avanza(60000); await w.avanza(60000); assert.equal(mo.dia(1),21); assert.equal(mo.nube.estado().error,null); });
test('«Guardar ahora» en el aparato bueno repone un trozo perdido', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.pon('slot_1_s0','temporada cerrada'); pc.juega(1,10); mo.red.cortada=true; await w.avanza(20000); trozos(w,'s1').forEach(p=>w.docs.delete(p)); await mo.red.vuelve(); await w.avanza(5000); assert.equal(mo.nube.estado().error,'incompleta'); assert.equal(mo.dia(1),null);
  await pc.nube.subirYa({todo:'s1'}); completo(w,'s1'); await w.avanza(90000); assert.equal(mo.dia(1),10); assert.equal(mo.lee('slot_1_s0'),'temporada cerrada'); assert.equal(mo.nube.estado().error,null); });
test('una copia antigua del navegador no sirve para decidir', async()=>{ const w=mundo(); const pc=await abre(w); pc.juega(1,30); await w.avanza(20000); const id=indice(w,'s1').id; const red=w.red(); red.antigua=true; const mo=aparato(w,{red}); await mo.nube.iniciar(); await w.avanza(30000); assert.equal(indice(w,'s1').id,id); assert.equal(mo.dia(1),30); assert.equal(mo.nube.estado().leido,true); });
test('si la cuenta aparece vacía, lo de aquí se vuelve a subir', async()=>{ const w=mundo(); const a=await abre(w); a.pon('slot_1_s0','cerrada'); a.juega(1,12); await w.avanza(20000); w.docs.clear(); await a.nube.revisarTodo(); assert.equal(a.dia(1),12); await w.avanza(60000); assert.equal(indice(w,'s1').meta.d,12); completo(w,'s1'); const b=await abre(w); assert.equal(b.dia(1),12); assert.equal(b.lee('slot_1_s0'),'cerrada'); });
test('sin sitio en el aparato y sin conexión, el juego se entera de que no se guarda', async()=>{ const w=mundo(); const a=await abre(w,{disco:disco({bloqueado:true})}); a.juega(1,1); await w.avanza(20000); a.red.cortada=true; a.juega(1,2); await w.avanza(20000); assert.throws(()=>a.juega(1,3)); assert.equal(a.dia(1),3); await a.red.vuelve(); await w.avanza(90000); assert.equal(indice(w,'s1').k.fms_ceo_slot_1[0],huella(a.lee('slot_1'))); a.juega(1,4); });
test('con el almacén del aparato lleno, una copia vieja no pisa la de la cuenta', async()=>{ const w=mundo(); const d=disco(); const a=await abre(w,{disco:d}); a.juega(1,1); await w.avanza(20000); d.limite=300; a.juega(1,2,{extra:'x'.repeat(5000)}); await w.avanza(20000); assert.equal(indice(w,'s1').meta.d,2); assert.equal(a.dia(1),2);
  const mo=await abre(w); mo.juega(1,3); await w.avanza(20000); d.limite=Infinity; const b=await abre(w,{disco:d}); await w.avanza(20000); assert.equal(b.dia(1),3); assert.equal(indice(w,'s1').meta.d,3); assert.deepEqual(b.choques(),[]); });
test('con el almacén del aparato bloqueado se guarda en la cuenta igual', async()=>{ const w=mundo(); const a=await abre(w,{disco:disco({bloqueado:true})}); a.juega(3,7); await w.avanza(20000); const b=await abre(w,{disco:disco({bloqueado:true})}); assert.equal(b.dia(3),7); });
test('sin cuenta guarda en el aparato, y al llegar la cuenta lo sube', async()=>{ const w=mundo(); const a=aparato(w,{sinCuenta:true}); await a.nube.iniciar(); a.juega(1,4); await w.avanza(20000); assert.equal(a.nube.estado().modo,'aparato'); assert.equal(w.docs.size,0); await a.nube.conectar(a.red.db,'u_1'); await w.avanza(20000); assert.equal(indice(w,'s1').meta.d,4);
  const c=aparato(w,{sinCuenta:true,disco:a.disco}); await c.nube.iniciar(); assert.equal(c.dia(1),4); });
test('la cuenta llega tarde y ya había partida en ella: pregunta', async()=>{ const w=mundo(); const pc=await abre(w); pc.juega(1,80); await w.avanza(20000); const a=aparato(w,{sinCuenta:true}); await a.nube.iniciar(); a.juega(1,2,{nombre:'Otra'}); await a.nube.conectar(a.red.db,'u_1'); await w.avanza(20000); assert.deepEqual(a.choques(),['s1']); assert.equal(a.dia(1),2); assert.equal(pc.dia(1),80); });
test('otra cuenta en el mismo navegador no ve ni toca lo del primero', async()=>{ const w=mundo(); const d=disco(); const a=await abre(w,{disco:d,uid:'u_1'}); a.juega(1,4); await w.avanza(20000); const b=await abre(w,{disco:d,uid:'u_2'}); assert.equal(b.lee('slot_1'),null); b.juega(1,60); await w.avanza(20000); assert.equal(indice(w,'s1','u_1').meta.d,4); const c=await abre(w,{disco:d,uid:'u_1'}); assert.equal(c.dia(1),4); });
test('dos pestañas en el mismo navegador', async()=>{ const w=mundo(); const d=disco(); const a=await abre(w,{disco:d}); a.juega(1,1); await w.avanza(20000); const b=await abre(w,{disco:d}); b.red.cortada=true; b.juega(1,30); a.juega(1,5); await w.avanza(20000); /* se cierra todo sin responder */ const c=await abre(w,{disco:d}); await w.avanza(30000);
  const vistos=[c.dia(1),indice(w,'s1').meta.d,(c.nube.copia('s1')||{meta:{}}).meta.d]; assert.ok(vistos.includes(5)); await b.red.vuelve(); await w.avanza(60000); assert.equal(b.dia(1)===30||c.dia(1)===30,true); });
test('si el juego está ocupado, espera para cambiarle la partida', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(1,1); await w.avanza(20000); pc.libre=false; mo.juega(1,8); await w.avanza(30000); assert.equal(pc.dia(1),1); pc.libre=true; await w.avanza(10000); assert.equal(pc.dia(1),8); assert.deepEqual(pc.choques(),[]); });
test('si juegas aquí mientras baja otra versión, pregunta en vez de pisar', async()=>{ const w=mundo(); const pc=await abre(w), mo=await abre(w); pc.juega(1,1); await w.avanza(20000); let hecho=false; pc.red.falla=(op,p)=>{ if(op==='get'&&p.includes('/c-s1-')&&!hecho){ hecho=true; pc.juega(1,2); } return false; }; mo.juega(1,8); await w.avanza(60000); assert.equal(hecho,true); assert.equal(pc.dia(1),2); assert.deepEqual(pc.choques(),['s1']); });
test('una cuenta que no contesta no bloquea el arranque', async()=>{ const w=mundo(); const nunca=()=>new Promise(()=>{}); const a=aparato(w); a.nube=null; const n=crearNube({db:{doc:()=>({get:nunca,set:nunca,delete:nunca,onSnapshot:()=>()=>{}})},uid:'u_1',disco:disco(),aparato:{id:'x',nombre:'X'},avisa(){},volcar(){},libre:()=>true,reloj:w.reloj}); let listo=false; const p=n.iniciar().then(()=>{ listo=true; }); await w.avanza(16000); await p; assert.equal(listo,true); assert.ok(n.estado().error); });

/* ---------- al azar: cada rato jugado acaba en la partida final, o se descartó eligiéndolo ---------- */
const [DESDE,HASTA]=(process.env.SEMILLAS||'1-8').split('-').map(Number);       // SEMILLAS=1-200 para una prueba larga
for(let semilla=DESDE;semilla<=HASTA;semilla++) test('300 pasos al azar con tres aparatos y cortes (semilla '+semilla+')', async()=>{ const w=mundo(); let s=semilla*7919; const az=n=>{ s=(s*48271)%2147483647; return s%n; };
  const A=[]; for(const nombre of ['A','B','C']) A.push(await abre(w,{nombre})); let v=0; const padre=new Map(), descartes=new Set(), jugados={1:[],2:[]}, cuenta={choques:0,borrados:0,recuperados:0,cierres:0};
  const enNube=g=>{ const ix=indice(w,'s'+g); return ix&&ix.meta?ix.meta.d:null; };
  const decide=async(a,g,f)=>{ const antes=a.dia(g); w.alEscribir=(p,viejo)=>{ if(p.endsWith('ix-s'+g) && viejo && viejo.meta) descartes.add(viejo.meta.d); }; await f().then(()=>{ if(antes!=null) descartes.add(antes); },()=>{ if(antes!=null) descartes.add(antes); }); w.alEscribir=null; };
  for(let i=0;i<300;i++){ const a=A[az(3)], g=1+az(2); switch(az(13)){
      case 0: a.red.cortada=!a.red.cortada; if(!a.red.cortada) await a.red.vuelve(); break;
      case 1: { let k=az(6); a.red.falla=()=>k--<=0&&k>-4; break; }
      case 2: { let k=az(4); a.red.despues=()=>k--===0; break; }                       // se guardó, pero la respuesta no llegó
      case 3: a.red.falla=a.red.despues=null; break;
      case 4: for(const c of a.choques()){ cuenta.choques++; await decide(a,+c[1],()=>a.nube.resolver(c,az(2)?'aqui':'cuenta')); } break;
      case 5: if(az(3)===0){ cuenta.cierres++; const j=A.indexOf(a); a.nube.apagar(); A[j]=aparato(w,{nombre:a.nombre,disco:a.disco}); await A[j].nube.iniciar(); } break;
      case 6: if(az(5)===0 && a.dia(g)!=null && !a.choques().length){ cuenta.borrados++; descartes.add(a.dia(g)); [0,1,2].forEach(n=>a.quita('slot_'+g+'_s'+n)); a.quita('slot_'+g); a.quita('slotmeta_'+g); } break;
      case 8: if(az(3)===0) await Promise.all(A.map(x=>x.nube.subirYa())); break;       // todos a la vez
      case 7: if(az(4)===0 && a.nube.copia('s'+g)){ cuenta.recuperados++; await decide(a,g,()=>a.nube.recuperar('s'+g)); } break;
      default: v++; padre.set(v,a.dia(g)); jugados[g].push(v); a.juega(g,v,{extra:'e'.repeat(az(3000))}); if(az(6)===0) a.pon('slot_'+g+'_s'+az(3),'t'+v); }
    await w.avanza(az(12000)); completo(w,'s1'); completo(w,'s2'); }
  for(const a of A){ a.red.falla=a.red.despues=null; await a.red.vuelve(); }
  for(let r=0;r<14;r++){ await w.avanza(90000); for(const a of A){ await a.nube.revisarTodo(); for(const c of a.choques()) await decide(a,+c[1],()=>a.nube.resolver(c,'aqui')); } }
  for(const g of [1,2]){ const d=A.map(a=>a.lee('slot_'+g)); assert.equal(d[0],d[1]); assert.equal(d[1],d[2]); const ix=indice(w,'s'+g); if(d[0]!=null) assert.equal(huella(d[0]),ix.k['fms_ceo_slot_'+g][0]); completo(w,'s'+g);
    const salvo=new Set(); for(const f of [A[0].dia(g),...descartes]) for(let x=f;x!=null&&!salvo.has(x);x=padre.get(x)) salvo.add(x);
    assert.deepEqual(jugados[g].filter(x=>!salvo.has(x)),[],'ratos jugados que se perdieron sin elegirlo en la partida '+g); }
  for(const a of A){ assert.equal(a.nube.estado().pendiente,false); assert.equal(a.nube.estado().error,null); assert.deepEqual(a.choques(),[]); }
  if(process.env.SEMILLAS) console.log(JSON.stringify(cuenta), 'trozos que quedan:', trozos(w,'s1').length+trozos(w,'s2').length); });
