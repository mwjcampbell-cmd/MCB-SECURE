import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, updateDoc, deleteDoc, doc, enableIndexedDbPersistence } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

// Firebase config (user-provided)
const firebaseConfig = {
  apiKey: "AIzaSyBW5iWg5mCgbzjF9MBdR32VJi4uX2JHf0A",
  authDomain: "mcb-database-b9815.firebaseapp.com",
  projectId: "mcb-database-b9815",
  storageBucket: "mcb-database-b9815.firebasestorage.app",
  messagingSenderId: "541175340452",
  appId: "1:541175340452:web:156f7c14ef081bde633531",
  measurementId: "G-Y2DY5J84RL"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

enableIndexedDbPersistence(db).catch((err)=>{
  console.warn('Persistence error', err && err.code ? err.code : err);
});

const workLogsCol = collection(db, 'workLogs');
const tasksCol = collection(db, 'tasks');

function nzDate(d){ if(!d) return ''; const date=new Date(d); return date.toLocaleDateString('en-NZ',{weekday:'short', day:'2-digit', month:'2-digit', year:'numeric'}); }
function createEl(tag, attrs={}, html=''){ const el=document.createElement(tag); Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v)); el.innerHTML=html; return el; }

// Fetch remote data
async function fetchWorkLogs(){ const snap = await getDocs(workLogsCol); return snap.docs.map(d=>({ id:d.id, ...d.data()})); }
async function fetchTasks(){ const snap = await getDocs(tasksCol); return snap.docs.map(d=>({ id:d.id, ...d.data()})); }

// Add/Update/Delete wrappers
async function addWorkLogRemote(entry){ await addDoc(workLogsCol, entry); }
async function updateWorkLogRemote(id, entry){ await updateDoc(doc(db,'workLogs',id), entry); }
async function deleteWorkLogRemote(id){ await deleteDoc(doc(db,'workLogs',id)); }

async function addTaskRemote(name){ await addDoc(tasksCol, {name}); }
async function updateTaskRemote(id, name){ await updateDoc(doc(db,'tasks',id), {name}); }
async function deleteTaskRemote(id){ await deleteDoc(doc(db,'tasks',id)); }

// UI state
let workLogs=[]; let tasks=[]; let editingLogId=null; let editingTaskId=null;

// Renderers
async function renderWorkLogs(){ workLogs = await fetchWorkLogs(); const out = document.getElementById('logsList'); if(!out) return; out.innerHTML=''; workLogs.sort((a,b)=>new Date(a.date)-new Date(b.date)); workLogs.forEach(l=>{ const card=createEl('div',{class:'entry-card'}); card.innerHTML = `<strong>${nzDate(l.date)}</strong><br>${l.site||''}<br>${(l.tasks||[]).map(t=>t.task+' ('+t.hours+'h)').join(', ')}<br>${l.notes||''}`; const act=createEl('div',{class:'entry-actions'}); const e=createEl('button',{class:'btn small'},'Edit'); e.onclick=()=> startEditLog(l.id); const d=createEl('button',{class:'btn small'},'Delete'); d.onclick=()=> removeLog(l.id); act.appendChild(e); act.appendChild(d); card.appendChild(act); out.appendChild(card); }); }

async function renderTasks(){ tasks = await fetchTasks(); const out = document.getElementById('tasksList'); if(!out) return; out.innerHTML=''; tasks.forEach(t=>{ const card=createEl('div',{class:'entry-card'}, t.name); const e=createEl('button',{class:'btn small right'}, 'Edit'); e.onclick=()=> startTaskEdit(t.id, t.name); const d=createEl('button',{class:'btn small right'}, 'Delete'); d.onclick=()=> removeTask(t.id); card.appendChild(e); card.appendChild(d); out.appendChild(card); }); populateTaskSelects(); }

function populateTaskSelects(){ // repopulate any .taskSel selects used in work log rows
  const selects = document.querySelectorAll('.taskSel');
  selects.forEach(sel=>{ sel.innerHTML=''; tasks.forEach(t=>{ const o=document.createElement('option'); o.value=t.name; o.textContent=t.name; sel.appendChild(o); }); });
}

// Work Log form helpers
function addTaskRow(preset={task:'',hours:''}){
  const wrap=document.getElementById('taskRows');
  const row=createEl('div',{class:'row'});
  const taskSel=createEl('select',{class:'taskSel'});
  tasks.forEach(t=>{ const o=document.createElement('option'); o.value=t.name; o.textContent=t.name; if(t.name===preset.task) o.selected=true; taskSel.appendChild(o); });
  const hrs=createEl('input',{type:'number', step:'0.25', min:'0', class:'taskHrs', placeholder:'Hours'});
  if(preset.hours) hrs.value=preset.hours;
  const del=createEl('button',{class:'btn small'},'Delete Row'); del.onclick=()=>row.remove();
  row.appendChild(taskSel); row.appendChild(hrs); row.appendChild(del); wrap.appendChild(row);
}
function resetLogForm(){ document.getElementById('logDate').value=''; document.getElementById('logSite').value=''; document.getElementById('logNotes').value=''; document.getElementById('taskRows').innerHTML=''; addTaskRow(); editingLogId=null; document.getElementById('cancelLogBtn').style.display='none'; document.getElementById('saveLogBtn').textContent='Add Log'; }

