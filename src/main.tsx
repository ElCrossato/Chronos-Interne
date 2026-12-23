import React,{useEffect,useRef,useState} from 'react';
import{createRoot}from'react-dom/client';
import{jsPDF}from'jspdf';
import{Capacitor}from'@capacitor/core';
import{Filesystem,Directory}from'@capacitor/filesystem';
import{Share}from'@capacitor/share';
import{initializeApp}from'firebase/app';
import{getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithCredential,signOut,type User}from'firebase/auth';
import{FirebaseAuthentication}from'@capacitor-firebase/authentication';
import{getFirestore,doc,setDoc,onSnapshot}from'firebase/firestore';
import './style.css';

const loading=['Marche à Vide','Obtenir Clés et Registre','Obtenir Carte Crédit','Transporter Courrier','Consolidation','Colis Fourvoyé','Replacer Matériel Vide','Obtenir Matériel Vide','Lister Colis','Obtenir Items pour SUB','Charger Colis/Cntrs','Obtention Circulaires','Obtenir Véhicule','Pause','Départ'];
const unloading=['Marche à Vide','Obtenir Chariot Vide','Décharger Courrier Levé','Transporter Courrier Levé','Ségrégation Cages','Décharger Matériel Vide','Disposer du Véhicule','Retour Circulaire','Disposer Bunk','Casier Retours et Fourvoyés','Replacer Matériel Vide','Remettre TDP sur Socle','Retourner Clés et Registre','Pause'];
type Segment={id:string;name:string;start:number;end:number};
type Study={id:string;title:string;office:string;route:string;employee:string;type:'Chargement'|'Déchargement';segments:Segment[];started:number|null;current:string|null;finished:boolean;updated:number;ended?:number|null};
const id=()=>crypto.randomUUID();
const fmt=(ms:number)=>{const v=Math.max(0,Math.floor(ms));return `${String(Math.floor(v/60000)).padStart(2,'0')}:${String(Math.floor(v/1000)%60).padStart(2,'0')}.${String(v%1000).padStart(3,'0')}`};
const read=():Study[]=>{try{return JSON.parse(localStorage.getItem('chronos-studies')||'[]')}catch{return []}};
const keys=['VITE_FIREBASE_API_KEY','VITE_FIREBASE_AUTH_DOMAIN','VITE_FIREBASE_PROJECT_ID','VITE_FIREBASE_APP_ID'];
const configured=keys.every(k=>!!import.meta.env[k]);
const app=configured?initializeApp({apiKey:import.meta.env.VITE_FIREBASE_API_KEY,authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,appId:import.meta.env.VITE_FIREBASE_APP_ID}):null;
const auth=app?getAuth(app):null;const db=app?getFirestore(app):null;
function App(){
 const[studies,setStudies]=useState<Study[]>(read);
 const[selected,setSelected]=useState('');const[view,setView]=useState<'chrono'|'reports'>('chrono');const[chronoPage,setChronoPage]=useState(false);
 const[editing,setEditing]=useState<string|null>(null);const[correction,setCorrection]=useState<Record<string,string>>({});
 const[theme,setTheme]=useState(localStorage.getItem('chronos-theme')||'auto');const[now,setNow]=useState(Date.now());const[user,setUser]=useState<User|null>(null);
 const[form,setForm]=useState({title:'',office:'',route:'',employee:'',type:'Chargement' as Study['type']});
 const[reportType,setReportType]=useState('detailed');const[officeFilter,setOfficeFilter]=useState('');const[routeFilter,setRouteFilter]=useState('');const[studyFilter,setStudyFilter]=useState('');const[notice,setNotice]=useState('');
 const[cloudReady,setCloudReady]=useState(false);const cloudReadyRef=useRef(false);const remoteRef=useRef('');const deletedRef=useRef<Record<string,number>>({});
 useEffect(()=>{try{deletedRef.current=JSON.parse(localStorage.getItem('chronos-deleted')||'{}')}catch{}},[]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),45);return()=>clearInterval(t)},[]);
 useEffect(()=>{localStorage.setItem('chronos-studies',JSON.stringify(studies))},[studies]);
 useEffect(()=>{localStorage.setItem('chronos-theme',theme);document.documentElement.dataset.theme=theme},[theme]);
 useEffect(()=>auth?onAuthStateChanged(auth,setUser):undefined,[]);
 useEffect(()=>{
  cloudReadyRef.current=false;setCloudReady(false);remoteRef.current='';
  if(!db||!user)return;
  const ref=doc(db,'users',user.uid,'data','studies');
  return onSnapshot(ref,snap=>{
   const data=snap.exists()?snap.data():{};
   const remote=(Array.isArray(data.items)?data.items:[]) as Study[];
   const tombstones=(data.deleted&&typeof data.deleted==='object'?data.deleted:{}) as Record<string,number>;
   for(const [k,v] of Object.entries(tombstones))deletedRef.current[k]=Math.max(deletedRef.current[k]||0,v);
   localStorage.setItem('chronos-deleted',JSON.stringify(deletedRef.current));
   remoteRef.current=JSON.stringify({items:remote,deleted:tombstones});
   setStudies(local=>{
    const merged=new Map<string,Study>(remote.map(s=>[s.id,s]));
    for(const s of local){const r=merged.get(s.id);if(!r||s.updated>r.updated)merged.set(s.id,s)}
    return [...merged.values()].filter(s=>(deletedRef.current[s.id]||0)<s.updated);
   });
   cloudReadyRef.current=true;setCloudReady(true);
  },()=>setNotice('Synchronisation indisponible. Les données locales restent accessibles.'));
 },[user?.uid]);
 useEffect(()=>{
  if(!db||!user||!cloudReady||!cloudReadyRef.current)return;
  const payload={items:studies,deleted:deletedRef.current};
  if(JSON.stringify(payload)===remoteRef.current)return;
  const t=setTimeout(()=>setDoc(doc(db!,'users',user.uid,'data','studies'),payload).catch(()=>setNotice('Sauvegarde locale réussie, synchronisation à réessayer.')),1600);
  return()=>clearTimeout(t);
 },[studies,user?.uid,cloudReady]);
 const active=studies.find(s=>s.id===selected);const running=!!active?.started&&!active.finished;
 useEffect(()=>{if(!running)return;let lock:any;const wake=async()=>{try{if('wakeLock'in navigator)lock=await (navigator as any).wakeLock.request('screen')}catch{}};wake();const visibility=()=>{if(document.visibilityState==='visible')wake()};document.addEventListener('visibilitychange',visibility);return()=>{lock?.release();document.removeEventListener('visibilitychange',visibility)}},[running]);
 function update(fn:(s:Study)=>Study){setStudies(all=>all.map(s=>s.id===selected?{...fn(s),updated:Date.now()}:s))}
 function create(){if(!form.title.trim()||!form.office.trim()){setNotice('Inscris le nom de l’étude et le bureau.');return}const s:Study={...form,id:id(),segments:[],started:null,current:null,finished:false,updated:Date.now(),ended:null};setStudies(a=>[s,...a]);setSelected(s.id);setChronoPage(true);setNotice('Étude créée.');}
 function start(){update(s=>({...s,started:Date.now(),current:'Débuter',finished:false,ended:null,segments:[]}))}
 function step(name:string){if(!active?.started||active.finished)return;const t=Date.now();update(s=>({...s,segments:s.current?[...s.segments,{id:id(),name:s.current,start:s.segments.length?s.segments[s.segments.length-1].end:s.started!,end:t}]:s.segments,current:name}))}
 function finish(){if(!active?.started||active.finished)return;const t=Date.now();update(s=>({...s,segments:s.current?[...s.segments,{id:id(),name:s.current,start:s.segments.length?s.segments[s.segments.length-1].end:s.started!,end:t}]:s.segments,current:null,finished:true,ended:t}))}
 function correctSegment(seg:Segment){const target=correction[seg.id]||seg.name;update(s=>({...s,segments:s.segments.map(x=>x.id===seg.id?{...x,name:target}:x)}));setEditing(null);setNotice('Étape corrigée. La durée est conservée.');}
 function removeStudy(){if(!active||!confirm('Supprimer définitivement cette étude ?'))return;deletedRef.current[active.id]=Date.now();localStorage.setItem('chronos-deleted',JSON.stringify(deletedRef.current));setStudies(a=>a.filter(s=>s.id!==selected));setSelected('');}
 const duration=(s:Study)=>s.started?Math.max(0,(s.finished?(s.ended||s.segments[s.segments.length-1]?.end||s.started):now)-s.started):0;
 const filtered=studies.filter(s=>(!officeFilter||s.office===officeFilter)&&(!routeFilter||s.route===routeFilter)&&(!studyFilter||s.id===studyFilter));
 function reportText(){const lines=['CHRONOS INTERNE',reportType==='detailed'?'Rapport détaillé':'Rapport résumé',''];for(const s of filtered){lines.push(`Étude: ${s.title} | Bureau: ${s.office} | Route: ${s.route||'-'} | Employé: ${s.employee||'-'}`,`Type: ${s.type} | Date: ${s.started?new Date(s.started).toLocaleString('fr-CA'):'Non débutée'}`);if(reportType==='detailed'){s.segments.forEach((x,i)=>lines.push(`${i+1}. ${x.name}: ${fmt(x.end-x.start)}`))}else{const totals=new Map<string,number>();s.segments.forEach(x=>totals.set(x.name,(totals.get(x.name)||0)+x.end-x.start));totals.forEach((v,k)=>lines.push(`${k}: ${fmt(v)}`))}lines.push(`Total: ${fmt(duration(s))}`,'')}return lines}
 function pdf(){const p=new jsPDF();let y=15;for(const line of reportText()){const parts=p.splitTextToSize(line,180);for(const part of parts){if(y>275){p.addPage();y=15}p.text(part,14,y);y+=7}}return p}
 async function downloadPDF(){try{const document=pdf();if(Capacitor.isNativePlatform()){const base64=document.output('datauristring').split(',')[1];const file=await Filesystem.writeFile({path:'chronos-interne-'+Date.now()+'.pdf',data:base64,directory:Directory.Cache});await Share.share({title:'Rapport Chronos Interne',url:file.uri,dialogTitle:'Enregistrer ou partager le PDF'});setNotice('PDF généré. Choisis où le conserver ou le partager.')}else{document.save('chronos-interne.pdf');setNotice('Téléchargement PDF lancé.')}}catch(e){console.error(e);setNotice('Impossible de générer ou partager le PDF sur cet appareil.')}}
 function email(){const subject=encodeURIComponent('Rapport Chronos Interne');const body=encodeURIComponent(reportText().join('\n'));window.location.href=`mailto:?subject=${subject}&body=${body}`;setNotice('Pour joindre un PDF, télécharge-le puis ajoute-le au courriel.');}
 async function login(){if(!auth)return;try{if(Capacitor.isNativePlatform()){const result=await FirebaseAuthentication.signInWithGoogle();const token=result.credential?.idToken;if(!token)throw new Error('Jeton Google absent');await signInWithCredential(auth,GoogleAuthProvider.credential(token));}else{await signInWithPopup(auth,new GoogleAuthProvider());}setNotice('Connexion Google réussie.')}catch(e){console.error(e);setNotice('Connexion Google impossible. Vérifie la configuration Android et Firebase.')}}
 async function logout(){if(!auth)return;try{await signOut(auth);if(Capacitor.isNativePlatform())await FirebaseAuthentication.signOut();setNotice('Déconnecté. Les données locales restent sur cet appareil.')}catch{setNotice('Déconnexion impossible.')}}
 return <main><header><h1>⏱ Chronos Interne</h1><div className="row"><select aria-label="Apparence" value={theme} onChange={e=>setTheme(e.target.value)}><option value="auto">Automatique</option><option value="light">Clair</option><option value="dark">Sombre</option></select>{user?<button onClick={logout}>Déconnexion</button>:<button disabled={!auth} onClick={login}>Connexion Google</button>}</div><p className="status">{user?`Connecté : ${user.email||'Google'} · ${cloudReady?'Synchronisation active':'Connexion aux données...'}`:'Mode local : connexion Google facultative'}</p></header>
 <nav><button onClick={()=>{setView('chrono');setChronoPage(false)}}>Chronométrage</button><button onClick={()=>setView('reports')}>Statistiques / Rapports</button></nav>{notice&&<p role="status" className="notice" onClick={()=>setNotice('')}>{notice} ×</p>}
 {view==='chrono'&&!chronoPage?<><section><h2>Nouvelle étude</h2><div className="fields"><input aria-label="Nom de l’étude" placeholder="Nom de l’étude *" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/><input aria-label="Bureau" placeholder="Bureau *" value={form.office} onChange={e=>setForm({...form,office:e.target.value})}/><input aria-label="Route" placeholder="Route" value={form.route} onChange={e=>setForm({...form,route:e.target.value})}/><input aria-label="Employé" placeholder="Employé (facultatif)" value={form.employee} onChange={e=>setForm({...form,employee:e.target.value})}/><select aria-label="Type" value={form.type} onChange={e=>setForm({...form,type:e.target.value as Study['type']})}><option>Chargement</option><option>Déchargement</option></select><button onClick={create}>Créer l’étude</button></div></section><section><div className="row"><label>Étude : <select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choisir...</option>{studies.map(s=><option key={s.id} value={s.id}>{s.office} / {s.route} / {s.title} ({s.type})</option>)}</select></label>{active&&<button onClick={()=>setChronoPage(true)}>Ouvrir / Modifier le chrono</button>}{active&&<button className="danger" onClick={removeStudy}>Supprimer l’étude</button>}</div></section></>:view==='chrono'&&chronoPage?<section className="chrono-page">{active?<><h2>{active.title} · {active.type}</h2><p>{active.office} · Route {active.route||'-'}</p><div className="controls"><button className={running?'go':'stop'} disabled={running||!!active.started} onClick={start}>Débuter</button><button className={active.finished?'go':'stop'} disabled={!running} onClick={finish}>Terminer</button></div><div className="steps">{(active.type==='Chargement'?loading:unloading).map(n=><button key={n} disabled={!running} className={active.current===n?'selected':''} onClick={()=>step(n)}>{n}</button>)}</div><div className="timer">{fmt(duration(active))}</div>{active.finished&&<button className="save" onClick={()=>{setChronoPage(false);setNotice('Étude sauvegardée.')}}>Sauvegarder et revenir</button>}<h3>Étapes enregistrées</h3>{running&&active.current&&<p className="live">En cours : {active.current} · {fmt(now-(active.segments[active.segments.length-1]?.end||active.started!))}</p>}{[...active.segments].reverse().map(seg=><div className="entry" key={seg.id}><span>{seg.name} <strong>{fmt(seg.end-seg.start)}</strong></span>{editing===seg.id?<div className="edit"><select aria-label="Nouvelle catégorie" value={correction[seg.id]||seg.name} onChange={e=>setCorrection(x=>({...x,[seg.id]:e.target.value}))}>{['Débuter',...(active.type==='Chargement'?loading:unloading)].map(n=><option key={n} value={n}>{n}</option>)}</select><button onClick={()=>correctSegment(seg)}>Appliquer</button><button onClick={()=>setEditing(null)}>Annuler</button></div>:<button onClick={()=>{setCorrection(x=>({...x,[seg.id]:seg.name}));setEditing(seg.id)}}>Corriger</button>}</div>)}<p><strong>Total : {fmt(duration(active))}</strong></p><button onClick={()=>setChronoPage(false)}>Retour aux études</button></>:<button onClick={()=>setChronoPage(false)}>Retour</button>}</section>:<section><h2>Rapports</h2><div className="fields"><label>Bureau<select value={officeFilter} onChange={e=>setOfficeFilter(e.target.value)}><option value="">Tous</option>{[...new Set(studies.map(s=>s.office))].map(x=><option key={x}>{x}</option>)}</select></label><label>Route<select value={routeFilter} onChange={e=>setRouteFilter(e.target.value)}><option value="">Toutes</option>{[...new Set(studies.map(s=>s.route).filter(Boolean))].map(x=><option key={x}>{x}</option>)}</select></label><label>Étude<select value={studyFilter} onChange={e=>setStudyFilter(e.target.value)}><option value="">Toutes</option>{studies.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label><label>Rapport<select value={reportType} onChange={e=>setReportType(e.target.value)}><option value="detailed">Détaillé</option><option value="summary">Résumé</option></select></label></div><div className="row"><button disabled={!filtered.length} onClick={downloadPDF}>Télécharger PDF</button><button disabled={!filtered.length} onClick={()=>{const blob=pdf().output('blob');const url=URL.createObjectURL(blob);const w=window.open(url);if(w)w.onload=()=>w.print();else setNotice('Autorise les fenêtres contextuelles pour imprimer.');setTimeout(()=>URL.revokeObjectURL(url),60000)}}>Imprimer</button><button disabled={!filtered.length} onClick={email}>Courriel</button></div>{filtered.map(s=><article key={s.id}><h3>{s.title} · {s.office} · {s.route}</h3><p>{s.type} | Total : {fmt(duration(s))}</p>{[...new Set(s.segments.map(x=>x.name))].map(n=><p key={n}>{n} : {fmt(s.segments.filter(x=>x.name===n).reduce((v,x)=>v+x.end-x.start,0))}</p>)}</article>)}</section>}
 <footer>Sauvegarde locale automatique · {configured?'Firebase configuré':'Firebase à configurer'} · Les millisecondes affichées dépendent de la précision du téléphone.</footer></main>
}
createRoot(document.getElementById('root')!).render(<App/>);
