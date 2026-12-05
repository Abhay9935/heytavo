import { useModalFocus } from '../../hooks/useModalFocus';
import { userFacingError } from '../../utils/userFacingError';
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCheck, Sparkles, X } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import type { AppNotification } from '../../types/notifications';
import { useAuth } from '../../firebase/authContext';
import { markNotificationRead, markNotificationsRead, subscribeNotificationPreview } from '../../firebase/notificationService';
import { NotificationItem } from './NotificationItem';

export const NotificationPanel:React.FC<{onNavigate:(screen:ScreenId)=>void;onClose:()=>void}> = ({onNavigate,onClose}) => {
  const panelRef=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  const close=useCallback(()=>closeRef.current(),[]);
  useModalFocus(panelRef,true,close);
  const [mobile,setMobile]=useState(()=>window.matchMedia('(max-width:767px)').matches);
  useEffect(()=>{const media=window.matchMedia('(max-width:767px)');const update=()=>setMobile(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
  const {user}=useAuth(); const [items,setItems]=useState<AppNotification[]>([]); const [error,setError]=useState(''); const [loading,setLoading]=useState(true);
  useEffect(()=>{if(!user?.uid){setLoading(false);return;}setLoading(true);return subscribeNotificationPreview(user.uid,(next)=>{setItems(next);setLoading(false);},(e)=>{setError(userFacingError(e,'Notifications could not be loaded. Please retry.'));setLoading(false);},8);},[user?.uid]);
  const open=async(item:AppNotification)=>{if(user?.uid&&!item.read)await markNotificationRead(user.uid,item.id).catch((error)=>setError(userFacingError(error,'Could not update this notification.')));if(item.actionScreen){onClose();onNavigate(item.actionScreen);}else if(item.actionUrl)window.open(item.actionUrl,'_blank','noopener,noreferrer');};
  const mark=async(item:AppNotification)=>{if(!user?.uid)return;await markNotificationRead(user.uid,item.id).catch((e)=>setError(userFacingError(e, 'Could not mark the notification read.')));};
  const markAll=async()=>{if(!user?.uid)return;await markNotificationsRead(user.uid,items.filter(x=>!x.read).map(x=>x.id)).catch((e)=>setError(userFacingError(e, 'Could not mark notifications read.')));};
  const panel = <div ref={panelRef} tabIndex={-1} aria-modal="true" className="fixed md:absolute inset-x-3 md:inset-x-auto md:right-0 top-16 md:top-10 bottom-20 md:bottom-auto md:w-[390px] z-[90] glass-panel rounded-3xl md:rounded-2xl overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,.55)] border border-ui-accent/25" role="dialog" aria-label="Notifications">
    <div className="p-4 border-b border-ui-line flex items-center justify-between gap-3"><div><div className="text-sm font-bold text-ui-ink">Notifications</div><div className="text-[9px] text-ui-muted mt-0.5">Real account and system events</div></div><div className="flex items-center gap-1"><button onClick={markAll} disabled={!items.some(x=>!x.read)} className="p-2 rounded-lg text-ui-muted hover:text-ui-accent-secondary disabled:opacity-30" title="Mark all as read"><CheckCheck className="w-4 h-4"/></button><button onClick={onClose} className="p-2 rounded-lg text-ui-muted hover:text-ui-ink" aria-label="Close notifications"><X className="w-4 h-4"/></button></div></div>
    <div className="p-3 space-y-2 overflow-y-auto max-h-[calc(100vh-190px)] md:max-h-[520px]">{loading?<div className="p-8 text-center text-xs text-ui-muted">Loading notifications…</div>:error?<div className="p-4 rounded-xl border border-ui-danger/25 bg-ui-danger-tint text-[10px] text-ui-danger">Could not load notifications. {error}</div>:items.length?items.map(item=><NotificationItem key={item.id} item={item} compact onOpen={open} onMarkRead={mark}/>):<div className="p-8 text-center"><Sparkles className="w-6 h-6 text-ui-accent mx-auto"/><div className="text-sm font-bold text-ui-ink mt-3">You're all caught up ✨</div><p className="text-[10px] text-ui-muted leading-5 mt-2">Important project alerts, achievements, learning updates, and new HeyTavo features will appear here.</p></div>}</div>
    <div className="p-3 border-t border-ui-line grid grid-cols-2 gap-2"><button onClick={()=>{onClose();onNavigate('notifications');}} className="min-h-10 rounded-xl border border-ui-line text-[10px] text-ui-body hover:border-ui-accent/25">View all notifications</button><button onClick={()=>{onClose();onNavigate('whats_new');}} className="min-h-10 rounded-xl border border-ui-accent/25 bg-ui-accent-tint text-[10px] text-ui-accent">What's New</button></div>
  </div>;
  return mobile ? createPortal(panel, document.body) : panel;
};
