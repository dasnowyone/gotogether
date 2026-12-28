// Only for testing in a browser, which has no phone alerts.
export function confirm(title: string, message: string, _button: string, action: () => void) {
  if (window.confirm(`${title}\n${message}`)) action()
}
