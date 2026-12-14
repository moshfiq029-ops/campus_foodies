import { createContext, useCallback, useContext, useMemo, useState } from "react";

const ConfirmContext = createContext(null);

/**
 * Promise-based confirmation dialog so destructive actions can `await confirm()`
 * instead of relying on window.confirm (which the mockups used).
 */
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setState({
          title: "Are you sure?",
          message: "",
          confirmLabel: "Confirm",
          cancelLabel: "Cancel",
          tone: "primary",
          ...options,
          resolve,
        });
      }),
    [],
  );

  const close = useCallback(
    (result) => {
      setState((current) => {
        current?.resolve(result);
        return null;
      });
    },
    [],
  );

  const toneClass =
    state?.tone === "danger"
      ? "bg-rose-600 hover:bg-rose-700"
      : state?.tone === "warning"
        ? "bg-amber-500 hover:bg-amber-600"
        : "bg-emerald-600 hover:bg-emerald-700";

  const value = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {state && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={state.title}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-slate-900">{state.title}</h3>
            {state.message && (
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {state.message}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="btn-outline" onClick={() => close(false)}>
                {state.cancelLabel}
              </button>
              <button
                type="button"
                className={`btn text-white ${toneClass}`}
                onClick={() => close(true)}
                autoFocus
              >
                {state.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error("useConfirm must be used inside a ConfirmProvider.");
  return context.confirm;
}