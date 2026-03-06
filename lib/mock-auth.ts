export const MOCK_AUTH_STORAGE_KEY = "cross_authed";

function readMockAuthValue() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.localStorage.getItem(MOCK_AUTH_STORAGE_KEY) === "true";
}

export function isMockAuthed() {
  return readMockAuthValue();
}

export function setMockAuthed(value: boolean) {
  if (typeof window === "undefined") {
    return;
  }

  if (value) {
    window.localStorage.setItem(MOCK_AUTH_STORAGE_KEY, "true");
    return;
  }

  window.localStorage.removeItem(MOCK_AUTH_STORAGE_KEY);
}

export function subscribeToMockAuth(callback: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === MOCK_AUTH_STORAGE_KEY) {
      callback();
    }
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener("storage", handleStorage);
  };
}

export function getMockAuthSnapshot() {
  return readMockAuthValue();
}
