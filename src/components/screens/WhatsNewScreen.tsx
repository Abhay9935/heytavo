import { userFacingError } from '../../utils/userFacingError';
import { useEffect, useState } from 'react';
import { ArrowRight, Bell, BookOpen, Code2, Rocket, Sparkles, WandSparkles } from 'lucide-react';
import type { ScreenId } from '../../types/blueprint';
import type { ProductUpdate } from '../../types/notifications';
import { loadProductUpdates } from '../../firebase/notificationService';

import '../../styles/account.css';

const iconByCategory={feature:Rocket,academy:BookOpen,practice:Code2,ai:Sparkles,improvement:WandSparkles};
export const WhatsNewScreen:React.FC<{onNavigate:(screen:ScreenId)=>void}> = ({onNavigate}) => {
  const [items,setItems]=useState<ProductUpdate[]>([]); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
  useEffect(()=>{let active=true;loadProductUpdates(40).then(data=>{if(active)setItems(data);}).catch((e)=>active&&setError(userFacingError(e, 'Could not load product updates.'))).finally(()=>active&&setLoading(false));return()=>{active=false;};},[]);
  const [filter, setFilter] = useState<ProductUpdate['category'] | 'all'>('all');
  const categories = Array.from(new Set(items.map(item => item.category)));
  return <div className="account-page max-w-5xl mx-auto pb-16 space-y-6">
    <header className="account-heading">
      <div>
        <h1>What's New</h1>
        <p>Follow the latest HeyTavo features and improvements.</p>
      </div>
      <button className="app-control" onClick={() => onNavigate('notifications')}><Bell size={15}/> Notifications</button>
    </header>
    {loading ? <p role="status" className="text-center text-sm text-ui-muted py-10">Loading published updates…</p>
      : error ? <div role="alert" className="rounded-2xl border border-ui-danger/25 bg-ui-danger-tint p-4 text-sm text-ui-danger">{error}</div>
      : !items.length ? <section className="account-panel account-empty">
        <div className="empty-orbit"><Rocket/></div>
        <h2>No published updates yet</h2>
        <p>Check back here for new releases.</p>
        <button className="app-control mt-5" onClick={() => onNavigate('dashboard')}>Back to dashboard <ArrowRight size={15}/></button>
      </section> : <>
        {categories.length > 1 && <nav className="account-tabs" aria-label="Release categories">
          <button onClick={() => setFilter('all')} aria-pressed={filter === 'all'}>All updates</button>
          {categories.map(category => <button key={category} aria-pressed={category === filter}
            onClick={() => setFilter(category)} className="capitalize">{category === 'ai' ? 'AI' : category}</button>)}
        </nav>}
        <ol className="release-list">
          {items.filter(item => filter === 'all' || item.category === filter).map(item => {
            const Icon = iconByCategory[item.category] || Sparkles;
            const destination = item.actionScreen;
            return <li key={item.id}>
              <time dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}</time>
              <article className="account-panel">
                <span className="flex items-center gap-2 text-xs uppercase font-semibold tracking-wide text-ui-accent">
                  <Icon size={16}/>{item.category}{item.version && ' · ' + item.version}
                </span>
                <h2 className="mt-3">{item.title}</h2>
                <p className="text-sm text-ui-body mt-2 leading-relaxed">{item.summary}</p>
                {item.description && item.description !== item.summary && <details className="mt-3 text-sm text-ui-muted">
                  <summary>Release details</summary>
                  <p className="mt-3 whitespace-pre-wrap">{item.description}</p>
                </details>}
                {destination && <button onClick={() => onNavigate(destination)} className="mt-5 app-control">Explore <ArrowRight size={15}/></button>}
              </article>
            </li>;
          })}
        </ol>
      </>}
  </div>;
};
