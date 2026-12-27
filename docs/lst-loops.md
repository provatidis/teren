# Correlated-asset loops

[Models overview](models.md#correlated-asset-loops) · [Using this lab](guide.md#correlated-asset-loops) · [Current review](review.md)

`lst-loop-v2` is a hypothetical wstETH-collateral/WETH-debt model. It adds exact target construction and a choice of exit asset to the original round-based model. It has no chain reads, current rates or protocol presets. Its purpose is to test exposure, carry, relative prices and exit assumptions. The ETH/USDC loop remains a separate model.

## Construction and units

Let `q` be the original wstETH, `R` the assumed starting stETH per wstETH and `f` the build swap-loss fraction. During construction, one stETH is valued at one WETH. The original wstETH is already supplied. Construction occurs before time passes; build gas is excluded.

### Exact target

New setups start with a target `E = 3`: completed collateral is three times the original wstETH quantity. This is a multiple of staked-token holdings, not net ETH price exposure or a profit multiplier. Collateral divided by net equity after costs is shown separately.

Let `hB` be the build flash-fee fraction and `m` maximum LTV. The model assumes one atomic flash-assisted purchase and supply, followed by a collateralized loan that settles the temporary principal and fee:

```
completed collateral Q = q × E
temporary WETH loan B = (Q − q) × R / (1 − f)
build swap losses     = B × f
build flash fee       = B × hB
original debt D       = B × (1 + hB)
initial net value     = qR − B × f − B × hB
target limit          = (1 + hB) / ((1 + hB) − m × (1 − f))
```

An excessive target is rejected rather than rounded to a valid one. The displayed limit rounds down to three decimals; the input supports fractional targets from 1 to 50. At 1× there is no purchase, loan or flash fee. The limit is an accounting constraint, not evidence of available liquidity, borrowing capacity or executable transactions. The editable 0.05% build flash fee is an assumption, not a current protocol quote.

The ledger keeps the temporary debt visible through purchase and supply. The later collateralized borrowing adds equal cash and long-term debt; settlement removes the temporary principal and fee. Costs reduce net value once each.

### Borrowing rounds

The original construction remains available. Let `r` be the per-round borrowing fraction and `n` the number of rounds (0–8).

For each round, borrow `latest supplied wstETH × R × r` WETH, spend it to buy `(borrowed WETH × (1 − f)) / R` wstETH, then supply those tokens. The purchase loss combines an assumed fee and price impact; it is not inferred from liquidity. Build gas is excluded.

With `a = r(1 − f)`:

```
completed collateral Q = q × sum(a^i, i = 0..n)
original debt D       = q × R × r × sum(a^i, i = 0..n−1)
build swap losses     = D × f
initial net value     = Q × R − D = q × R − D × f
```

Zero rounds has zero debt. At a borrow step, total debt equals `r` times the collateral's current construction value, before the next purchase. Validation requires `r ≤ maximum LTV < liquidation threshold`. A wallet holds either the borrowed WETH or the purchased wstETH, never both after the purchase. Supplying moves the purchased asset from the wallet into collateral.

## Accrual and comparison

Staking yield `s` and additional collateral lending yield `l` are APYs, expressed here as fractions. Time is `t = days / 365`:

```
later conversion rate Rt = R × (1 + s)^t
later collateral Qt      = Q × (1 + l)^t
```

Staking growth changes the conversion rate rather than rebasing the wstETH balance. The default additional lending yield is zero. If a collateral product earns a separate yield, it must not include the staking return already counted in `Rt`. This model attributes their cross term to lending growth:

```
staking growth in WETH = Q × (Rt − R)
lending growth in WETH = (Qt − Q) × Rt
```

Borrow APR is a fraction `b1` before the optional change day and `b2` after it. Let `d1` and `d2` be the actual days spent in each segment, with `d1 + d2 = days`:

```
later WETH debt Dt = D × exp((b1 × d1 + b2 × d2) / 365)
```

No rate change means all days use `b1`. A change at day zero uses `b2` throughout; a change after the selected endpoint has no effect yet. Continuous compounding is a mathematical assumption, not an exact reproduction of reserve indexes or utilization-driven rates. A constant APR `b` has equivalent APY `exp(b) − 1` under this convention.

The market discount `d` is applied at the selected endpoint, relative to `Rt` valued in WETH. The model does not reconstruct a discount path:

```
market sale price M = Rt × (1 − d)
net WETH value     = Qt × M − Dt
unlooped holding   = q × M
```

Holding keeps the exact original wstETH in a wallet. It receives the same staking growth but no collateral lending yield. It is not an unstaked-ETH benchmark. Dollar display multiplies WETH values by a common ETH/USD price; this does not change ETH-denominated health or relative results.

The value bridge reconciles exactly:

```
net = qR − build swap losses − build flash fee + staking growth + lending growth
      − (Dt − D) − Qt × Rt × d
```

The build flash fee is zero in round mode.

When `D > 0`, `days > 0` and `Qt × M − holding > 0`, the constant-equivalent borrow APR that matches holding is `ln((Qt × M − holding) / D) / t`. It is compared with the time-weighted borrow APR. A negative result requires a borrowing subsidy under these assumptions.

The market discount that matches holding, at the borrow rate as set, is `1 − Dt / ((Qt − q) × Rt)`: at that discount the wstETH beyond the starting amount is worth just the debt. It needs a loan but no time. Below zero, the loop ends behind holding even with no discount, and the lab shows “None”. With no additional lending yield, collateral and debt both grow in proportion to what was borrowed, so exposure moves neither figure. It still enlarges the gain or loss and lowers the health factor, and the line under the table says so. This value comparison excludes exit costs, which [move every break-even](#break-evens-after-exit-costs), and does not establish liquidation safety. With no loan there is no break-even: the lab says that the two are the same, or that the additional lending yield puts the supplied wstETH ahead.

**Days held** is the first whole day, from 0 to the lab’s limit of 1,825, on which the loop is level with holding or ahead at the rates and discount as set. The lab evaluates the comparison on each day, because a borrow rate that changes can put the loop behind again; the line under the table then gives the first and last day ahead. “None” means no such day within five years, or that the assumed rates reach the liquidation boundary before it. Starting level, with no costs at all, does not count as catching up. In rare setups with additional lending yield the loop is ahead, behind and ahead again: the first day is shown and the line names none.

The line under the days slider gives that day together with the one [after exit costs](#break-evens-after-exit-costs), for the exit selected in Exit. Between the two, Hold & stress shows the loop ahead of holding while leaving then ends behind it: at day 100 of the opening example, 0.0135 WETH ahead before exit costs and 0.0288 WETH behind after selling everything. The line names no day after exit costs when no exit can be compared, and is not shown without a loan or while two targets are compared.

## Oracle, boundary and liquidation

The oracle price is either `M` (follows the endpoint market discount) or `Rt` (tracks conversion value). These are deliberately simplified alternatives, not descriptions of specific live feeds. Actual market feeds, exchange-rate oracles, caps and update delays require their own adapters. A conversion-rate oracle can leave health unchanged while the market exit loses value.

From 1.42.0, new setups and resets select conversion-rate valuation. Existing drafts, named experiments and complete shared links preserve their explicit oracle choice. The two choices stand under the market-discount slider, each with the price it gives one wstETH at the chosen time and discount. [BGD's explanation of Aave's wstETH oracle](https://governance.aave.com/t/exchange-rate-for-steth-eth-hardcoded/22693) supports this illustrative starting point; the model does not implement CAPO or establish current market parameters. A falling conversion rate can reduce health even when a market discount alone does not.

Health factor is `Qt × oracle price × threshold / Dt`. Zero debt has no loan boundary. Exactly 1 is labelled the boundary; below it is eligible. A numerical tolerance of `1e−12` recognizes floating-point boundary cases.

Before applying the endpoint discount, the rate-only path has at most two exponential segments. Each segment's log-health slope is `(ln(1+s) + ln(1+l) − borrow APR) / 365`. An analytic crossing check preserves the first boundary even when a subsequent rate reduction restores endpoint health. If it crossed, later balances are explicitly a thought experiment without liquidation. This is not a claim that the actual position survived.

The optional endpoint liquidation event is offered only below a health factor of 1, as in the single loan and the borrowing loop; until 1.72.30 it was also offered at exactly 1. It repays the requested fraction of debt, capped by collateral value at the oracle divided by `(1 + bonus)`. Seized wstETH is repayment times `(1 + bonus)` divided by oracle price, capped by available collateral. Remaining debt is retained, including when collateral is exhausted. Oracle-valued bonus and market value removed are labelled separately; they need not be equal. It does not model a complete liquidation sequence, incentives, close-factor rules or an actual earlier event.

## Exit accounting

Both exit destinations repay the original WETH debt with temporary borrowing, then release the collateral. They assume an atomic transaction, a usable withdrawal, enough flash-loan and swap liquidity, and the selected sale price. Both stop at a present or earlier rate-only boundary, when availability is unchecked, or when collateral sale proceeds cannot meet all obligations. A stopped preview moves no assets and retains the debt; it does not conclude that all real rescue routes are impossible.

With exit swap loss `x`, flash fee `h` and flat exit cost `g` in WETH, a **full WETH exit** sells all collateral:

```
sale proceeds = Qt × M × (1 − x)
flash fee     = Dt × h
remaining WETH = sale proceeds − Dt − flash fee − g
```

The ledger shows: flash borrowing adds wallet WETH and equal temporary debt; repayment clears the original loan; withdrawal releases wstETH; sale exchanges it for WETH; final settlement clears temporary principal, fee and flat cost. Gas must be funded up front, while the model deducts its assumed cost from proceeds. A failed transaction's gas expenditure is not simulated. When no debt exists, flash borrowing and repayment are skipped.

For an after-exit comparison, the original unlooped wstETH is sold with the same swap haircut and flat cost but no flash loan. If its costs exceed proceeds, the comparison is unavailable. The equality of cost assumptions is visible; it is not a claim that an atomic loop exit and a wallet sale use the same gas or market depth in practice.

The **keep-wstETH exit** sells only enough to meet the obligations:

```
amount needed in WETH = Dt + Dt × h + g
wstETH sold           = amount needed / (M × (1 − x))
wstETH retained       = Qt − wstETH sold
exit swap loss        = wstETH sold × M × x
remaining market value = wstETH retained × M
```

Final WETH cash and both debts are zero. Unsold wstETH remains in the wallet, retaining its staking exposure and market risk. Its displayed WETH value is a valuation, not proceeds from a second sale. The lower total swap loss follows from selling fewer tokens under the same proportional haircut; real trade-size-dependent execution is not simulated.

The retained-token benchmark is the original `q` wstETH held without an exit transaction. The comparison therefore shows retained tokens minus original tokens, rather than deducting hypothetical sale costs from a holder who has not sold. With no debt, flash borrowing and repayment are skipped; a positive flat exit cost still requires selling enough to fund it. With neither debt nor cost, all collateral is retained.

Each exit card states the difference from its own benchmark, in its own token. The two can disagree near break-even: someone who sells pays the flat cost with or without the loop, while someone who keeps the original tokens pays none.

### Break-evens after exit costs

Each exit has its own break-even borrow APR and market discount, at which it only matches its benchmark above. With `c = 0` for the full WETH exit, where both sellers pay the flat cost, and `c = g` for the keep-wstETH exit:

```
break-even discount   = 1 − (Dt × (1 + h) + c) / ((Qt − q) × (1 − x) × Rt)
break-even borrow APR = ln(((Qt − q) × (1 − x) × M − c) / ((1 + h) × D)) / t
```

With no exit costs these are the two break-evens in Hold & stress. **Days held** uses the same comparison, with the exit’s costs, on each day. The lab shows all three before and after costs for the selected exit. It leaves them out without a loan, when the exit is unavailable or stopped at the liquidation boundary, and when selling the original tokens would not cover its own costs. When the loop’s sale falls short of its debt they stay, and show how far past them the setup is. They do not establish that the loan survives until the exit.

## Shared-condition target comparison

The optional comparison in Hold & stress changes only `targetExposure`. The original wstETH, build costs, LTV limit, staking and lending yields, borrowing-rate phases, elapsed time, market discount, oracle and exit assumptions are shared. It reuses the existing v2 calculation for each target; no return formula changes. Equal targets produce equal outcomes, and a 1× reference retains its configured collateral lending yield and exit costs.

Each card shows the difference against holding before exit costs, endpoint health, oracle-price headroom and the selected after-exit benchmark. For a position above the liquidation boundary, additional oracle-price headroom at fixed balances is `100 × (1 − 1 / healthFactor)` percent. At or below the boundary it is zero; without debt there is no loan boundary. This is a fall in **oracle valuation**, not a market-discount allowance when the oracle follows the conversion rate. An earlier rate-only boundary is shown beside the figures; later balances assume no liquidation and no executable exit is displayed.

Reference targets from 1× to 50× can be retained even when the shared LTV limit makes them unavailable. They are never silently reduced. A malformed target prevents saving or sharing the edited pair and leaves the last valid draft and link intact. The main calculation remains available. Comparisons require an exact-target build; legacy rounds are never converted automatically.

## Saved scenarios and versions

`lst-loop-v1` links, drafts and named records keep their original rounds, oracle choice and full-sale calculation. Opening one in the current editor adds explicit round mode and WETH destination without changing its existing inputs. Saving that working variation creates a `lst-loop-v2` record; the original record remains unchanged. Both versions can be exported and compared, with differing construction or exit destinations identified. New drafts and links include the target, build flash fee and exit destination. An optional `{targetExposure}` comparison and `compareTarget` link parameter preserve a reference target through drafts, named records, exports and Home resumption. Records without this metadata keep their previous shape. The saved-library comparison shows each record’s main setup in a column, gives a retained reference’s results under **More figures**, and reopens the complete pair.

## Evidence and next validation

Tests cover geometric and exact-target construction, temporary-debt accounting, LTV limits, value conservation, APY/APR accrual, benchmark equivalence without borrowing, dollar-price cancellation, market/oracle separation, earlier-boundary recovery, collateral-capped liquidation, both exit destinations, blocked exits and legacy compatibility. Browser checks cover view navigation, saved variations, exports, malformed links, validation and mobile touch. These establish model consistency, not teaching effectiveness or executable protocol transactions.

Current protocol rates, lending caps, oracle bounds/delays, slashing events, withdrawal queues, changing liquidity and actual transaction ordering remain outside this release. Negative assumed staking APY is a smooth growth scenario, not a slashing-event simulation. Staking rewards already reflected in an observed conversion rate must not be counted a second time as future income.

Primary references: [Lido's wstETH contract](https://docs.lido.fi/contracts/wsteth/), [Aave e-mode categories](https://aave.com/help/borrowing/e-mode), [Aave flash loans](https://aave.com/docs/aave-v3/guides/flash-loans), [Aave rate strategy](https://aave.com/docs/aave-v3/smart-contracts/interest-rate-strategy), [Morpho Blue market parameters](https://docs.morpho.org/learn/concepts/blue/), and [Morpho collateral yield](https://docs.morpho.org/get-started/resources/apps/market/#borrow-and-repay). These explain mechanisms; none supplies this experiment's default values.
