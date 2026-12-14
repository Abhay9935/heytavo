import { userFacingError } from '../../utils/userFacingError';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bell, CheckCheck, Inbox, RotateCw, Sparkles, Trash2 } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import type { ScreenId } from '../../types/blueprint';
import type { AppNotification, NotificationCategory } from '../../types/notifications';
import { useAuth } from '../../firebase/authContext';
import { deleteReadNotification, loadNotificationPage, markNotificationRead, markNotificationsRead } from '../../firebase/notificationService';
import { NotificationItem } from '../notifications/NotificationItem';

import '../../styles/account.css';

type FilterId='all'|'unread'|'important'|'product_update'|'projects'|'security';
const filters:Array<[FilterId,string]>=[['all','All'],['unread','Unread'],['important','Important'],['product_update','Product Updates'],['projects','Projects'],['security','Security']];
const match=(item:AppNotification,filter:FilterId)=>filter==='all'||(filter==='unread'&&!item.read)||(filter==='important'&&(item.category==='important'||item.priority==='critical'||item.priority==='high'))||(filter==='projects'&&['project','repository'].includes(item.category))||item.category===filter as NotificationCategory;

export const NotificationsScreen:React.FC<{onNavigate:(screen:ScreenId)=>void}> = ({onNavigate}) => {
  const {user}=useAuth(); const [items,setItems]=useState<AppNotification[]>([]); const [cursor,setCursor]=useState<QueryDocumentSnapshot<DocumentData>>(); const [hasMore,setHasMore]=useState(false); const [loading,setLoading]=useState(true); const [filter,setFilter]=useState<FilterId>('all'); const [notice,setNotice]=useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const load=async(reset=false)=>{if(!user?.uid)return;setLoading(true);setNotice('');setLoadFailed(false);try{const result=await loadNotificationPage(user.uid,30,reset?undefined:cursor);setItems(prev=>reset?result.items:[...prev,...result.items.filter(x=>!prev.some(p=>p.id===x.id))]);setCursor(result.cursor);setHasMore(result.hasMore);}catch(e:any){setLoadFailed(true);setNotice(userFacingError(e, 'Could not load notifications.'));}finally{setLoading(false);}};
  useEffect(()=>{setItems([]);setCursor(undefined);void load(true);},[user?.uid]);
  const visible=useMemo(()=>items.filter(item=>match(item,filter)),[items,filter]);
  const read=async(item:AppNotification)=>{if(!user?.uid)return;try{await markNotificationRead(user.uid,item.id);setItems(prev=>prev.map(x=>x.id===item.id?{...x,read:true}:x));}catch(error){setNotice(userFacingError(error, 'Could not mark the notification read.'));}};
  const open=async(item:AppNotification)=>{if(!item.read)await read(item);if(item.actionScreen)onNavigate(item.actionScreen);else if(item.actionUrl)window.open(item.actionUrl,'_blank','noopener,noreferrer');};
  const markAll=async()=>{if(!user?.uid)return;const ids=items.filter(x=>!x.read).map(x=>x.id);try{await markNotificationsRead(user.uid,ids);setItems(prev=>prev.map(x=>({...x,read:true})));}catch(error){setNotice(userFacingError(error, 'Could not mark notifications read.'));}};
  const deleteRead=async()=>{if(!user?.uid)return;const rows=items.filter(x=>x.read);try{await Promise.all(rows.map(x=>deleteReadNotification(user.uid,x.id)));setItems(prev=>prev.filter(x=>!x.read));setNotice(`${rows.length} read notifications deleted.`);}catch(error){setNotice(userFacingError(error, 'Could not delete read notifications.'));await load(true);}};
  const unread = items.filter(item => !item.read).length;
  return <div className="account-page max-w-6xl mx-auto pb-16 space-y-6">
    <header className="account-heading">
      <div>
        <h1>Notifications</h1>
        <p>Your project activity, account alerts and product updates.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={markAll} disabled={!unread || loading} className="app-control">
          <CheckCheck size={16}/>Mark all read
        </button>
        <button onClick={deleteRead} disabled={items.length === unread || loading} className="app-control">
          <Trash2 size={15}/>Delete read
        </button>
        <button onClick={() => load(true)} aria-label="Refresh notifications" title="Refresh notifications" disabled={loading} className="app-control">
          <RotateCw size={15}/>
        </button>
      </div>
    </header>
    <section className="account-panel">
      <nav className="account-tabs" aria-label="Notification filters">
        {filters.map(([id,label]) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
          {label}{id === 'unread' && <span className="ml-1 px-2 rounded-full bg-ui-accent-tint text-ui-accent">{unread}</span>}
        </button>)}
      </nav>
      {notice && <p className="account-notice mt-4" role="status">{notice}</p>}
      <div className="space-y-3 mt-4">
        {visible.map(item => <NotificationItem key={item.id} item={item} onOpen={open} onMarkRead={read}/>)}
        {!loading && !visible.length && !loadFailed && <div className="account-empty">
          <div className="empty-orbit">{filter === 'all' ? <Inbox/> : <Bell/>}</div>
          <h2>{filter === 'all' ? "You're all caught up" : 'No matching notifications'}</h2>
          <p>{filter === 'all' ? 'New activity will appear here.' : 'Try another filter or see all recent activity.'}</p>
          {filter !== 'all' && <button className="app-control mt-4" onClick={() => setFilter('all')}>View all notifications</button>}
        </div>}
        {loading && <p role="status" className="text-center text-sm text-ui-muted py-5">Loading notifications…</p>}
        {hasMore && !loading && <button onClick={() => load(false)} className="app-control mx-auto">Load older notifications</button>}
      </div>
    </section>
    <button onClick={() => onNavigate('whats_new')} className="release-link">
      <Sparkles size={18}/> Explore What's New in HeyTavo <ArrowRight size={16} className="ml-auto"/>
    </button>
  </div>;
};
