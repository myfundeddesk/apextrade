export interface GoltreeNativeBridge {
  openDrawer?: () => void;
  setTheme?: (theme: string) => void;
  saveSnapshot?: (dataUrl: string, fileName: string) => boolean | void;
  openExternal?: (url: string) => void;
  showNotification?: (id: string, title: string, body: string, url: string) => boolean | void;
  requestNotificationPermission?: () => boolean | void;
  isNativeApp?: () => boolean;
}

declare global {
  interface Window {
    GoltreeNative?: GoltreeNativeBridge;
    webkit?: {
      messageHandlers?: {
        goltreeNative?: {
          postMessage: (payload: Record<string, unknown>) => void;
        };
      };
    };
  }
}
