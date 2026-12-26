'use client';
import {useEffect, useState, useCallback, useMemo, type FormEvent, type ReactNode} from 'react';
import {
  LayoutGrid, ListTodo, Layers3, Activity as ActivityIcon, Users, Plus, Search, ChevronDown, ChevronRight,
  PanelLeftClose, PanelLeftOpen, Triangle, ArrowUpRight, ArrowDown, ArrowUp, Minus, Zap, CircleCheck,
  Circle, Bug, Bookmark, CheckSquare, X, Calendar, MoreHorizontal, LogOut, RefreshCw,
  GitBranch, SquareKanban, Check, LoaderCircle, Trash2, MessageSquare, ArrowRight, FolderPlus,
  AlertCircle, Gauge, Clock3, Command
} from 'lucide-react';
import {api} from './api';
import {type User, type Project, type Member, type Sprint, type Issue, type Comment, type Activity, type Status, type Priority, type IssueFields, type IssueType, statuses, priorities, issueTypes, titleCase, initial} from './types';

const SESSION = 'xora.session';
type Session = {access_token:string;user:User};
type Tab = 'board'|'backlog'|'sprints'|'activity'|'team';
const tabs: {id:Tab; label:string; icon:typeof LayoutGrid}[] = [
  {id:'board',label:'Board',icon:LayoutGrid}, {id:'backlog',label:'Backlog',icon:ListTodo},
  {id:'sprints',label:'Sprints',icon:Layers3}, {id:'activity',label:'Activity',icon:ActivityIcon},
  {id:'team',label:'Team',icon:Users}
];
const typeIcons = {task:CheckSquare,story:Bookmark,bug:Bug,epic:Zap};
const priorityIcons = {urgent:Triangle,high:ArrowUp,medium:Minus,low:ArrowDown};
function Brand(){return <div className="brand"><div className="brand-mark"><GitBranch size={23} strokeWidth={2.6}/></div><span>x<span className="brand-accent">ora</span></span></div>}
function Avatar({user,size=29}:{user?:User|null;size?:number}) {
  const colors = ['#7965df','#007d7c','#ca6f48','#475c91','#9867a9'];
  return <span className="avatar" title={user?.name || 'Unassigned'} style={{width:size,height:size,background:user?colors[user.id%colors.length]:'#e8edf2',color:user?'white':'#64748b'}}>{user?initial(user.name):'—'}</span>
}
function TypeIcon({type}:{type:IssueType}){const Icon=typeIcons[type];return <span className={'issue-type '+type} title={titleCase(type)}><Icon size={15}/></span>}
function PriorityIcon({priority}:{priority:Priority}){const Icon = priorityIcons[priority];return <span className={'priority '+priority} title={titleCase(priority)}><Icon size={15}/>{titleCase(priority)}</span>}
function StatusPill({status}:{status:Status}){return <span className={'status-pill '+status}><span/>{statuses.find(s=>s.id===status)?.label}</span>}
function ErrorBox({message}:{message:string}){return <div className="error-box"><AlertCircle size={16}/><span>{message}</span></div>}
function Empty({icon, title, message, action}:{icon?:ReactNode;title:string;message:string;action?:ReactNode}) {
  return <div className="empty-state">{icon && <div className="empty-icon">{icon}</div>}<h3>{title}</h3><p>{message}</p>{action}</div>
}

