import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { buildFrame, ease } from './engineer/choreography';
import type { SceneDriver } from './engineer/EngineerScene';
import { milestones, portfolio } from './tourContent';
import { WorkspacePreview } from './WorkspacePreview';

const Studio = lazy(() => import('./engineer/EngineerScene'));
type Mode = 'poster' | 'loading' | 'ready' | 'fallback';

class SceneBoundary extends Component<{ onFailure: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function EngineerHero({ onOpen }: { onOpen: () => void }) {
  const track = useRef<HTMLElement>(null);
  const shot = useRef<HTMLDivElement>(null);
  const driver = useRef<SceneDriver>({ progress: 0, invalidate: null });
  const [mode, setMode] = useState<Mode>('poster');
  const [visible, setVisible] = useState(true);
  const [aspect, setAspect] = useState(1.6);

  const onFailure = useCallback(() => setMode('fallback'), []);
  const onReady = useCallback(() => {
    setMode((current) => {
      if (current !== 'loading' || !track.current) return current;
      const bounds = track.current.getBoundingClientRect();
      return bounds.top < -.35 * bounds.height ? 'fallback' : 'ready';
    });
  }, []);

  useEffect(() => {
    const disabled = matchMedia('(prefers-reduced-motion: reduce), (max-height: 480px)');
    const update = () => {
      if (disabled.matches) {
        setMode('fallback');
        return;
      }
      if (location.hash && location.hash !== '#top' && location.hash !== '#build-scene') {
        setMode('fallback');
        return;
      }
      setMode(window.WebGL2RenderingContext ? 'loading' : 'fallback');
    };
    update();
    disabled.addEventListener('change', update);
    return () => disabled.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const node = shot.current;
    if (!node) return;
    const size = new ResizeObserver(([entry]) => {
      if (entry.contentRect.height) setAspect(entry.contentRect.width / entry.contentRect.height);
    });
    size.observe(node);
    const view = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    view.observe(node);
    return () => { size.disconnect(); view.disconnect(); };
  }, []);

  useEffect(() => {
    if (mode !== 'loading') return;
    // Importing the timeline alongside the scene keeps scene activation independent of
    // GSAP's network latency. The poster stays visible until there is a rendered frame.
    void import('./engineer/scrollTimeline').catch(onFailure);
  }, [mode, onFailure]);

  useEffect(() => {
    const node = track.current;
    const viewport = shot.current;
    if (mode !== 'ready' || !node || !viewport) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    const paint = (progress: number) => {
      driver.current.progress = progress;
      const frame = buildFrame(progress);
      viewport.style.setProperty('--shot-progress', String(progress));
      viewport.style.setProperty('--shot-handoff', String(frame.handoff));
      viewport.style.setProperty('--shot-copy', String(1 - ease(progress, .08, .25)));
      viewport.style.setProperty('--shot-caption', String(1 - ease(progress, .83, .94)));
      viewport.dataset.phase = frame.phase;
      viewport.toggleAttribute('data-copy-hidden', progress >= .25);
      viewport.toggleAttribute('data-handoff-complete', frame.handoff >= .999);
      driver.current.invalidate?.();
    };
    void import('./engineer/scrollTimeline').then(({ runShot }) => {
      if (!disposed) stop = runShot(node, viewport, paint);
    }).catch(onFailure);
    return () => {
      disposed = true;
      stop?.();
      paint(0);
    };
  }, [mode, onFailure]);

  const [webgl, setWebgl] = useState(false);
  useEffect(() => {
    if (mode !== 'loading') return;
    // Detect unsupported drivers before letting Three create a renderer.
    try {
      const context = document.createElement('canvas').getContext('webgl2');
      if (!context) { onFailure(); return; }
      context.getExtension('WEBGL_lose_context')?.loseContext();
      setWebgl(true);
    } catch {
      onFailure();
    }
  }, [mode, onFailure]);

  const hasScene = webgl && (mode === 'loading' || mode === 'ready');
  return (
    <section ref={track} className="engineer-track" data-motion={mode === 'ready' ? 'on' : 'off'} aria-labelledby="landing-hero-title" id="top">
      <div ref={shot} className="engineer-shot" data-phase="desk">
        <div className="engineer-visual" aria-hidden="true">
          <picture className="engineer-poster">
            <source media="(min-aspect-ratio: 2/3) and (max-width: 1000px) and (orientation: portrait)" srcSet="/engineer/desk-tablet.webp" />
            <source media="(max-width: 1000px) and (orientation: portrait)" srcSet="/engineer/desk-portrait.webp" />
            <img src="/engineer/desk.webp" alt="" width="1440" height="900" fetchPriority="high" />
          </picture>
          {hasScene && <div className="engineer-canvas">
            <SceneBoundary onFailure={onFailure}>
              <Suspense fallback={null}><Studio driver={driver} visible={visible} onReady={onReady} onFailure={onFailure} /></Suspense>
            </SceneBoundary>
          </div>}
          <div className="engineer-vignette" />
          {mode === 'ready' && <WorkspacePreview aspect={aspect} className="engineer-portal" />}
        </div>
        <div className="engineer-copy engineer-wrap">
          <span className="engineer-kicker">Your AI development workspace</span>
          <h1 id="landing-hero-title">Build with<br /><em><img className="engineer-brand-mark" src="/brand/heytavo-3d.webp" width="620" height="380" alt="" />HeyTavo.</em></h1>
          <p>Turn an idea into a blueprint, then build, test, and ship it with HeyTavo by your side.</p>
          <div className="engineer-actions">
            <button className="engineer-button" type="button" onClick={onOpen}>Plan my project <ArrowUpRight size={19} aria-hidden="true" /></button>
            <a className="engineer-secondary" href={mode === 'ready' ? '#build-scene' : '#workflow'}>
              See how it works <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="engineer-shot-footer engineer-wrap">
          <div className="engineer-caption">
            <div className="engineer-caption-marker" aria-hidden="true" />
            <div><span>Studio North / Portfolio build</span>
              <p data-caption="desk">{mode === 'ready' ? 'Scroll to watch the engineer build' : 'Explore the portfolio build below'}</p>
              <p data-caption="title">{milestones[0].title} · {portfolio.headline}</p>
              <p data-caption="card">{milestones[1].title} · {portfolio.project}</p>
              <p data-caption="blueprint">{milestones[2].title} · {portfolio.step}</p>
            </div>
          </div>
          <a className="engineer-skip-inline" href="#workflow">Skip animation <ArrowUpRight size={15} aria-hidden="true" /></a>
        </div>
      </div>
      <span id="build-scene" className="engineer-build-anchor" tabIndex={-1} />
    </section>
  );
}
