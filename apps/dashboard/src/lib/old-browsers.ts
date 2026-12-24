// Object.hasOwn arrived in Chrome 93 and Safari 15.4, Array and String .at in Chrome 92 and Safari 15.4; the browser
// built into some linux cloud desktops is older and opens the app's sign-in page (/cloud/desktop)
if (typeof Object.hasOwn !== "function") {
  Object.defineProperty(Object, "hasOwn", { value: (target: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(target, key), configurable: true, writable: true });
}

function at<T>(this: ArrayLike<T>, index: number): T | undefined {
  const i = Math.trunc(index) || 0;
  return this[i < 0 ? this.length + i : i];
}
for (const proto of [Array.prototype, String.prototype]) {
  if (typeof (proto as { at?: unknown }).at !== "function") Object.defineProperty(proto, "at", { value: at, configurable: true, writable: true });
}
export {};