function LoginScreen({onLogin}:{onLogin:(s:Session)=>void}){
  const [mode,setMode]=useState<'login'|'register'>('login');
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e?:FormEvent, demo=false){
    e?.preventDefault();setError('');setBusy(true);
    try {
      const payload = demo ? {email:'demo@xora.local',password:'XoraDemo!2026'} : {email,password};
      const result=await api<Session>(mode==='register'&&!demo?'/auth/register':'/auth/login',undefined,'POST',mode==='register'&&!demo?{...payload,name}:payload);
      onLogin(result);
    }catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  return <div className="login-screen">
    <div className="login-panel">
      <Brand/>
      <div className="auth-card"><div className="eyebrow">YOUR WORKSPACE</div><h1>{mode==='login'?'Welcome back.':'Create your account.'}</h1><p className="muted">{mode==='login'?'Sign in to keep your projects moving.':'Start planning better work with your team.'}</p>
      <form onSubmit={e=>submit(e)} className="form-stack">
        {mode==='register'&&<label>Full name<input required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Alex Morgan" /></label>}
        <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/></label>
        <label>Password<input required type="password" minLength={mode==='register'?10:1} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='register'?'At least 10 characters':'Your password'}/></label>
        {error&&<ErrorBox message={error}/>}
        <button className="primary full" disabled={busy}>{busy?<LoaderCircle className="spin" size={18}/>:<>{mode==='login'?'Sign in':'Create account'}<ArrowRight size={17}/></>}</button>
      </form>
      <div className="auth-switch">{mode==='login'?"New to Xora?":"Already have an account?"} <button className="text-button" onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'Create an account':'Sign in'}</button></div>
      {mode==='login'&&<><div className="or-line"><span>OR</span></div><button className="secondary full" disabled={busy} onClick={()=>submit(undefined,true)}>Explore demo workspace <ArrowUpRight size={16}/></button></>}
      </div><footer>Xora · Project management</footer>
    </div>
    <div className="login-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-orbit orbit-three"/><div className="art-content"><div className="art-caption"><span className="live-dot"/> From planning to delivery</div><h2>Great work<br/>moves forward.</h2><p>One shared space for priorities, progress and people.</p><div className="art-board">{[{label:'To do',titles:['Design review','Plan release']},{label:'In progress',titles:['Build dashboard','API integration']},{label:'Done',titles:['Setup workspace','Define scope']}].map((column,index)=><div key={column.label}><div className="art-col-title"><span style={{background:['#8799aa','#c4b1ff','#70e5bc'][index]}}/>{column.label}</div>{column.titles.map(title=><div className="art-task" key={title}><span className="art-mini-dot"/><span>{title}</span><div className="art-task-line"/></div>)}</div>)}</div></div></div>
  </div>
}

function Modal({title,sub,children,onClose,wide=false}:{title:string;sub?:string;children:ReactNode;onClose:()=>void;wide?:boolean}){
  useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[onClose]);
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className={'modal '+(wide?'wide':'')} role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><div><h2>{title}</h2>{sub&&<p>{sub}</p>}</div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={21}/></button></header>{children}</section></div>
}

