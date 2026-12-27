import { splitHash } from '../data/split-yield-state.js';
import { yieldLessonPath } from '../lib/yield-links.js';
import { fmt } from '../lib/format.js';
import { DEPOSIT, SPLIT_DEFAULTS, splitDeposit } from '../models/split-yield-v1.js';
import { splitAtExit } from '../models/split-yield-exit-v1.js';

const academy = { title: 'Pendle Academy · How a deposit splits', url: 'https://docs.pendle.finance/pendle-academy/pendle-101/chapter-2-yield-tokenization-basics' };
const glossary = { title: 'Pendle · Principal, yield and implied APY', url: 'https://docs.pendle.finance/pendle-v2/ProtocolMechanics/Glossary' };
const fees = { title: 'Pendle · Fees on yield and trades', url: 'https://docs.pendle.finance/pendle-v2/ProtocolMechanics/Mechanisms/Fees' };
const claims = { title: 'Pendle · Claiming yield after maturity', url: 'https://docs.pendle.finance/pendle-v2/ProtocolMechanics/YieldTokenization/YT#claiming-yt-yield' };
const accounting = { title: 'Pendle · How earned interest is tracked', url: 'https://docs.pendle.finance/pendle-v2-dev/Contracts/YieldTokenization' };

const original = SPLIT_DEFAULTS;
const zero = { ...original, firstApy: 0, secondApy: 0 };
const early = { ...original, switchDay: 10 };
// Lesson 3's second question: the same two rates the other way round.
const falling = { ...original, firstApy: original.secondApy, secondApy: original.firstApy, switchDay: original.days - original.switchDay };
const lateDeposit = splitDeposit(original);
const zeroDeposit = splitDeposit(zero);
const saleDay = 45;
const highExit = { exitDay: saleDay, exitApy: 15 };
const lowQuote = splitAtExit(original, { exitDay: saleDay, exitApy: 5 });
const highQuote = splitAtExit(original, highExit);
const cash = value => fmt(value, Number.isInteger(value) ? 0 : 2) + ' USDC';
const percent = value => fmt(value, Number.isInteger(value) ? 0 : 1) + '%';
const dayCount = count => count === 1 ? '1 day' : count + ' days';
const earlyDeposit = splitDeposit(early);
const paid = cash(lateDeposit.ytCost), principal = cash(DEPOSIT), ptPaid = cash(lateDeposit.ptCost);
const lateInterest = cash(lateDeposit.netInterest), earlyInterest = cash(earlyDeposit.netInterest);
const sold = cash(highQuote.ytSale), earnedBefore = cash(highQuote.ytInterest);
const daysLeft = original.days - saleDay;
// A lesson's link into the lab. place: the part of the lab it lands on. ask: the question an answer link brings.
const experiment = (input, { exit, place, ask } = {}) => yieldLessonPath(place, ask) + splitHash(input, exit);

// Each slider keeps one bar scale over its whole range, so dragging compares
// lengths instead of rescaling them.
const riseDays = { min: 1, max: original.days - 1 };
const riseScale = splitDeposit({ ...original, switchDay: riseDays.min }).netInterest;
const offerApys = { min: 0, max: 20, step: 0.5 };
const offerScale = splitAtExit(original, { exitDay: saleDay, exitApy: offerApys.max }).ytSale;

function timingStage(label, caption, input) {
  const deposit = splitDeposit(input);
  const { days, switchDay, firstApy, secondApy } = input;
  return {
    label, caption, rows: [], path: { days, switchDay, firstApy, secondApy },
    bars: { unit: 'USDC', max: riseScale, items: [
      { label: 'Cost of YT on day one', value: deposit.ytCost, role: 'cash' },
      { label: 'Interest earned after fees', value: deposit.netInterest, role: 'yt' },
    ] },
  };
}

