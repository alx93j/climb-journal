"use strict";
const KEY="traeningsjournal-v1";
const initial=()=>({version:1,exercises:[{id:"pullups",name:"Pull-ups"}],entries:[]});
const $=s=>document.querySelector(s);
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const button=(txt,cls,fn)=>{const b=el("button",cls,txt);b.type="button";b.addEventListener("click",fn);return b};
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const ymd=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const parse=d=>new Date(d+"T12:00:00");
const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&ymd(parse(d))===d;
const fmt=d=>parse(d).toLocaleDateString("da-DK",{day:"numeric",month:"long",year:"numeric"});
const short=d=>parse(d).toLocaleDateString("da-DK",{day:"numeric",month:"short"});
const today=()=>ymd();
let storageError=false,data;
try{data=JSON.parse(localStorage.getItem(KEY)||"null")||initial();if(!valid(data))throw Error("Invalid data")}catch(e){storageError=true;data=initial()}
function valid(d){
  if(!d||d.version!==1||!Array.isArray(d.exercises)||!Array.isArray(d.entries))return false;
  const ids=new Set();
  for(const x of d.exercises){if(!x||typeof x.id!=="string"||typeof x.name!=="string"||!x.name.trim()||ids.has(x.id))return false;ids.add(x.id)}
  const entryIds=new Set();
  for(const x of d.entries){
    if(!x||typeof x.id!=="string"||entryIds.has(x.id)||!ids.has(x.exerciseId)||!validDate(x.date)||typeof x.note!=="string"||!Array.isArray(x.sets))return false;
    entryIds.add(x.id);
    for(const s of x.sets){if(!s||!(s.reps===null||Number.isInteger(s.reps)&&s.reps>=0)||!(s.weight===null||Number.isFinite(s.weight)))return false}
  }
  return true;
}
let tab="log",selectedDate=today(),month=parse(today()),historyId=null,toastTimer;
function save(){try{localStorage.setItem(KEY,JSON.stringify(data));storageError=false;return true}catch(e){storageError=true;return false}}
function notify(msg,undo){clearTimeout(toastTimer);const box=$("#toast");box.replaceChildren(el("span","",msg));if(undo)box.append(button("Fortryd","",()=>{undo();box.hidden=true}));box.hidden=false;toastTimer=setTimeout(()=>box.hidden=true,7000)}
function persist(msg,undo){if(save()){notify(msg,undo)}else{notify("Kunne ikke gemme. Eksportér dine data.")}render()}
const exName=id=>data.exercises.find(x=>x.id===id)?.name||"Øvelse";
const entriesFor=id=>data.entries.filter(e=>e.exerciseId===id).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
const byDay=d=>data.entries.filter(e=>e.date===d).sort((a,b)=>b.id.localeCompare(a.id));
function added(entry){data.entries.push(entry);persist("Gemt: "+exName(entry.exerciseId),()=>{data.entries=data.entries.filter(e=>e.id!==entry.id);save();render()})}
function quick(id){added({id:uid(),exerciseId:id,date:selectedDate,sets:[],note:""})}
function setsSummary(e){
  if(!e.sets.length)return "Registreret";
  const values=e.sets.map(s=>(s.reps===null?"–":s.reps+" reps")+(s.weight===null?"":" · "+s.weight+" kg"));
  return e.sets.length+" sæt: "+values.join(" / ");
}
function section(title,action){const n=el("div","section-head");n.append(el("h2","",title));if(action)n.append(action);return n}
function entryCard(e,showDate=false){const n=button("","list-button",()=>editEntry(e.exerciseId,e));const a=el("div"),title=showDate?fmt(e.date):exName(e.exerciseId);a.append(el("strong","",title),el("small","",setsSummary(e)+(e.note?" · "+e.note:"")));n.append(a,el("span","arrow","›"));return n}
function dayEntries(d){const list=el("div","stack");const entries=byDay(d);if(!entries.length)list.append(el("div","empty","Ingen registrerede øvelser."));else entries.forEach(e=>list.append(entryCard(e)));return list}
function lastText(ex){
  const last=entriesFor(ex.id)[0];if(!last)return "Ikke registreret endnu";
  if(last.date===today())return "Senest: i dag";
  return "Senest: "+short(last.date);
}
function displayLog(m){
  const hero=el("div","hero"),line=el("div","line");
  line.append(el("h2","",selectedDate===today()?"I dag":fmt(selectedDate)),button("Dato","secondary",pickDate));hero.append(line);
  const c=byDay(selectedDate).length;hero.append(el("p","muted",c?c+" registrerede øvelser":"Vælg en øvelse for at logge den."));m.append(hero);
  m.append(section("Dine øvelser",button("+ Ny","secondary",newExercise)));
  const list=el("div","stack");
  data.exercises.forEach(ex=>{
    const row=el("div","card exercise"),title=el("div");
    title.append(el("div","name",ex.name),el("p","muted",lastText(ex)));
    const a=el("div","actions");
    a.append(button("Detaljer","secondary",()=>editEntry(ex.id)),button("Log","primary",()=>quick(ex.id)));
    row.append(title,a);list.append(row);
  });
  if(!data.exercises.length)list.append(el("div","empty","Opret en øvelse for at komme i gang."));
  m.append(list,section("Registreringer · "+short(selectedDate)),dayEntries(selectedDate));
}
function pickDate(){
  const {root,close}=openDialog("Vælg dato");
  const input=el("input");input.type="date";input.value=selectedDate;input.setAttribute("aria-label","Dato");root.append(input,button("Vis dato","primary full",()=>{if(validDate(input.value)){selectedDate=input.value;month=parse(selectedDate);close();render()}}),button("I dag","secondary full",()=>{selectedDate=today();month=parse(selectedDate);close();render()}));
}
function setMonth(delta){month=new Date(month.getFullYear(),month.getMonth()+delta,1,12);render()}
function displayCalendar(m){
  const panel=el("div","card"),head=el("div","calendar-head");
  const prev=button("‹","secondary",()=>setMonth(-1)),next=button("›","secondary",()=>setMonth(1));
  prev.setAttribute("aria-label","Forrige måned");next.setAttribute("aria-label","Næste måned");
  head.append(prev,el("strong","",month.toLocaleDateString("da-DK",{month:"long",year:"numeric"})),next);
  const grid=el("div","calendar");["Man","Tir","Ons","Tor","Fre","Lør","Søn"].forEach(x=>grid.append(el("div","weekday",x)));
  const first=new Date(month.getFullYear(),month.getMonth(),1,12);const offset=(first.getDay()+6)%7;
  for(let i=0;i<offset;i++)grid.append(el("span"));
  const count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  for(let day=1;day<=count;day++){
    const d=ymd(new Date(month.getFullYear(),month.getMonth(),day,12));
    const b=button(String(day),"day"+(d===today()?" today":"")+(d===selectedDate?" chosen":""),()=>{selectedDate=d;render()});
    const c=byDay(d).length;b.setAttribute("aria-label",fmt(d)+(c?", "+c+" registreringer":""));b.setAttribute("aria-pressed",d===selectedDate?"true":"false");
    if(c)b.append(el("span","dot"));grid.append(b);
  }
  panel.append(head,grid);m.append(panel,section(fmt(selectedDate),button("+ Log","secondary",()=>{tab="log";render()})),dayEntries(selectedDate));
}
function displayExercises(m){
  if(historyId){const ex=data.exercises.find(e=>e.id===historyId);if(ex){displayHistory(m,ex);return}historyId=null}
  m.append(section("Øvelser",button("+ Ny","secondary",newExercise)));
  const list=el("div","stack");
  data.exercises.forEach(ex=>{
    const n=button("","list-button",()=>{historyId=ex.id;render()});const a=el("div");a.append(el("strong","",ex.name),el("small","",lastText(ex)+" · "+entriesFor(ex.id).length+" registreringer"));n.append(a,el("span","arrow","›"));list.append(n);
  });
  if(!data.exercises.length)list.append(el("div","empty","Ingen øvelser endnu."));
  m.append(list);
}
function displayHistory(m,ex){
  const back=button("‹ Alle øvelser","secondary",()=>{historyId=null;render()});m.append(back);
  m.append(section(ex.name,button("Omdøb","secondary",()=>renameExercise(ex))));
  const entries=entriesFor(ex.id),reps=entries.flatMap(e=>e.sets.map(s=>s.reps).filter(x=>x!==null));
  const stats=el("div","stat-row"),a=el("div","stat"),b=el("div","stat");
  a.append(el("span","muted","Registreringer"),el("strong","",entries.length));b.append(el("span","muted","Flest reps i ét sæt"),el("strong","",reps.length?Math.max(...reps):"–"));stats.append(a,b);m.append(stats,section("Historik",button("+ Log","primary",()=>editEntry(ex.id))));
  const list=el("div","stack");entries.forEach(e=>list.append(entryCard(e,true)));if(!entries.length)list.append(el("div","empty","Dine registreringer vises her."));m.append(list);
}
function openDialog(title){const dlg=$("#modal"),root=$("#modal-content");root.replaceChildren();const head=el("div","dialog-head");const close=()=>dlg.close();const x=button("×","icon",close);x.setAttribute("aria-label","Luk");head.append(el("h2","",title),x);root.append(head);if(!dlg.open)dlg.showModal();return {root,close}}
function nameForm(title,value,submit){
  const {root,close}=openDialog(title);const form=el("form");const label=el("label","","Navn");label.htmlFor="exercise-name";const input=el("input");input.id="exercise-name";input.required=true;input.maxLength=80;input.placeholder="Fx Pull-ups";input.value=value;
  const submitButton=el("button","primary full","Gem");submitButton.type="submit";form.append(label,input,submitButton);form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name){input.setCustomValidity("Skriv et navn");input.reportValidity();return}input.setCustomValidity("");if(submit(name)!==false)close()};input.oninput=()=>input.setCustomValidity("");root.append(form);input.focus();
}
function newExercise(){nameForm("Ny øvelse","",name=>{if(data.exercises.some(x=>x.name.toLowerCase()===name.toLowerCase())){notify("Øvelsen findes allerede");return false}data.exercises.push({id:uid(),name});persist("Øvelse tilføjet")})}
function renameExercise(ex){nameForm("Omdøb øvelse",ex.name,name=>{if(data.exercises.some(x=>x.id!==ex.id&&x.name.toLowerCase()===name.toLowerCase())){notify("Navnet findes allerede");return false}ex.name=name;persist("Navn opdateret")})}
function editEntry(exerciseId,entry){
  const {root,close}=openDialog(exName(exerciseId));
  const f=el("form");const field=el("div","field");const dl=el("label","","Dato");dl.htmlFor="entry-date";const date=el("input");date.type="date";date.id="entry-date";date.required=true;date.value=entry?.date||selectedDate;field.append(dl,date);f.append(field);
  f.append(el("p","muted","Sæt, reps og ekstra vægt er helt valgfrie."));
  const headers=el("div","set-headers");headers.append(el("span","","Sæt"),el("span","","Reps"),el("span","","Vægt (kg)"),el("span"));f.append(headers);
  const sets=el("div");f.append(sets);const renumber=()=>[...sets.children].forEach((row,i)=>{row.querySelector(".set-label").textContent=i+1;row.querySelector(".reps").setAttribute("aria-label","Reps, sæt "+(i+1));row.querySelector(".weight").setAttribute("aria-label","Ekstra vægt i kg, sæt "+(i+1))});
  const addSet=(s={reps:null,weight:null})=>{
    const row=el("div","set-row"),reps=el("input","reps"),weight=el("input","weight");
    reps.type="number";reps.min="0";reps.step="1";reps.inputMode="numeric";reps.placeholder="–";reps.value=s.reps??"";
    weight.type="number";weight.step="any";weight.inputMode="decimal";weight.placeholder="–";weight.value=s.weight??"";
    const remove=button("×","",()=>{row.remove();renumber()});remove.setAttribute("aria-label","Fjern sæt");
    row.append(el("span","set-label"),reps,weight,remove);sets.append(row);renumber();
  };
  (entry?.sets||[]).forEach(addSet);if(!sets.children.length)addSet();
  f.append(button("+ Tilføj sæt","secondary full",()=>addSet()));
  const noteField=el("div","field");noteField.style.marginTop="18px";const nl=el("label","","Note (valgfri)");nl.htmlFor="note";const note=el("textarea");note.id="note";note.maxLength=1000;note.placeholder="Fx teknik eller hvordan det føltes";note.value=entry?.note||"";noteField.append(nl,note);f.append(noteField);
  const submit=el("button","primary full",entry?"Gem ændringer":"Gem registrering");submit.type="submit";f.append(submit);
  f.onsubmit=e=>{e.preventDefault();if(!validDate(date.value))return;const values=[...sets.children].map(row=>{const r=row.querySelector(".reps"),w=row.querySelector(".weight");return {reps:r.value===""?null:r.valueAsNumber,weight:w.value===""?null:w.valueAsNumber}}).filter(s=>s.reps!==null||s.weight!==null);if(values.some(s=>s.reps!==null&&!Number.isInteger(s.reps)||s.weight!==null&&!Number.isFinite(s.weight)))return;const rec={id:entry?.id||uid(),exerciseId,date:date.value,sets:values,note:note.value.trim()};close();if(entry){const idx=data.entries.findIndex(e=>e.id===entry.id);data.entries[idx]=rec;persist("Registrering opdateret")}else added(rec)};
  if(entry)f.append(button("Slet registrering","danger full",()=>{close();data.entries=data.entries.filter(e=>e.id!==entry.id);persist("Registrering slettet",()=>{data.entries.push(entry);save();render()})}));
  root.append(f);
}
function settings(){
  const {root,close}=openDialog("Indstillinger");
  root.append(el("p","muted","Dine træningsdata gemmes lokalt på denne enhed, ikke på GitHub. Eksportér en backup, hvis du vil flytte dem til en anden telefon eller undgå at miste dem."));
  root.append(button("Eksportér backup","primary full",()=>{
    const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),u=URL.createObjectURL(blob),a=el("a");a.href=u;a.download="journal-backup-"+today()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)
  }),button("Importér backup","secondary full",()=>{close();$("#import-file").click()}));
  root.append(el("p","muted","Installér på hjemmeskærmen via Safari (Del → Føj til hjemmeskærm) eller Chromes menu (Installér app / Føj til startskærm)."));
}
$("#import-file").addEventListener("change",async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  try{const incoming=JSON.parse(await file.text());if(!valid(incoming))throw Error("Ugyldig backup");const {root,close}=openDialog("Gendan backup?");root.append(el("p","","Dette erstatter den nuværende journal med "+incoming.entries.length+" registreringer. Eksportér din nuværende journal først, hvis du vil bevare den."),button("Gendan","primary full",()=>{data=incoming;historyId=null;close();persist("Backup gendannet")}),button("Annuller","secondary full",close))}catch(err){notify("Filen er ikke en gyldig backup.")}
});
$("#settings").onclick=settings;
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;if(tab==="exercises")historyId=null;if(tab==="calendar")month=parse(selectedDate);render()});
function render(){
  const main=$("#main");main.replaceChildren();document.querySelectorAll("[data-tab]").forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle("selected",active);if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  if(storageError)main.append(el("p","muted","Lokal lagring er utilgængelig eller kunne ikke læses. Eksportér en backup i Indstillinger."));
  if(tab==="log")displayLog(main);else if(tab==="calendar")displayCalendar(main);else displayExercises(main);
}
render();
if("serviceWorker"in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>{})}