function IssueForm({initialIssue,sprints,members,defaultStatus='todo',defaultSprint,onSave,onClose,onDelete,token}:{initialIssue?:Issue;sprints:Sprint[];members:Member[];defaultStatus?:Status;defaultSprint?:number|null;onSave:(fields:IssueFields)=>Promise<void>;onClose:()=>void;onDelete?:()=>Promise<void>;token:string}) {
  const [fields,setFields]=useState<IssueFields>(initialIssue ? {title:initialIssue.title,description:initialIssue.description,status:initialIssue.status,priority:initialIssue.priority,type:initialIssue.type,assignee_id:initialIssue.assignee_id,sprint_id:initialIssue.sprint_id,story_points:initialIssue.story_points,due_date:initialIssue.due_date}: {title:'',description:'',status:defaultStatus,priority:'medium',type:'task',assignee_id:null,sprint_id:defaultSprint??null,story_points:null,due_date:null});
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[comments,setComments]=useState<Comment[]>([]),[comment,setComment]=useState(''),[commentBusy,setCommentBusy]=useState(false);
  const field=<K extends keyof IssueFields>(k:K,v:IssueFields[K])=>setFields(prev=>({...prev,[k]:v}));
  useEffect(()=>{if(initialIssue){api<Comment[]>('/issues/'+initialIssue.id+'/comments',token).then(setComments).catch(e=>setError(e.message))}},[initialIssue,token]);
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{await onSave(fields);onClose()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  async function addComment(){if(!comment.trim()||!initialIssue)return;setCommentBusy(true);setError('');try{const c=await api<Comment>('/issues/'+initialIssue.id+'/comments',token,'POST',{body:comment});setComments(prev=>[...prev,c]);setComment('')}catch(e){setError((e as Error).message)}finally{setCommentBusy(false)}}
  async function remove(){if(!onDelete||!window.confirm('Delete this issue and its comments?'))return;setBusy(true);try{await onDelete();onClose()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  return <Modal title={initialIssue?initialIssue.key:'Create issue'} sub={initialIssue?'Update details and coordinate work.':'Add a new item to your project.'} onClose={onClose} wide>
    <div className="modal-scroll"><form id="issue-form" className="form-stack" onSubmit={submit}><label>Summary<input autoFocus required maxLength={200} value={fields.title} onChange={e=>field('title',e.target.value)} placeholder="What needs to be done?"/></label><label>Description<textarea rows={4} maxLength={20000} value={fields.description} onChange={e=>field('description',e.target.value)} placeholder="Add context, acceptance criteria, or notes..."/></label>
    <div className="form-grid"><label>Issue type<select value={fields.type} onChange={e=>field('type',e.target.value as IssueType)}>{issueTypes.map(t=><option key={t} value={t}>{titleCase(t)}</option>)}</select></label><label>Priority<select value={fields.priority} onChange={e=>field('priority',e.target.value as Priority)}>{priorities.map(p=><option key={p} value={p}>{titleCase(p)}</option>)}</select></label>
    <label>Status<select value={fields.status} onChange={e=>field('status',e.target.value as Status)}>{statuses.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label><label>Assignee<select value={fields.assignee_id??''} onChange={e=>field('assignee_id',e.target.value?Number(e.target.value):null)}><option value="">Unassigned</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <label>Sprint<select value={fields.sprint_id??''} onChange={e=>field('sprint_id',e.target.value?Number(e.target.value):null)}><option value="">Backlog / no sprint</option>{sprints.map(s=><option key={s.id} value={s.id}>{s.name} ({s.status})</option>)}</select></label><label>Story points<input type="number" min={0} max={100} value={fields.story_points??''} onChange={e=>field('story_points',e.target.value===''?null:Number(e.target.value))}/></label><label>Due date<input type="date" value={fields.due_date??''} onChange={e=>field('due_date',e.target.value||null)}/></label></div></form>
    {initialIssue&&<div className="comments"><h3><MessageSquare size={17}/> Comments ({comments.length})</h3>{comments.map(c=><div className="comment" key={c.id}><Avatar user={c.author}/><div><strong>{c.author?.name||'Unknown user'}</strong><span className="timestamp">{new Date(c.created_at).toLocaleString()}</span><p>{c.body}</p></div></div>)}{comments.length===0&&<p className="muted">No comments yet.</p>}<div className="comment-input"><textarea rows={2} placeholder="Write a comment..." aria-label="Comment" value={comment} onChange={e=>setComment(e.target.value)} maxLength={8000}/><button className="secondary" disabled={commentBusy||!comment.trim()} onClick={addComment}>Post</button></div></div>}
    {error&&<ErrorBox message={error}/>}</div>
    <footer className="modal-footer">{onDelete&&<button className="danger" disabled={busy} onClick={remove}><Trash2 size={17}/> Delete</button>}<div className="grow"/><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" type="submit" form="issue-form" disabled={busy}>{busy?<LoaderCircle size={17} className="spin"/>:initialIssue?'Save changes':'Create issue'}</button></footer>
  </Modal>
}

function ProjectForm({onClose,onSave}:{onClose:()=>void;onSave:(data:{name:string;key:string;description:string})=>Promise<void>}){
  const [name,setName]=useState(''),[key,setKey]=useState(''),[description,setDescription]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  return <Modal title="New project" sub="Create a shared space for a team or initiative." onClose={onClose}><form className="form-stack modal-scroll" id="project-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await onSave({name,key,description});onClose()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}><label>Project name<input autoFocus required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Platform experience"/></label><label>Project key<input required minLength={2} pattern="[A-Z][A-Z0-9]{1,9}" value={key} onChange={e=>setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,10))} placeholder="PX"/><small>2–10 uppercase letters/numbers, starting with a letter. Used in issue IDs.</small></label><label>Description<textarea rows={3} value={description} onChange={e=>setDescription(e.target.value)} maxLength={4000} placeholder="What is this project about?"/></label>{error&&<ErrorBox message={error}/>}</form><footer className="modal-footer"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" form="project-form" disabled={busy}>{busy?'Creating…':'Create project'}</button></footer></Modal>
}
function SprintForm({onClose,onSave}:{onClose:()=>void;onSave:(data:{name:string;goal:string;start_date:string|null;end_date:string|null})=>Promise<void>}){
  const [name,setName]=useState(''),[goal,setGoal]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  return <Modal title="Plan a sprint" sub="Set a goal and timebox for the next iteration." onClose={onClose}><form className="form-stack modal-scroll" id="sprint-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await onSave({name,goal,start_date:start||null,end_date:end||null});onClose()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}><label>Sprint name<input autoFocus required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Sprint 05"/></label><label>Sprint goal<textarea rows={3} value={goal} onChange={e=>setGoal(e.target.value)} maxLength={2000}/></label><div className="form-grid"><label>Start date<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>End date<input type="date" min={start||undefined} value={end} onChange={e=>setEnd(e.target.value)}/></label></div>{error&&<ErrorBox message={error}/>}</form><footer className="modal-footer"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" form="sprint-form" disabled={busy}>{busy?'Creating…':'Create sprint'}</button></footer></Modal>
}
function MemberForm({onClose,onSave}:{onClose:()=>void;onSave:(email:string)=>Promise<void>}) {
  const [email,setEmail]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  return <Modal title="Add team member" sub="Add an existing Xora account to this project." onClose={onClose}><form id="member-form" className="form-stack modal-scroll" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await onSave(email);onClose()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}><label>Email address<input autoFocus required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="teammate@company.com"/></label>{error&&<ErrorBox message={error}/>}</form><footer className="modal-footer"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" form="member-form" disabled={busy}>{busy?'Adding…':'Add member'}</button></footer></Modal>
}

function IssueCard({issue,onClick}:{issue:Issue;onClick:()=>void}) {
  return <article className="issue-card" role="button" tabIndex={0} draggable onDragStart={e=>{e.dataTransfer.setData('text/plain',String(issue.id));e.dataTransfer.effectAllowed='move'}} onClick={onClick} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onClick()}}}>
    <div className="card-top"><TypeIcon type={issue.type}/><span>{issue.key}</span><span className="grow"/><MoreHorizontal size={17} className="card-more"/></div>
    <h3>{issue.title}</h3>
    {issue.description&&<p>{issue.description}</p>}
    <div className="card-bottom"><PriorityIcon priority={issue.priority}/>{issue.story_points!==null&&<span className="points" title="Story points">{issue.story_points}</span>}<span className="grow"/><Avatar user={issue.assignee}/></div>
  </article>
}
function Board({issues,open,create,move}:{issues:Issue[];open:(issue:Issue)=>void;create:(status:Status)=>void;move:(id:number,status:Status)=>Promise<void>}){
  const [over,setOver]=useState<Status|null>(null);
  return <div className="board">{statuses.map(s=>{const list=issues.filter(i=>i.status===s.id);return <section className={'board-column '+(over===s.id?'drag-over':'')} key={s.id} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='move';setOver(s.id)}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setOver(null)}} onDrop={e=>{e.preventDefault();setOver(null);const id=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(id)&&id>0)void move(id,s.id)}}>
    <div className="column-head"><span className={'status-dot '+s.id}/><h3>{s.label}</h3><span className="column-count">{list.length}</span><span className="grow"/><button className="icon-button small" title={'Create '+s.label+' issue'} aria-label={'Create '+s.label+' issue'} onClick={()=>create(s.id)}><Plus size={17}/></button></div>
    <div className="column-cards">{list.map(i=><IssueCard issue={i} key={i.id} onClick={()=>open(i)}/>)}{list.length===0&&<p className="empty-column">No issues</p>}</div>
    <button className="column-add" onClick={()=>create(s.id)}><Plus size={16}/> Add issue</button></section>})}</div>
}

