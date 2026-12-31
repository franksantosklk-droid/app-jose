"use strict";
/* LO QUE SABE HACER EL AYUDANTE EN LA APP DE JOSÉ. Cada herramienta usa las mismas cuentas y los mismos datos que las pantallas. */
const plata=n=>money(Math.round(n*100)),limpia=(s,n=60)=>String(s||"").replace(/\s+/g," ").trim().slice(0,n),mayus=s=>s.replace(/(^|\s)\p{L}/gu,x=>x.toUpperCase());
const importe=n=>formatted(Math.round(n*100),2);
const PRES=/\b(?:me|nos) (?:pago|dio|transfirio|deposito|abono|entrego|mando|adelanto)\b/;
const SACA=(x,re)=>(x.match(re)||[])[1]||"";
function borra(lista,o){return ()=>{let d=data(),i=d[lista].indexOf(o);if(i<0)return "Eso ya no está.";d[lista].splice(i,1);save();return "Hecho, lo he quitado."}}
const hecho=(t,quita)=>({t,botones:[["Deshacer",()=>{AY.charla.push({q:"y",t:"Deshacer"});dice(quita())}]]});
function trabajador(d,t,sigue){
  let n=limpia(d.trabajador);
  if(!n)return pregunta("¿A quién?",d,(r)=>trabajador({...d,trabajador:r},t,sigue));
  let l=busca(data().workers,n);
  if(l.length===1)return sigue(l[0]);
  if(l.length>1)return dice("¿Cuál de ellos?",l.slice(0,5).map(w=>[w.name,()=>sigue(w)]));
  let w={id:uid(),name:mayus(n),rate:"0",mode:"dia"};
  return sigue(w,true)
}
const nuevo=(w,es)=>{if(es&&!data().workers.includes(w))data().workers.push(w)};
/* La obra: si la dice, esa; si solo hay una, esa; si no, se le pregunta con botones. */
function donde(d,opciones,sigue,libre){
  let l=d.obra?busca(opciones,d.obra,o=>o.n):[];
  if(l.length===1)return sigue(l[0]);
  if(!l.length&&(libre&&!d.obra))return sigue(null);
  if(!opciones.length)return sigue(null);
  if(!d.obra&&opciones.length===1)return sigue(opciones[0]);
  dice(d.obra&&!l.length?"No encuentro esa obra. ¿Cuál es?":"¿En qué obra?",[...(l.length?l:opciones).slice(0,6).map(o=>[o.n,()=>sigue(o)]),...(libre?[["Ninguna",()=>sigue(null)]]:[])])
}
const obrasDe=()=>recentWorks().map(w=>({id:"w:"+w.id,w,n:workName(w)}));
const fasesDe=()=>recent().map(j=>({id:j.id,n:jobName(j)+(data().jobs.filter(o=>o.work===j.work).length>1?" · "+phaseName(j):"")}));
function cuanto(d,t,sigue){
  let n=cifra(d.importe,t);
  if(n>0)return sigue(n);
  pregunta("¿Cuánto fue?",d,r=>{let k=numeros(r);if(k.length!==1||!(k[0]>0))return false;sigue(k[0])})
}
function nuevaObra(cliente,trabajo,w){
  let d=data(),s=settings();
  if(!w){w={id:uid(),client:cliente,phone:"",address:""};d.works.unshift(w)}
  let j={id:uid(),work:w.id,phase:trabajo||"Obra completa",sent:"",story:"",number:nextNumber(d),client:w.client,phone:w.phone,address:w.address,date:today(),margin:"0",rate:s.rate,tax:s.tax,currency:s.currency,lines:[{...freshLine(),desc:trabajo}],extras:[],status:"Borrador",updated:Date.now()};
  d.jobs.unshift(j);save();return j
}
const cobros=()=>data().cobros??=[];
function falta(w){let t=workTotals(w,data());return (t.total||0)-add(...cobros().filter(c=>c.work===w.id).map(c=>cents(c.amount)))}
const AYUDAS=[
  [/whats|mand|envi|compart|pdf|imprim/,"Abre el presupuesto y toca «Vista cliente». Ahí tienes Compartir, para WhatsApp, e Imprimir o PDF.",["Ver presupuestos",()=>go("preventivos")]],
  [/borr|quit|elimin|correg|equivoc|cambi/,"En Gastos o en Personal, cada apunte tiene Editar y Eliminar. Lo que me acabas de dictar lo quitas con Deshacer.",["Ver gastos",()=>go("expenses")]],
  [/copia|perd|telefono nuevo|guardar/,"En Ajustes tienes Guardar una copia. Hazla de vez en cuando: tus datos solo están en este teléfono.",["Abrir ajustes",()=>go("settings")]],
  [/itbis|impuest/,"El ITBIS se cambia en Ajustes. También lo puedes cambiar en cada presupuesto.",["Abrir ajustes",()=>go("settings")]],
  [/presup|cotiz/,"Dime «prepárame un presupuesto para Ana de pintar la casa» y lo abro. Tú pones cantidades y precios, y yo hago las cuentas.",null],
  [/./,"Háblame normal: «le pagué 5,000 a Pedro», «gasté 1,200 en gasolina», «avísame el viernes de cobrar» o «cuánto le debo a Miguel».",["Ver la ayuda",()=>go("help")]]];
