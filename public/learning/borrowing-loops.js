import { loopHash } from '../lib/loop-links.js';

const borrowing = { title: 'Aave: borrowing and debt', url: 'https://aave.com/help/borrowing/borrow-tokens' };
const health = { title: 'Aave: health factor and liquidations', url: 'https://aave.com/help/borrowing/liquidations' };
const repayment = { title: 'Aave: repaying a loan', url: 'https://aave.com/help/borrowing/repay-tokens' };
const withdrawal = { title: 'Aave: withdrawing supplied tokens', url: 'https://aave.com/help/supplying/withdraw-tokens' };

// Each lesson asks one prediction before its figure and one question after it.
// What a lesson says before that second question leaves its answer to the reader.
export const LOOP_LESSONS = [
  {
    id: 'build', short: 'Build one loop', title: 'More ETH, with more debt beside it',
    adds: 'Borrow once, buy ETH, then supply it.',
    intro: 'Use a loan to buy more ETH, then supply that ETH to back the loan. Follow one round below. Assets minus debt means the value of what you own after subtracting what you owe.',
    question: 'You borrow 5,000 USDC, buy 2.5 ETH with it and supply that ETH. ETH’s price has not moved. What happens to your assets minus debt?',
    finding: 'It stays the same: $10,000. You now have 7.5 ETH supplied, worth $15,000, and you owe 5,000 USDC.',
    // A falling-to-rising scale, listed in that order. Lending lesson 2 asks this
    // of a plain loan; here the loan has been spent on ETH.
    predictions: [['less', 'It falls by $5,000.'], ['same', 'It stays the same.'], ['more', 'It rises by $5,000.']], listedPredictions: true,
    predictionNotes: {
      less: '“It falls by $5,000” would be true if you owed the USDC and had nothing for it. You own the 2.5 ETH it bought, worth $5,000 at this price.',
      more: '“It rises by $5,000” would be true if the 2.5 ETH had come without a debt.',
    },
    takeaway: 'The extra ETH is financed by debt. This is leverage: more price exposure from the same starting money.',
    accomplishment: 'You traced borrowed USDC into ETH and found the step where your price exposure grew.',
    explanation: 'You end with more ETH and a matching USDC debt. At this unchanged price, with no costs, what you own minus what you owe stays the same.',
    pitfall: 'The USDC was spent on ETH. Counting both would count the same money twice.',
    // Value has not changed, and a fall now costs more. The reader finds where
    // that starts: at the purchase, not when the ETH becomes collateral.
    applicationLabel: 'Partway through the loop',
    applicationContext: 'The loop has three steps: borrow the USDC, buy the ETH, supply the ETH. Suppose ETH’s price falls just after one of them.',
    applicationQuestion: 'After which step does that fall first cost you more than it would have with only your original 5 ETH?',
    applications: [['borrow', 'After borrowing the USDC.'], ['buy-eth', 'After buying the ETH.'], ['supply-eth', 'After supplying the ETH.']],
    applicationFeedback: 'Once you buy the 2.5 ETH you own 7.5 ETH, and all of it loses value in a fall, wherever it sits. Before buying you own 5 ETH and some USDC, and the USDC does not move with ETH’s price. Supplying changes which ETH backs the loan, not how much you own.',
    applicationFeedbackByChoice: {
      'buy-eth': 'Once you buy the 2.5 ETH you own 7.5 ETH, and all of it loses value in a fall, wherever it sits. Before buying you own 5 ETH and some USDC, and the USDC does not move with ETH’s price. Supplying changes which ETH backs the loan, not how much you own.',
      borrow: 'Right after borrowing you still own 5 ETH. The 5,000 USDC in your wallet and the 5,000 USDC you owe do not move with ETH’s price. The fall first costs more after you buy: then you own 7.5 ETH.',
      'supply-eth': 'The 2.5 ETH loses value in your wallet just as it does in the pool. Supplying changes which ETH backs the loan, not how much you own. The fall first costs more after you buy.',
    },
    hint: 'Watch the ETH in both places. When does the total you own go up? When does the amount backing the loan go up?',
    deeper: ['Each round borrows a chosen fraction of the value supplied in the preceding step, at the unchanged starting price. Later rounds use the ETH bought and supplied by the preceding round.', 'The ledger separates borrowing, swapping and supplying. Health factor can fall when debt is borrowed and improve when purchased ETH is supplied, while price exposure has still increased.'],
    sources: [borrowing, health],
  },
  {
    id: 'stress', short: 'Repeat and change conditions', title: 'The same starting money can carry more price exposure',
    adds: 'Repeat the loop, then lower ETH’s price.',
    intro: 'Compare a loop with holding the original ETH. Both start with the same money. The loop owns more ETH and owes USDC.',
    question: 'ETH falls by a quarter, to $1,500. Holding 5 ETH loses a quarter of its $10,000. How much of its $10,000 does the loop lose, with 9.375 ETH and 8,750 USDC of debt?',
    finding: 'About half: $4,687.50. Nearly twice the ETH takes nearly twice the loss, and the 8,750 USDC debt does not shrink. Holding loses $2,500.',
    predictions: [['quarter', 'About a quarter'], ['third', 'About a third'], ['half', 'About half']], listedPredictions: true,
    predictionNotes: {
      quarter: '“About a quarter” would be true if the loop held 5 ETH. It holds 9.375.',
      third: '“About a third” would be nearer for a loop that stops after one round: 7.5 ETH loses $3,750, or 37.5%.',
    },
    takeaway: 'More ETH exposure amplifies a price move. The USDC debt does not shrink when ETH falls.',
    accomplishment: 'You sized a loop’s larger swing and saw that debt changes whose money takes the loss, not how many dollars are lost.',
    explanation: 'Every ETH loses value in the price fall, including the ETH bought with loans. The USDC debt stays unchanged. Both choices started with the same original funds.',
    pitfall: 'Borrow interest can push the loan toward liquidation even if ETH’s price stays flat.',
    // The first question gives two people the same money and different ETH.
    // This one gives them the same ETH and different money.
    applicationLabel: 'The same ETH, without the debt',
    applicationContext: 'A friend owns 9.375 ETH outright, with no debt: $18,750 of their own money. Your loop holds the same 9.375 ETH on $10,000 of yours. ETH falls to $1,500.',
    applicationQuestion: 'Who loses more dollars?',
    applications: [['friend', 'The friend loses more.'], ['loop', 'Your loop loses more.'], ['same', 'They lose the same.']],
    applicationFeedback: 'Both hold 9.375 ETH, so both lose $4,687.50. The debt does not add to the loss. It decides whose money takes it: the loss comes out of your $10,000 instead of their $18,750. That is nearly half of your money and a quarter of theirs. And your loan can be liquidated if ETH keeps falling. Their ETH cannot.',
    applicationFeedbackByChoice: {
      same: 'Both hold 9.375 ETH, so both lose $4,687.50. The debt does not add to the loss. It decides whose money takes it: the loss comes out of your $10,000 instead of their $18,750. That is nearly half of your money and a quarter of theirs. And your loan can be liquidated if ETH keeps falling. Their ETH cannot.',
      loop: 'The debt does not grow when ETH falls: you still owe 8,750 USDC. Both hold 9.375 ETH, so both lose $4,687.50. What the debt changes is whose money takes the loss: it comes out of your $10,000, not their $18,750.',
      friend: 'Having more of your own money in does not make the fall bigger. Both hold 9.375 ETH, so both lose $4,687.50. For the friend that is a quarter of $18,750. For you it is nearly half of $10,000.',
    },
    hint: 'Count the ETH each of you holds. Then ask what a falling price does to a debt in USDC.',
    deeper: ['All rounds are built at one starting price before the selected interest period. The price example has zero interest. The separate Time example holds ETH at $2,000, with 0% supply APR and 10% borrow APR using continuous compounding for up to one year. These chosen rates illustrate the changed situation; they are not live rates.', 'The lab can compare fixed simple interest with continuous compounding at the same entered APRs. Neither reproduces changing protocol rates or Aave’s reserve-index accounting.', 'A final price cannot establish that a position survived earlier prices. Eligible endpoints retain pre-liquidation balances rather than inventing a liquidation path. Holding means keeping the original ETH without supplying or borrowing; it earns no supply interest.'],
    sources: [borrowing, health],
  },
  {
    id: 'unwind', short: 'Explore unwinding', title: 'Collateral is not all available to sell at once',
    adds: 'Close the loan using the ETH in the loop.',
    intro: 'Your ETH is in the pool and your wallet is empty. The loan has to be repaid in USDC.',
    question: 'Selling about 4.4 ETH would raise enough USDC to repay the whole debt. The loan lets less than that leave: this walkthrough withdraws 3.70 ETH first. After you sell it, what lets you withdraw more?',
    finding: 'Repaying. The sale brings 7,378 USDC, and paying it in cuts the debt to 1,357 USDC. Less debt needs less ETH behind it, so a second withdrawal can follow and clear the rest.',
    predictions: [['again', 'Nothing. You can withdraw again straight away.'], ['hold', 'Holding the USDC from the sale. It covers part of the debt.'], ['repaying', 'Repaying with that USDC. Less debt needs less ETH behind it.']],
    predictionNotes: {
      again: '“You can withdraw again straight away” would be true if the limit were per withdrawal. It comes from the debt: the ETH left must still back all of it.',
      hold: '“Holding the USDC” would be true if the pool counted what is in your wallet. It counts only what you repay.',
    },
    takeaway: 'Repaying debt frees collateral. Selling collateral also has a cost.',
    accomplishment: 'You followed a loop out step by step and saw why a lower price makes getting out slower.',
    explanation: 'Withdraw some ETH, sell it for USDC, then repay. Less debt lets you withdraw more ETH. After the debt is cleared, one final withdrawal brings the rest to your wallet.',
    pitfall: 'Going in and coming out both cost swaps. At an unchanged price you get back 4.97 of your 5 ETH: about $52 less.',
    // Less can leave just when more has to be sold. The lab runs this case, so
    // its link follows the answer and opens on the unwind itself.
    applicationLabel: 'The same loop at a lower price',
    applicationContext: 'ETH is at $1,500 instead of $2,000 when you start to get out. You still owe 8,735 USDC, and the loan is still above its liquidation boundary.',
    applicationQuestion: 'At $2,000 the first withdrawal was 3.70 ETH. What is it at $1,500?',
    applications: [['smaller', 'Smaller. More ETH has to stay to back the same debt.'], ['same', 'The same 3.70 ETH. The ETH and the debt have not changed.'], ['larger', 'Larger. It takes more ETH to raise the same USDC.']], listedApplications: true,
    applicationFeedback: 'It is 1.97 ETH. At a lower price more ETH has to stay behind to back the same 8,735 USDC, just when each ETH you sell repays less. Getting out takes three passes instead of two, and you finish with 3.51 ETH instead of 4.97. At about $1,167 the loan is at its liquidation boundary and nothing can be withdrawn.',
    applicationFeedbackByChoice: {
      smaller: 'It is 1.97 ETH. At a lower price more ETH has to stay behind to back the same 8,735 USDC, just when each ETH you sell repays less. Getting out takes three passes instead of two, and you finish with 3.51 ETH instead of 4.97. At about $1,167 the loan is at its liquidation boundary and nothing can be withdrawn.',
      same: 'The rule counts dollars, not ETH. At $1,500 the same ETH is worth less, so more of it has to stay to back the same 8,735 USDC. The first withdrawal is 1.97 ETH, and at about $1,167 nothing can be withdrawn.',
      larger: 'You do need to sell more ETH to raise the same USDC. But less can leave: more ETH has to stay to back the same debt. The first withdrawal is 1.97 ETH, and getting out takes three passes instead of two. At about $1,167 nothing can be withdrawn.',
    },
    hint: 'The debt is the same number of USDC. Ask how much ETH it takes to back it at each price.',
    answerEvidence: ({ application }) => ({
      title: 'See it in the lab',
      note: 'Opens the same loop at $1,500, on its unwind walkthrough. To try another price, change it under “Change conditions”, further up that page.',
      explore: { href: 'lending.html?from=lesson&show=unwind' + loopHash(application.input), text: 'Step through the unwind at $1,500 in the lab ↗' },
    }),
    deeper: ['The preview withdraws at most 95% of the value available above health factor 1. It keeps the intermediate health factor above 1, sells at the selected price less the assumed swap loss, then repays. This 95% is a numerical teaching convention, not an Aave withdrawal parameter or a safety recommendation.', 'Some tools use a flash loan to repay first, release collateral, sell it and repay the flash loan in one transaction. The whole transaction must succeed or revert. This preview separates the actions so you can follow the balances; it does not simulate atomic execution.', 'It uses no flash loan or outside funds. It caps the illustration at 64 steps and never silently writes off unpaid debt. Gas, oracle changes, caps, liquidity limits, collateral-specific restrictions and competing liquidations are excluded.'],
    sources: [withdrawal, repayment, health, { title: 'Aave: atomic repayment with collateral', url: 'https://www.aave.com/docs/aave-v3/smart-contracts/swap-features' }],
  },
];
