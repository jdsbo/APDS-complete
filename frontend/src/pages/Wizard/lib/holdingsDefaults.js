/*
 * holdingsDefaults — frontend mirror of src/services/holdingsDerivation.js.
 *
 * Given a wizard-derived riskTolerance, return the synthetic holdings array
 * the backend WOULD compute if the user committed without customizing.
 * Presenting this in the UI lets users edit the suggested allocation instead
 * of starting from a blank form.
 *
 * The template values below mirror DEPLOY_TEMPLATES in
 * src/config/constants.js. If v2.2+ extracts the derivation into a shared
 * build-time package, this mirror can be replaced.
 */

const DEPLOY_TEMPLATES = {
  conservative: {
    equityTarget: 0.30,
    bondTarget: 0.50,
    goldTarget: 0.10,
    cashTarget: 0.10,
    intlTarget: 0.00,
  },
  moderate: {
    equityTarget: 0.55,
    bondTarget: 0.30,
    goldTarget: 0.05,
    cashTarget: 0.05,
    intlTarget: 0.05,
  },
  aggressive: {
    equityTarget: 0.75,
    bondTarget: 0.10,
    goldTarget: 0.05,
    cashTarget: 0.00,
    intlTarget: 0.10,
  },
};

/**
 * Compute the default holdings the backend would derive for a given
 * riskTolerance. Mirrors src/services/holdingsDerivation.js logic exactly —
 * the intl target is folded into SPY to keep the simulation universe bounded.
 *
 * @param {{ riskTolerance?: 'conservative'|'moderate'|'aggressive' }} answersOrConfig
 * @returns {Array<{ticker: string, weight: number}>} Empty array when risk
 *   tolerance is unknown or the template sums to 0 (defensive fallback —
 *   UI then shows the empty state).
 */
export function holdingsFromDeployConfig(answersOrConfig) {
  if (!answersOrConfig || typeof answersOrConfig !== 'object') return [];
  const deployConfig = DEPLOY_TEMPLATES[answersOrConfig.riskTolerance];
  if (!deployConfig) return [];

  const {
    equityTarget = 0,
    bondTarget = 0,
    goldTarget = 0,
    cashTarget = 0,
    intlTarget = 0,
  } = deployConfig;

  const total = equityTarget + bondTarget + goldTarget + cashTarget + intlTarget;
  if (total === 0) return [];

  const rows = [];
  if (equityTarget > 0) rows.push({ ticker: 'SPY', weight: equityTarget / total });
  if (bondTarget > 0) rows.push({ ticker: 'TLT', weight: bondTarget / total });
  if (goldTarget > 0) rows.push({ ticker: 'GLD', weight: goldTarget / total });
  if (cashTarget > 0) rows.push({ ticker: 'CASH', weight: cashTarget / total });
  // VXUS (intl) is not in the default historical-cache set; fold intl into
  // SPY exactly as src/services/holdingsDerivation.js does. Immutably build
  // a collapsed array — never mutate `rows` in place.
  if (intlTarget > 0) rows.push({ ticker: 'SPY', weight: intlTarget / total });

  // Collapse duplicate tickers from the intl → SPY fold (immutable reduce).
  const collapsed = rows.reduce((acc, h) => {
    const existingIdx = acc.findIndex((c) => c.ticker === h.ticker);
    if (existingIdx >= 0) {
      return [
        ...acc.slice(0, existingIdx),
        { ...acc[existingIdx], weight: acc[existingIdx].weight + h.weight },
        ...acc.slice(existingIdx + 1),
      ];
    }
    return [...acc, { ...h }];
  }, []);

  return collapsed;
}