function riseStage(day) {
  const input = { ...original, switchDay: day };
  const { netInterest, ytCost } = splitDeposit(input);
  const gap = netInterest - ytCost;
  const result = Math.abs(gap) < 0.005 ? 'exactly the ' + cash(ytCost) + ' they paid'
    : cash(Math.abs(gap)) + (gap < 0 ? ' short of' : ' more than') + ' the ' + cash(ytCost) + ' they paid';
  return timingStage('Rise on day ' + day, 'The deposit earns 15% for the last ' + dayCount(original.days - day)
    + '. By maturity the buyer collects ' + cash(netInterest) + ' of interest after fees, ' + result + '.', input);
}

function saleStage(label, quote, caption) {
  return {
    label, caption,
    rows: [
      ['What the other trader would receive for PT', cash(quote.ptSale), 'pt'],
      ['Your sale proceeds plus interest', cash(quote.ytTotal), 'yt'],
    ],
    bars: { unit: 'USDC', max: offerScale, items: [
      { label: 'What you would receive for selling YT', value: quote.ytSale, role: 'sale' },
      { label: 'Interest you earned before the sale', value: quote.ytInterest, role: 'earned' },
    ] },
  };
}

function offerStage(apy) {
  const quote = splitAtExit(original, { exitDay: saleDay, exitApy: apy });
  return saleStage(percent(apy) + ' implied APY', quote, 'At ' + percent(apy) + ' implied APY, a buyer offers '
    + cash(quote.ytSale) + ' for your YT and the other trader ' + cash(quote.ptSale) + ' for PT. The interest you earned before the sale stays '
    + cash(quote.ytInterest) + '.');
}

