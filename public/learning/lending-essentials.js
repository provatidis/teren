import { formatTokenQuantity } from '../lib/format.js';
import { loanHash, lessonLabPath } from '../lib/lending-links.js';

const supplySource = { title: 'Aave: supplying tokens', url: 'https://aave.com/help/supplying/supply-tokens' };
const receiptSource = { title: 'Aave v3: supplied balances and receipt tokens', url: 'https://aave.com/docs/aave-v3/smart-contracts/tokenization' };
const collateralSource = { title: 'Aave: collateral and borrowing limits', url: 'https://aave.com/help/supplying/toggle-collateral-status' };
const loanSource = { title: 'Aave: borrowing, interest and liquidations', url: 'https://aave.com/faq' };
const healthSource = { title: 'Aave: health factor and liquidations', url: 'https://aave.com/help/borrowing/liquidations' };
const repaySource = { title: 'Aave: repaying debt', url: 'https://aave.com/help/borrowing/repay-tokens' };

export const LENDING_LESSONS = [
  {
    id: 'supply', lab: 'time', short: 'Supply and collateral', title: 'Supplying and borrowing are separate choices',
    intro: 'Follow ETH from your wallet into a lending pool. Then compare earning interest with enabling the supply to back a loan.',
    question: 'You supply 5 ETH and leave collateral off. After a year, how much ETH is supplied?',
    finding: 'More than 5 ETH: 5.1 ETH after a year at 2%. With collateral off it backs no loan, and nothing was borrowed.',
    // A less-or-more scale, listed in that order as in the liquidity lessons.
    predictions: [['less', 'Less than 5 ETH'], ['same', 'Exactly 5 ETH'], ['more', 'More than 5 ETH']], listedPredictions: true,
    predictionNotes: {
      less: '“Less than 5 ETH” would be true if the pool charged suppliers. It pays them.',
      same: '“Exactly 5 ETH” would be true if supplied ETH earned nothing until it backed a loan. It earns from the first day.',
    },
    takeaway: 'Borrowers pay interest to use ETH from the pool. As a supplier, you receive part of that interest.',
    accomplishment: 'You separated earning interest, enabling collateral and taking a loan.',
    explanation: 'Interest adds to the supplied ETH. Enabling collateral can make borrowing possible, but it does not take out a loan.',
    pitfall: 'Even without debt, the token’s price can fall, the protocol can have problems, or funds may be unavailable when you want to withdraw.',
    // One question after the figure. It takes the lesson's idea, that collateral
    // and a loan are separate choices, to a case the figure does not show.
    applicationLabel: 'Collateral on, no loan',
    applicationContext: 'After the year you have 5.1 ETH supplied. You turn collateral on and borrow nothing. ETH’s price then falls by half.',
    applicationQuestion: 'What happens to your supplied ETH?',
    applications: [['keep', 'You keep all 5.1 ETH, worth half as much. No debt, so no liquidation.'], ['sold', 'Part of it is sold. Collateral is liquidated when its price falls.'], ['protected', 'You keep all 5.1 ETH at its old value. The pool carries the price risk.']],
    applicationFeedback: 'Collateral only backs a loan you choose to take. With no debt there is no health factor and nothing to liquidate, so all 5.1 ETH stays yours. Its dollar value still follows ETH’s price: $5,100 after the fall.',
    applicationFeedbackByChoice: {
      keep: 'Collateral only backs a loan you choose to take. With no debt there is no health factor and nothing to liquidate, so all 5.1 ETH stays yours. Its dollar value still follows ETH’s price: $5,100 after the fall.',
      sold: 'A liquidation repays a debt with collateral. You have borrowed nothing, so there is no debt to repay and nothing can be taken. You keep all 5.1 ETH.',
      protected: 'Supplying does not fix ETH’s price. You keep all 5.1 ETH, and its dollar value halves with the price: $5,100, down from $10,200.',
    },
    hint: 'Ask what a liquidation is for. Then ask whether anything is owed here.',
    // The question's own case: the lab shows the ETH kept, its halved value and no loan to liquidate.
    answerEvidence: ({ application }) => ({
      title: 'See it in the lab',
      note: 'Opens the ' + formatTokenQuantity(application.result.end.collateralTokens, 2) + ' ETH with collateral on, nothing borrowed and ETH at $' + formatTokenQuantity(application.input.future, 0) + '.',
      explore: { href: lessonLabPath('price', 'supply') + loanHash(application.input), text: 'See the halved price in the lab ↗' },
    }),
    deeper: [
      'The supplied ETH shown here is a claim on the lending pool, separate from spendable ETH in the wallet. Aave v3 uses receipt tokens to track that claim and its accrued interest. An asset must be eligible and enabled to contribute to borrowing capacity.',
      'Collateral starts off here to make the two choices visible. Aave v3 normally enables an eligible asset as collateral on first supply, subject to the account and market rules. Check the setting shown by the protocol you use.',
      'The 2% rate here is a teaching assumption. This model uses simple interest over 365 days. Actual supply rates vary, and live accounting uses reserve indexes.',
      'This example has no debt. With an existing loan, disabling collateral or withdrawing a supply may be blocked if the remaining collateral is insufficient.',
    ], sources: [supplySource, collateralSource, receiptSource, { title: 'Aave v3.6: automatic collateral behavior', url: 'https://github.com/aave-dao/aave-v3-origin/blob/main/docs/3.6/Aave-v3.6-features.md#automatic-collateral-behavior' }],
  },
  {
    id: 'borrow', lab: 'balances', short: 'Borrow without counting it as profit', title: 'Borrowed tokens come with a matching debt',
    intro: 'Borrow USDC against your supplied ETH and follow what you own and what you owe. Assets minus debt means the value of what you own after subtracting what you owe.',
    question: 'You borrow 5,000 USDC against your 5 ETH. Before any interest, what happens to your assets minus debt?',
    finding: 'It stays the same. You receive 5,000 USDC and owe 5,000 USDC, so assets minus debt stays at $10,000.',
    predictions: [['less', 'It falls by $5,000.'], ['same', 'It stays the same.'], ['more', 'It rises by $5,000.']], listedPredictions: true,
    predictionNotes: {
      less: '“It falls by $5,000” would be true if you owed the USDC without receiving it.',
      more: '“It rises by $5,000” would be true if the USDC came with no debt.',
    },
    takeaway: 'Borrowing adds cash and debt together. The borrowed cash is not profit.',
    accomplishment: 'You counted the debt beside the borrowed cash and distinguished borrowing limits from liquidation rules.',
    explanation: 'The 75% borrowing limit applies to new loans. The 80% liquidation threshold is a separate rule for existing debt. A price fall can take the debt past the borrowing limit without yet making the loan eligible for liquidation.',
    pitfall: 'Keeping the borrowed USDC in your wallet does not repay the loan. Interest can keep adding to what you owe.',
    // The reader decides where the loan stands before seeing the boundary. The
    // panel with the price room holds the answer, so it follows the feedback.
    applicationLabel: 'Borrowing the maximum',
    applicationContext: 'This time you borrow the most the market allows: 7,500 USDC against your 5 ETH. ETH then falls 10%. Your ETH is worth $9,000 and you owe $7,500.',
    answerEvidence: ({ application }) => ({
      title: 'How much room did the maximum leave?',
      rows: [
        ['You owe', formatTokenQuantity(application.input.borrow, 2) + ' USDC'],
        ['ETH value after the fall', '$' + formatTokenQuantity(application.result.end.collateralValue, 2)],
        ['Counted as backing (' + application.input.threshold + '%)', '$' + formatTokenQuantity(application.countedBacking, 2)],
        ['Fall that reaches the boundary', formatTokenQuantity(application.priceFallPercent, 2) + '%'],
      ],
      priceMargin: {
        startPrice: application.input.start,
        boundaryPrice: application.result.end.boundaryPrice,
        laterPrice: application.input.future, laterLabel: 'Price after the fall',
        label: 'ETH price and liquidation boundary',
      },
      note: 'No interest accrues here. USDC stays at $1, and the collateral rules stay unchanged.',
      explore: { href: lessonLabPath('loan', 'borrow') + loanHash(application.input), text: 'Try a lower loan amount in the lab ↗' },
    }),
    applicationQuestion: 'Where does the loan stand?',
    applications: [['liquidatable', 'It can be liquidated. Only part of the ETH’s value counts as backing.'], ['solvent', 'It is safe. The ETH is worth more than the debt.'], ['cushion', 'It is safe for now. Liquidation waits for a bigger fall than 10%.']],
    applicationFeedback: 'The loan can be liquidated while the ETH is still worth more than the debt. The liquidation rule counts only 80% of the ETH’s value: $7,200 of the $9,000, which is less than the $7,500 you owe. Borrowing the maximum left room for a fall of 6.25%, to $1,875.',
    applicationFeedbackByChoice: {
      liquidatable: 'The loan can be liquidated while the ETH is still worth more than the debt. The liquidation rule counts only 80% of the ETH’s value: $7,200 of the $9,000, which is less than the $7,500 you owe. Borrowing the maximum left room for a fall of 6.25%, to $1,875.',
      solvent: 'Being worth more than the debt is not the test. The liquidation rule counts only 80% of the ETH’s value: $7,200 of the $9,000. That is less than the $7,500 you owe, so the loan can be liquidated.',
      cushion: 'There is room between the borrowing limit and liquidation, but less than 10%. Borrowing the maximum left room for a fall of 6.25%, to $1,875. At $1,800 the loan can be liquidated.',
    },
    hint: 'The liquidation rule counts 80% of the ETH’s value. Compare that with what you owe.',
    deeper: [
      'The loan starts with a 50% debt-to-collateral ratio. The model uses 75% maximum starting LTV and an 80% liquidation threshold as illustrative settings, not current Aave market parameters.',
      'Health factor compares collateral value weighted by the liquidation threshold with debt value. Below 1, a position is eligible for liquidation. A value above 1 describes the current calculation; it does not guarantee future protection.',
      'The wallet cash is held unchanged in this model. Spending it, buying another asset or looping it would change the portfolio and needs a separate model.',
    ], sources: [collateralSource, loanSource],
  },
  {
    id: 'conditions', lab: 'health', short: 'Prices, interest and time', title: 'A loan can change even when prices stay the same',
    intro: 'Watch debt grow while ETH’s price stays still. Then change the price with time held fixed. Health factor compares the collateral value counted by the liquidation rule with the debt owed.',
    question: 'ETH stays at $2,000 for a year and your supplied ETH stays at 5 ETH. Interest adds 500 USDC to the 5,000 you owe. What happens to the health factor?',
    finding: 'It falls, from 1.60 to about 1.45. Debt grows from 5,000 to 5,500 USDC while the ETH backing it stays unchanged.',
    predictions: [['lower', 'It falls.'], ['same', 'It stays the same.'], ['higher', 'It rises.']], listedPredictions: true,
    predictionNotes: {
      same: '“It stays the same” would be true if the debt had not grown.',
      // Not "if the backing had grown faster": the question after the figure asks about that case.
      higher: '“It rises” would be true if the debt had shrunk. It grew by 500 USDC.',
    },
    takeaway: 'Watch both collateral and debt. Unchanged prices do not mean an unchanged loan.',
    accomplishment: 'You followed interest on both sides of a loan, including a case where debt grows but health factor improves.',
    explanation: 'Here, interest adds to debt while the counted backing stays unchanged. Health factor falls. A later price fall reduces the backing without reducing the debt. Below 1, liquidation is possible; the diagram shows balances before any liquidation.',
    pitfall: 'This example uses simple interest. Real debt can compound, and rates or collateral rules can change. A long period at a high rate makes the difference much larger.',
    applicationLabel: 'Interest on both sides',
    applicationContext: 'Start again with the original loan and fixed prices. Over a year, supplied ETH grows by 3% and USDC debt grows by 2%. The liquidation threshold stays the same.',
    applicationQuestion: 'What happens to the health factor?',
    applications: [['debt-exists', 'It falls.'], ['prices-fixed', 'It stays the same.'], ['backing-faster', 'It rises.']], listedApplications: true,
    applicationFeedback: 'With prices and the threshold fixed, collateral value grows by 3% while debt grows by 2%. Health factor rises. This compares percentage growth; it does not by itself tell you the dollar profit.',
    applicationFeedbackByChoice: {
      'backing-faster': 'Both balances grow, but collateral value grows faster in percentage terms. It therefore covers the debt better, so health factor rises.',
      'debt-exists': 'Debt grows, but it is only one side of the comparison. Here the collateral value grows faster in percentage terms, so health factor rises.',
      'prices-fixed': 'Fixed prices do not freeze the token balances. Interest adds ETH and debt at different rates; the faster-growing backing raises health factor here.',
    },
    hint: 'Compare the value backing the loan with the amount owed.',
    // The question's case at its start, so the reader moves the year and sees both sides grow.
    answerEvidence: ({ application }) => ({
      title: 'See it in the lab',
      note: 'Opens the same loan at the start, with ' + application.input.supplyAPR + '% on the supplied ETH and ' + application.input.borrowAPR + '% on the debt.',
      explore: { href: lessonLabPath('time', 'conditions') + loanHash(application.input), text: 'Run the year in the lab ↗' },
    }),
    deeper: [
      'This model holds USDC at $1 and treats the chosen ETH price as the valuation price for the loan. In Aave, configured oracles provide the prices used in collateral accounting.',
      'Supply interest adds ETH; borrow interest adds USDC debt. Different rates can give time a different effect on health factor. Their dollar effects also depend on ETH’s price; a higher borrow APR alone does not tell you the whole portfolio’s net interest result.',
      'Each result uses one selected price after the chosen time has passed. It does not show earlier prices. A loan that finishes above the liquidation boundary may have crossed it earlier.',
    ], sources: [healthSource, loanSource, supplySource],
  },
  {
    id: 'respond', lab: 'responses', short: 'Repay or add collateral', title: 'Two ways to change the loan',
    intro: 'Repayment reduces what you owe. Adding collateral increases what backs the debt. Use the same extra budget to compare their effects.',
    question: 'ETH has fallen to $1,500 and your health factor is 1.20. You have $1,000 to put in. Which raises the health factor more?',
    finding: 'Repaying. It takes the health factor from 1.20 to 1.50; adding $1,000 of ETH takes it to 1.36. Both improve it.',
    predictions: [['repay', 'Repaying $1,000 of the USDC debt'], ['add', 'Adding $1,000 of ETH collateral'], ['same', 'Neither. Both raise it the same.']],
    predictionNotes: {
      add: 'Only $800 of the new ETH counts as backing, and the whole debt stays.',
      same: 'A dollar off the debt moves it further than a dollar of new ETH.',
    },
    takeaway: 'Repayment reduces debt. Adding collateral leaves the debt in place. Both responses use money from outside this setup.',
    accomplishment: 'You distinguished less debt from more ETH exposure.',
    explanation: 'Repaying takes $1,000 off the debt. Adding collateral adds $1,000 of ETH, and the liquidation rule counts 80% of it. Both use outside money; a higher health factor does not make either action a profit.',
    pitfall: 'Adding collateral does not stop interest on the debt. If the loan is already eligible for liquidation, a liquidator may act before your response goes through. After a partial liquidation, a price recovery raises the value of the ETH you still hold. It does not return the ETH already taken.',
    // Both choices are already made at $1,500. The second fall is the lesson's
    // own: the lab works out a response at whatever price is set, so its link
    // asks what the lab can show, the ETH each choice leaves exposed. The link
    // names the idea the question asks for, so it follows the answer.
    applicationLabel: 'After the choice',
    applicationContext: 'You have already used the $1,000. Repaying leaves 5 ETH backing 4,000 USDC of debt. Adding ETH leaves 5.67 ETH backing 5,000 USDC. ETH now falls another 10%.',
    applicationQuestion: 'Which loan loses more dollar value from that fall?',
    applications: [['added-eth', 'The one with added ETH. More ETH is exposed to the fall.'], ['repaid', 'The repaid one. It has less backing.'], ['same-fall', 'Neither. The same fall costs both the same.']],
    applicationFeedback: 'The fall takes 10% of the ETH’s value in both. With 5.67 ETH that is $850. With 5 ETH it is $750. Adding collateral raised the health factor by putting more of your money into ETH. Repaying raised it by owing less.',
    applicationFeedbackByChoice: {
      'added-eth': 'The fall takes 10% of the ETH’s value in both. With 5.67 ETH that is $850. With 5 ETH it is $750. Adding collateral raised the health factor by putting more of your money into ETH. Repaying raised it by owing less.',
      repaid: 'The repaid loan holds less ETH, so the same fall takes fewer dollars from it: $750 from 5 ETH, against $850 from 5.67 ETH.',
      'same-fall': 'The same 10% fall lands on different amounts of ETH. It takes $850 from 5.67 ETH and $750 from 5 ETH.',
    },
    hint: 'Count the ETH each choice leaves you holding.',
    answerEvidence: ({ input }) => ({
      title: 'See it in the lab',
      note: 'The lab works out each choice at the price you set. It shows the ETH added and the debt left; it does not run this second fall.',
      explore: { href: lessonLabPath('responses', 'respond') + loanHash(input), text: 'At $1,500, compare how much ETH each choice leaves exposed ↗' },
    }),
    deeper: [
      'The response budget is additional money outside the original setup. The repayment option keeps any unused budget if it exceeds the debt. The collateral option converts the whole budget to ETH at the selected price.',
      'The comparison excludes gas, swap costs, market liquidity and execution ordering. Actual repayment, collateral supply and withdrawal depend on the protocol’s current rules and available liquidity.',
      'In a liquidation, someone repays debt and receives collateral plus a bonus. The repayment reduces what is owed; the extra collateral taken as the bonus reduces net assets. Experiment shows a separate, hypothetical single-event illustration.',
      'Repayment lowers the debt balance on which future interest accrues; it does not change the rate here. Adding ETH leaves that debt in place and increases exposure to ETH’s price. A higher health factor is not a prediction of returns.',
      'This model tests one collateral asset and one debt. Borrowing loops have their own chapter and model; E-mode and historical loan records are outside this comparison.',
    ], sources: [repaySource, healthSource, collateralSource],
  },
];
