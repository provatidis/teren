import { readNumber } from '../lib/number-field.js';
import { bindTablist } from '../lib/tablist.js';
import { initialState, quoteSwap, swap, quoteDeposit, deposit, withdraw, withdrawable, impermanentLoss, portfolioValue, MARKET_PRICE } from '../amm.js';
import { sandboxPrompt } from '../lib/lesson-arrival.js';
import { showLessonPrompt } from '../lib/lesson-landing.js';
import { phoneOrder } from '../lib/phone-order.js';
import { loadSession, saveSession, clearSession, savedStamp, STORAGE_KEY, MAX_HISTORY } from '../storage.js';

export function initSandbox({ arrival } = {}) {
  const $ = (id) => document.getElementById(id);
  const fmt = (value, digits = 2) => value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const usd = (value) => `$${fmt(value)}`;
  const tokenFmt = (value, token) => `${fmt(value, token === 'eth' ? 6 : 2)} ${token.toUpperCase()}`;
  const saved = loadSession();
  let state = saved.state;
  let actions = saved.actions;
  let history = saved.history;
  // What the open position put in, or null when it was added before deposits were recorded.
  let deposited = saved.deposited;
  // The saved sandbox as this tab last read or wrote it. Every tab of this browser
  // shares one sandbox, so a difference means another tab has changed it since.
  let seen = savedStamp();
  // The lesson whose prompt this visit shows, if the reader came from one.
  const lesson = arrival?.lab === 'sandbox' && location.hash === '#swap-sandbox' ? arrival.lesson : null;
  // Two token amounts, one per line, so two pairs line up for comparison.
  const showPair = (element, pair) => {
    const lines = pair ? [`${fmt(pair.eth, 4)} ETH`, `${fmt(pair.usdc)} USDC`] : [];
    element.replaceChildren(...lines.flatMap((line, index) => [index ? ' ' : '', Object.assign(document.createElement('span'), { textContent: line })]));
  };
  const shownBalance = (value, token) => fmt(value, token === 'eth' ? 4 : 2);
  // The balance on screen is rounded. An amount that reads the same as it means all of it.
  const spend = (token, amount) => {
    const held = state.wallet[token];
    return held > 0 && amount > held && shownBalance(amount, token) === shownBalance(held, token) ? held : amount;
  };
  let displayedQuote = null;
  // The swap or deposit just made, shown beside its button until the form or the sandbox changes.
  // The activity list records the same line, a long scroll below the form on a phone.
  let swapDone = '', depositDone = '';
  const emptyActivity = $('activity').firstElementChild.cloneNode(true);

  function storageNotice(status) {
    $('storage-status').textContent = status === 'unavailable'
      ? 'Browser storage is unavailable. Changes may not survive refresh; Reset may not clear a previous saved session.'
      : status === 'invalid'
        ? 'The saved sandbox was invalid and has been reset. New actions will be saved in this browser.'
        : status === 'synced'
          ? 'Updated to match the sandbox in your other tab. Your sandbox is saved in this browser. Reset clears the saved session.'
          : 'Your sandbox is saved in this browser. Reset clears the saved session.';
  }

  function persist() {
    storageNotice(saveSession(state, actions, history, undefined, deposited) ? 'saved' : 'unavailable');
    seen = savedStamp();
  }

  // Another tab traded, added liquidity or reset. Take its sandbox as it is saved
  // now: writing this tab's older copy over it would erase that work.
  function changedElsewhere() { return savedStamp() !== seen; }
  function adoptSaved() {
    const latest = loadSession();
    seen = savedStamp();
    ({ state, actions, history, deposited } = latest);
    renderActivity();
    render();
    storageNotice(latest.status === 'unavailable' || latest.status === 'invalid' ? latest.status : 'synced');
  }
  // An action is quoted against the sandbox on screen. If the saved sandbox has
  // moved on, the quote is stale: show the current one and let the reader confirm it.
  function staleAction(errorId) {
    if (!changedElsewhere()) return false;
    adoptSaved();
    $(errorId).textContent = 'Your sandbox changed in another tab. The amounts here are now up to date. Check them, then try again.';
    return true;
  }

  function renderCurve() {
    const { eth, usdc } = state.pool;
    const xMin = eth * 0.4;
    const xMax = eth * 2.4;
    const yMax = usdc * 2.6;
    const points = Array.from({ length: 90 }, (_, i) => {
      const x = xMin + (xMax - xMin) * i / 89;
      return `${i ? 'L' : 'M'}${48 + (x - xMin) / (xMax - xMin) * 487},${190 - (eth * usdc / x) / yMax * 165}`;
    });
    $('curve-path').setAttribute('d', points.join(' '));
    $('curve-dot').setAttribute('cx', 48 + (eth - xMin) / (xMax - xMin) * 487);
    $('curve-dot').setAttribute('cy', 190 - usdc / yMax * 165);
    $('curve-caption').textContent = `k = ${fmt(eth * usdc, 0)}`;
    $('curve-title').textContent = `Constant-product curve. Current reserves: ${tokenFmt(eth, 'eth')} and ${tokenFmt(usdc, 'usdc')}. Axes rescale with the pool.`;
  }

  function renderSwap() {
    const token = $('input-token').value;
    const other = token === 'eth' ? 'usdc' : 'eth';
    const amount = spend(token, readNumber($('swap-amount')));
    $('input-balance').textContent = `Balance: ${shownBalance(state.wallet[token], token)}`;
    $('output-balance').textContent = `Balance: ${shownBalance(state.wallet[other], other)}`;
    $('output-token').textContent = other.toUpperCase();
    displayedQuote = null;
    $('swap-done').textContent = swapDone;
    // Beside the receipt for the last swap, the estimate has to say that it is for another one.
    $('swap-output-label').textContent = swapDone ? 'Next swap (estimated)' : 'You receive (estimated)';
    try {
      const quote = quoteSwap(state.pool, token, amount);
      const minimum = quote.output * (1 - Number($('slippage').value));
      displayedQuote = { token, amount, minimum };
      $('swap-output').textContent = fmt(quote.output, other === 'eth' ? 6 : 2);
      $('average-price').textContent = `${usd(quote.averagePrice)} per ETH`;
      $('fee').textContent = tokenFmt(quote.fee, token);
      $('impact').textContent = `${fmt(quote.priceImpact)}%`;
      $('minimum').textContent = tokenFmt(minimum, other);
      const short = amount > state.wallet[token];
      $('swap-button').disabled = short;
      // Right after a swap the form still holds its amount: the message is about doing it again.
      const tooMuch = swapDone ? 'Not enough left to repeat this swap.' : 'Not enough virtual funds.';
      $('swap-error').textContent = short ? tooMuch : quote.priceImpact > 5 ? 'Large trade: price impact exceeds 5%.' : '';
      $('swap-reset').hidden = !short;
    } catch (error) {
      for (const id of ['swap-output', 'average-price', 'fee', 'impact', 'minimum']) $(id).textContent = '—';
      $('swap-button').disabled = true;
      $('swap-error').textContent = error.message;
      $('swap-reset').hidden = true;
    }
  }

  // What the reader owns now, shown while the position is open. Tokens only:
  // a dollar value would compare with holding, which this sandbox does not model.
  function renderPosition() {
    const open = state.wallet.lp > 0;
    $('lp-balance').textContent = fmt(state.wallet.lp, 6);
    if (open) showPair($('lp-claim'), withdrawable(state)); else $('lp-claim').textContent = 'Nothing yet';
    $('lp-deposited-row').hidden = !open;
    if (open && deposited) showPair($('lp-deposited'), deposited); else $('lp-deposited').textContent = open ? 'Not recorded' : '—';
    $('lp-deposited-note').hidden = !open || Boolean(deposited);
    $('withdraw').disabled = !open;
  }

  function renderLessonPrompt() {
    if (lesson !== 2) return;
    const prompt = sandboxPrompt(2, state.wallet);
    $('sandbox-lesson-liquidity-blocked').textContent = prompt.blocked;
  }

  function renderDeposit() {
    renderPosition();
    renderLessonPrompt();
    $('lp-done').textContent = depositDone;
    try {
      const quote = quoteDeposit(state.pool, spend('eth', readNumber($('deposit-amount'))));
      $('deposit-usdc').textContent = tokenFmt(quote.usdc, 'usdc');
      $('deposit-lp').textContent = fmt(quote.lp, 6);
      const insufficient = quote.eth > state.wallet.eth || quote.usdc > state.wallet.usdc;
      $('deposit-button').disabled = insufficient;
      // Right after a deposit the form still holds its amount: the message is about doing it again.
      $('lp-error').textContent = !insufficient ? '' : depositDone ? 'Not enough left to repeat this deposit.' : 'Not enough virtual funds for both tokens.';
      $('lp-reset').hidden = !insufficient;
    } catch (error) {
      $('deposit-usdc').textContent = '—';
      $('deposit-lp').textContent = '—';
      $('deposit-button').disabled = true;
      $('lp-error').textContent = error.message;
      $('lp-reset').hidden = true;
    }
  }

  function render(done = {}) {
    swapDone = done.swap ?? '';
    depositDone = done.deposit ?? '';
    $('portfolio').textContent = usd(portfolioValue(state));
    $('price').textContent = usd(state.pool.usdc / state.pool.eth);
    $('quote-pool-price').textContent = $('price').textContent + ' per ETH';
    $('liquidity').textContent = usd(state.pool.eth * MARKET_PRICE + state.pool.usdc);
    $('share').textContent = `${fmt(state.wallet.lp / state.pool.supply * 100)}%`;
    $('eth-reserve').textContent = fmt(state.pool.eth, 4);
    $('usdc-reserve').textContent = fmt(state.pool.usdc);
    renderSwap();
    renderDeposit();
    renderCurve();
  }

  function renderActivity() {
    $('activity-count').textContent = `${actions} ${actions === 1 ? 'action' : 'actions'}`;
    $('activity').replaceChildren();
    if (!history.length) $('activity').append(emptyActivity.cloneNode(true));
    for (const item of history) $('activity').append(activityItem(item));
  }

  function activityItem({ title, details, icon, time: timestamp }) {
    const li = document.createElement('li');
    const symbol = document.createElement('span');
    symbol.className = 'activity-icon';
    symbol.textContent = icon;
    const text = document.createElement('div');
    text.className = 'activity-text';
    const heading = document.createElement('p');
    heading.textContent = title;
    const description = document.createElement('span');
    description.className = 'muted';
    description.textContent = details;
    text.append(heading, description);
    const time = document.createElement('time');
    time.className = 'activity-time';
    time.dateTime = timestamp;
    time.textContent = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    li.append(symbol, text, time);
    return li;
  }

  function logAction(title, details, icon) {
    actions += 1;
    history.unshift({ title, details, icon, time: new Date().toISOString() });
    history = history.slice(0, MAX_HISTORY);
    renderActivity();
    persist();
  }

  $('swap-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (staleAction('swap-error')) return;
    if (!displayedQuote) return;
    try {
      const { token, amount, minimum } = displayedQuote;
      const other = token === 'eth' ? 'usdc' : 'eth';
      const next = swap(state, token, amount, minimum);
      const received = next.wallet[other] - state.wallet[other];
      const details = `${tokenFmt(amount, token)} → ${tokenFmt(received, other)}`;
      state = next;
      logAction('Swap complete', details, '→');
      render({ swap: 'Swap complete: ' + details });
    } catch (error) { $('swap-error').textContent = error.message; }
  });
  const editSwap = () => { swapDone = ''; renderSwap(); };
  for (const id of ['swap-amount', 'input-token', 'slippage']) $(id).addEventListener('input', editSwap);
  $('reverse').addEventListener('click', () => {
    $('input-token').value = $('input-token').value === 'eth' ? 'usdc' : 'eth';
    $('swap-amount').value = $('input-token').value === 'eth' ? '1' : '2000';
    editSwap();
  });
  $('deposit-amount').addEventListener('input', () => { depositDone = ''; renderDeposit(); });
  $('deposit-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (staleAction('lp-error')) return;
    try {
      const amount = spend('eth', readNumber($('deposit-amount')));
      const quote = quoteDeposit(state.pool, amount);
      state = deposit(state, amount);
      if (deposited) deposited = { eth: deposited.eth + quote.eth, usdc: deposited.usdc + quote.usdc };
      const details = `${tokenFmt(amount, 'eth')} + ${tokenFmt(quote.usdc, 'usdc')}`;
      logAction('Liquidity added', details, '+');
      render({ deposit: 'Liquidity added: ' + details });
    } catch (error) { $('lp-error').textContent = error.message; }
  });
  $('withdraw').addEventListener('click', () => {
    if (staleAction('lp-error')) return;
    try {
      const next = withdraw(state, 1);
      const details = `${tokenFmt(next.wallet.eth - state.wallet.eth, 'eth')} + ${tokenFmt(next.wallet.usdc - state.wallet.usdc, 'usdc')}`;
      state = next;
      deposited = { eth: 0, usdc: 0 };
      logAction('Liquidity withdrawn', details, '↓');
      render();
    } catch (error) { $('lp-error').textContent = error.message; }
  });
  const actionTabs = bindTablist({
    tabs: ['swap', 'lp'].map(key => ({ key, button: $(key + '-tab'), panel: $(key + '-panel') })),
    activeClass: 'active',
  });
  const selectTab = actionTabs.select;
  function resetSandbox(tab = 'swap') {
    state = initialState();
    actions = 0;
    history = [];
    deposited = { eth: 0, usdc: 0 };
    renderActivity();
    storageNotice(clearSession() ? 'new' : 'unavailable');
    seen = savedStamp();
    $('swap-amount').value = '1';
    $('input-token').value = 'eth';
    $('deposit-amount').value = '1';
    $('slippage').value = '0.01';
    $('price-ratio').value = '2';
    selectTab(tab);
    renderLoss();
    render();
  }
  $('reset').addEventListener('click', () => resetSandbox());
  // The same reset beside the message that an empty wallet leaves: the heading's button is a
  // long scroll above it. The reader stays on the tab they were using.
  for (const [tab, action] of [['swap', 'swap-button'], ['lp', 'deposit-button']]) {
    $(tab + '-reset').addEventListener('click', () => { resetSandbox(tab); $(action).focus({ preventScroll: true }); });
  }
  function renderLoss() {
    const ratio = Number($('price-ratio').value);
    const change = (ratio - 1) * 100;
    $('price-change').textContent = `${change >= 0 ? '+' : '−'}${fmt(Math.abs(change), 0)}%`;
    const loss = impermanentLoss(ratio);
    $('loss').textContent = `${loss < 0 ? '−' : ''}${fmt(Math.abs(loss))}%`;
  }
  $('price-ratio').addEventListener('input', renderLoss);
  renderLoss();
  render();
  renderActivity();
  // The swap itself, then the totals it changes.
  phoneOrder([[document.querySelector('#mechanics-workspace .stats'), document.querySelector('#mechanics-workspace .trade-card')]]);
  storageNotice(saved.status);
  // Keep an open tab current: when another tab saves or resets, and when this
  // tab comes back to the front or out of the back-forward cache.
  const catchUp = () => { if (changedElsewhere()) adoptSaved(); };
  addEventListener('storage', (event) => { if (event.key === STORAGE_KEY || event.key === null) catchUp(); });
  addEventListener('pageshow', catchUp);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });

  // Arriving from a lesson: its prompt sits beside the control the reader came
  // to use, and the page lands there. Lesson 1's takes the place of the
  // trade-size note, which asks for the same thing. The saved sandbox is kept.
  if (lesson) {
    const prompt = sandboxPrompt(lesson, state.wallet);
    if (lesson === 2) { selectTab('lp'); renderLessonPrompt(); }
    showLessonPrompt($(lesson === 1 ? 'sandbox-try-size' : 'sandbox-lesson-liquidity'), prompt);
  }
}
