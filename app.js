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
const fmt=d=>parse(d).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});
const short=d=>parse(d).toLocaleDateString("en-GB",{day:"numeric",month:"short"});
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
    if(x.mode!==undefined&&!["reps","time"].includes(x.mode))return false;
    for(const s of x.sets){if(!s||!(s.reps===null||Number.isInteger(s.reps)&&s.reps>=0)||!(s.weight===null||Number.isFinite(s.weight))||!(s.seconds==null||Number.isFinite(s.seconds)&&s.seconds>0))return false}
  }
  return true;
}
let tab="log",selectedDate=today(),month=parse(today()),historyId=null,toastTimer;
function save(){try{localStorage.setItem(KEY,JSON.stringify(data));storageError=false;return true}catch(e){storageError=true;return false}}
function notify(msg,undo){clearTimeout(toastTimer);const box=$("#toast");box.replaceChildren(el("span","",msg));if(undo)box.append(button("Undo","",()=>{undo();box.hidden=true}));box.hidden=false;toastTimer=setTimeout(()=>box.hidden=true,7000)}
function persist(msg,undo){if(save()){notify(msg,undo)}else{notify("Could not save. Export a backup.")}render()}
const exName=id=>data.exercises.find(x=>x.id===id)?.name||"Exercise";
const entriesFor=id=>data.entries.filter(e=>e.exerciseId===id).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
const byDay=d=>data.entries.filter(e=>e.date===d).sort((a,b)=>b.id.localeCompare(a.id));
function added(entry){data.entries.push(entry);persist("Saved: "+exName(entry.exerciseId),()=>{data.entries=data.entries.filter(e=>e.id!==entry.id);save();render()})}
function quick(id){added({id:uid(),exerciseId:id,date:selectedDate,sets:[],note:""})}
const modeOf=e=>e?.mode==="time"||e?.sets?.some(s=>s.seconds!=null)?"time":"reps";
const identical=sets=>sets.every(s=>s.reps===sets[0].reps&&s.weight===sets[0].weight&&(s.seconds??null)===(sets[0].seconds??null));
function setSummary(s,timed){
  let value=timed?(s.seconds==null?(s.reps===null?"":s.reps+" holds"):(s.reps===null?"":s.reps+" × ")+s.seconds+" sec"):(s.reps===null?"":s.reps+" reps");
  if(s.weight!==null)value+=(value?" · ":"")+s.weight+" kg";
  return value;
}
function setsSummary(e){
  if(!e.sets.length)return "Logged";
  const values=e.sets.map(s=>setSummary(s,modeOf(e)==="time"));
  const count=e.sets.length+(e.sets.length===1?" set":" sets");
  return values.every(v=>v===values[0])?count+(values[0]?" · "+values[0]:""):count+": "+values.map(v=>v||"–").join(" / ");
}
function section(title,action){const n=el("div","section-head");n.append(el("h2","",title));if(action)n.append(action);return n}
function entryCard(e,showDate=false){const n=button("","list-button",()=>editEntry(e.exerciseId,e));const a=el("div"),title=showDate?fmt(e.date):exName(e.exerciseId);a.append(el("strong","",title),el("small","",setsSummary(e)+(e.note?" · "+e.note:"")));n.append(a,el("span","arrow","›"));return n}
function dayEntries(d){const list=el("div","stack");const entries=byDay(d);if(!entries.length)list.append(el("div","empty","No exercises logged."));else entries.forEach(e=>list.append(entryCard(e)));return list}
function lastText(ex){
  const last=entriesFor(ex.id)[0];if(!last)return "Not logged yet";
  if(last.date===today())return "Last: today";
  return "Last: "+short(last.date);
}
function displayLog(m){
  const hero=el("div","hero"),line=el("div","line");
  line.append(el("h2","",selectedDate===today()?"Today":fmt(selectedDate)),button("Date","secondary",pickDate));hero.append(line);
  const c=byDay(selectedDate).length;hero.append(el("p","muted",c?c+(c===1?" exercise logged":" exercises logged"):"Choose an exercise to log it."));m.append(hero);
  m.append(section("Your exercises",button("+ New","secondary",newExercise)));
  const list=el("div","stack");
  data.exercises.forEach(ex=>{
    const row=el("div","card exercise"),title=el("div");
    title.append(el("div","name",ex.name),el("p","muted",lastText(ex)));
    const a=el("div","actions");
    a.append(button("Details","secondary",()=>editEntry(ex.id)),button("Log","primary",()=>quick(ex.id)));
    row.append(title,a);list.append(row);
  });
  if(!data.exercises.length)list.append(el("div","empty","Create an exercise to get started."));
  m.append(list,section("Entries · "+short(selectedDate)),dayEntries(selectedDate));
}
function pickDate(){
  const {root,close}=openDialog("Choose a date");
  const input=el("input");input.type="date";input.value=selectedDate;input.setAttribute("aria-label","Date");root.append(input,button("Show date","primary full",()=>{if(validDate(input.value)){selectedDate=input.value;month=parse(selectedDate);close();render()}}),button("Today","secondary full",()=>{selectedDate=today();month=parse(selectedDate);close();render()}));
}
function setMonth(delta){month=new Date(month.getFullYear(),month.getMonth()+delta,1,12);render()}
function displayCalendar(m){
  const panel=el("div","card"),head=el("div","calendar-head");
  const prev=button("‹","secondary",()=>setMonth(-1)),next=button("›","secondary",()=>setMonth(1));
  prev.setAttribute("aria-label","Previous month");next.setAttribute("aria-label","Next month");
  head.append(prev,el("strong","",month.toLocaleDateString("en-GB",{month:"long",year:"numeric"})),next);
  const grid=el("div","calendar");["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].forEach(x=>grid.append(el("div","weekday",x)));
  const first=new Date(month.getFullYear(),month.getMonth(),1,12);const offset=(first.getDay()+6)%7;
  for(let i=0;i<offset;i++)grid.append(el("span"));
  const count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  for(let day=1;day<=count;day++){
    const d=ymd(new Date(month.getFullYear(),month.getMonth(),day,12));
    const b=button(String(day),"day"+(d===today()?" today":"")+(d===selectedDate?" chosen":""),()=>{selectedDate=d;render()});
    const c=byDay(d).length;b.setAttribute("aria-label",fmt(d)+(c?", "+c+(c===1?" entry":" entries"):""));b.setAttribute("aria-pressed",d===selectedDate?"true":"false");
    if(c)b.append(el("span","dot"));grid.append(b);
  }
  panel.append(head,grid);m.append(panel,section(fmt(selectedDate),button("+ Log","secondary",()=>{tab="log";render()})),dayEntries(selectedDate));
}
function displayExercises(m){
  if(historyId){const ex=data.exercises.find(e=>e.id===historyId);if(ex){displayHistory(m,ex);return}historyId=null}
  m.append(section("Exercises",button("+ New","secondary",newExercise)));
  const list=el("div","stack");
  data.exercises.forEach(ex=>{
    const n=button("","list-button",()=>{historyId=ex.id;render()});const a=el("div");a.append(el("strong","",ex.name),el("small","",lastText(ex)+" · "+entriesFor(ex.id).length+(entriesFor(ex.id).length===1?" entry":" entries")));n.append(a,el("span","arrow","›"));list.append(n);
  });
  if(!data.exercises.length)list.append(el("div","empty","No exercises yet."));
  m.append(list);
}
function displayHistory(m,ex){
  const back=button("‹ All exercises","secondary",()=>{historyId=null;render()});m.append(back);
  const actions=el("div","actions");actions.append(button("Rename","secondary",()=>renameExercise(ex)),button("Delete","danger secondary",()=>deleteExercise(ex)));
  m.append(section(ex.name,actions));
  const entries=entriesFor(ex.id),reps=entries.filter(e=>modeOf(e)==="reps").flatMap(e=>e.sets.map(s=>s.reps).filter(x=>x!==null)),holds=entries.flatMap(e=>e.sets.map(s=>s.seconds).filter(x=>x!=null));
  const stats=el("div","stat-row"),a=el("div","stat");
  a.append(el("span","muted","Entries"),el("strong","",entries.length));stats.append(a);
  if(reps.length||!holds.length){const b=el("div","stat");b.append(el("span","muted","Most reps in one set"),el("strong","",reps.length?Math.max(...reps):"–"));stats.append(b)}
  if(holds.length){const b=el("div","stat");b.append(el("span","muted","Longest hold"),el("strong","",Math.max(...holds)+" sec"));stats.append(b)}
  m.append(stats,section("History",button("+ Log","primary",()=>editEntry(ex.id))));
  const list=el("div","stack");entries.forEach(e=>list.append(entryCard(e,true)));if(!entries.length)list.append(el("div","empty","Your entries will appear here."));m.append(list);
}
function openDialog(title){const dlg=$("#modal"),root=$("#modal-content");root.replaceChildren();const head=el("div","dialog-head");const close=()=>dlg.close();const x=button("×","icon",close);x.setAttribute("aria-label","Close");head.append(el("h2","",title),x);root.append(head);if(!dlg.open)dlg.showModal();return {root,close}}
function nameForm(title,value,submit){
  const {root,close}=openDialog(title);const form=el("form");const label=el("label","","Name");label.htmlFor="exercise-name";const input=el("input");input.id="exercise-name";input.required=true;input.maxLength=80;input.placeholder="e.g. Pull-ups";input.value=value;
  const submitButton=el("button","primary full","Save");submitButton.type="submit";form.append(label,input,submitButton);form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name){input.setCustomValidity("Enter a name");input.reportValidity();return}input.setCustomValidity("");if(submit(name)!==false)close()};input.oninput=()=>input.setCustomValidity("");root.append(form);input.focus();
}
function newExercise(){nameForm("New exercise","",name=>{if(data.exercises.some(x=>x.name.toLowerCase()===name.toLowerCase())){notify("That exercise already exists");return false}data.exercises.push({id:uid(),name});persist("Exercise added")})}
function renameExercise(ex){nameForm("Rename exercise",ex.name,name=>{if(data.exercises.some(x=>x.id!==ex.id&&x.name.toLowerCase()===name.toLowerCase())){notify("That name already exists");return false}ex.name=name;persist("Name updated")})}
function deleteExercise(ex){
  const {root,close}=openDialog("Delete exercise?");
  const index=data.exercises.findIndex(x=>x.id===ex.id),removed=entriesFor(ex.id);
  root.append(el("p","","Delete "+ex.name+" and "+removed.length+(removed.length===1?" saved entry?":" saved entries?")+" This removes its training history."),
    button("Delete exercise","danger secondary full",()=>{close();data.exercises=data.exercises.filter(x=>x.id!==ex.id);data.entries=data.entries.filter(e=>e.exerciseId!==ex.id);historyId=null;persist("Exercise deleted",()=>{data.exercises.splice(index,0,ex);data.entries.push(...removed);save();render()})}),
    button("Cancel","secondary full",close));
}
function editEntry(exerciseId,entry){
  const {root,close}=openDialog(exName(exerciseId));
  const f=el("form");const field=el("div","field");const dl=el("label","","Date");dl.htmlFor="entry-date";const date=el("input");date.type="date";date.id="entry-date";date.required=true;date.value=entry?.date||selectedDate;field.append(dl,date);f.append(field);
  f.append(el("p","muted","All training details are optional."));
  let mode=modeOf(entry||entriesFor(exerciseId).find(e=>e.mode||e.sets.length));
  let individual=!!entry?.sets.length&&!identical(entry.sets);
  const modes=el("div","mode-switch"),repsMode=button("Reps","secondary",()=>switchMode("reps")),timeMode=button("Timed hold","secondary",()=>switchMode("time"));modes.append(repsMode,timeMode);
  f.append(el("label","","Exercise type"),modes);
  const fields=el("div"),empty=()=>({reps:null,weight:null,seconds:null});
  const number=(id,label,value,min,step)=>{const box=el("div","field"),l=el("label","",label),i=el("input",id);l.htmlFor=id;i.id=id;i.type="number";i.min=String(min);i.step=step;i.inputMode=step==="1"?"numeric":"decimal";i.placeholder="Optional";i.value=value??"";box.append(l,i);return {box,i}};
  const count=number("set-count","Sets",entry?.sets.length||null,1,"1");count.i.max="1000";f.append(count.box,fields);
  let rows=[],uniform=null;
  function read(input){return input.value===""?null:input.valueAsNumber}
  function rowValues(row){return {reps:read(row.reps),weight:read(row.weight),seconds:mode==="time"?read(row.seconds):null}}
  function current(){
    if(individual)return rows.map(rowValues);
    const v=rowValues(uniform),n=read(count.i);
    const any=v.reps!==null||v.weight!==null||v.seconds!==null;
    const size=n===null?(any?1:0):Math.max(0,Math.min(1000,Math.floor(n)||0));
    return Array.from({length:size},()=>({...v}));
  }
  function makeFields(value,i){
    const box=el("div","detail-fields");
    const reps=number("reps-"+i,mode==="time"?"Holds (reps)":"Reps",value.reps,0,"1");
    const seconds=number("seconds-"+i,"Seconds per hold",value.seconds,0.01,"any");
    const weight=number("weight-"+i,"Weight (kg)",value.weight,-10000,"any");
    box.append(reps.box);if(mode==="time")box.append(seconds.box);box.append(weight.box);
    return {box,reps:reps.i,seconds:seconds.i,weight:weight.i};
  }
  function build(values=[]){
    repsMode.className=mode==="reps"?"primary":"secondary";timeMode.className=mode==="time"?"primary":"secondary";
    repsMode.setAttribute("aria-pressed",String(mode==="reps"));timeMode.setAttribute("aria-pressed",String(mode==="time"));
    fields.replaceChildren();rows=[];uniform=null;
    if(individual){
      const size=Math.max(1,Math.min(1000,Math.floor(read(count.i)||values.length||1)));
      count.i.value=String(size);
      for(let i=0;i<size;i++){const row=makeFields(values[i]||empty(),i);const group=el("div","individual-set");group.append(el("label","","Set "+(i+1)),row.box);fields.append(group);rows.push(row)}
      fields.append(button("Use same values for all sets","secondary full",()=>{const v=current();if(!identical(v)){const ok=confirm("Use the first set’s details for every set?");if(!ok)return}individual=false;build(v)}));
    }else{
      uniform=makeFields(values[0]||empty(),"all");fields.append(uniform.box);
      fields.append(button("Enter different values per set","secondary full",()=>{const v=current();if(!count.i.value)count.i.value=String(Math.max(1,v.length));individual=true;build(v)}));
    }
  }
  function switchMode(next){if(mode===next)return;const v=current();mode=next;build(v)}
  count.i.addEventListener("change",()=>{if(individual){const values=current();build(values)}});
  build(entry?.sets||[]);
  const noteField=el("div","field");noteField.style.marginTop="18px";const nl=el("label","","Note (optional)");nl.htmlFor="note";const note=el("textarea");note.id="note";note.maxLength=1000;note.placeholder="e.g. technique or how it felt";note.value=entry?.note||"";noteField.append(nl,note);f.append(noteField);
  const submit=el("button","primary full",entry?"Save changes":"Save entry");submit.type="submit";f.append(submit);
  f.onsubmit=e=>{e.preventDefault();if(!validDate(date.value))return;const n=read(count.i);if(n!==null&&(!Number.isInteger(n)||n<1||n>1000))return;const values=current();if(values.some(s=>s.reps!==null&&(!Number.isInteger(s.reps)||s.reps<0)||s.weight!==null&&!Number.isFinite(s.weight)||s.seconds!==null&&(!Number.isFinite(s.seconds)||s.seconds<=0)))return;const rec={id:entry?.id||uid(),exerciseId,date:date.value,mode,sets:values,note:note.value.trim()};close();if(entry){const idx=data.entries.findIndex(e=>e.id===entry.id);data.entries[idx]=rec;persist("Entry updated")}else added(rec)};
  if(entry)f.append(button("Delete entry","danger full",()=>{close();data.entries=data.entries.filter(e=>e.id!==entry.id);persist("Entry deleted",()=>{data.entries.push(entry);save();render()})}));
  root.append(f);
}
function settings(){
  const {root,close}=openDialog("Settings");
  root.append(el("p","muted","Your training data is stored locally on this device, not on GitHub. Export a backup to transfer it to another phone or prevent data loss."));
  root.append(button("Export backup","primary full",()=>{
    const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),u=URL.createObjectURL(blob),a=el("a");a.href=u;a.download="climb-journal-backup-"+today()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)
  }),button("Import backup","secondary full",()=>{close();$("#import-file").click()}));
  root.append(el("p","muted","Install from Safari (Share → Add to Home Screen) or Chrome (Install app / Add to Home screen)."));
}
$("#import-file").addEventListener("change",async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  try{const incoming=JSON.parse(await file.text());if(!valid(incoming))throw Error("Invalid backup");const {root,close}=openDialog("Restore backup?");root.append(el("p","","This replaces your current journal with "+incoming.entries.length+(incoming.entries.length===1?" entry.":" entries.")+" Export your current journal first if you want to keep it."),button("Restore","primary full",()=>{data=incoming;historyId=null;close();persist("Backup restored")}),button("Cancel","secondary full",close))}catch(err){notify("This is not a valid backup file.")}
});
$("#settings").onclick=settings;
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;if(tab==="exercises")historyId=null;if(tab==="calendar")month=parse(selectedDate);render()});
function render(){
  const main=$("#main");main.replaceChildren();document.querySelectorAll("[data-tab]").forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle("selected",active);if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  if(storageError)main.append(el("p","muted","Local storage is unavailable or could not be read. Export a backup in Settings."));
  if(tab==="log")displayLog(main);else if(tab==="calendar")displayCalendar(main);else displayExercises(main);
}
render();
if("serviceWorker"in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>{})}
