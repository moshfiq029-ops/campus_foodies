import { lazy, Suspense } from "react";
import { LoadingState } from "./States";

/**
 * Wraps a lazily imported page in the shared loading shell. Each page module is
 * fetched on first visit, so the initial bundle only carries the landing and
 * auth screens every visitor needs.
 */
export function lazyPage(importer) {
  const Component = lazy(importer);

  return function LazyPage() {
    return (
      <Suspense
        fallback={
          <div className="card">
            <LoadingState label="Loading this workspace…" rows={4} />
          </div>
        }
      >
        <Component />
      </Suspense>
    );
  };
}
