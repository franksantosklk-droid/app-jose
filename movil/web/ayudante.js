"use strict";
/* EL AYUDANTE. Comun a todas las apps: la charla, la IA del telefono y sus limites.
   Cada app trae su lista de HERRAMIENTAS: que sabe hacer, como se pide y que hace. Fuera de esa lista no hay nada.
   La IA solo elige una herramienta y copia los datos. No escribe respuestas, no hace cuentas y no guarda nada: eso lo hace la app, con un si. */
const AY={app:null,charla:[],espera:null,turno:0,pide:new Map(),caja:null};
const llano=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^\p{L}\d.,:$ ]/gu," ").replace(/\s+/g," ").trim();
const UNOS={un:1,uno:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,veintiuno:21,veintidos:22,veintitres:23,veinticuatro:24,veinticinco:25,treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900};
/* Todos los numeros que hay en una frase, en cifras o en letras. 1,500 y 1.500 son mil quinientos; 5 mil son cinco mil. */
function numeros(t){
  let p=llano(t).replace(/\$/g," ").replace(/\brd\b/g," ").replace(/\b(dias?|horas?) y (medi[oa])\b/g,"y $2 $1").replace(/\bun y medio\b/g,"1 y medio").replace(/\buna y media\b/g,"1 y media").split(" "),sale=[],n=null,parte=0,hay=false;
  let cierra=()=>{if(hay)sale.push((n||0)+parte);n=null;parte=0;hay=false};
  p.forEach((x,i)=>{
    x=x.replace(/[.,:]+$/,"");
    if(/^\d+:\d+$/.test(x)){cierra();return}
    let c=/^\d{1,3}([.,]\d{3})+$/.test(x)?+x.replace(/[.,]/g,""):/^\d+([.,]\d{1,2})?$/.test(x)?+x.replace(",","."):null;
    if(c!==null){cierra();parte=c;hay=true}
    else if(x==="mil"){n=(n||0)+(parte||1)*1000;parte=0;hay=true}
    else if(/^(millon|millones)$/.test(x)){n=((n||0)+(parte||1))*1e6;parte=0;hay=true}
    else if(x in UNOS&&!(/^(un|una|uno)$/.test(x)&&!/^(mil|millon|dia|hora|semana)/.test(p[i+1]||"")&&!hay))parte+=UNOS[x],hay=true;
    else if(x==="medio"||x==="media"){if(hay&&p[i-1]==="y")parte+=.5;else{cierra();parte=.5;hay=true}}
    else if(!(x==="y"&&hay))cierra()
  });
  cierra();
  return sale
}
/* El dato de la IA vale solo si Jose lo ha dicho. Si no, se busca en su frase; y si hay dudas, se pregunta. */
function cifra(dice,texto){
  let hay=numeros(texto),d=numeros(dice);
  if(d.length===1&&hay.includes(d[0]))return d[0];
  return hay.length===1?hay[0]:null
}
const DIAS=["domingo","lunes","martes","miercoles","jueves","viernes","sabado"];
/* «mañana a las 8», «el viernes», «en 2 horas», «el 15», «pasado mañana por la tarde». */
function fecha(t,ahora=new Date()){
  let x=" "+llano(t)+" ",d=new Date(ahora),m,dia=false;
  if(m=x.match(/ (?:en|dentro de) (?:unos? |unas )?(\S+) (minuto|hora|dia|semana)s? /)){
    let n=numeros(m[1]==="un"||m[1]==="una"?"1":m[1])[0];if(!n)return null;
    if(m[2]==="minuto"||m[2]==="hora")return new Date(+d+n*(m[2]==="hora"?36e5:6e4));
    d.setDate(d.getDate()+n*(m[2]==="semana"?7:1));dia=true
  }
  let manana=/ (?:por|de|en) la manana /.test(x),y=x.replace(/ (?:por|de|en) la manana /," ");
  if(/ pasado manana /.test(y)){d.setDate(d.getDate()+2);dia=true}
  else if(/ manana /.test(y)){d.setDate(d.getDate()+1);dia=true}
  else if(/ hoy | esta (?:tarde|noche) /.test(y))dia=true;
  else{
    let i=DIAS.findIndex(q=>new RegExp(" "+q+" ").test(y));
    if(i>=0){d.setDate(d.getDate()+((i-d.getDay()+7)%7||7));dia=true}
    else if(m=y.match(/ (?:el|dia) (?:dia )?(\d{1,2})(?: de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre))? /)){
      let n=+m[1];if(n<1||n>31)return null;
      if(m[2])d.setMonth(["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"].indexOf(m[2]),n);else d.setDate(n);
      if(d<ahora&&d.toDateString()!==ahora.toDateString())m[2]?d.setFullYear(d.getFullYear()+1):d.setMonth(d.getMonth()+1);dia=true
    }
  }
  let h=null,min=0;
  if(m=y.match(/ (?:a las?|las?) (\d{1,2})(?::(\d{2}))?(?: y (media|cuarto))? ?(am|pm|a\.? ?m|p\.? ?m)?/)){
    h=+m[1];min=m[2]?+m[2]:m[3]==="media"?30:m[3]==="cuarto"?15:0;
    if(h>23||min>59)return null;
    if(/^p/.test(m[4]||"")||/ (?:de|por) la (?:tarde|noche)/.test(x)){if(h<12)h+=12}
    else if(!/^a/.test(m[4]||"")&&!manana&&h>=1&&h<=6)h+=12
  }else if(/ mediodia /.test(x))h=12;
  else if(/ tarde /.test(x))h=16;else if(/ noche /.test(x))h=20;
  if(h===null&&!dia)return null;
  d.setHours(h===null?8:h,min,0,0);
  if(d<=ahora){if(dia&&h===null&&d.toDateString()===ahora.toDateString())return new Date(+ahora+36e5);if(dia)return null;d.setDate(d.getDate()+1)}
  return d
}
function cuandoTexto(d,ahora=new Date()){
  let a=new Date(ahora);a.setHours(0,0,0,0);let b=new Date(d);b.setHours(0,0,0,0);let n=Math.round((b-a)/864e5),h=d.getHours(),hh=(h%12||12)+(d.getMinutes()?":"+String(d.getMinutes()).padStart(2,"0"):"");
  let q=n===0?"hoy":n===1?"mañana":["el domingo","el lunes","el martes","el miércoles","el jueves","el viernes","el sábado"][d.getDay()]+" "+d.getDate();
  return q+(hh==="1"||hh.startsWith("1:")?" a la ":" a las ")+hh+(h<12?" de la mañana":h===12?" del mediodía":h<19?" de la tarde":" de la noche")
}
/* Lo que ya ha pasado: ayer, antier, el lunes. Devuelve la fecha y como decirla. */
function diaDe(t,ahora=new Date()){
  let x=" "+llano(t)+" ",n=/ (?:anteayer|antier|antes de ayer) /.test(x)?2:/ ayer /.test(x)?1:0,m;
  if(!n){let i=DIAS.findIndex(q=>new RegExp(" (?:el|este|pasado) "+q+" ").test(x));if(i>=0)n=(ahora.getDay()-i+7)%7||7;else if(m=x.match(/ hace (\S+) (dia|semana)s? /))n=Math.min(365,Math.floor(numeros(m[1])[0]||0)*(m[2]==="semana"?7:1))}
  let d=new Date(ahora);d.setDate(d.getDate()-n);
  return {iso:new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10),t:n===0?"hoy":n===1?"ayer":"el "+DIAS_BIEN[d.getDay()]+" "+d.getDate()}
}
const DIAS_BIEN=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
/* A quien se refiere: por nombre entero, por una palabra o con una letra cambiada. */
function busca(lista,nombre,de=x=>x.name){
  let q=llano(nombre).replace(/\b(el|la|los|las|de|del|don|dona|senor|senora|sr|sra|casa|obra|lo)\b/g," ").replace(/[.,:]/g," ").split(" ").filter(x=>x.length>1);
  if(!q.length)return [];
  let casi=(a,b)=>{if(a===b)return true;if(Math.min(a.length,b.length)<4||Math.abs(a.length-b.length)>1)return false;let i=0;while(a[i]===b[i])i++;return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i)};
  let nota=x=>{let w=llano(de(x)).split(" ");return q.filter(a=>w.some(b=>casi(a,b))).length},m=Math.max(0,...lista.map(nota));
  return m?lista.filter(x=>nota(x)===m):[]
}
/* Las ordenes que recibe la IA salen de la lista de herramientas: nadie las escribe aparte. */
function ordenIA(app){
  return "Eres el ayudante de "+app.que+". Solo sirves para esta app. No haces cuentas: las hace la app.\nLee el mensaje de "+app.usuario+" y contesta SOLO con un JSON de una línea. Elige una \"accion\":\n"
    +Object.entries(app.herramientas).map(([k,h])=>k+": "+h.cuando+(h.campos?". Campos: "+h.campos:"")).join("\n")
    +"\notra: saluda, o pide algo que no es de esta app\nCopia los nombres y los números como los dice él. Si no dice un dato, ponlo vacío \"\". No inventes nada. Las preguntas no se apuntan: se contestan con ver o ayuda.\nEjemplos:\n"
    +Object.entries(app.herramientas).flatMap(([k,h])=>(h.ejemplos||[]).map(([t,d])=>JSON.stringify(t)+" -> "+JSON.stringify({accion:k,...d}))).join("\n")+'\n"cuéntame un chiste" -> {"accion":"otra"}'
}
function leeIA(app,r){
  let m=String(r).replace(/<think>[\s\S]*?<\/think>/g,"").match(/\{[^{}]*\}/),d;
  try{d=JSON.parse(m[0])}catch(e){return null}
  if(!d||typeof d!=="object")return null;
  let a=llano(d.accion).replace(/ /g,"_");
  a=a==="otra"?a:Object.keys(app.herramientas).find(k=>k===a)||Object.keys(app.herramientas).find(k=>a.includes(k));
  if(!a)return null;
  let s={accion:a};for(let [k,v] of Object.entries(d))if(k!=="accion"&&["string","number"].includes(typeof v))s[k]=String(v).slice(0,200);
  return s
}
/* Sin IA (o mientras se baja): las frases mas claras se entienden por sus palabras. */
function aOjo(app,t){
  let x=llano(t);
  for(let [k,h] of Object.entries(app.herramientas))if(h.ojo){let d=h.ojo(x,t);if(d)return {accion:k,...d}}
  return {accion:"otra"}
}

