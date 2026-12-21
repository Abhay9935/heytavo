import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  type ComponentPropsWithoutRef,
} from 'react';

// Firebase Hosting's application CSP correctly forbids inline scripts. A sandboxed
// static document has its own stricter network policy and can execute draft JS.
export const StudioFrame = forwardRef<HTMLIFrameElement, ComponentPropsWithoutRef<'iframe'>>(
  function StudioFrame({ srcDoc, sandbox, ...props }, ref) {
    // The Express entry point supplies a per-response nonce in its CSP.
    const noncePreview = !!document.querySelector('meta[name="devmentor-csp-nonce"]');
    const frame = useRef<HTMLIFrameElement>(null);
    const key = useMemo(() => crypto.randomUUID(), [srcDoc]);
    useImperativeHandle(ref, () => frame.current!, [key]);
    useLayoutEffect(() => {
      if (!srcDoc || noncePreview) return;
      function receive(event: MessageEvent) {
        if (
          event.source !== frame.current?.contentWindow ||
          event.origin !== 'null' ||
          event.data?.studioFrame !== key ||
          !event.ports[0]
        )
          return;
        window.removeEventListener('message', receive);
        event.ports[0].postMessage(srcDoc);
        event.ports[0].close();
      }
      window.addEventListener('message', receive);
      return () => window.removeEventListener('message', receive);
    }, [key, srcDoc, noncePreview]);
    if (srcDoc && noncePreview)
      return <iframe {...props} key={key} ref={frame} sandbox="allow-scripts allow-forms" srcDoc={srcDoc} />;
    return srcDoc ? (
      <iframe
        {...props}
        key={key}
        ref={frame}
        sandbox="allow-scripts allow-forms"
        referrerPolicy="no-referrer"
        src={'/studio-frame.html#' + key}
      />
    ) : (
      <iframe {...props} sandbox={sandbox} ref={frame} />
    );
  },
);
