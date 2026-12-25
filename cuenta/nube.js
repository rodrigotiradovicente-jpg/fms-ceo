/* =========================================================================
   GUARDADO EN LA CUENTA
   El juego lee y escribe en una copia en memoria (`almacen`, con la misma forma que localStorage).
   De ahí se copia al aparato (al momento) y a la cuenta (a los pocos segundos).

   En la cuenta cada partida es un ÍNDICE pequeño que apunta a TROZOS comprimidos con nombre según su contenido:
     data/users/<uid>/ix-<grupo>                    {v, id, rev, hist, t, ap, apn, k:{clave:[huella, trozos, z, texto?]}, meta, pre, bas}
     data/users/<uid>/c-<grupo>-<huella>-<número>   {d}
   El índice se escribe el último, así que siempre apunta a una partida completa. No hay escrituras atómicas entre aparatos:
   cada índice lleva la lista de versiones de las que viene (`hist`), y si la nuestra no está, es que alguien siguió por otro lado
   y se pregunta. `pre` es la copia de seguridad y `bas` los trozos que ya no usa nadie (se borran pasado un minuto).
========================================================================= */
(function(raiz, f){ if(typeof module==='object' && module.exports) module.exports=f(); else Object.assign(raiz, f()); })(typeof self!=='undefined'?self:this, function(){
'use strict';
const GRUPOS=['s1','s2','s3','yo'];      // las tres partidas, y lo tuyo (competidores, jurados, cambios, fotos, logros)
const FORMATO=1, HIST=50, TROZO=190000, CORTO=1500;
const SEG=1000, HORA=3600*SEG, DIA=24*HORA;
const TRAS_CAMBIO=3*SEG, ENTRE_SUBIDAS=15*SEG, LIM_INDICE=12*SEG, LIM_TROZO=45*SEG, BASURA=60*SEG, REPOSO=3*SEG;
const REINTENTOS=[5,10,20,40,60].map(x=>x*SEG);
const ULTIMA='fms_ceo_lastslot';         // propia de cada aparato: no viaja
const grupoDe=k=>{ const m=/^fms_ceo_slot(?:meta)?_([123])(?:_|$)/.exec(k); return m?'s'+m[1]:k===ULTIMA?'ap':'yo'; };
const esFicha=k=>k.startsWith('fms_ceo_slotmeta_');      // el resumen del menú: cambia en cada guardado, no cuenta como cambio
const dePartida=k=>k.startsWith('fms_ceo_slot_');

/* ---------- huella y compresión ---------- */
function huella(t){ let a=0xdeadbeef, b=0x41c6ce57; for(let i=0;i<t.length;i++){ const c=t.charCodeAt(i); a=Math.imul(a^c,2654435761); b=Math.imul(b^c,1597334677); }
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909); b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
  return (4294967296*(2097151&b)+(a>>>0)).toString(36)+'-'+t.length.toString(36); }
const bienFormado=t=>t.isWellFormed?t.isWellFormed():!/[\ud800-\udbff](?![\udc00-\udfff])|(?:[^\ud800-\udbff]|^)[\udc00-\udfff]/.test(t);
const pasa=(b,por)=>new Response(new Blob([b]).stream().pipeThrough(por)).arrayBuffer().then(x=>new Uint8Array(x));
// z: 1 = comprimido, 2 = en 16 bits (textos con medios caracteres sueltos, que no caben en UTF-8)
async function codifica(t){ let z=0, b;
  if(bienFormado(t)) b=new TextEncoder().encode(t); else { z=2; const u=new Uint16Array(t.length); for(let i=0;i<t.length;i++) u[i]=t.charCodeAt(i); b=new Uint8Array(u.buffer); }
  if(typeof CompressionStream!=='undefined'){ b=await pasa(b, new CompressionStream('gzip')); z|=1; }
  let s=''; for(let i=0;i<b.length;i+=32766) s+=btoa(String.fromCharCode.apply(null, b.subarray(i,i+32766)));
  const trozos=[]; for(let i=0;i<s.length||!i;i+=TROZO) trozos.push(s.slice(i,i+TROZO)); return {trozos,z}; }
async function decodifica(trozos,z){ const s=atob(trozos.join('')); let b=new Uint8Array(s.length); for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i);
  if(z&1){ if(typeof DecompressionStream==='undefined') throw {code:'navegador'}; b=await pasa(b, new DecompressionStream('gzip')); }
  if(!(z&2)) return new TextDecoder('utf-8',{ignoreBOM:true}).decode(b);
  const u=new Uint16Array(b.buffer, b.byteOffset, b.length>>1); let t=''; for(let i=0;i<u.length;i+=16384) t+=String.fromCharCode.apply(null, u.subarray(i,i+16384)); return t; }

