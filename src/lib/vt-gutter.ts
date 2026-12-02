// C58: while a view transition runs, globals.css hides the scrollbar so the document's scrollable
// overflow and its client width agree; the body keeps the width it had before the transition began
// (--vt-inline) so neither snapshot rewraps. The body's own width is the measure, not the client
// width: with overlay scrollbars the reserved gutter (scrollbar-gutter: stable) sits inside the
// client width but outside the body. Recording it here, at the one entry point every transition goes
// through, also covers transitions this code does not start itself — React's <ViewTransition> route
// sheet among them.
if (typeof document !== 'undefined' && document.startViewTransition) {
  const start = document.startViewTransition.bind(document);
  document.startViewTransition = (options) => {
    document.documentElement.style.setProperty(
      '--vt-inline',
      `${document.body.getBoundingClientRect().width}px`,
    );
    return start(options);
  };
}
