const DB_NAME='projekt-time-db',DB_VERSION=1;
let db,activeTimer=null,editingProject=null,editingEntry=null,clockInterval=null;
const $=id=>document.getElementById(id);
const DEFAULT_CATEGORIES=['Arbeit','Privat','Entwicklung','Konstruktion','Sonstiges'];
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('projects'))d.createObjectStore('projects',{keyPath:'id'});if(!d.objectStoreNames.contains('entries')){const s=d.createObjectStore('entries',{keyPath:'id'});s.createIndex('projectId','projectId',{unique:false})}if(!d.objectStoreNames.contains('settings'))d.createObjectStore('settings',{keyPath:'key'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function store(name,mode='readonly'){return db.transaction(name,mode).objectStore(name)}
function all(name){return new Promise((res,rej)=>{const r=store(name).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function put(name,obj){return new Promise((res,rej)=>{const r=store(name,'readwrite').put(obj);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function del(name,id){return new Promise((res,rej)=>{const r=store(name,'readwrite').delete(id);r.onsuccess=()=>res();r.onerror=()=>rej(r.error)})}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function fmt(sec){sec=Math.max(0,Math.floor(sec||0));let h=Math.floor(sec/3600),m=Math.floor(sec%3600/60);return `${h}:${String(m).padStart(2,'0')} h`}
function exact(sec){sec=Math.max(0,Math.floor(sec||0));return [Math.floor(sec/3600),Math.floor(sec%3600/60),sec%60].map((n,i)=>String(n).padStart(2,'0')).join(':')}
function localDate(d=new Date()){const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),da=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${da}`}
function duration(e){return Math.max(0,e.durationSec||0)}
async function getData(){return {projects:await all('projects'),entries:await all('entries')}}
function total(entries){return entries.reduce((s,e)=>s+duration(e),0)}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function dateLabel(date){return new Date(date+'T00:00:00').toLocaleDateString('de-DE',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'})}
function groupedDays(entries){
 const groups={}; for(const e of entries){(groups[e.date]??=[]).push(e)}
 return Object.keys(groups).sort((a,b)=>b.localeCompare(a)).map(date=>({date,entries:groups[date].sort((a,b)=>a.start.localeCompare(b.start))}));
}
function dailyBreakdown(entries,withEdit=true){
 const days=groupedDays(entries);
 if(!days.length)return '<div class="empty">Noch keine Arbeitszeiten erfasst.</div>';
 return days.map(day=>`<div class="day-group"><div class="day-heading"><strong>${dateLabel(day.date)}</strong><strong>${fmt(total(day.entries))}</strong></div>${day.entries.map(e=>`<div class="entry"><div class="entry-main"><div class="entry-title">${escapeHtml(e.task||'Allgemeine Arbeit')}</div><div class="entry-meta">${escapeHtml(e.start)}–${escapeHtml(e.end)}${e.breakMin?` · ${e.breakMin} min Pause`:''} · ${e.source==='timer'?'Timer':'Manuell'}</div></div><div class="entry-end"><strong>${fmt(duration(e))}</strong>${withEdit?`<button class="btn secondary smallbtn" data-edit-entry="${e.id}">Bearbeiten</button>`:''}</div></div>`).join('')}</div>`).join('')+`<div class="day-grand-total"><span>Gesamtzeit aller Tage</span><strong>${fmt(total(entries))}</strong></div>`;
}
function projectCard(p,entries,archived=false){
 const es=entries.filter(e=>e.projectId===p.id);
 const buttons=archived
 ? `<button class="btn green smallbtn" data-restore="${p.id}">Wiederherstellen</button><button class="btn danger smallbtn" data-delete="${p.id}">Löschen</button>`
 : `<button class="btn smallbtn" data-add="${p.id}">＋ Zeit hinzufügen</button><button class="btn secondary smallbtn" data-summary="${p.id}">Bericht</button><button class="btn secondary smallbtn" data-edit="${p.id}">Projekt bearbeiten</button><button class="btn secondary smallbtn" data-archive="${p.id}">Archivieren</button><button class="btn danger smallbtn" data-delete="${p.id}">Löschen</button>`;
 return `<div class="card"><div class="row"><div class="project"><div class="project-icon">▣</div><div><div class="project-name">${escapeHtml(p.name)}</div><div class="project-meta">${es.length} Zeiteinträge${p.description?' · '+escapeHtml(p.description):''}</div><span class="category">${escapeHtml(p.category||'Sonstiges')}</span></div></div><div class="project-total">${fmt(total(es))}</div></div><div class="bar"><span style="width:${Math.max(3,Math.min(100,total(es)/Math.max(1,total(entries))*100))}%"></span></div><details class="project-details"><summary>Arbeitszeiten aufklappen · ${groupedDays(es).length} Tage</summary><div class="details-content">${dailyBreakdown(es,true)}</div></details><div class="actions">${buttons}</div></div>`;
}
async function refresh(){
 const {projects,entries}=await getData(),active=projects.filter(p=>!p.archived),archived=projects.filter(p=>p.archived);
 const now=new Date(),today=localDate(now),monday=new Date(now);monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);const weekStart=localDate(monday);
 $('todayLabel').textContent=now.toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit'});
 $('todayTotal').textContent=fmt(total(entries.filter(e=>e.date===today)));$('weekTotal').textContent=fmt(total(entries.filter(e=>e.date>=weekStart&&e.date<=today)));$('allTotal').textContent=fmt(total(entries));
 for(const id of ['timerProject','manualProject','reportProject']){
  const el=$(id),old=el.value,list=id==='reportProject'?projects:active;
  el.innerHTML='<option value="">Projekt auswählen …</option>'+list.map(p=>`<option value="${p.id}">${escapeHtml(p.name)}${p.archived?' (Archiv)':''}</option>`).join('');
  if([...el.options].some(o=>o.value===old))el.value=old;
 }
 $('overviewProjects').innerHTML=active.length?active.map(p=>projectCard(p,entries)).join(''):'<div class="card empty">Noch keine aktiven Projekte angelegt.</div>';
 renderProjectLists(active,archived,entries);
 updateCategoryControls(projects);
 bindProjectActions();
 if(activeTimer){$('timerProject').value=activeTimer.projectId;$('timerTask').value=activeTimer.task;$('timerState').textContent='Läuft';$('startBtn').classList.add('hidden');$('stopBtn').classList.remove('hidden')}else{$('timerState').textContent='Nicht aktiv';$('startBtn').classList.remove('hidden');$('stopBtn').classList.add('hidden')}
 renderReport();
}
function updateCategoryControls(projects){
 const cats=[...new Set([...DEFAULT_CATEGORIES,...projects.map(p=>(p.category||'Sonstiges').trim()).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'de'));
 const filter=$('categoryFilter'),old=filter.value;
 filter.innerHTML='<option value="">Alle Kategorien</option>'+cats.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
 if(cats.includes(old))filter.value=old;
 $('categoryOptions').innerHTML=cats.map(c=>`<option value="${escapeHtml(c)}"></option>`).join('');
}
function renderProjectLists(active,archived,entries){
 const q=($('projectSearch')?.value||'').trim().toLocaleLowerCase('de-DE'),cat=$('categoryFilter')?.value||'';
 const filter=list=>list.filter(p=>(!cat||(p.category||'Sonstiges')===cat)&&(!q||[p.name,p.description,p.category].some(v=>String(v||'').toLocaleLowerCase('de-DE').includes(q))));
 const a=filter(active),b=filter(archived);
 $('projectList').innerHTML=a.length?a.map(p=>projectCard(p,entries)).join(''):'<div class="card empty">Keine passenden aktiven Projekte gefunden.</div>';
 $('archiveList').innerHTML=b.length?b.map(p=>projectCard(p,entries,true)).join(''):'<div class="card empty">Das Archiv ist leer oder es gibt keine passenden Treffer.</div>';
}
function bindProjectActions(){
 document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>openManual(b.dataset.add));
 document.querySelectorAll('[data-summary]').forEach(b=>b.onclick=()=>{showTab('reports');$('reportProject').value=b.dataset.summary;renderReport()});
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openProject(b.dataset.edit));
 document.querySelectorAll('[data-archive]').forEach(b=>b.onclick=()=>archiveProject(b.dataset.archive));
 document.querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>restoreProject(b.dataset.restore));
 document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteProject(b.dataset.delete));
 document.querySelectorAll('[data-edit-entry]').forEach(b=>b.onclick=()=>openEditEntry(b.dataset.editEntry));
}
async function renderProjectListsFromDB(){const {projects,entries}=await getData();renderProjectLists(projects.filter(p=>!p.archived),projects.filter(p=>p.archived),entries);bindProjectActions()}
function showTab(tab){document.querySelectorAll('main>section').forEach(s=>s.classList.add('hidden'));$(tab).classList.remove('hidden');document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab))}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
function openProject(id=null){
 editingProject=id;const modal=$('projectModal');modal.classList.remove('hidden');$('modalTitle').textContent=id?'Projekt bearbeiten':'Neues Projekt';$('projectName').value='';$('projectDescription').value='';$('projectCategory').value='Arbeit';
 if(id)getData().then(({projects})=>{const p=projects.find(x=>x.id===id);if(p){$('projectName').value=p.name;$('projectDescription').value=p.description||'';$('projectCategory').value=p.category||'Sonstiges'}});
 modal.scrollIntoView({behavior:'smooth',block:'center'});
}
function openManual(projectId=''){
 editingEntry=null;$('manualTitle').textContent='Arbeitszeit hinzufügen';$('saveManual').textContent='Eintrag speichern';
 $('manualModal').classList.remove('hidden');$('manualDate').value=localDate();$('manualStart').value='09:00';$('manualEnd').value='10:00';$('manualBreak').value='0';$('manualTask').value='';
 refresh().then(()=>$('manualProject').value=projectId);$('manualModal').scrollIntoView({behavior:'smooth',block:'center'});
}
async function openEditEntry(id){
 const e=(await all('entries')).find(x=>x.id===id);if(!e)return alert('Zeiteintrag wurde nicht gefunden.');
 editingEntry=e.id;$('manualTitle').textContent='Arbeitszeiteintrag bearbeiten';$('saveManual').textContent='Änderungen speichern';
 $('manualModal').classList.remove('hidden');$('manualDate').value=e.date;$('manualStart').value=e.start;$('manualEnd').value=e.end;$('manualBreak').value=e.breakMin||0;$('manualTask').value=e.task||'';
 await refresh();$('manualProject').value=e.projectId;$('manualModal').scrollIntoView({behavior:'smooth',block:'center'});
}
$('newProject').onclick=$('newProjectTop').onclick=()=>openProject();
$('cancelProject').onclick=()=>$('projectModal').classList.add('hidden');
$('cancelManual').onclick=()=>{$('manualModal').classList.add('hidden');editingEntry=null};
$('saveProject').onclick=async()=>{
 const name=$('projectName').value.trim(),category=$('projectCategory').value.trim()||'Sonstiges';
 if(!name)return alert('Bitte einen Projektnamen eingeben.');
 const old=editingProject?(await all('projects')).find(p=>p.id===editingProject):null;
 await put('projects',{id:editingProject||uid(),name,description:$('projectDescription').value.trim(),category,archived:old?.archived||false,createdAt:old?.createdAt||Date.now()});
 $('projectModal').classList.add('hidden');await refresh();
};
async function archiveProject(id){
 if(activeTimer?.projectId===id)return alert('Dieses Projekt kann während einer laufenden Zeiterfassung nicht archiviert werden. Bitte zuerst den Timer stoppen.');
 if(!confirm('Möchtest du dieses Projekt wirklich archivieren? Es bleibt mit allen Zeiteinträgen erhalten und ist anschließend im Archiv zu finden.'))return;
 const p=(await all('projects')).find(x=>x.id===id);if(!p)return;p.archived=true;p.archivedAt=Date.now();await put('projects',p);await refresh();
}
async function restoreProject(id){const p=(await all('projects')).find(x=>x.id===id);if(!p)return;p.archived=false;delete p.archivedAt;await put('projects',p);await refresh()}
async function deleteProject(id){
 const p=(await all('projects')).find(x=>x.id===id);if(!p)return;
 const related=(await all('entries')).filter(e=>e.projectId===id);
 if(!confirm(`Möchtest du das Projekt „${p.name}“ wirklich endgültig löschen? Dabei werden auch alle ${related.length} zugehörigen Zeiteinträge gelöscht. Dieser Vorgang kann nicht rückgängig gemacht werden.`))return;
 for(const e of related)await del('entries',e.id);await del('projects',id);
 if(activeTimer?.projectId===id){activeTimer=null;await del('settings','activeTimer');tick()}
 await refresh();
}
$('projectSearch').addEventListener('input',renderProjectListsFromDB);
$('categoryFilter').addEventListener('change',renderProjectListsFromDB);
$('activeProjectsTab').onclick=()=>{$('projectList').classList.remove('hidden');$('archiveList').classList.add('hidden');$('activeProjectsTab').classList.add('active');$('archivedProjectsTab').classList.remove('active')};
$('archivedProjectsTab').onclick=()=>{$('projectList').classList.add('hidden');$('archiveList').classList.remove('hidden');$('archivedProjectsTab').classList.add('active');$('activeProjectsTab').classList.remove('active')};
$('saveManual').onclick=async()=>{
 const projectId=$('manualProject').value,task=$('manualTask').value.trim()||'Allgemeine Arbeit',date=$('manualDate').value,start=$('manualStart').value,end=$('manualEnd').value,br=Math.max(0,Number($('manualBreak').value)||0);
 if(!projectId||!date||!start||!end)return alert('Bitte Projekt, Datum und Zeiten ausfüllen.');
 let a=new Date(`${date}T${start}`),b=new Date(`${date}T${end}`);if(b<=a)b.setDate(b.getDate()+1);
 const sec=Math.round((b-a)/1000)-br*60;if(sec<=0)return alert('Die Dauer muss größer als die Pause sein.');
 if(editingEntry){
  const old=(await all('entries')).find(e=>e.id===editingEntry);if(!old)return alert('Der ursprüngliche Zeiteintrag wurde nicht gefunden.');
  await put('entries',{...old,projectId,task,date,start,end,breakMin:br,durationSec:sec,editedAt:Date.now()});
 }else{
  await put('entries',{id:uid(),projectId,task,date,start,end,breakMin:br,durationSec:sec,createdAt:Date.now(),source:'manual'});
 }
 $('manualModal').classList.add('hidden');editingEntry=null;await refresh();
};
$('startBtn').onclick=async()=>{if(activeTimer)return;const projectId=$('timerProject').value;if(!projectId)return alert('Bitte zuerst ein Projekt auswählen.');activeTimer={projectId,task:$('timerTask').value.trim()||'Allgemeine Arbeit',startedAt:Date.now()};await put('settings',{key:'activeTimer',value:activeTimer});tick();refresh()};
$('stopBtn').onclick=async()=>{if(!activeTimer)return;const t=activeTimer,end=Date.now(),sec=Math.max(1,Math.round((end-t.startedAt)/1000)),d=new Date(t.startedAt);await put('entries',{id:uid(),projectId:t.projectId,task:t.task,date:localDate(d),start:d.toTimeString().slice(0,5),end:new Date(end).toTimeString().slice(0,5),breakMin:0,durationSec:sec,createdAt:Date.now(),source:'timer'});activeTimer=null;await del('settings','activeTimer');tick();refresh()};
function tick(){if(clockInterval)clearInterval(clockInterval);const update=()=>{$('timerDisplay').textContent=activeTimer?exact((Date.now()-activeTimer.startedAt)/1000):'00:00:00'};update();clockInterval=setInterval(update,1000)}
$('reportProject').onchange=renderReport;
async function renderReport(){
 const id=$('reportProject').value;if(!id){$('reportOutput').innerHTML='Wähle ein Projekt aus, um die Zusammenfassung zu sehen.';return}
 const {projects,entries}=await getData(),p=projects.find(x=>x.id===id);if(!p){$('reportOutput').innerHTML='Projekt nicht gefunden.';return}
 const es=entries.filter(e=>e.projectId===id).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)),sum=total(es);
 $('reportOutput').innerHTML=`<div class="summary-head"><span class="pill">PROJEKTZUSAMMENFASSUNG</span><h2 style="margin:12px 0 3px">${escapeHtml(p.name)}</h2><div class="muted">${escapeHtml(p.description||'')}</div><div class="summary-total">${fmt(sum)}</div><div class="small">${es.length} Arbeitszeiteinträge · Gesamtarbeitszeit</div></div><h2>Arbeitszeiten nach Tagen</h2>${dailyBreakdown(es,true)}`;
}
$('printReport').onclick=()=>{if(!$('reportProject').value)return alert('Bitte zuerst ein Projekt auswählen.');window.print()};
$('csvReport').onclick=async()=>{const id=$('reportProject').value;if(!id)return alert('Bitte zuerst ein Projekt auswählen.');const {projects,entries}=await getData(),p=projects.find(x=>x.id===id),es=entries.filter(e=>e.projectId===id).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));const rows=[['Projekt','Aufgabe','Datum','Von','Bis','Pause Minuten','Dauer Sekunden'],...es.map(e=>[p.name,e.task,e.date,e.start,e.end,e.breakMin||0,e.durationSec])];const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');download(csv,`${p.name.replace(/[^a-z0-9-_]/gi,'_')}_Zeiten.csv`,'text/csv;charset=utf-8')};
function download(content,name,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
(async()=>{try{db=await openDB();const s=await new Promise((res,rej)=>{const r=store('settings').get('activeTimer');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});activeTimer=s?.value||null;await refresh();tick();if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});}catch(e){alert('Lokale Datenbank konnte nicht gestartet werden: '+e.message)}})();