/* ---------- juntar lo tuyo cuando ha cambiado en dos sitios ---------- */
const lee=t=>{ if(t==null) return undefined; try{ const v=JSON.parse(t); return v===null?undefined:v; }catch(e){ return undefined; } };
const esObj=x=>!!x && typeof x==='object' && !Array.isArray(x);
const nombreDe=x=>esObj(x) && (x.cid||x.id||x.name) || null;
const partes=(v,fondo)=>fondo>0 && (esObj(v) ? Object.entries(v) : Array.isArray(v) && v.length && v.every(nombreDe) ? v.map(x=>[nombreDe(x),x]) : Array.isArray(v) && !v.length ? [] : null) || null;
function hojas(v, fondo=2, ruta='', r={}){ const p=partes(v,fondo); if(p) p.forEach(([k,x])=>hojas(x,fondo-1,ruta+'/'+k,r)); else r[ruta]=huella(JSON.stringify(v)); return r; }   // {ruta: huella} de cada cosa que se cambia por separado
function mezcla(a, b, antes, fondo, ruta, menor){   // a: aquí · b: en la cuenta · antes: huellas de cuando los dos eran iguales
  const igual=v=>{ if(!antes) return false; const h=hojas(v,fondo,ruta), k=Object.keys(antes).filter(x=>x===ruta||x.startsWith(ruta+'/')); return k.length>0 && k.length===Object.keys(h).length && k.every(x=>antes[x]===h[x]); };
  if(a===undefined) return igual(b)?undefined:b;       // se quitó aquí, o es nuevo allí
  if(b===undefined) return igual(a)?undefined:a;
  const pa=partes(a,fondo), pb=partes(b,fondo);
  if(pa && pb && Array.isArray(a)===Array.isArray(b)){ const A=new Map(pa), B=new Map(pb), r=[];
    new Set([...B.keys(),...A.keys()]).forEach(k=>{ const v=mezcla(A.get(k),B.get(k),antes,fondo-1,ruta+'/'+k,menor); if(v!==undefined) r.push([k,v]); });
    return Array.isArray(a)?r.map(x=>x[1]):Object.fromEntries(r); }
  if(igual(a)) return b; if(igual(b)) return a;
  return menor && typeof a==='number' && typeof b==='number' ? Math.min(a,b) : a; }
function fusiona(aqui, cuenta, antes){ const r={};
  new Set([...Object.keys(cuenta),...Object.keys(aqui)]).forEach(k=>{ const ta=aqui[k], tb=cuenta[k], a=lee(ta), b=lee(tb);
    if(ta===tb) r[k]=ta; else if(a===undefined||b===undefined) r[k]=b!==undefined?tb:a!==undefined?ta:ta!=null?ta:tb;
    else r[k]=JSON.stringify(mezcla(a,b,antes&&antes[k],2,'',k==='fms_ceo_ach')); });
  return r; }

/* ---------- el guardado ---------- */
const vacio=o=>!Object.keys(o).length;
const iguales=(a,b)=>{ const x=Object.keys(a); return x.length===Object.keys(b).length && x.every(k=>a[k]===b[k]); };
const contenidoDe=ix=>{ const r={}; if(ix) Object.entries(ix.k).forEach(([k,x])=>{ if(!esFicha(k)) r[k]=x[0]; }); return r; };
const avance=m=>m?(m.seasons||0)*1000+(m.d||0):0;
const nuevoId=()=>{ let s=''; while(s.length<9) s+=Math.random().toString(36).slice(2,11); return s.slice(0,9); };
const FALTA={code:'incompleta'}, SIN_RED={code:'unavailable'};
const CODIGOS={quota_exceeded:'lleno', incompleta:'incompleta', navegador:'navegador', version:'version', revoked:'perdida', not_granted:'perdida', capability_disabled:'perdida', capability_removed:'perdida'};

