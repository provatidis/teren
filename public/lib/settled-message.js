// One spoken message once a change settles, wherever it came from: a slider, a field or a button.
export function settledMessage(status) {
  let waiting = null;
  return message => {
    clearTimeout(waiting);
    waiting = message === status.textContent ? null : setTimeout(() => { status.textContent = message; }, 500);
  };
}