const JOSE={
  que:"la app de obras de José, constructor en República Dominicana",usuario:"José",
  fuera:"Yo solo te ayudo con tus obras: pagos, trabajo, gastos, presupuestos y recordatorios. ¿Apuntamos algo?",
  saludo(){let d=data(),l=overdue(d);return "Hola, José. "+(l.length?"El presupuesto de "+jobName(l[0])+" lleva "+daysSince(l[0].sent)+" días sin respuesta. ¿Le escribes?":"¿Qué apuntamos?")},
  bienvenida(){
    AY.charla.push({q:"a",t:"Hola, José. Soy tu ayudante. Háblame como le hablas a un compañero y yo te llevo las obras."});
    let sigue=()=>dice(data().works.length?"Dime qué ha pasado hoy. Por ejemplo: «le pagué 5,000 a Pedro».":"Empezamos por tu primera obra. ¿Para quién es y qué hay que hacer?");
    if(mv()&&!mv().hayAvisos())dice("¿Quieres que te avise de cobros, pagos y lo que me pidas recordar?",[["Sí, avísame",()=>{mv().permisoAvisos();sigue()},"primary"],["Ahora no",sigue]]);else sigue()
  },
  herramientas:{
    ver:{cuando:"pregunta algo que está en la app: cuánto debe o a quién, cuánto gana, quién le tiene que pagar, qué obras tiene",campos:'que ("deudas", "ganancia", "cobros" u "obras"), de',
      ejemplos:[["cuánto le debo a Luis?",{que:"deudas",de:"Luis"}],["quién me debe a mí",{que:"cobros",de:""}],["cuánto le gano a lo de Carmen",{que:"ganancia",de:"Carmen"}]],
      ojo(x,t){let de=SACA(x,/\b(?:a|de|con) (?!quien|mi\b)(?:la obra de |lo de )?(?:don |dona )?([a-z]+)[ ?.]*$/);
        if(/\bme (?:debe|deben|falta|faltan)\b|falta(?:n)? por (?:pagar|cobrar)|por cobrar/.test(x)&&!/\bdebo\b/.test(x))return {que:"cobros",de};
        if(/\bdebo\b/.test(x))return {que:"deudas",de};
        if(/\b(?:ganando|ganancia|ganado|dejando|beneficio)\b|cuanto .*\bgano\b/.test(x))return {que:"ganancia",de};
        if(/\b(?:que|cuantas|cuales) obras?\b|obras (?:abiertas|tengo)/.test(x))return {que:"obras",de:""}},
      hacer(d,t){
        let q=llano(d.que)+" "+(["deuda","ganan","cobro","obra"].some(k=>llano(d.que).includes(k))?"":llano(t)),D=data(),de=limpia(d.de||d.obra||d.trabajador||d.cliente);
        if(/ganan/.test(q)){
          let l=de?busca(D.works,de,workName):recentWorks().slice(0,5);if(!l.length)return dice(D.works.length?"No encuentro esa obra.":"Todavía no tienes obras.");
          return dice(l.map(w=>{let r=workTotals(w,D);return workName(w)+": "+(r.on.length?(r.profit<0?"pierdes ":"ganas ")+money(Math.abs(r.profit))+", con "+money(r.cost)+" gastados.":"aún no hay presupuesto aceptado. Llevas gastado "+money(r.cost)+".")}).join("\n"))
        }
        if(/cobro/.test(q)){let l=(de?busca(D.works,de,workName):D.works).map(w=>[w,falta(w)]).filter(x=>x[1]>0);return dice(l.length?l.map(([w,n])=>workName(w)+" te debe "+money(n)+".").join("\n"):"Nadie te debe, según lo que hemos apuntado. Solo cuento presupuestos aceptados.")}
        if(/obra/.test(q)&&!/deud/.test(q)){let l=recentWorks();return dice(l.length?"Tienes "+(l.length===1?"1 obra":l.length+" obras")+":\n"+l.slice(0,8).map(workName).join("\n"):"Todavía no tienes obras. ¿Creamos la primera?",l.length?[["Ver obras",()=>go("jobs")]]:null)}
        let l=de?busca(D.workers,de):D.workers;if(de&&!l.length)return dice("No tengo a "+mayus(de)+" entre tus trabajadores.");
        l=l.map(w=>[w,balance(w,D).due||0]).filter(x=>de||x[1]>0);
        let s=l.map(([w,n])=>n>0?"A "+w.name+" le debes "+money(n)+".":n<0?"A "+w.name+" le has adelantado "+money(-n)+".":"A "+w.name+" no le debes nada.");
        if(l.length>1&&!de)s.push("En total, "+money(add(...l.map(x=>x[1])))+".");
        dice(s.join("\n")||"No le debes nada a nadie.")
      }},
    ayuda:{cuando:"pregunta cómo se hace o se usa algo de la app, o no entiende algo",campos:"tema",ejemplos:[["cómo cambio un precio?",{tema:"cambiar un precio"}],["no sé cómo se manda por whatsapp",{tema:"enviar por whatsapp"}]],
      ojo(x){return /^(?:como (?:se|puedo|hago|mando|borro|cambio|envio)|no (?:entiendo|se) como|ayuda|que (?:sabes|puedes) hacer)/.test(x)?{tema:x}:null},
      hacer(d,t){let a=AYUDAS.find(a=>a[0].test(llano(t+" "+(d.tema||""))));dice(a[1],a[2]?[a[2]]:null)}},
    recordar:{cuando:"quiere que le avises o que no se le olvide algo",campos:"texto, cuando",ejemplos:[["avísame el lunes de comprar varilla",{texto:"comprar varilla",cuando:"el lunes"}]],
      ojo(x,t){if(!/\b(?:recuerda|recuerdame|recordar|avisa|avisame|acuerdame|no se me olvide)\b/.test(x))return null;return {texto:t.replace(/^.*?(?:recu[eé]rdame|av[ií]same|acu[eé]rdame|no se me olvide|av[ií]sa|recuerda)\s*/i,""),cuando:t}},
      hacer(d,t){
        let que=limpia(d.texto,160).replace(/^(?:en|dentro de) \S+ (?:minutos?|horas?|d[ií]as?|semanas?) /i,"").replace(/^(?:ma[ñn]ana|hoy|el \p{L}+)(?: a las? \d+(?::\d+)?)? (?=de |que )/iu,"").replace(/^(?:de|que) /,"")||limpia(t,160),pone=f=>{
          propone("Te aviso "+cuandoTexto(f)+": «"+que+"». ¿Sí?",()=>{let id="r"+uid();if(mv())mv().recordar(id,+f,"José, recuerda",que);return mv()?{t:"Hecho. Te aviso "+cuandoTexto(f)+(mv().hayAvisos()?".":", pero antes tienes que dejarme avisarte."),botones:[...(mv().hayAvisos()?[]:[["Permitir avisos",()=>mv().permisoAvisos(),"primary"]]),["Quitar aviso",()=>{mv().olvidar(id);dice("Aviso quitado.")}]]}:"Aquí no puedo avisarte: eso lo hace la app instalada en el teléfono."},"Sí, avísame")};
        let f=fecha(t)||fecha(d.cuando);if(f)return pone(f);
        pregunta("¿Cuándo te aviso?",d,r=>{let f=fecha(r)||fecha("a las "+r);if(!f)return false;pone(f)})
      }},
    cobro:{cuando:"un cliente le ha pagado a José",campos:"cliente, importe",ejemplos:[["Carmen me dio 10,000",{cliente:"Carmen",importe:"10,000"}]],
      ojo(x){return PRES.test(x)&&numeros(x).length?{cliente:SACA(x,/^(?:hoy |ayer |ya )?(?:don |dona |el senor |la senora )?([a-z]+(?: [a-z]+)?) (?:me|nos) /)}:null},
      hacer(d,t){cuanto(d,t,n=>donde({obra:d.cliente||d.obra||d.trabajador},obrasDe(),o=>{
        if(!o)return dice("No tengo a ese cliente. Dime primero la obra: para quién es y qué hay que hacer.");
        propone(workName(o.w)+" te ha pagado "+plata(n)+", "+diaDe(t).t+". ¿Lo apunto?",()=>{let c={id:uid(),work:o.w.id,date:diaDe(t).iso,amount:importe(n),note:""};cobros().push(c);save();let f=falta(o.w);return hecho("Apuntado."+(f>0?" Le falta por pagarte "+money(f)+".":""),()=>{data().cobros=cobros().filter(x=>x!==c);save();return "Hecho, lo he quitado."})})
      }))}},
    pago:{cuando:"José le ha pagado dinero a un trabajador",campos:"trabajador, importe, obra",ejemplos:[["le di 2,500 a Luis por lo de la escalera",{trabajador:"Luis",importe:"2,500",obra:"escalera"}]],
      ojo(x){return /\b(?:le |les )?(?:pague|di|abone|adelante|transferi|dale|ponle)\b/.test(x)&&numeros(x).length&&!/\b(?:dia|dias|hora|horas)\b/.test(x)&&/\ba (?!la\b|las\b|los\b)[a-z]/.test(x)?{trabajador:SACA(x,/\ba (?:mi |el )?([a-z]{3,}(?: (?!por|de|en|para|ya|hoy|ayer|le)[a-z]{3,})?)/)}:null},
      hacer(d,t){trabajador(d,t,(w,es)=>cuanto(d,t,n=>propone((es?"No tenía a "+w.name+". Lo añado y apunto":"Apunto")+" que le pagaste "+plata(n)+" a "+w.name+", "+diaDe(t).t+". ¿Sí?",()=>{
        nuevo(w,es);let p={id:uid(),worker:w.id,date:diaDe(t).iso,amount:importe(n),note:limpia(d.obra?"Obra: "+d.obra:"",80)};data().payments.push(p);save();let b=balance(w,data()).due;
        return hecho("Apuntado. "+(b>0?"Le debes todavía "+money(b)+".":b<0?"Con esto le has adelantado "+money(-b)+".":"Estáis en paz."),borra("payments",p))
      })))}},
    jornada:{cuando:"un trabajador ha trabajado días u horas",campos:'trabajador, cantidad, unidad ("dia" u "hora"), obra',ejemplos:[["Luis trabajó 2 días donde Carmen",{trabajador:"Luis",cantidad:"2",unidad:"dia",obra:"Carmen"}]],
      ojo(x){let m=x.match(/\b(dia|hora)s?\b/);return m&&/\b(?:trabajo|trabajaron|hizo|ponle|apuntale|echo|metio|estuvo)\b/.test(x)?{trabajador:SACA(x,/\bponle .* a ([a-z]+)/)||SACA(x,/^(?:hoy |ayer )?([a-z]+)/),unidad:m[1],obra:SACA(x,/\b(?:casa|obra|lo|donde) (?:de )?(?:don )?([a-z]+)[ .]*$/)}:null},
      hacer(d,t){
        let u=/hora/.test(llano(d.unidad))||!d.unidad&&/\bhoras?\b/.test(llano(t))?"hora":"dia",n=cifra(d.cantidad,t);
        if(!(n>0)){if(u==="dia"&&!numeros(t).length)n=1;else return pregunta("¿Cuántos "+(u==="dia"?"días":"horas")+"?",d,r=>{let k=numeros(r);if(k.length!==1)return false;this.hacer({...d,cantidad:String(k[0]),unidad:u},"trabajó "+k[0]+" "+diaDe(t).t)})}
        trabajador(d,t,(w,es)=>{
          let sigue=tarifa=>donde(d,fasesDe(),o=>{
            if(!o)return dice("Primero dime la obra: para quién es y qué hay que hacer.");
            let c=[n===1?"1 "+(u==="dia"?"día":"hora"):String(n).replace(".",".")+" "+(u==="dia"?"días":"horas")];
            propone((es?"No tenía a "+w.name+". Lo añado y apunto ":"Apunto a ")+w.name+" "+c+" en "+o.n+", "+diaDe(t).t+", a "+plata(tarifa)+": son "+plata(n*tarifa)+". ¿Sí?",()=>{
              nuevo(w,es);if(!cents(w.rate)){w.rate=importe(tarifa);w.mode=u}
              let h={id:uid(),worker:w.id,unit:u,rate:importe(tarifa),date:diaDe(t).iso,job:o.id,hours:formatted(Math.round(n*1000),3)};data().hours.push(h);save();return hecho("Apuntado. A "+w.name+" le debes "+money(Math.max(0,balance(w,data()).due))+".",borra("hours",h))})
          });
          if(w.mode===u&&cents(w.rate))return sigue(cents(w.rate)/100);
          pregunta("¿Cuánto cobra "+w.name+" por "+(u==="dia"?"día":"hora")+"?",d,r=>{let k=numeros(r);if(k.length!==1||!(k[0]>0))return false;sigue(k[0])})
        })
      }},
    presupuesto:{cuando:"quiere preparar o cotizar un presupuesto",campos:"cliente, trabajo",ejemplos:[["prepárame un presupuesto para Carmen de pintar la casa",{cliente:"Carmen",trabajo:"pintar la casa"}]],
      ojo(x,t){return /\b(?:presupuesto|cotizar|cotizacion|cotizame)\b/.test(x)?{cliente:SACA(t,/\bpara (?:el señor |la señora |don |doña )?(\p{Lu}\p{L}+(?: \p{Lu}\p{L}+)?)/u),trabajo:SACA(t,/\b(?:de|para) (\p{Ll}[\p{L} \d]+)$/u)}:null},
      hacer(d){let c=mayus(limpia(d.cliente)),w=busca(data().works,c,workName)[0];if(!c)return pregunta("¿Para quién es el presupuesto?",d,r=>{this.hacer({...d,cliente:r})});
        propone("Preparo un presupuesto para "+(w?workName(w):c)+(d.trabajo?": "+limpia(d.trabajo,120):"")+". ¿Sí?",()=>{let j=nuevaObra(c,limpia(d.trabajo,120),w);origin="preventivos";return {t:"Ya lo tienes abierto. Pon cantidades y precios, que yo hago las cuentas.",botones:[["Abrir el presupuesto",()=>go("edit",j.id,1),"primary"]]}},"Sí, prepáralo")}},
    gasto:{cuando:"José ha gastado o comprado: material, ferretería, gasolina, herramientas",campos:"concepto, importe, obra",ejemplos:[["pagué 900 de tornillos para lo de Carmen",{concepto:"tornillos",importe:"900",obra:"Carmen"}]],
      ojo(x,t){return /\b(?:compre|gaste|gasto|pague|costo|costaron)\b/.test(x)&&numeros(x).length?{concepto:SACA(x,/\b(?:en|de) (?!lo\b|la obra)([a-z ]+?)(?: por| para| de lo|$)/)||SACA(x,/\b(?:compre|pague)(?: \d+)? ([a-z ]+?)(?: por| para|,|$)/),obra:SACA(x,/\b(?:obra de|lo de|casa de) (?:la |el )?(?:don |dona )?([a-z]+)/)}:null},
      hacer(d,t){let c=limpia(d.concepto,80)||"Compra";cuanto(d,t,n=>donde(d,obrasDe(),o=>{let k=llano(c);propone("Gasto de "+plata(n)+" en "+c+(o?", obra de "+o.n:", sin obra")+", "+diaDe(t).t+". ¿Lo apunto?",()=>{
        let e={id:uid(),concept:mayus(c[0])+c.slice(1),category:/gasolin|combust|gasoil|transport|flete|camion|peaje/.test(k)?"Transporte":/herramient|taladro|pulidora|martillo/.test(k)?"Herramientas":/comida|almuerzo|telefono|luz\b/.test(k)?"Gastos generales":"Materiales",amount:importe(n),date:diaDe(t).iso,job:o?o.id:""};data().expenses.push(e);save();return hecho("Apuntado.",borra("expenses",e))})},true))}},
    obra:{cuando:"tiene un cliente nuevo o empieza una obra nueva",campos:"cliente, trabajo",ejemplos:[["me salió un trabajo donde Carmen, un techo",{cliente:"Carmen",trabajo:"techo"}]],
      ojo(x,t){return /\b(?:cliente nuevo|nuevo cliente|obra nueva|nueva obra|empezamos|empiezo|me salio)\b/.test(x)?{cliente:SACA(t,/(?:de los |de |para |donde |nuevo,? )(\p{Lu}\p{L}+(?: \p{Lu}\p{L}+)?)/u),trabajo:SACA(t,/,\s*(?:quiere )?([^,]+)$/)}:null},
      hacer(d){let c=mayus(limpia(d.cliente));if(!c)return pregunta("¿Para quién es la obra?",d,r=>{this.hacer({...d,cliente:r})});
        propone("Obra nueva: "+c+(d.trabajo?", "+limpia(d.trabajo,120):"")+". ¿La creo?",()=>{let j=nuevaObra(c,limpia(d.trabajo,120));origin="jobs";return {t:"Creada. Ya puedo apuntarle gastos y trabajo. ¿Quieres preparar el presupuesto?",botones:[["Preparar presupuesto",()=>go("edit",j.id,1),"primary"]]}},"Sí, créala")}}
  }
};
/* Los avisos que salen solos: presupuestos sin respuesta y, los sabados, lo que debe a su gente. */
function avisosJose(){
  let m=mv();if(!m||isDemo)return;
  let puestos=JSON.parse(m.recordatorios()),d=data(),quiero={};
  for(let j of d.jobs)if(j.status==="Enviado"&&j.sent){let f=new Date(j.sent+"T09:00");f.setDate(f.getDate()+8);if(+f>Date.now())quiero["p"+j.id]=[+f,"Presupuesto sin respuesta",jobName(j)+" no te ha contestado en 8 días. ¿Le escribes?"]}
  let debe=d.workers.map(w=>[w.name,balance(w,d).due||0]).filter(x=>x[1]>0);
  if(debe.length)quiero.sabado=[+fecha("el sabado a las 8 am"),"Hoy toca pagar",debe.slice(0,4).map(([n,x])=>n+": "+money(x)).join(" · ")];
  for(let k in puestos)if(!k.startsWith("r")&&!quiero[k])m.olvidar(k);
  for(let k in quiero)m.recordar(k,...quiero[k])
}
if(typeof module!=="undefined")module.exports=JOSE;
else{
  arrancaAyudante(JOSE);
  home=charla;
  {let antes=save;save=()=>{antes();try{avisosJose()}catch(e){}}}
  if(mv())download=(c,n)=>mv().guardar(n,c);
  render()
}