function IssueTable({issues,open}:{issues:Issue[];open:(i:Issue)=>void}){
  return <div className="table-wrap"><table><thead><tr><th>Issue</th><th>Status</th><th>Priority</th><th>Points</th><th>Assignee</th></tr></thead><tbody>{issues.map(i=><tr key={i.id}><td><button className="table-issue" onClick={()=>open(i)}><TypeIcon type={i.type}/><span className="issue-key">{i.key}</span><strong>{i.title}</strong></button></td><td><StatusPill status={i.status}/></td><td><PriorityIcon priority={i.priority}/></td><td>{i.story_points??'—'}</td><td><div className="person"><Avatar user={i.assignee} size={25}/><span>{i.assignee?.name||'Unassigned'}</span></div></td></tr>)}</tbody></table>{issues.length===0&&<div className="table-empty">No matching issues.</div>}</div>
}
function ActivityList({items,open,issues}:{items:Activity[];open:(i:Issue)=>void;issues:Issue[]}){
  const action:Record<string,string>={'issue.created':'created','issue.moved':'moved','issue.updated':'updated','issue.deleted':'deleted','issue.commented':'commented on','project.created':'created project','sprint.created':'planned sprint','sprint.active':'started sprint','sprint.completed':'completed sprint','member.added':'added'};
  return <div className="activity-list">{items.map(a=>{const p=a.payload;const i=issues.find(i=>i.id===p.issue_id);return <div className="activity-row" key={a.id}><Avatar user={{id:Number(p.actor_id)||0,name:String(p.actor_name||'System'),email:''}} size={36}/><div className="activity-text"><strong>{String(p.actor_name||'System')}</strong> {action[a.kind]||a.kind} {i?<button className="text-button" onClick={()=>open(i)}>{String(p.issue_key)}</button>:<strong>{String(p.issue_key||p.name||p.member_name||'')}</strong>}{Boolean(p.title)&&<span> · {String(p.title)}</span>}{a.kind==='issue.moved'&&<div className="activity-move">{titleCase(String(p.previous_status))} <ChevronRight size={13}/> {titleCase(String(p.status))}</div>}</div><time>{new Date(a.created_at).toLocaleString()}</time></div>})}</div>
}

