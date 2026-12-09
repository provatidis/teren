# Next discussion

These are current discussion priorities, not commitments to build every item. See [the changelog](../CHANGELOG.md) for release history.

## Lesson questions

Between 1.62.0 and 1.72.5 the seven liquidity essentials moved to one layout: the figure first, one prediction under it, the outcome played in place, then one question that takes the idea to a case the figure does not show. Each question was then reread for three faults: asking about the drawing or the evidence where the lesson is about a mechanism, answering itself, and giving the answer away by its form. [Unit tests](../test/question-form.test.js) now read every one of those questions, in every variation, for the faults the rereads found.

In 1.72.7 the four lending lessons moved to the same format. They were reread for the same three faults, and their new text was agreed before it was built. Each lost its “why” question, which repeated the explanation printed above it. The unit tests now read the lending questions too, with two checks this reread added: no right answer far longer than the others, and no answer stated above its question.

In 1.72.9 the three borrowing-loop lessons followed. Two of their nine questions did real work as they stood. One of those was a “why” question, so in the first loop lesson it is the question that stays. The form checks read the loop questions too.

In 1.72.11 the optional wstETH lesson followed. Its “why” question repeated the loops chapter and became one sentence. Its second question had printed its own answer above the choices; it now asks what a discount can do at a lender that reads the market price.

In 1.72.13 the four yield lessons followed. Their four “why” questions went; in lesson 3 the result that the old question gave away became the question. Two points that had been questions stay as one visible line under the figure.

In 1.72.15 the three range-choice lessons followed. Each had held three situations behind a button; each now has one case. The first lesson’s title had never been answered, and it is now: a narrower range multiplies the fee and the gap to holding alike. In the third, the result that the old question gave away became the question.

In 1.72.16 the three recorded cases followed, the last lessons that asked two questions. One of their nine questions did real work. The second lesson asked what two samples of a price allow, which is a question about the record, so it has a new subject: what a claim holds just under the upper end of its range. In the third, the question is now a step where the record shows no new fees, and the claim passes holding on a price move alone.

