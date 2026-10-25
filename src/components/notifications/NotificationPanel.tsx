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
  const panel = <div ref={panelRef} tabIndex={-1} aria-modal="true" className="fixed md:absolute inset-x-3 md:inset-x-auto md:right-0 top-16 md:top-10 bottom-20 md:bottom-auto md:w-[390px] z-[90] glass-panel rounded-3xl md:rounded-2xl overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,.55)] border border-violet-400/12" role="dialog" aria-label="Notifications">
    <div className="p-4 border-b border-white/5 flex items-center justify-between gap-3"><div><div className="text-sm font-bold text-white">Notifications</div><div className="text-[9px] text-slate-600 mt-0.5">Real account and system events</div></div><div className="flex items-center gap-1"><button onClick={markAll} disabled={!items.some(x=>!x.read)} className="p-2 rounded-lg text-slate-500 hover:text-cyan-200 disabled:opacity-30" title="Mark all as read"><CheckCheck className="w-4 h-4"/></button><button onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:text-white" aria-label="Close notifications"><X className="w-4 h-4"/></button></div></div>
    <div className="p-3 space-y-2 overflow-y-auto max-h-[calc(100vh-190px)] md:max-h-[520px]">{loading?<div className="p-8 text-center text-xs text-slate-600">Loading notifications…</div>:error?<div className="p-4 rounded-xl border border-rose-400/12 bg-rose-500/5 text-[10px] text-rose-200">Could not load notifications. {error}</div>:items.length?items.map(item=><NotificationItem key={item.id} item={item} compact onOpen={open} onMarkRead={mark}/>):<div className="p-8 text-center"><Sparkles className="w-6 h-6 text-violet-300 mx-auto"/><div className="text-sm font-bold text-white mt-3">You're all caught up ✨</div><p className="text-[10px] text-slate-600 leading-5 mt-2">Important project alerts, achievements, learning updates, and new DevMentor features will appear here.</p></div>}</div>
    <div className="p-3 border-t border-white/5 grid grid-cols-2 gap-2"><button onClick={()=>{onClose();onNavigate('notifications');}} className="min-h-10 rounded-xl border border-white/6 text-[10px] text-slate-300 hover:border-violet-400/20">View all notifications</button><button onClick={()=>{onClose();onNavigate('whats_new');}} className="min-h-10 rounded-xl border border-violet-400/12 bg-violet-500/5 text-[10px] text-violet-200">What's New</button></div>
  </div>;
  return mobile ? createPortal(panel, document.body) : panel;
};