export const YIELD_LESSONS = [
  {
    id: 'split', short: 'What gets split?', title: 'I sold my future interest. What is still mine?',
    intro: 'You put 1,000 USDC into a deposit that earns interest. The amount you put in is the principal. The extra it earns over time is interest. Here, 1 USDC is worth $1.',
    setup: {
      title: 'Meet your deposit',
      facts: [
        ['Your 1,000 principal tokens (PT)', 'Each PT lets you redeem 1 USDC on day 90.'],
        ['Your 1,000 yield tokens (YT)', 'Each YT lets you collect the interest that 1 USDC earns while you hold the token, up to day 90.'],
      ],
      action: 'You keep all your PT. A buyer pays you 20 USDC for all your YT at the start.',
      assumptions: 'Day 90 is the maturity date. The deposit repays its principal in full in this example.',
    },
    prediction: {
      revision: 2,
      question: 'You sell all your YT for ' + paid + ' and keep your PT. The deposit earns interest for ' + original.days + ' days. Counting the ' + paid + ' already in your wallet, what is yours on day ' + original.days + '?',
      choices: [
        ['principal-sale', 'The ' + principal + ' of principal and the ' + paid + ' from the sale.'],
        ['with-interest', 'The principal, the ' + paid + ' and the interest as well.'],
        ['principal-only', 'The principal only. The ' + paid + ' has to be paid back.'],
      ],
      correct: 'principal-sale',
      // What a different prediction would need to be true.
      notes: {
        'with-interest': 'You cannot have both. The ' + paid + ' is what the buyer paid for the interest, and you sold all ' + fmt(DEPOSIT, 0) + ' YT.',
        'principal-only': '“Has to be paid back” would be true of a loan. This was a sale: the buyer owns the YT, and you owe nothing.',
      },
    },
    finding: 'The principal and the ' + paid + '. The buyer paid you from their own wallet, so the whole ' + principal + ' still backs your PT. The interest goes to whoever holds the YT: here the buyer, who can claim ' + lateInterest + ' after the fee.',
    scene: { title: 'Follow your deposit', origin: 'Your 1,000 USDC deposit', outcome: 2, stages: [
      { label: 'Split the deposit', caption: 'At first you own both parts of the same deposit.', rows: [
        ['You hold the PT', 'The original 1,000 USDC', 'pt'], ['You hold the YT', 'The next 90 days of interest', 'yt'],
      ] },
      { label: 'Sell the YT', caption: 'The buyer sends you money today for the interest the deposit will earn.',
        transfer: { from: 'YT buyer', to: 'Your wallet', value: cash(lateDeposit.ytCost) }, rows: [
        ['You keep', 'PT for the principal', 'pt'], ['The buyer gets', 'YT for the interest', 'yt'],
      ] },
      { label: 'Reach maturity', caption: 'The YT stops earning on day 90. By selling it, you chose 20 USDC up front over whatever interest these 90 days would bring.',
        retainedPayment: { label: 'Already in your wallet from selling YT', value: cash(lateDeposit.ytCost) }, rows: [
        ['You can redeem', cash(DEPOSIT) + ' of principal', 'pt'],
        ['Earned and ready for the buyer to claim', cash(lateDeposit.netInterest) + ' after the yield fee', 'yt'],
      ] },
    ] },
    applicationLabel: 'The other half',
    applicationContext: 'Start again with the same deposit. This time you keep all your YT and sell all your PT. A buyer pays you ' + ptPaid + ' for them.',
    application: {
      revision: 2,
      question: 'Counting the ' + ptPaid + ' already in your wallet, what is yours on day ' + original.days + '?',
      choices: [
        ['sale-interest', 'The ' + ptPaid + ' and the interest the deposit earned.'],
        ['sale-principal', 'The ' + ptPaid + ' and the ' + principal + ' of principal.'],
        ['sale-only', 'The ' + ptPaid + ' only. The interest goes with the principal.'],
      ],
      correct: 'sale-interest',
      feedback: {
        'sale-interest': 'You sold the right to redeem ' + principal + ' on day ' + original.days + ' and kept the right to the interest. The two rights come apart, and either can be sold alone. Why someone pays ' + ptPaid + ' today for ' + fmt(DEPOSIT, 0) + ' on day ' + original.days + ' is the next lesson.',
        'sale-principal': 'The principal is what the PT redeems, and you sold all your PT. The buyer redeems the ' + principal + ' on day ' + original.days + '. You keep the ' + fmt(lateDeposit.ptCost, 0) + ' they paid and the interest your YT collects.',
        'sale-only': 'The interest goes with the YT, not with the principal, and you kept all your YT. You have the ' + ptPaid + ' and whatever interest the deposit earns to day ' + original.days + '.',
      },
    },
    hint: 'PT is the right to the principal. YT is the right to the interest. Which did you keep this time?',
    accomplishment: 'You followed a deposit split into two rights and saw each one sold while the other stayed.',
    deeper: [
      'Suppose you sell only 100 YT at the start. The buyer gets the interest on 100 USDC. Your 900 YT still earn the interest on the other 900 USDC, and you keep all 1,000 PT for the full principal.',
      'You can still redeem your PT after day 90. Waiting earns you no extra interest.',
      'On day 90 the YT stops earning and is worth nothing as a token. Interest it earned before then can still be claimed.',
      'YT holders can collect interest as it accrues. Here the interest stays in the earning asset. We value it in USDC after the 5% fee on YT interest.',
    ],
    // The lesson follows the seller. The lab shows the same deposit to its two buyers, at the top of the page.
    sources: [academy, claims, fees], experimentHref: experiment(original, { place: 'split' }), experimentLabel: 'See this deposit from the buyers’ side in the lab',
  },
  {
    id: 'buyers', short: 'Why buy PT or YT?', title: 'Why buy only the principal, or only the interest?',
    intro: 'Look at the same kind of deposit from the other side of the sale. Mina wants a known payment on a set date. Leo thinks the interest over the next 90 days will be worth buying.',
    setup: {
      facts: [
        ['Mina buys all the PT', 'Pays 980 USDC for the right to redeem 1,000 USDC on day 90.'],
        ['Leo buys all the YT', 'Pays 20 USDC for the interest on the deposit until day 90.'],
      ],
      action: 'Both hold to maturity. Imagine the deposit earns no interest at all.',
      assumptions: 'The principal is repaid in full. There are no trading costs.',
    },
    prediction: {
      question: 'Suppose the deposit earns no interest at all. Can either buyer still finish with more USDC than they paid?',
      choices: [['mina', 'Mina, the PT buyer.'], ['leo', 'Leo, the YT buyer.'], ['neither', 'Neither buyer.']],
      correct: 'mina',
      notes: {
        leo: '“Leo” would be true if a low price were enough. His YT pays only what the deposit earns, and it earned nothing.',
        neither: '“Neither” would be true if Mina had paid the full ' + principal + '. She paid ' + fmt(zeroDeposit.ptCost, 0) + '.',
      },
    },
    finding: 'Mina. She paid ' + cash(zeroDeposit.ptCost) + ' and redeems ' + fmt(DEPOSIT, 0) + '. Leo paid ' + cash(zeroDeposit.ytCost) + ' for the interest, and there was none.',
    scene: { title: 'Follow the two buyers', outcome: 1, stages: [
      { label: 'Buy the tokens', caption: 'Mina and Leo buy different parts of one deposit.', rows: [
        ['Mina buys PT', cash(zeroDeposit.ptCost) + ' paid', 'pt'], ['Leo buys YT', cash(zeroDeposit.ytCost) + ' paid', 'yt'],
      ] },
      { label: 'Redeem on day 90', caption: 'The deposit repays the principal. It earned no interest along the way.', rows: [
        ['Mina receives', cash(DEPOSIT) + ' in principal', 'pt'], ['Leo receives', cash(zeroDeposit.netInterest) + ' in interest', 'yt'],
      ] },
    ] },
    applicationLabel: 'The same two buyers, a better ' + original.days + ' days',
    applicationContext: 'Go back to the start. Mina has paid ' + cash(zeroDeposit.ptCost) + ' for the PT and Leo ' + cash(zeroDeposit.ytCost) + ' for the YT. This time the deposit earns more interest, after fees, than Leo paid.',
    application: {
      revision: 3,
      question: 'Who finishes with more USDC than they paid?',
      choices: [['both', 'Both buyers.'], ['leo', 'Leo only.'], ['mina', 'Mina only.']],
      correct: 'both',
      feedback: {
        both: 'Mina still redeems ' + principal + ' for the ' + fmt(zeroDeposit.ptCost, 0) + ' she paid, whatever the deposit earns. Leo collects interest worth more than his ' + cash(zeroDeposit.ytCost) + '. His gain comes from the deposit’s interest, not out of Mina’s ' + fmt(DEPOSIT, 0) + '. Mina bought a known amount and gave up anything above it. Leo bought the part that varies.',
        leo: 'Leo’s gain does not come out of Mina’s. Her PT redeems ' + principal + ' whatever the deposit earns, so she finishes ' + cash(DEPOSIT - zeroDeposit.ptCost) + ' ahead again. Leo is paid by the deposit’s interest.',
        mina: 'Mina finishes ' + cash(DEPOSIT - zeroDeposit.ptCost) + ' ahead, as before. This time Leo does too: the interest he collects is worth more than the ' + cash(zeroDeposit.ytCost) + ' he paid.',
      },
    },
    hint: 'Ask what each token pays on day ' + original.days + ', and where that payment comes from.',
    accomplishment: 'You saw why each part has a buyer: PT pays a known amount, YT pays whatever the deposit earns, and both can finish ahead on the same deposit.',
    deeper: [
      'Pendle calls the return implied by PT’s purchase price its fixed yield. A buyer who holds to maturity knows the redemption amount in the market’s accounting asset, assuming full repayment.',
      'The 980 and 20 USDC here buy all the claims from one deposit. The lab also lets two buyers spend equal budgets, in which case each buys a different quantity of tokens.',
    ],
    sources: [academy, glossary], experimentHref: experiment(zero, { place: 'path' }), experimentLabel: 'See what each buyer gets at ' + percent(zero.firstApy),
  },
  {
    id: 'timing', short: 'When does the interest arrive?', title: 'The rate tripled. Does it matter when?',
    intro: 'A YT buyer pays 20 USDC for the interest on a 1,000 USDC deposit and leaves the interest there until day 90. Compare two ways those days could unfold.',
    setup: {
      facts: [
        ['In both cases', 'The annual percentage yield (APY) starts at 5% and finishes at 15%. These are rates for a full year.'],
        ['What the buyer pays', '20 USDC at the start in either case.'],
      ],
      action: 'Move the rise to 15% from day 80 to day 10. Maturity stays on day 90.',
    },
    prediction: {
      revision: 3,
      question: 'The buyer pays ' + paid + ' either way, and the rate ends at ' + percent(original.secondApy) + ' either way. In one case it rises on day ' + early.switchDay + ', in the other on day ' + original.switchDay + '. In which case does the buyer collect more interest by day ' + original.days + '?',
      // One case, the other, then neither: listed as written.
      listed: true,
      choices: [
        ['early', 'The rise on day ' + early.switchDay + '.'],
        ['late', 'The rise on day ' + original.switchDay + '.'],
        ['same', 'Neither. The total is the same.'],
      ],
      correct: 'early',
      notes: {
        late: '“The rise on day ' + original.switchDay + '” would be true if the days before the rise paid the higher rate. They pay ' + percent(original.firstApy) + '.',
        same: '“The same” would be true if only the final rate counted. Interest is earned day by day, at each day’s rate.',
      },
    },
    finding: 'The rise on day ' + early.switchDay + ': ' + earlyInterest + ' after fees, against ' + lateInterest + ' with the rise on day ' + original.switchDay + '. The first earns ' + percent(original.secondApy) + ' for ' + (original.days - early.switchDay) + ' days, the second for ' + (original.days - original.switchDay) + '. The buyer paid ' + paid + ' either way, so one case ends ahead of the price and the other short of it.',
    // Stays visible under the figure once the outcome shows.
    takeaway: 'Getting the ' + paid + ' back only covers the purchase. The same ' + paid + ' in the deposit would have earned interest as well.',
    scene: { title: 'Move the rate rise', outcome: 1, stages: [
      timingStage('Rise on day 80', 'Only the last 10 days earn the higher rate. By maturity the buyer still hasn’t recovered the 20 USDC they paid.', original),
      timingStage('Rise on day 10', 'The deposit now earns the higher rate for 80 days. The buyer paid the same price on day one.', early),
    ], explore: {
      ...riseDays, step: 1, values: [original.switchDay, early.switchDay], stage: riseStage,
      label: 'Day the rate rises to 15%', format: day => 'Day ' + day,
      valueText: day => 'Day ' + day + ', ' + cash(splitDeposit({ ...original, switchDay: day }).netInterest) + ' of interest after fees',
      scope: day => day === original.switchDay ? 'Showing the first case: a rise on day ' + day + '.'
        : day === early.switchDay ? 'Showing the question’s case: a rise on day ' + day + '.'
        : 'Exploring a rise on day ' + day + '. The question compares day ' + original.switchDay + ' with day ' + early.switchDay + '.',
    } },
    applicationLabel: 'The same two rates, the other way round',
    applicationContext: 'Go back to the rise on day ' + original.switchDay + ': ' + original.switchDay + ' days at ' + percent(original.firstApy) + ', then ' + (original.days - original.switchDay) + ' days at ' + percent(original.secondApy) + ', and ' + lateInterest + ' collected. Now swap the order: ' + percent(original.secondApy) + ' for the first ' + (original.days - original.switchDay) + ' days, then ' + percent(original.firstApy) + ' for the other ' + original.switchDay + '.',
    application: {
      revision: 3,
      question: 'What does the buyer collect by day ' + original.days + '?',
      // Less, the same, more: listed in that order.
      listed: true,
      choices: [
        ['less', 'Less than ' + lateInterest + '.'],
        ['same', 'The same ' + lateInterest + '.'],
        ['more', 'More than ' + lateInterest + '.'],
      ],
      correct: 'same',
      feedback: {
        same: 'Each rate applies for the same number of days, so the deposit grows by the same amount in either order. What counts is how long each rate lasts, not when it comes. That holds for a buyer who keeps the YT to day ' + original.days + ' and leaves the interest in. One who sold on day ' + saleDay + ' would have had ten days at ' + percent(original.secondApy) + ' in one case and none in the other.',
        less: 'The deposit spends ' + (original.days - original.switchDay) + ' days at ' + percent(original.secondApy) + ' and ' + original.switchDay + ' at ' + percent(original.firstApy) + ' in both cases, so it grows by the same amount: ' + lateInterest + ' after fees. Ending on the lower rate does not undo what the first ten days earned.',
        more: 'The deposit spends ' + (original.days - original.switchDay) + ' days at ' + percent(original.secondApy) + ' and ' + original.switchDay + ' at ' + percent(original.firstApy) + ' in both cases, so it grows by the same amount: ' + lateInterest + ' after fees. The early rise in the figure paid more because it lasted longer, not because it came first.',
      },
    },
    hint: 'Count the days at each rate in both cases.',
    accomplishment: 'You saw that a YT held to maturity is paid for how long each rate lasts, not for when the rate moves.',
    deeper: [
      'The 5% and 15% are annual rates. The lab compounds each rate only for the days it actually applies and deducts a 5% fee from the interest paid to YT.',
      'A quoted rate gives you a starting point. To judge a purchase held to maturity, compare the actual after-fee interest with the price paid. To judge the alternative, track what the same budget would have earned in the unsplit asset.',
    ],
    sources: [fees, glossary], experimentHref: experiment(early, { place: 'path' }), experimentLabel: 'See the rise on day ' + early.switchDay + ' in the lab',
    // Shown after a checked answer: the question's own case, with one question for the lab's slider.
    answerEvidence: {
      title: 'See it in the lab',
      note: 'Opens the swapped order: ' + percent(falling.firstApy) + ' for the first ' + dayCount(falling.switchDay) + ', then ' + percent(falling.secondApy) + ' for the other ' + (falling.days - falling.switchDay) + '.',
      explore: { text: 'Try the falling rate in the lab ↗', href: experiment(falling, { place: 'path', ask: 'falling' }) },
    },
  },
  {
    id: 'exit', short: 'Selling before maturity', title: 'I want to sell early. What is my yield worth?',
    intro: 'Each PT in this example repays 1 USDC on day 90. A buyer who pays less today earns a higher annual return if they hold until then. That return is the market’s implied APY.',
    setup: {
      facts: [
        ['At purchase', 'YT costs what it did before: 20 USDC for the interest on 1,000 USDC until day 90. You spend 1,000 USDC, so you hold the interest on 50,000 USDC. Another trader spends the same amount on PT.'],
        ['On day 45', 'You can redeem one PT and its matching YT together for 1 USDC worth of the deposit. That’s why the pair costs 1 USDC in this example.'],
      ],
      action: 'The first quote is at 5% implied APY. The second quote on the same day is at 15%, so a buyer offers less for PT.',
    },
    prediction: {
      revision: 2,
      question: 'The second quote offers less for PT. What does it offer for the matching YT?',
      choices: [
        ['higher', 'More than the first quote.'],
        ['lower', 'Less, as it does for PT.'],
        ['unchanged', 'The same, until the deposit earns more interest.'],
      ],
      correct: 'higher',
      notes: {
        lower: '“Less” would be true if the pair could cost less than the 1 USDC it redeems for.',
        unchanged: '“The same” would be true if a YT’s price followed interest already earned. It follows what buyers will pay for the interest still to come.',
      },
    },
    finding: 'More: ' + sold + ' at ' + percent(highExit.exitApy) + ', against ' + cash(lowQuote.ytSale) + ' at 5%. One PT and its YT together still redeem for 1 USDC, so a lower price for PT leaves a higher one for YT. In this example the ' + earnedBefore + ' of interest you earned before the sale stays yours at either quote.',
    // Stays visible under the figure once the outcome shows.
    takeaway: 'You paid ' + cash(original.budget) + '. At the ' + percent(highExit.exitApy) + ' offer you sell for ' + fmt(highQuote.ytSale, 2) + ', so the two swaps alone show a loss. Add the ' + earnedBefore + ' of interest you earned while you held the YT and you finish ' + cash(highQuote.ytTotal - original.budget) + ' ahead. At the 5% offer you would finish ' + cash(original.budget - lowQuote.ytTotal) + ' behind.',
    scene: { title: 'Compare two offers on day 45', outcome: 1, stages: [
      saleStage('5% implied APY', lowQuote, 'This is the first offer on day 45. Both sale prices are shown before trading costs.'),
      saleStage('15% implied APY', highQuote, 'A buyer who expects more interest over the remaining 45 days may pay you more for YT. The new offer leaves your earlier interest unchanged.'),
    ], explore: {
      ...offerApys, values: [5, highExit.exitApy], stage: offerStage,
      label: 'Implied APY of the day-' + saleDay + ' offer', format: percent,
      valueText: apy => percent(apy) + ' implied APY, ' + cash(splitAtExit(original, { exitDay: saleDay, exitApy: apy }).ytSale) + ' offered for your YT',
      scope: apy => apy === 5 ? 'Showing the first offer at 5%.' : apy === highExit.exitApy ? 'Showing the second offer at ' + percent(apy) + '.'
        : 'Exploring an offer at ' + percent(apy) + '. The question compares 5% with ' + percent(highExit.exitApy) + '.',
    } },
    applicationLabel: 'After the sale',
    applicationContext: 'You sell your YT at the ' + percent(highExit.exitApy) + ' quote. The buyer holds it to day ' + original.days + ', and the deposit earns less interest than they expected.',
    application: {
      revision: 3,
      question: 'Whose payout is smaller as a result?',
      choices: [
        ['buyer', 'The buyer’s.'],
        ['seller', 'Yours. The sale price is cut to match.'],
        ['pt', 'The PT holder’s.'],
      ],
      correct: 'buyer',
      feedback: {
        buyer: 'The buyer paid ' + sold + ' for whatever interest the remaining ' + daysLeft + ' days bring. The ' + percent(highExit.exitApy) + ' is a yearly return worked out from that day’s price for PT. It is not a rate the deposit owes anyone. In this example your ' + sold + ' and the ' + fmt(highQuote.ytInterest, 2) + ' you had already earned stay yours, and each PT still repays 1 USDC on day ' + original.days + '.',
        seller: 'The sale is final. In this example you keep the ' + sold + ' and the ' + earnedBefore + ' of interest you earned before it. The buyer took on the remaining ' + daysLeft + ' days, whatever they bring.',
        pt: 'Each PT repays 1 USDC on day ' + original.days + ' whatever the deposit earns. The interest of the remaining ' + daysLeft + ' days belongs to the YT, and the YT now belongs to the buyer.',
      },
    },
    hint: 'Ask who owns the YT during those ' + daysLeft + ' days, and what the YT pays.',
    accomplishment: 'You saw what an early sale hands over: the interest still to come, at a price the market sets, and the risk that comes with it.',
    deeper: [
      'Before maturity, redemption takes equal numbers of PT and YT from the same market. After maturity, PT alone redeems the principal. Interest earned while holding YT can be claimed separately.',
      'These are hypothetical offers before trading costs. A real sale also depends on available liquidity, the trading fee and price impact. Real YT can include rewards or points. This example follows interest alone.',
    ],
    sources: [glossary, accounting], experimentHref: experiment(original, { exit: highExit }),
    experimentLabel: 'Explore the ' + highExit.exitApy + '% offer',
    experimentNote: 'The lab compares day-' + saleDay + ' prices at ' + highExit.exitApy +
      '% with what PT and YT would sell for at the original ' + fmt(highQuote.entryImpliedApy) + '% implied APY.',
  },
];