function Workspace({session,onLogout}:{session:Session;onLogout:()=>void}){
  const token=session.access_token;
  const [projects,setProjects]=useState<Project[]>([]),[projectId,setProjectId]=useState<number|null>(null);
  const [issues,setIssues]=useState<Issue[]>([]),[members,setMembers]=useState<Member[]>([]),[sprints,setSprints]=useState<Sprint[]>([]),[activity,setActivity]=useState<Activity[]>([]);
  const [tab,setTab]=useState<Tab>('board'),[q,setQ]=useState(''),[priority,setPriority]=useState('all'),[assignee,setAssignee]=useState('all'),[sprintFilter,setSprintFilter]=useState('all');
  const [loading,setLoading]=useState(true),[projectLoading,setProjectLoading]=useState(true),[error,setError]=useState(''),[toast,setToast]=useState(''),[sidebar,setSidebar]=useState(true);
  useEffect(()=>{if(window.innerWidth<=760)setSidebar(false)},[]);
  const [modal,setModal]=useState<'project'|'sprint'|'member'|'issue'|null>(null),[selected,setSelected]=useState<Issue|undefined>(),[defaultStatus,setDefaultStatus]=useState<Status>('todo');
  const project=projects.find(p=>p.id===projectId), activeSprint=sprints.find(s=>s.status==='active');
  const showToast=(message:string)=>{setToast(message);window.setTimeout(()=>setToast(current=>current===message?'':current),3500)};
  const refreshProjects=useCallback(async()=>{setProjectLoading(true);try{const p=await api<Project[]>('/projects',token);setProjects(p);setProjectId(prev=>p.some(x=>x.id===prev)?prev:p[0]?.id??null)}catch(e){setError((e as Error).message)}finally{setProjectLoading(false)}},[token]);
  useEffect(()=>{void refreshProjects()},[refreshProjects]);
  const refresh=useCallback(async()=>{
    if(!projectId)return;setLoading(true);setError('');
    try{const path='/projects/'+projectId;const [i,m,s,a]=await Promise.all([api<Issue[]>(path+'/issues?limit=500',token),api<Member[]>(path+'/members',token),api<Sprint[]>(path+'/sprints',token),api<Activity[]>(path+'/activity',token)]);setIssues(i);setMembers(m);setSprints(s);setActivity(a)}catch(e){setError((e as Error).message)}finally{setLoading(false)}
  },[projectId,token]);
  useEffect(()=>{let cancelled=false;if(!projectId){setIssues([]);setMembers([]);setSprints([]);setActivity([]);setLoading(false);return}
    setLoading(true);setIssues([]);setMembers([]);setSprints([]);setActivity([]);setError('');const path='/projects/'+projectId;
    Promise.all([api<Issue[]>(path+'/issues?limit=500',token),api<Member[]>(path+'/members',token),api<Sprint[]>(path+'/sprints',token),api<Activity[]>(path+'/activity',token)]).then(([i,m,s,a])=>{if(!cancelled){setIssues(i);setMembers(m);setSprints(s);setActivity(a)}}).catch(e=>{if(!cancelled)setError(e.message)}).finally(()=>{if(!cancelled)setLoading(false)});return()=>{cancelled=true}
  },[projectId,token]);
  useEffect(()=>{if(tab!=='activity'||!projectId)return;let cancel=false;const update=()=>api<Activity[]>('/projects/'+projectId+'/activity',token).then(a=>{if(!cancel)setActivity(a)}).catch(()=>{});void update();const timer=window.setInterval(update,5000);return()=>{cancel=true;window.clearInterval(timer)}},[tab,projectId,token]);
  const filtered=useMemo(()=>issues.filter(i=>{
    const needle=q.trim().toLowerCase();
    return (!needle||[i.key,i.title,i.description].some(s=>s.toLowerCase().includes(needle)))&&(priority==='all'||i.priority===priority)&&(assignee==='all'||String(i.assignee_id)===assignee)&&(tab==='backlog'||sprintFilter==='all'||String(i.sprint_id)===sprintFilter)
  }),[issues,q,priority,assignee,sprintFilter,tab]);
  const scope=activeSprint?issues.filter(i=>i.sprint_id===activeSprint.id):issues;
  const done=scope.filter(i=>i.status==='done').length, progress=scope.length?Math.round(done/scope.length*100):0;
  const open=(issue:Issue)=>{setSelected(issue);setModal('issue')};
  const create=(status:Status='todo')=>{setSelected(undefined);setDefaultStatus(status);setModal('issue')};
  const close=()=>{setModal(null);setSelected(undefined)};
  async function move(id:number,status:Status){
    const original=issues.find(i=>i.id===id);if(!original||original.status===status)return;
    setIssues(prev=>prev.map(i=>i.id===id?{...i,status}:i));
    try{const updated=await api<Issue>('/issues/'+id,token,'PATCH',{status});setIssues(prev=>prev.map(i=>i.id===id?updated:i));showToast(updated.key+' moved to '+titleCase(status))}catch(e){setIssues(prev=>prev.map(i=>i.id===id?original:i));setError((e as Error).message)}
  }
  function chooseProject(id:number){setProjectId(id);setQ('');setPriority('all');setAssignee('all');setSprintFilter('all');setTab('board');if(window.innerWidth<=760)setSidebar(false)}
  async function sprintStatus(s:Sprint,status:'active'|'completed'){try{const changed=await api<Sprint>('/sprints/'+s.id,token,'PATCH',{status});setSprints(prev=>prev.map(i=>i.id===s.id?changed:i));showToast(s.name+' '+status)}catch(e){setError((e as Error).message)}}
  return <div className={'workspace '+(!sidebar?'sidebar-closed':'')}>
    <aside className="sidebar">
      <div className="sidebar-top"><Brand/><button className="side-toggle" aria-label="Collapse sidebar" onClick={()=>setSidebar(false)}><PanelLeftClose size={18}/></button></div>
      <div className="workspace-label"><span className="workspace-letter">{initial(session.user.name).slice(0,1)}</span><div><strong>My workspace</strong><small>Personal space</small></div></div>
      <div className="side-section"><div className="side-heading">WORKSPACE</div>{tabs.map(t=>{const Icon=t.icon;return <button key={t.id} className={'side-link '+(tab===t.id?'chosen':'')} onClick={()=>setTab(t.id)}><Icon size={19}/><span>{t.label}</span>{tab===t.id&&<span className="side-active-dot"/>}</button>})}</div>
      <div className="side-section projects-section"><div className="side-heading">PROJECTS<button className="side-icon" title="New project" onClick={()=>setModal('project')}><Plus size={17}/></button></div>{projects.map(p=><button className={'project-row '+(projectId===p.id?'selected':'')} key={p.id} onClick={()=>chooseProject(p.id)}><span className="project-icon">{p.key.slice(0,2)}</span><span>{p.name}</span>{projectId===p.id&&<ChevronRight size={15}/>}</button>)}{!projects.length&&!projectLoading&&<span className="side-hint">No projects yet</span>}<button className="new-project" onClick={()=>setModal('project')}><Plus size={16}/> New project</button></div>
      <div className="side-bottom"><div className="side-user"><Avatar user={session.user} size={34}/><div><strong>{session.user.name}</strong><small>{session.user.email}</small></div><button className="side-icon" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut size={18}/></button></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb">{!sidebar&&<button className="icon-button" title="Expand sidebar" onClick={()=>setSidebar(true)}><PanelLeftOpen size={20}/></button>}<span>Projects</span><ChevronRight size={16}/><strong>{project?.name||'Workspace'}</strong></div><div className="top-actions"><button className="icon-button" aria-label="Refresh workspace" title="Refresh workspace" onClick={()=>{void refreshProjects();void refresh()}}><RefreshCw size={18} className={loading&&project?'spin':''}/></button><button className="primary top-create" onClick={()=>project?create():setModal('project')}><Plus size={18}/>{project?'Create issue':'New project'}</button><Avatar user={session.user} size={32}/></div></header>
      {error&&<div className="workspace-error"><ErrorBox message={error}/><button className="icon-button" onClick={()=>setError('')}><X size={17}/></button></div>}
      {projectLoading?<div className="loading"><LoaderCircle className="spin" size={24}/> Loading workspace…</div>:!project?<Empty icon={<FolderPlus size={30}/>} title="Create your first project" message="Organize tasks, plan sprints, and collaborate with your team." action={<button className="primary" onClick={()=>setModal('project')}><Plus size={17}/> New project</button>}/>:<>
      <div className="project-header"><div className="project-title-row"><div className="project-badge">{project.key.slice(0,2)}</div><div><div className="project-meta">{project.key} <span>·</span> {project.role==='owner'?'Project owner':'Project member'}</div><h1>{project.name}</h1></div><div className="grow"/><div className="member-cluster">{members.slice(0,4).map(m=><Avatar key={m.id} user={m} size={32}/>)}{members.length>4&&<span className="member-more">+{members.length-4}</span>}</div><button className="secondary invite" onClick={()=>project.role==='owner'?setModal('member'):setTab('team')}><Users size={17}/>{project.role==='owner'?'Add member':'View team'}</button></div>{project.description&&<p className="project-description">{project.description}</p>}
      <nav className="tab-row">{tabs.map(t=>{const Icon=t.icon;return <button className={'tab '+(tab===t.id?'active':'')} key={t.id} onClick={()=>setTab(t.id)}><Icon size={17}/>{t.label}{tab===t.id&&t.id==='backlog'&&<span className="tab-count">{issues.filter(i=>i.sprint_id===null).length}</span>}</button>})}</nav></div>
      <div className="content">
      {loading?<div className="loading"><LoaderCircle className="spin" size={24}/> Loading project…</div>:<>
      {(tab==='board'||tab==='backlog')&&<><div className="view-header"><div><h2>{tab==='board'?'Board':'Backlog'} <span className="view-count">{tab==='board'?issues.length:issues.filter(i=>i.sprint_id===null).length}</span></h2><p>{tab==='board'?'Track work as it moves through your workflow.':'Prioritize work before assigning it to a sprint.'}</p></div><div className="view-actions"><button className="secondary" onClick={()=>create()}><Plus size={16}/> Add issue</button></div></div>
      {tab==='board'&&<div className="metrics"><div className="metric"><div className="metric-icon lavender"><Layers3 size={19}/></div><div><span>{activeSprint?'Active sprint':'Total work'}</span><strong>{activeSprint?.name||issues.length+' issues'}</strong></div></div><div className="metric"><div className="metric-icon blue"><Clock3 size={19}/></div><div><span>In progress</span><strong>{scope.filter(i=>i.status==='in_progress').length} issues</strong></div></div><div className="metric"><div className="metric-icon green"><CircleCheck size={19}/></div><div><span>Completed</span><strong>{done} of {scope.length}</strong></div></div><div className="metric progress-metric"><div><span>{activeSprint?'Sprint progress':'Project progress'}</span><div className="progress-label"><strong>{progress}%</strong><div className="progress-track"><div style={{width:progress+'%'}}/></div></div></div></div></div>}
      <div className="toolbar"><div className="search-field"><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search issues…" aria-label="Search issues"/>{q&&<button className="icon-button small" onClick={()=>setQ('')} aria-label="Clear search"><X size={14}/></button>}</div><select aria-label="Priority filter" value={priority} onChange={e=>setPriority(e.target.value)}><option value="all">All priorities</option>{priorities.map(p=><option key={p} value={p}>{titleCase(p)}</option>)}</select><select aria-label="Assignee filter" value={assignee} onChange={e=>setAssignee(e.target.value)}><option value="all">All assignees</option><option value="null">Unassigned</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>{tab==='board'&&<select aria-label="Sprint filter" value={sprintFilter} onChange={e=>setSprintFilter(e.target.value)}><option value="all">All sprints</option><option value="null">No sprint</option>{sprints.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>}<span className="grow"/>{(q||priority!=='all'||assignee!=='all'||sprintFilter!=='all')&&<button className="text-button" onClick={()=>{setQ('');setPriority('all');setAssignee('all');setSprintFilter('all')}}>Clear filters</button>}<span className="toolbar-count">{filtered.filter(i=>tab==='board'||i.sprint_id===null).length} issues</span></div>
      {tab==='board'?<Board issues={filtered} open={open} create={create} move={move}/>:<IssueTable issues={filtered.filter(i=>i.sprint_id===null)} open={open}/>}
      </>}
      {tab==='sprints'&&<><div className="view-header"><div><h2>Sprints</h2><p>Plan iterations and review their progress.</p></div><button className="primary" onClick={()=>setModal('sprint')}><Plus size={17}/> New sprint</button></div>{!sprints.length?<Empty icon={<Layers3 size={28}/>} title="No sprints yet" message="Create a sprint to start planning an iteration."/>:<div className="sprint-list">{sprints.map(s=>{const si=issues.filter(i=>i.sprint_id===s.id);const sd=si.filter(i=>i.status==='done').length;const sp=si.reduce((n,i)=>n+(i.story_points||0),0);return <section className="sprint-card" key={s.id}><div className="sprint-head"><div className="sprint-icon"><Layers3 size={22}/></div><div><div className="sprint-name">{s.name} <span className={'sprint-state '+s.status}>{titleCase(s.status)}</span></div><p>{s.goal||'No sprint goal set'}</p></div><span className="grow"/>{s.status!=='completed'&&<button className="secondary" onClick={()=>sprintStatus(s,s.status==='planned'?'active':'completed')}>{s.status==='planned'?'Start sprint':'Complete sprint'}</button>}</div><div className="sprint-details"><span><Calendar size={16}/>{s.start_date||'No start'} — {s.end_date||'No end'}</span><span>{si.length} issues</span><span>{sp} points</span><span>{sd} done</span><div className="progress-track"><div style={{width:(si.length?sd/si.length*100:0)+'%'}}/></div></div>{si.length>0&&<IssueTable issues={si} open={open}/>}</section>})}</div>}</>}
      {tab==='activity'&&<><div className="view-header"><div><h2>Activity</h2><p>Recent changes from your project event stream.</p></div><button className="secondary" onClick={()=>refresh()}><RefreshCw size={16}/> Refresh</button></div>{activity.length?<ActivityList items={activity} issues={issues} open={open}/>:<Empty icon={<ActivityIcon size={28}/>} title="No activity yet" message="Project updates will appear here once processed by Kafka."/>}</>}
      {tab==='team'&&<><div className="view-header"><div><h2>Team <span className="view-count">{members.length}</span></h2><p>Manage access to this project.</p></div>{project.role==='owner'&&<button className="primary" onClick={()=>setModal('member')}><Plus size={17}/> Add member</button>}</div><div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Open issues</th></tr></thead><tbody>{members.map(m=><tr key={m.id}><td><div className="person"><Avatar user={m} size={35}/><strong>{m.name}</strong></div></td><td>{m.email}</td><td><span className={'role-pill '+m.role}>{titleCase(m.role)}</span></td><td>{issues.filter(i=>i.assignee_id===m.id&&i.status!=='done').length}</td></tr>)}</tbody></table></div></>}
      </>}
      </div></>}
    </main>
    {toast&&<div className="toast"><CircleCheck size={20}/>{toast}</div>}
    {modal==='project'&&<ProjectForm onClose={close} onSave={async data=>{const p=await api<Project>('/projects',token,'POST',data);setProjects(prev=>[p,...prev]);chooseProject(p.id);showToast('Project created')}}/>}
    {modal==='issue'&&project&&<IssueForm key={selected?.id||'create'} initialIssue={selected} sprints={sprints} members={members} defaultStatus={defaultStatus} defaultSprint={tab==='backlog'?null:sprintFilter==='all'?activeSprint?.id:sprintFilter==='null'?null:Number(sprintFilter)} token={token} onClose={close} onSave={async fields=>{const i=await api<Issue>(selected?'/issues/'+selected.id:'/projects/'+project.id+'/issues',token,selected?'PATCH':'POST',fields);setIssues(prev=>selected?prev.map(item=>item.id===i.id?i:item):[i,...prev]);showToast(i.key+(selected?' updated':' created'))}} onDelete={selected?async()=>{await api('/issues/'+selected.id,token,'DELETE');setIssues(prev=>prev.filter(i=>i.id!==selected.id));showToast('Issue deleted')}:undefined}/>}
    {modal==='sprint'&&project&&<SprintForm onClose={close} onSave={async data=>{const s=await api<Sprint>('/projects/'+project.id+'/sprints',token,'POST',data);setSprints(prev=>[s,...prev]);showToast('Sprint created')}}/>}
    {modal==='member'&&project&&<MemberForm onClose={close} onSave={async email=>{const m=await api<Member>('/projects/'+project.id+'/members',token,'POST',{email});setMembers(prev=>[...prev,m]);showToast(m.name+' added')}}/>}
  </div>
}

export default function Home(){
  const [session,setSession]=useState<Session|null>(null),[ready,setReady]=useState(false);
  useEffect(()=>{try{const s=sessionStorage.getItem(SESSION);if(s)setSession(JSON.parse(s))}catch{sessionStorage.removeItem(SESSION)}setReady(true);const expired=()=>setSession(null);window.addEventListener('xora:expired',expired);return()=>window.removeEventListener('xora:expired',expired)},[]);
  if(!ready)return <div className="splash"><Brand/><LoaderCircle className="spin" size={28}/></div>
  return session?<Workspace session={session} onLogout={()=>{sessionStorage.removeItem(SESSION);setSession(null)}}/>:<LoginScreen onLogin={s=>{sessionStorage.setItem(SESSION,JSON.stringify(s));setSession(s)}}/>
}
