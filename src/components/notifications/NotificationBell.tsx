import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { subscribeUnreadNotificationCount } from '../../firebase/notificationService';
import { NotificationPanel } from './NotificationPanel';

export const NotificationBell:React.FC<{onNavigate:(screen:ScreenId)=>void}> = ({onNavigate}) => {
  const {user}=useAuth(); const [count,setCount]=useState(0); const [open,setOpen]=useState(false);
  useEffect(()=>{if(!user?.uid){setCount(0);return;}return subscribeUnreadNotificationCount(user.uid,setCount,(error)=>console.warn('Notification count listener failed:',error));},[user?.uid]);
  return <div className="relative"><button onClick={()=>setOpen(v=>!v)} aria-label={`Notifications${count?`, ${count} unread`:''}`} aria-expanded={open} className="relative w-8 h-8 rounded-lg border border-white/5 bg-black/10 text-slate-500 hover:text-cyan-200 hover:border-cyan-400/20 grid place-items-center"><Bell className="w-3.5 h-3.5"/>{count>0&&<span className="absolute -right-1 -top-1 min-w-4 h-4 px-1 rounded-full bg-violet-500 border border-violet-300/30 text-[8px] font-bold text-white grid place-items-center" aria-hidden="true">{count>99?'99+':count}</span>}</button>{open&&<NotificationPanel onNavigate={onNavigate} onClose={()=>setOpen(false)}/>}</div>;
};