Every lesson now asks one prediction and one question. A reread is a reading of the text. It does not show what a learner understands, which still needs the [observation plan](learning.md#observation-plan).

## Labs

Each liquidity essential now hands one question to a lab. Its link opens the lab beside the control that answers the question, and the lab shows the lesson’s question there. The swap sandbox shows the average price of a quote and what a position could withdraw beside what it put in. The full-range lab has a price slider beside the token amounts and a **Match holding** button. [The changelog](../CHANGELOG.md) records these changes from 1.69.0 to 1.72.5.

The sandbox, the full-range lab, the range lab, the width comparison with **Follow the fees**, the recorded replay, the three lending labs and the yield lab were walked as a reader arriving from a lesson. The yield topic’s Inspect page, the recorded sDAI month, was walked in order, stage by stage. Since 1.72.24 the return it states is measured to settlement, where its table is valued, its table is read in words, and its lab link opens the month as an example beside the slider with one question. Since 1.72.20 each yield lesson’s link says what it opens, lessons 2 and 3 land on the panel with the slider, lesson 3’s answer hands one question to that slider, and the course’s last button opens the reader’s own early-sale comparison. On a small phone the fourth yield lesson’s implied APY field is still below its landing screen. Since 1.72.19 every lending lesson link lands on the part of the lab its subject is on, and seven answer links bring one question, shown beside the control it names. One gap is left as it is: the fourth lending lesson asks about a further price fall after a response, and the loan lab works a response out at whatever price is set, so it cannot show that case. The lesson’s lab link says so. The lending lesson pages have no card that links a lesson to the rest of the site, as the liquidity lessons do; whether to add one is undecided. Since 1.72.18 **Fee tiers and APR** hands its question about competing liquidity to **Follow the fees**, **Compare with holding** hands a 10% fall to the range lab, and the recorded lessons open the replay at the check each is about.

Earlier lab work stands as released. The lab-risk release added the ETH/USDC loop liquidation event, visible price boundaries and clearer oracle assumptions. Release 1.43.0 added exact LST targets, the flash-assisted construction ledger and a comparison of full WETH exits with retaining unsold wstETH after repayment. Borrowing rounds and older scenarios remain available. The LTV ceiling is an accounting constraint, not proof that a transaction can execute.

Release 1.44.0 made single-loan interest explicit and consistent across balances, health, responses and liquidation, with a time visual and preserved legacy simple-interest setups. Release 1.45.0 added optional LP costs, an assumed **position** fee APR and duration, and a principal → fees → costs comparison with holding. It never multiplies a pool APR by concentration; trading activity and competing liquidity remain unestimated. Still open from that work: test whether these controls help users distinguish a required fee target from attainable earnings. An atomic ETH/USDC exit and fee-aware sandbox arbitrage are later candidates.

## Yield trading

The [yield lessons](https://teren.sh/yield-learn.html) and [Split the yield](https://teren.sh/yield.html) cover the original deposit, the claims on it, holding to maturity and an early sale. Ask people to change the sale-day implied APY and explain which part of the YT seller’s proceeds moved. At maturity, can they explain why recovering the purchase price and matching holding are separate targets? The [March 2024 sDAI case](https://teren.sh/yield-inspect.html) now provides a historical reference for what a YT buyer could purchase and earn. It opens in the lab as an example, where moving the rate change by a day turns the YT gain into a loss, and the last lesson links to it. Ask whether people follow that link and move the slider. PT-backed borrowing is a separate potential link to the lending labs.

## Learning depth

Every lesson keeps Predict → Observe → Check, with one prediction and one question (see [Lesson questions](#lesson-questions)). Applications include constructing an example where matching holding still leaves a dollar loss, saying what a sale cost does to a withdrawal, and saying what a fall in ETH does to a recorded claim that holds only USDC. Next, use the [observation plan](learning.md#observation-plan): ask learners to explain an unfamiliar variation and note which hints they need before extending the patterns. [Learning design](learning.md) describes the current questions and visual interactions.

The optional wstETH walkthrough covers debt repaid, collateral removed and the liquidation bonus. The first lending lesson stays focused on supply.

## Correlated-asset looping and LSTs

The first wstETH/WETH experiment shipped in 1.39.0: build the balances, separate staking and collateral lending growth from WETH borrow costs, stress sale/oracle prices, and inspect a hypothetical atomic exit. The optional [wstETH discount lesson](https://teren.sh/lending.html#lst-lesson=discount) shipped in 1.56.0 and opens directly from that lab.

Release 1.49.0 adds two exact exposure targets under shared conditions, with the main setup’s break-even borrow APR beside its rate controls. Next, observe which shared assumptions experienced users change and whether the paired results help them explain the trade-off. Test whether a person can distinguish a shared ETH-dollar move, a market discount and an oracle change, and whether they understand why a positive yield spread need not pay for the exit.

Candidates for a later release are an explicit utilization-to-rate experiment and a separately validated protocol adapter. Aave e-mode and Morpho Blue require their own market identity, oracle behavior, limits and liquidation rules. A captured rate is a point-in-time observation, not a future borrowing cost. Do not treat wrapping, redemption and a liquid market sale as equivalent exits.

## Other decisions to revisit

- Shareable recorded-case cards, with the period, benchmark, exclusions and link to reproducible evidence. Extend the current hypothetical sharing and record exports rather than adding a monitoring dashboard.
- Broader position discovery, chain coverage and lifetime accounting. Treat these as separately scoped work; a snapshot cannot establish acquisition cost or complete position PnL.
- A way to reset lesson progress. Progress is saved in this browser, and today it can only be cleared with the browser’s own site data. Not decided.
- Historical fee estimates for editable ranges. Require swap/path and changing-liquidity evidence; a single snapshot or hourly price series is insufficient. Keep this separate from the fixed-price fee allocation experiment.

## Before expanding

Use the [current review](review.md) to distinguish scope boundaries from evidence still needed for a stronger claim. Choose relevant tasks from the [observation plan](learning.md#observation-plan) when feedback sessions are available. Keep the next feature decision tied to a question people want to explore.

[Product decisions](../DECISIONS.md) · [Models](models.md)
