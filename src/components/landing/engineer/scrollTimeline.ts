import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function runShot(track: HTMLElement, viewport: HTMLElement, render: (progress: number) => void) {
  const clock = { progress: 0 };
  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: () => `+=${Math.max(1, track.offsetHeight - viewport.offsetHeight)}`,
      scrub: true,
      invalidateOnRefresh: true,
      onRefresh: (trigger) => {
        trigger.update();
        render(trigger.progress);
      },
    },
    onUpdate: () => render(clock.progress),
  });
  timeline.to(clock, { progress: 1, duration: 1, ease: 'none' });
  const trigger = timeline.scrollTrigger;
  trigger?.refresh();
  // ScrollTrigger can ignore small viewport height changes on touch devices.
  // Refresh this shot when its own scroll distance changes, including on rotation.
  const resize = new ResizeObserver(() => trigger?.refresh());
  resize.observe(track);
  return () => {
    resize.disconnect();
    trigger?.kill();
    timeline.kill();
  };
}