function crearNube({db, uid, disco, aparato, avisa, volcar, libre, reloj}){
  reloj=reloj||{ahora:()=>Date.now(), espera:(f,ms)=>setTimeout(f,ms), quita:id=>clearTimeout(id)};
  const G={}; [...GRUPOS,'ap'].forEach(g=>G[g]={ m:new Map(),   // lo que ve el juego
    base:null,                          // versión de la cuenta de la que parte lo de aquí {id, rev, hist, k, e}
    int:null, intentos:new Map(),       // subidas de las que quizá no llegó la respuesta
    rem:undefined,                      // último índice leído
    huerf:new Map(), subidos:new Map(), borrados:new Set(), bajados:new Map(),
    choque:null, espera:false, err:null, leida:false, citado:false, ausente:false, oye:null, cola:Promise.resolve() });
  let espacio='local', viva=true, modo='aparato', guardando=0, desde=0, tBien=null, tSubida=-1e12, fallos=0, cita=null, tDisco=null, discoMal=false, trabajando=false, otra=false;
  const enDisco=new Set(), ahora=()=>reloj.ahora();
  const dice=(t,d)=>{ if(viva) try{ avisa(t,d); }catch(e){ console.error(e); } };
  const vuelca=()=>{ try{ volcar(); }catch(e){ console.error(e); } };
  const puede=g=>{ try{ return libre?libre(g)!==false:true; }catch(e){ return true; } };

  /* ---- memoria ---- */
  const cache=new Map(); const h=(k,v)=>{ const c=cache.get(k); if(c && c[0]===v) return c[1]; const x=huella(v); cache.set(k,[v,x]); return x; };
  const contenido=(g,m)=>{ const r={}; (m||G[g].m).forEach((v,k)=>{ if(!esFicha(k)) r[k]=h(k,v); }); return r; };
  const sucio=g=>!iguales(contenido(g), G[g].base?G[g].base.k:{});
  const ficha=(g,m)=>{ const v=lee((m||G[g].m).get('fms_ceo_slotmeta_'+g[1])); return esObj(v)?v:null; };
  const enCuenta=()=>modo==='cuenta' && !GRUPOS.some(g=>G[g].err);
  const claves=()=>Object.values(G).flatMap(x=>[...x.m.keys()]);
  function toca(g){ enDisco.add(g); if(tDisco===null) tDisco=reloj.espera(()=>{ tDisco=null; aDisco(); }, 40); if(g!=='ap'){ proxima(); dice('estado'); } }
  const almacen={
    getItem(k){ const m=G[grupoDe(k)].m; return m.has(k)?m.get(k):null; },
    setItem(k,v){ v=String(v); const g=grupoDe(k), m=G[g].m; if(m.get(k)===v) return; m.set(k,v); if(!esFicha(k)) toca(g);
      if(discoMal && !enCuenta()) throw new Error('QuotaExceededError'); },     // ni aparato ni cuenta: que el juego avise
    removeItem(k){ const g=grupoDe(k); if(G[g].m.delete(k)) toca(g); },
    clear(){ claves().forEach(k=>almacen.removeItem(k)); },
    key(i){ const k=claves()[i]; return k===undefined?null:k; },
    get length(){ return claves().length; } };

  /* ---- copia en el aparato: cada grupo se escribe entero de una vez, así nunca queda a medias ---- */
  const dir=g=>'fmsn/'+espacio+'/'+g;
  const leeD=k=>{ try{ return disco?disco.getItem(k):null; }catch(e){ return null; } };
  const quitaD=k=>{ try{ if(disco) disco.removeItem(k); }catch(e){} };
  const escribeD=(k,v)=>{ try{ if(!disco) return false; disco.setItem(k,v); return true; }catch(e){ return false; } };
  function guarda(g){ if(!viva) return; const X=G[g]; enDisco.delete(g);
    if(!X.m.size && !X.base && !X.int && !X.huerf.size){ quitaD(dir(g)); return; }
    const ks=[], vs=[]; X.m.forEach((v,k)=>{ ks.push([k,v.length]); vs.push(v); });
    discoMal=!escribeD(dir(g), JSON.stringify({v:1,b:X.base,i:X.int,h:[...X.huerf],ks})+'\n'+vs.join('')); }
  function aDisco(){ if(tDisco!==null){ reloj.quita(tDisco); tDisco=null; } [...enDisco].forEach(guarda); }
  function deDisco(){ Object.keys(G).forEach(g=>{ const X=G[g]; X.m.clear(); X.base=X.int=null; X.intentos.clear(); X.huerf.clear(); X.subidos.clear(); X.bajados.clear(); X.rem=undefined; X.choque=null; X.leida=X.espera=X.ausente=false; X.err=null;
    const t=leeD(dir(g)); if(!t) return;
    try{ const p=t.indexOf('\n'), c=JSON.parse(t.slice(0,p)); let i=p+1; const m=c.ks.map(([k,n])=>{ const v=t.slice(i,i+n); i+=n; return [k,v]; }); if(i!==t.length) return;
      m.forEach(([k,v])=>X.m.set(k,v)); X.base=c.b||null; X.int=c.i||null; (c.h||[]).forEach(([a,n])=>X.huerf.set(a,n)); }catch(e){ console.error(e); } }); }

  /* ---- la cuenta ---- */
  const doc=n=>db.doc('data/users/'+uid+'/'+n);
  const conLimite=(p,ms)=>new Promise((ok,mal)=>{ const t=reloj.espera(()=>mal(SIN_RED),ms); p.then(v=>{ reloj.quita(t); ok(v); }, e=>{ reloj.quita(t); mal(e); }); });
  const firme=s=>!(s.metadata && (s.metadata.fromCache||s.metadata.hasPendingWrites));    // una copia antigua del navegador no sirve para decidir
  async function leeDoc(n, ms, fijo){ const r=doc(n), s=await conLimite(r.get(), ms); if(firme(s) || (fijo && s.exists)) return s;      // los trozos no cambian: si está, vale
    let quita=null; return conLimite(new Promise((ok,mal)=>{ quita=r.onSnapshot(x=>{ if(firme(x)) ok(x); }, mal); }), ms).finally(()=>quita&&quita()); }
  async function leeIndice(g){ const s=await leeDoc('ix-'+g, LIM_INDICE);
    const d=s.exists?s.data():null; if(d && d.v>FORMATO) throw {code:'version'}; return d; }
  const baseDe=(g,ix,m)=>({id:ix.id, rev:ix.rev, hist:ix.hist, k:contenidoDe(ix), e:g==='yo'?Object.fromEntries([...m].map(([k,v])=>[k,lee(v)]).filter(x=>x[1]!==undefined).map(([k,v])=>[k,hojas(v)])):undefined});
  function fija(g, base){ const X=G[g]; X.base=base; X.int=null; X.choque=null; X.espera=false; X.ausente=false; X.bajados.clear(); guarda(g); }
  const une=(...l)=>[...new Set(l.flat())].slice(-HIST);

  // textos de una versión: lo que ya está aquí no se baja otra vez. null si mientras tanto la cuenta cambió
  async function trae(g, R, k){ const X=G[g], r=new Map(), faltan=new Map(), mios=new Map(); X.m.forEach((v,c)=>mios.set(h(c,v),v));
    Object.entries(k).forEach(([c,[a,n,z,t]])=>{ const v=t!==undefined?t:mios.has(a)?mios.get(a):X.bajados.get(a); r.set(c,v); if(v===undefined){ const f=faltan.get(a)||{a,n,z,cs:[]}; f.cs.push(c); faltan.set(a,f); } });
    const cola=[...faltan.values()], total=cola.length; let hechos=0; if(total) dice('bajando',{g,hechos,total});
    const uno=async()=>{ for(let f; (f=cola.shift()); ){ const d=[]; for(let i=0;i<f.n;i++){ const s=await leeDoc(`c-${g}-${f.a}-${i}`, LIM_TROZO, true); if(!s.exists) throw FALTA; d.push(s.data().d); }
        let t; try{ t=await decodifica(d,f.z); }catch(e){ if(e&&e.code) throw e; throw FALTA; } if(huella(t)!==f.a) throw FALTA;
        X.bajados.set(f.a,t); f.cs.forEach(c=>r.set(c,t)); dice('bajando',{g,hechos:++hechos,total}); } };
    try{ await Promise.all(Array.from({length:Math.min(6,total)},uno)); }
    catch(e){ if(e!==FALTA) throw e; const R2=await leeIndice(g); if((R2?R2.id:null)!==R.id) return null; throw e; }
    return r; }

  function pon(g, m){ const X=G[g]; X.m=new Map(m); if(g==='yo' || !X.m.size) return;     // «Continuar» abre la partida más reciente, venga de donde venga
    const t=n=>(ficha('s'+n)||{}).t||0, n=+g[1]; if([1,2,3].every(x=>x===n||t(x)<=t(n))){ G.ap.m.set(ULTIMA,String(n)); enDisco.add('ap'); guarda('ap'); } }

  async function baja(g, R){ const X=G[g], antes=contenido(g), m=await trae(g,R,R.k); if(!viva) return true; if(!m) return false;
    if(!puede(g)){ X.espera=true; return true; }
    vuelca(); if(!iguales(contenido(g),antes)) return false;
    pon(g,m); fija(g, baseDe(g,R,m)); dice('cambio',{g,de:R.apn}); return true; }

  async function junta(g, R){ const X=G[g], antes=contenido(g), m=await trae(g,R,R.k); if(!viva) return true; if(!m) return false;
    if(!puede(g)){ X.espera=true; return true; }
    vuelca(); if(!iguales(contenido(g),antes)) return false;
    const r=new Map(Object.entries(fusiona(Object.fromEntries(X.m), Object.fromEntries(m), X.base&&X.base.e))); const b=baseDe(g,R,m); if(X.base) b.hist=une(X.base.hist,R.hist);
    pon(g,r); fija(g,b); if(!iguales(contenido(g),antes)) dice('cambio',{g,de:R.apn}); if(sucio(g)) proxima(); return true; }

  async function subeTrozos(g, R, m, todo){ const X=G[g], k={}, hay=new Map();
    if(!todo){ [R&&R.k, R&&R.pre&&R.pre.k].forEach(q=>q&&Object.values(q).forEach(x=>{ if(x[1]) hay.set(x[0],x); })); X.subidos.forEach((x,a)=>hay.set(a,x)); }
    for(const [c,v] of m){ const a=h(c,v);
      if(!dePartida(c) && v.length<=CORTO && bienFormado(v)){ k[c]=[a,0,0,v]; continue; }
      if(!hay.has(a)){ const {trozos,z}=await codifica(v); X.huerf.set(a,trozos.length); X.borrados.delete(a); enDisco.add(g);
        for(let i=0;i<trozos.length;i++) await doc(`c-${g}-${a}-${i}`).set({d:trozos[i]});
        const x=[a,trozos.length,z]; X.subidos.set(a,x); hay.set(a,x); }
      k[c]=hay.get(a).slice(0,3); }
    return k; }

  // copia de seguridad: la partida que se borra o se empieza de nuevo, o cómo estaba la última vez que jugaste
  function copiaPara(g, R, k, meta){ const P=R&&R.pre||null; if(g==='yo') return null; if(!R || vacio(R.k)) return P;
    const t=ahora(), nueva={k:R.k, meta:R.meta||null, t:R.t, apn:R.apn, tp:t}, M=R.meta;
    if(vacio(k) || (M && (!meta || meta.name!==M.name || meta.mode!==M.mode || avance(meta)<avance(M)))) return P && t-P.tp<DIA && avance(M)<=avance(P.meta) ? P : nueva;
    return t-R.t>4*HORA && (!P || t-P.tp>DIA) ? nueva : P; }

  function monta(g, R, {k, meta, pre, t, apn}){ const X=G[g], id=nuevoId(), usa=new Set(), bas=new Map();
    [k, pre&&pre.k].forEach(q=>q&&Object.values(q).forEach(x=>x[1]&&usa.add(x[0])));
    (R&&R.bas||[]).forEach(x=>{ if(!X.borrados.has(x[0])) bas.set(x[0],x); });
    const suelta=(a,n)=>{ if(n && !bas.has(a) && !X.borrados.has(a)) bas.set(a,[a,n,ahora()]); };
    [R&&R.k, R&&R.pre&&R.pre.k].forEach(q=>q&&Object.values(q).forEach(x=>suelta(x[0],x[1]))); X.huerf.forEach((n,a)=>suelta(a,n));
    usa.forEach(a=>bas.delete(a));
    return {v:FORMATO, id, rev:(R?R.rev:0)+1, hist:une(X.base?X.base.hist:[], R?R.hist:[], [id]), t:t||ahora(), ap:aparato.id, apn:apn||aparato.nombre, k, meta:meta||null, pre:pre||null, bas:[...bas.values()].slice(-300)}; }

  // false si la cuenta cambió entretanto. `mia`: lo que se escribe es lo que hay aquí
  async function escribe(g, R, ix, mia){ const X=G[g], R2=await leeIndice(g); if((R2?R2.id:null)!==(R?R.id:null)) return false;
    if(mia){ X.int=mia; X.intentos.set(ix.id,mia); guarda(g); }          // antes de escribir: si la respuesta se pierde, sabremos que era nuestra
    await doc('ix-'+g).set(ix); if(!viva) return true;
    X.rem=ix; X.huerf.clear(); X.subidos.clear(); tSubida=ahora(); if(ix.bas.length) enCola(g,()=>limpia(g)).catch(()=>{}); return true; }
  async function limpia(g){ const X=G[g], ix=X.rem; if(!viva || !ix || !X.base || X.base.id!==ix.id) return;
    for(const [a,n,t] of ix.bas) if(ahora()-t>=BASURA && !X.borrados.has(a) && !X.subidos.has(a)){ for(let i=0;i<n;i++) await doc(`c-${g}-${a}-${i}`).delete(); X.borrados.add(a); } }

  async function sube(g, R, forzada){ const X=G[g], m=new Map(X.m); const k=await subeTrozos(g,R,m); if(!viva) return true;
    const meta=g==='yo'?null:ficha(g,m); let pre=copiaPara(g,R,k,meta);
    if(forzada && R && !vacio(R.k) && g!=='yo') pre={k:R.k, meta:R.meta||null, t:R.t, apn:R.apn, tp:ahora()};
    const ix=monta(g,R,{k,meta,pre}), b=baseDe(g,ix,m); if(!await escribe(g,R,ix,b)) return false;
    if(viva) fija(g,b); return true; }
  const conAviso=async f=>{ if(!guardando++) desde=ahora(); dice('estado'); try{ return await f(); }finally{ guardando--; dice('estado'); } };

  async function sincroniza(g, inicio){ const X=G[g];
    for(let i=0;i<5;i++){ const R=await leeIndice(g); if(!viva) return; vuelca(); X.rem=R; X.leida=true;
      const idR=R?R.id:null; let idB=X.base?X.base.id:null; const mia=idR!==idB && R && (X.intentos.get(idR)||(X.int&&X.int.id===idR&&X.int));
      if(mia){ fija(g,mia); idB=idR; }                                    // aquella subida sí llegó
      if(!R && X.base){ if(!X.ausente){ X.ausente=true; throw SIN_RED; } X.base=null; idB=null; }    // la cuenta dice que no hay nada: se mira dos veces antes de creerlo
      const L=contenido(g), limpio=iguales(L, X.base?X.base.k:{});
      if(idR===idB){ X.choque=null; X.espera=false; if(limpio) return; if(inicio) return proxima(); if(await conAviso(()=>sube(g,R))) return; continue; }
      const K=contenidoDe(R); if(iguales(L,K)){ fija(g, baseDe(g,R,X.m)); return; }
      const cruzada=X.base && R.rev-X.base.rev<HIST && !R.hist.includes(X.base.id);      // dos escrituras a la vez y la nuestra se quedó fuera
      if((limpio && !cruzada) || vacio(L)){ if(await baja(g,R)) return; continue; }
      if(g==='yo'){ if(await junta(g,R)) return; continue; }
      if(vacio(K)){ if(inicio) return proxima(); if(await conAviso(()=>sube(g,R))) return; continue; }      // allí se borró y aquí siguió
      if(X.choque!==idR){ X.choque=idR; dice('conflicto',{g}); } return; }
    throw SIN_RED; }

  /* ---- cuándo ---- */
  const enCola=(g,f)=>{ const p=G[g].cola.then(()=>viva?f():undefined); G[g].cola=p.catch(()=>{}); return p; };
  function bien(g){ G[g].err=null; if(!GRUPOS.some(x=>G[x].err)) fallos=0; if(G[g].leida && !sucio(g)) tBien=ahora(); }
  function falla(g,e){ const c=e&&e.code; G[g].err=CODIGOS[c]||'sin_red'; if(!c || c==='invalid_argument') console.error(e); }
  const mira=(g,inicio)=>{ const X=G[g]; if(X.citado) return X.citado; const p=enCola(g,()=>{ X.citado=false; return sincroniza(g,inicio); }).then(()=>bien(g), e=>falla(g,e)).then(()=>{ despues(); dice('estado'); }); X.citado=p; return p; };
  const necesita=g=>{ const X=G[g]; return !!X.err || X.espera || !X.leida || (!X.choque && sucio(g)); };
  function programa(ms){ if(!viva || modo!=='cuenta') return; const t=ahora()+ms; if(cita && cita.t<=t) return; if(cita) reloj.quita(cita.id); cita={t, id:reloj.espera(()=>{ cita=null; trabaja(); }, ms)}; }
  const proxima=()=>programa(Math.max(TRAS_CAMBIO, tSubida+ENTRE_SUBIDAS-ahora()));
  function despues(){ if(!viva || modo!=='cuenta') return; if(GRUPOS.some(g=>G[g].err)) programa(REINTENTOS[Math.min(fallos,REINTENTOS.length-1)]); else if(GRUPOS.some(g=>G[g].espera)) programa(REPOSO); else if(GRUPOS.some(necesita)) proxima(); }
  async function trabaja(){ if(trabajando){ otra=true; return; } trabajando=true; if(GRUPOS.some(g=>G[g].err)) fallos++;
    try{ vuelca(); await Promise.all(GRUPOS.filter(necesita).map(g=>mira(g))); oye(); }finally{ trabajando=false; if(otra){ otra=false; despues(); } } }
  function oye(){ GRUPOS.forEach(g=>{ const X=G[g]; if(X.oye || !viva) return;
    X.oye=doc('ix-'+g).onSnapshot(s=>{ if(!viva || !firme(s)) return; const id=s.exists?s.data().id:null; if(id===(X.base?X.base.id:null) || (X.int&&id===X.int.id) || (X.choque&&X.choque===id) || (X.espera&&X.rem&&X.rem.id===id)) return; mira(g); },
      e=>{ X.oye=null; if(viva){ falla(g,e); despues(); dice('estado'); } }); }); }
  async function enlaza(){ modo='cuenta'; escribeD('fmsn/ult',uid); await Promise.all(GRUPOS.map(g=>mira(g,true))); if(viva) oye(); }

  return { almacen,
    async iniciar(){ espacio=uid||leeD('fmsn/ult')||'local'; deDisco(); if(db && uid) await enlaza(); },
    async conectar(d, u){ if(!viva || !d || !u) return; if(espacio!==u){ vuelca(); aDisco(); const local=espacio==='local'; espacio=u;
        if(local){ Object.keys(G).forEach(g=>{ guarda(g); quitaD('fmsn/local/'+g); }); } else { deDisco(); GRUPOS.forEach(g=>dice('cambio',{g,de:null})); } }
      db=d; uid=u; await enlaza(); },
    async subirYa(o){ vuelca(); aDisco(); if(modo!=='cuenta') return;
      if(o && o.todo) await Promise.all(GRUPOS.filter(g=>g===o.todo).map(g=>enCola(g,()=>conAviso(async()=>{ const R=await leeIndice(g); if(R && G[g].base && R.id===G[g].base.id){ await subeTrozos(g,R,new Map([...G[g].m].filter(([k,v])=>R.k[k]&&R.k[k][0]===h(k,v))),true); G[g].huerf.clear(); G[g].subidos.clear(); } })).catch(e=>falla(g,e))));   // repasa también lo que ya estaba
      await Promise.all(GRUPOS.filter(necesita).map(g=>mira(g))); },
    async revisarTodo(){ if(modo!=='cuenta') return; await Promise.all(GRUPOS.map(g=>mira(g))); if(viva) oye(); },
    aDisco,
    estado(){ const mal=GRUPOS.map(g=>G[g].err).filter(Boolean); return { modo, leido:GRUPOS.every(g=>G[g].leida), pendiente:GRUPOS.some(sucio), guardando:guardando>0, lento:guardando>0 && ahora()-desde>20*SEG, t:tBien, error:mal.find(x=>x!=='sin_red')||mal[0]||null, discoMal,
      conflictos:GRUPOS.filter(g=>G[g].choque).map(g=>({g, aqui:ficha(g), cuenta:G[g].rem&&G[g].rem.meta, de:G[g].rem&&G[g].rem.apn, t:G[g].rem&&G[g].rem.t})) }; },
    copia(g){ const p=G[g].rem&&G[g].rem.pre; return p?{t:p.t,meta:p.meta,apn:p.apn}:null; },
    resolver(g, cual){ return enCola(g, ()=>conAviso(async()=>{ const X=G[g];
        for(let i=0;i<4;i++){ const R=await leeIndice(g); vuelca(); X.rem=R; if(!R || !X.choque) return sincroniza(g);
          if(cual==='aqui'){ if(await sube(g,R,true)) return; continue; }
          const mio=new Map(X.m), antes=contenido(g), m=await trae(g,R,R.k); if(!m) continue;
          const k=await subeTrozos(g,R,mio), ix=monta(g,R,{k:R.k, meta:R.meta, t:R.t, apn:R.apn, pre:{k, meta:ficha(g,mio), t:(ficha(g,mio)||{}).t||ahora(), apn:aparato.nombre, tp:ahora()}});   // la de aquí queda de copia
          if(!await escribe(g,R,ix)) continue; if(!viva) return; vuelca(); if(!iguales(contenido(g),antes)) throw {code:'cambio'};
          pon(g,m); fija(g, baseDe(g,ix,m)); dice('cambio',{g,de:R.apn}); return; }
        throw SIN_RED; })).then(()=>{ bien(g); despues(); dice('estado'); }, e=>{ if(e&&e.code!=='cambio') falla(g,e); despues(); dice('estado'); throw e; }); },
    recuperar(g){ return enCola(g, ()=>conAviso(async()=>{ const X=G[g];
        for(let i=0;i<4;i++){ await sincroniza(g); if(X.choque) throw {code:'choque'}; const R=X.rem; if(!R || !R.pre) throw {code:'nada'}; if(!X.base || X.base.id!==R.id || sucio(g)) continue;
          const m=await trae(g,R,R.pre.k); if(!m) continue;
          const ix=monta(g,R,{k:R.pre.k, meta:R.pre.meta, pre:vacio(R.k)?null:{k:R.k, meta:R.meta||null, t:R.t, apn:R.apn, tp:ahora()}});
          if(!await escribe(g,R,ix)) continue; if(!viva) return; vuelca(); if(sucio(g)) throw {code:'cambio'};
          pon(g,m); fija(g, baseDe(g,ix,m)); dice('cambio',{g,de:null}); return; }
        throw SIN_RED; })).then(()=>{ bien(g); despues(); dice('estado'); }, e=>{ if(e&&!['choque','nada','cambio'].includes(e.code)) falla(g,e); despues(); dice('estado'); throw e; }); },
    apagar(){ aDisco(); viva=false; if(cita) reloj.quita(cita.id); GRUPOS.forEach(g=>{ if(G[g].oye) G[g].oye(); }); } };
}
return {crearNube, huella, codifica, decodifica, fusiona};
});
