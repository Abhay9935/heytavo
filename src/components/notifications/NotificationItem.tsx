import { AlertTriangle, BellRing, BookOpen, Code2, FolderKanban, PackageCheck, ShieldAlert, Sparkles, Trophy, UserRound } from 'lucide-react';
import type { AppNotification } from '../../types/notifications';
import { DevMentorLogoIcon } from '../brand/DevMentorLogo';

const iconByCategory = {
  important:BellRing,security:ShieldAlert,account:UserRound,project:FolderKanban,learning:BookOpen,practice:Code2,
  achievement:Trophy,repository:PackageCheck,product_update:Sparkles,ai:DevMentorLogoIcon,system:AlertTriangle,
};
const priorityStyle = {
  critical:'border-ui-danger/25 bg-rose-500/[.055]',high:'border-ui-warning/25 bg-amber-500/[.035]',normal:'border-ui-line bg-ui-inset',low:'border-ui-line bg-ui-inset',
};
const relativeTime=(iso:string)=>{const ms=Date.now()-Date.parse(iso);const m=Math.max(0,Math.floor(ms/60000));if(m<1)return'Just now';if(m<60)return`${m}m ago`;const h=Math.floor(m/60);if(h<24)return`${h}h ago`;const d=Math.floor(h/24);return d<7?`${d}d ago`:new Date(iso).toLocaleDateString();};

export const NotificationItem:React.FC<{item:AppNotification;onOpen:(item:AppNotification)=>void;onMarkRead?:(item:AppNotification)=>void;compact?:boolean}> = ({item,onOpen,onMarkRead,compact=false}) => {
  const Icon=iconByCategory[item.category]||BellRing;
  return <article className={`relative rounded-2xl border ${priorityStyle[item.priority]} ${item.read?'opacity-70':'shadow-[inset_3px_0_0_rgba(139,92,246,.45)]'} ${compact?'p-3':'p-4'}`} aria-label={`${item.read?'Read':'Unread'} ${item.priority} ${item.category} notification`}>
    {!item.read&&<span className="absolute right-3 top-3 w-2 h-2 rounded-full bg-ui-solid shadow-[0_0_9px_rgba(139,92,246,.8)]" aria-label="Unread"/>}
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-xl border border-ui-line bg-ui-panel grid place-items-center shrink-0"><Icon className={`w-4 h-4 ${item.priority==='critical'?'text-ui-danger':item.priority==='high'?'text-ui-warning':'text-ui-accent-secondary'}`}/></div>
      <div className="min-w-0 flex-1 pr-3"><div className="flex flex-wrap items-center gap-2"><span className="text-[8px] uppercase tracking-[.16em] text-ui-muted">{item.category.replace('_',' ')}</span><span className="text-[8px] uppercase tracking-[.14em] text-ui-muted">{item.priority}</span><span className="text-[8px] text-ui-muted">{relativeTime(item.createdAt)}</span></div><h3 className="text-xs font-semibold text-ui-ink mt-1.5">{item.title}</h3><p className={`text-[10px] text-ui-muted mt-1 leading-5 ${compact?'line-clamp-2':''}`}>{item.message}</p>
        <div className="flex flex-wrap gap-2 mt-2.5">{(item.actionScreen||item.actionUrl)&&<button onClick={()=>onOpen(item)} className="px-2.5 py-1.5 rounded-lg border border-ui-accent/25 bg-ui-accent-tint text-[9px] font-semibold text-ui-accent-secondary">{item.actionLabel||'Open'} →</button>}{!item.read&&onMarkRead&&<button onClick={()=>onMarkRead(item)} className="px-2.5 py-1.5 rounded-lg border border-ui-line text-[9px] text-ui-muted hover:text-ui-ink">Mark as read</button>}</div>
      </div>
    </div>
  </article>;
};
