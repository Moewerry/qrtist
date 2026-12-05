import { Toast as ToastPrimitive } from "radix-ui";
export function Notice({ message, onDismiss }) {
  return (
    <ToastPrimitive.Provider duration={4200}>
      <ToastPrimitive.Root
        open={!!message}
        onOpenChange={(open) => {
          if (!open) onDismiss();
        }}
        className="rounded-xl border border-border bg-foreground px-4 py-3 text-sm text-background shadow-lg"
      >
        <ToastPrimitive.Description>{message}</ToastPrimitive.Description>
      </ToastPrimitive.Root>
      <ToastPrimitive.Viewport className="fixed bottom-6 left-1/2 z-[100] m-0 w-[calc(100%_-_32px)] max-w-sm -translate-x-1/2 list-none outline-none max-md:bottom-[calc(112px_+_env(safe-area-inset-bottom))]" />
    </ToastPrimitive.Provider>
  );
}
