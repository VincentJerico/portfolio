export function SkipLink() {
  return (
    <a
      data-print-hide
      href="#main"
      className="sr-only rounded-chip bg-ink px-4 py-3 font-medium text-bg no-underline focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
    >
      Skip to content
    </a>
  );
}