async function saveLogHandler(){
  const date = document.getElementById('logDate').value;
  const site = document.getElementById('logSite').value;
  const notes = document.getElementById('logNotes').value;
  const rows = Array.from(document.querySelectorAll('#taskRows .row'));
  const items = rows.map(r=>{ const task=r.querySelector('.taskSel').value; const hours=r.querySelector('.taskHrs').value; return task && hours ? {task,hours} : null; }).filter(Boolean);
  const entry = { date, site, tasks: items, notes };
  if(editingLogId){ await updateWorkLogRemote(editingLogId, entry); } else { await addWorkLogRemote(entry); }
  await renderWorkLogs(); resetLogForm();
}

async function startEditLog(id){
  // load doc
  const docs = await fetchWorkLogs();
  const item = docs.find(d=>d.id===id);
  if(!item) return alert('Not found');
  document.getElementById('logDate').value = item.date || '';
  document.getElementById('logSite').value = item.site || '';
  document.getElementById('logNotes').value = item.notes || '';
  document.getElementById('taskRows').innerHTML='';
  (item.tasks||[]).forEach(t=> addTaskRow(t) );
  editingLogId = id;
  document.getElementById('cancelLogBtn').style.display='inline-block';
  document.getElementById('saveLogBtn').textContent='Update Log';
}

async function removeLog(id){
  if(!confirm('Delete this log?')) return;
  await deleteWorkLogRemote(id);
  await renderWorkLogs();
}

// Tasks handlers
async function addTask(){ const t=document.getElementById('newTask').value.trim(); if(!t) return; await addTaskRemote(t); document.getElementById('newTask').value=''; await renderTasks(); }
function startTaskEdit(id, name){ editingTaskId = id; document.getElementById('newTask').value = name; document.getElementById('addTaskBtn').style.display='none'; document.getElementById('updateTaskBtn').style.display='inline-block'; document.getElementById('cancelTaskBtn').style.display='inline-block'; }
async function updateTask(){ const name = document.getElementById('newTask').value.trim(); if(!editingTaskId || !name) return; await updateTaskRemote(editingTaskId, name); editingTaskId=null; document.getElementById('newTask').value=''; document.getElementById('addTaskBtn').style.display='inline-block'; document.getElementById('updateTaskBtn').style.display='none'; document.getElementById('cancelTaskBtn').style.display='none'; await renderTasks(); }
async function removeTask(id){ if(!confirm('Delete task?')) return; await deleteTaskRemote(id); await renderTasks(); }

// Menu toggle (exposed)
function toggleMenu(force){ const btn=document.getElementById('menuBtn'); const menu=document.getElementById('menuDropdown'); if(!btn||!menu) return; const isShown = menu.classList.contains('show'); const shouldShow = typeof force === 'boolean' ? force : !isShown; if(shouldShow){ menu.classList.add('show'); menu.setAttribute('aria-hidden','false'); btn.setAttribute('aria-expanded','true'); document.body.style.touchAction='none'; } else { menu.classList.remove('show'); menu.setAttribute('aria-hidden','true'); btn.setAttribute('aria-expanded','false'); document.body.style.touchAction=''; } }
window.toggleMenu = toggleMenu; window.show = (id)=>{ document.querySelectorAll('main section').forEach(s=>s.classList.remove('active')); document.getElementById(id).classList.add('active'); if(id==='work'){ populateTaskSelects(); renderWorkLogs(); } if(id==='tasks'){ renderTasks(); } };

// Manual sync (force refresh from server)
async function manualSync(){ await renderWorkLogs(); await renderTasks(); const btn=document.getElementById('syncBtn'); if(btn){ btn.textContent='Synced ✓'; setTimeout(()=>btn.textContent='Sync',1500); } }

// Init
document.addEventListener('DOMContentLoaded', async ()=>{
  document.getElementById('saveLogBtn').addEventListener('click',(e)=>{ e.preventDefault(); saveLogHandler(); });
  document.getElementById('cancelLogBtn').addEventListener('click',(e)=>{ e.preventDefault(); resetLogForm(); });
  document.getElementById('addTaskBtn').addEventListener('click',(e)=>{ e.preventDefault(); addTask(); });
  document.getElementById('updateTaskBtn').addEventListener('click',(e)=>{ e.preventDefault(); updateTask(); });
  document.getElementById('cancelTaskBtn').addEventListener('click',(e)=>{ e.preventDefault(); document.getElementById('newTask').value=''; document.getElementById('addTaskBtn').style.display='inline-block'; document.getElementById('updateTaskBtn').style.display='none'; document.getElementById('cancelTaskBtn').style.display='none'; });
  document.getElementById('menuBtn').addEventListener('click',(e)=>{ e.stopPropagation(); toggleMenu(); });
  document.addEventListener('click',(ev)=>{ const menu=document.getElementById('menuDropdown'); if(menu.classList.contains('show') && !menu.contains(ev.target) && ev.target !== document.getElementById('menuBtn')) toggleMenu(false); });
  document.getElementById('syncBtn').addEventListener('click',(e)=>{ e.preventDefault(); manualSync(); });

  // initial load
  await renderTasks();
  await renderWorkLogs();
});

// ====== LOGIN SESSION CHECK ======
if (!sessionStorage.getItem("loggedIn")) {
  if (!window.location.href.includes("login.html")) {
    window.location.href = "login.html";
  }
}

// ====== LOGOUT FUNCTION ======
function logout() {
  sessionStorage.removeItem("loggedIn");
  window.location.href = "login.html";
}
