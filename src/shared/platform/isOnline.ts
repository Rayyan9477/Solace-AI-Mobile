/** Whether the device has a connection at all, on phones. */
import NetInfo from "@react-native-community/netinfo";

// Only the state of the device. The default also calls a Google address every
// minute, which this app has no reason to do.
NetInfo.configure({ reachabilityShouldRun: () => false });

/** @returns stops listening */
export function watchOnline(listener: (isOnline: boolean) => void): () => void {
  return NetInfo.addEventListener(({ isConnected }) => listener(isConnected !== false));
}
