import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { subscribeUnreadNotificationCount } from '../../firebase/notificationService';
import { NotificationPanel } from './NotificationPanel';

export const NotificationBell:React.FC<{onNavigate:(screen:ScreenId)=>void}> = ({onNavigate}) => {
  const {user}=useAuth(); const [count,setCount]=useState(0); const [open,setOpen]=useState(false);
  useEffect(()=>{if(!user?.uid){setCount(0);return;}return subscribeUnreadNotificationCount(user.uid,setCount,(error)=>console.warn('Notification count listener failed:',error));},[user?.uid]);
  return <div className="relative"><button onClick={()=>setOpen(v=>!v)} aria-label={`Notifications${count?`, ${count} unread`:''}`} aria-expanded={open} className="app-control relative"><Bell className="w-3.5 h-3.5"/>{count>0&&<span className="absolute -right-1 -top-1 min-w-4 h-4 px-1 rounded-full bg-ui-solid border border-ui-accent/25 text-[8px] font-bold text-ui-on-solid grid place-items-center" aria-hidden="true">{count>99?'99+':count}</span>}</button>{open&&<NotificationPanel onNavigate={onNavigate} onClose={()=>setOpen(false)}/>}</div>;
};
