const ORIGINAL_VISIBILITY_DESCRIPTOR = Object.getOwnPropertyDescriptor(document, "visibilityState");

export function setDocumentVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: state,
  });
}

export function restoreDocumentVisibility(): void {
  if (ORIGINAL_VISIBILITY_DESCRIPTOR === undefined) {
    Reflect.deleteProperty(document, "visibilityState");
    return;
  }
  Object.defineProperty(document, "visibilityState", ORIGINAL_VISIBILITY_DESCRIPTOR);
}