/* Donde las palabras son claras, mandan sobre la IA: quien paga a quien, y que se esta preguntando. */
function ajusta(ia,ojo){
  if(!ia)return ojo;
  if(ojo.accion==="ver"&&(ia.accion==="ver"||ia.accion==="otra"||ia.accion==="recordar"))return {...ia,...ojo,de:ojo.de||ia.de||""};
  if(ojo.accion==="pago"&&ia.accion==="cobro")return {...ojo,trabajador:ia.cliente||ojo.trabajador};
  if(ojo.accion==="cobro"&&ia.accion==="pago")return {...ojo,cliente:ia.trabajador||ojo.cliente};
  return ia
}

/* ---- la charla ---- */
const mv=()=>typeof Movil==="undefined"?null:Movil;
const estadoIA=()=>{try{return mv()?JSON.parse(mv().ia()):{estado:"sin"}}catch(e){return {estado:"sin"}}};
const GUARDA="ayudante.charla.v1";
function guardaCharla(){try{localStorage.setItem(GUARDA,JSON.stringify(AY.charla.slice(-60).map(m=>({q:m.q,t:m.t}))))}catch(e){}}
function dice(t,botones,o={}){
  AY.charla.push({q:"a",t,botones:botones||null});guardaCharla();pintaCharla();
  if(o.voz!==false&&AY.hablo&&mv())mv().hablar(t.replace(/\n/g,". "));AY.hablo=false
}
function pintaCharla(){
  let c=AY.caja;if(!c||!c.isConnected)return;
  c.replaceChildren(...AY.charla.map((m,i)=>{
    let n=el("div",m.q==="a"?"ay-m":"ay-m ay-yo");n.append(...String(m.t).split("\n").map(p=>el("p","",p)));
    if(m.botones&&i===AY.charla.length-1)n.append(actions(...m.botones.map(([t,f,cl])=>btn(t,()=>{m.botones=null;f()},cl||""))));
    return n
  }));
  if(AY.piensa)c.append(el("div","ay-m ay-piensa","Un momento…"));
  window.scrollTo(0,document.body.scrollHeight)
}
function pregunta(t,datos,sigue){AY.espera={sigue,datos};dice(t)}
function propone(t,hacer,si="Sí, apúntalo"){
  AY.propuesta=hacer;
  dice(t,[[si,()=>{AY.charla.push({q:"y",t:"Sí"});acepta()},"primary"],["No",()=>{AY.charla.push({q:"y",t:"No"});rechaza()}]])
}
function acepta(){let h=AY.propuesta;AY.propuesta=null;if(!h)return;let r=h();if(r)dice(r.t||r,r.botones)}
function rechaza(){AY.propuesta=null;AY.espera=null;dice("No lo apunto. Dímelo otra vez como quieras.")}
const SI=/^(si|sii+|claro|dale|vale|ok|okey|correcto|eso|eso es|perfecto|apuntalo|asi es|exacto|bien|ta bien|esta bien|hazlo|si apuntalo|si por favor)[.!, ]*$/,NO=/^(no|nop|cancela|dejalo|olvidalo|mal|asi no)[.!, ]*$/;
async function oye(t,hablado){
  t=t.trim().slice(0,1500);if(!t)return;
  AY.hablo=!!hablado;if(mv())mv().callar();
  AY.charla.push({q:"y",t});for(let m of AY.charla)m.botones=m===AY.charla.at(-1)?m.botones:null;guardaCharla();
  let x=llano(t);
  if(AY.propuesta){if(SI.test(x))return acepta();if(NO.test(x))return rechaza();AY.propuesta=null}
  if(AY.espera){
    let e=AY.espera;AY.espera=null;
    if(NO.test(x)||/^(nada|cancela)/.test(x))return rechaza();
    if(SI.test(x)){AY.espera=e;return dice("Eso me falta para apuntarlo. Dímelo, o di «cancela».")}
    let otra=x.split(" ").length>3&&aOjo(AY.app,t).accion!=="otra"||/\?/.test(t);      // ha cambiado de tema: no es la respuesta
    if(!otra&&await e.sigue(t,e.datos)!==false)return
  }
  let d=null;
  if(estadoIA().estado==="lista"){
    AY.piensa=true;pintaCharla();
    try{d=leeIA(AY.app,await pideIA(ordenIA(AY.app),t))}catch(e){}
    AY.piensa=false
  }
  d=ajusta(d,aOjo(AY.app,t));
  let h=AY.app.herramientas[d.accion];
  if(!h||/^(hola|buen|saludos|que tal|klk)\b/.test(x)&&x.length<30)return dice(/^(hola|buen|saludos|que tal|klk)/.test(x)?AY.app.saludo():AY.app.fuera);
  if(/^(gracias|muchas gracias)/.test(x))return dice("A ti. Aquí estoy.");
  try{h.hacer(d,t)}catch(e){dice("No he podido hacerlo. No he cambiado nada. Dímelo de otra manera.")}
}
function pideIA(orden,texto){
  return new Promise((si,no)=>{let id=++AY.turno,r=setTimeout(()=>{AY.pide.delete(id);no(Error("tarda"))},120000);AY.pide.set(id,d=>{clearTimeout(r);AY.pide.delete(id);d.error?no(Error(d.error)):si(d.texto)});mv().preguntar(id,orden,texto)})
}
if(typeof window!=="undefined")window.alMovil=(que,d)=>{
  if(que==="respuesta")AY.pide.get(d.id)?.(d);
  if(que==="oido"){if(d.error)toast(d.error);else if(d.texto){go("home");oye(d.texto,true)}}
  if(que==="guardado")toast(d.bien?"Copia guardada.":"No se ha guardado la copia.")
};
/* La IA se baja sola la primera vez, con wifi. Mientras, la app ya sirve. */
function barraIA(){
  let n=block("ay-ia"),pinta=()=>{
    if(!n.isConnected&&n.dataset.puesta)return clearInterval(r);n.dataset.puesta=1;
    let e=estadoIA(),gb=x=>(x/1e9).toFixed(1);
    n.hidden=e.estado==="lista"||e.estado==="sin";if(n.hidden)return;
    let p=e.total?Math.floor(e.hecho/e.total*100):0;
    n.replaceChildren();
    if(e.estado==="bajando"||e.estado==="comprobando")n.append(el("p","",e.estado==="bajando"?"Me estoy instalando: "+p+" % de "+gb(e.total)+" GB. Solo es esta vez. Mientras, ya puedes hablarme con frases sencillas.":"Ya casi estoy. Lo estoy comprobando…"));
    else{
      n.append(el("p","",e.dice||"Para entenderte mejor tengo que instalarme: "+gb(e.total)+" GB, una sola vez y gratis. Luego funciono sin internet."));
      n.append(btn(e.hecho?"Seguir":"Instalar ayudante",()=>{if(e.wifi||confirm("No estás en wifi. Son "+gb(e.total-e.hecho)+" GB de tus datos. ¿Seguir?"))mv().bajar(!e.wifi);pinta()},"primary"))
    }
  },r=setInterval(pinta,1500);
  setTimeout(()=>{let e=estadoIA();if(e.estado==="nada"&&e.wifi)mv().bajar(false);pinta()});return n
}
function charla(){
  let caja=block("ay-hilo"),texto=el("textarea");AY.caja=caja;texto.rows=1;texto.placeholder="Dime…";texto.setAttribute("aria-label","Mensaje para tu ayudante");
  let manda=()=>{let t=texto.value;texto.value="";alto();oye(t)},alto=()=>{texto.style.height="auto";texto.style.height=Math.min(texto.scrollHeight,150)+"px"};
  texto.oninput=alto;texto.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();manda()}};
  let pie=block("ay-pie",texto);
  if(mv())pie.append(btn("🎤",()=>mv().escuchar(),"ay-mic"));
  pie.lastChild.setAttribute("aria-label",mv()?"Hablar":"Mensaje");
  let en=btn("➤",manda,"primary ay-en");en.setAttribute("aria-label","Enviar");pie.append(en);
  append(barraIA(),caja,pie);
  if(!AY.charla.length)AY.app.bienvenida();else{pintaCharla();setTimeout(()=>window.scrollTo(0,document.body.scrollHeight))}
}
function arrancaAyudante(app){
  AY.app=app;
  try{AY.charla=(JSON.parse(localStorage.getItem(GUARDA))||[]).filter(m=>m&&typeof m.t==="string")}catch(e){}
  let s=el("style","",`.ay-hilo{padding-bottom:150px}.ay-m{max-width:88%;margin:0 0 16px;font-size:18px}.ay-m p{margin:0 0 6px}.ay-yo{margin-left:auto;width:fit-content;background:var(--raised);border-radius:18px;padding:11px 16px}.ay-yo p{margin:0}.ay-piensa{color:var(--muted)}.ay-ia{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:14px 16px;margin:0 0 18px}.ay-ia p{margin:0 0 10px}.ay-ia p:last-child{margin:0}.ay-pie{position:fixed;z-index:4;left:12px;right:12px;bottom:calc(var(--ay-nav,84px) + 10px);max-width:930px;margin:auto;display:flex;gap:8px;align-items:end;background:var(--panel);border:1px solid var(--line);border-radius:24px;padding:8px}.ay-pie textarea{flex:1;background:none;border:0;outline:0;resize:none;min-height:46px;padding:11px 10px;font-size:18px}.ay-pie button{width:48px;height:48px;padding:0;border-radius:50%;flex:none;font-size:20px}`);
  document.head.append(s);
  if(mv()){
    window.print=()=>mv().imprimir(document.querySelector(".paper h1")?.textContent||"Presupuesto");
    try{Object.defineProperty(navigator,"share",{configurable:true,value:async d=>mv().compartir(d.text||"")})}catch(e){}
  }
  window.alVolver=()=>{if(!$("client").hidden||page!=="home"){go("home");return true}return false}
}
if(typeof module!=="undefined")module.exports={diaDe,ajusta,llano,numeros,cifra,fecha,cuandoTexto,busca,ordenIA,leeIA,aOjo,AY};
