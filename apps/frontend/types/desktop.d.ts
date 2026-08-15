export {};

declare global {
  interface Window {
    desktop?: {
      app: { getInfo: () => Promise<{ name: string; version: string }> };
      notifications: { show: (title: string, body: string) => Promise<void> };
    };
  }
}
