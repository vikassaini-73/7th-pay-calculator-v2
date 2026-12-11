import { DA_6TH_SLABS, DA_7TH_SLABS } from "../data/daRates.js";
import { CCA_RULES, HRA_RULES, NPA_RULES } from "../data/allowanceRules.js";
import { roundPct } from "./math.js";

export function getDASlab(isoDate, paySystem) {
  const slabs = paySystem === 7 ? DA_7TH_SLABS : DA_6TH_SLABS;
  let active = slabs[0];
  for (const s of slabs) {
    if (s.from <= isoDate) active = s;
    else break;
  }
  return active;
}

export function calculateNPA7th(basic7) {
  const rawNpa = roundPct(basic7, NPA_RULES.rate7thPct);
  const maxAllowed = Math.max(0, NPA_RULES.ceilingBasicPlusNpa - basic7);
  return Math.min(rawNpa, maxAllowed);
}

export function getHRARate7th(cityClass, da7Pct) {
  const cfg = HRA_RULES.ratesByClass[cityClass] || HRA_RULES.ratesByClass.None;
  if (da7Pct > 50) return cfg.daAbove50;
  if (da7Pct > 25) return cfg.daAbove25;
  return cfg.base;
}

export function calculateHRA7th(basic7, cityClass, da7Pct, isoFirstOfMonth) {
  if (isoFirstOfMonth < HRA_RULES.effectiveFrom) return 0;
  const pct = getHRARate7th(cityClass, da7Pct);
  return roundPct(basic7, pct);
}

export function calculateCCA7th(payForCCA, ccaCity, isoFirstOfMonth) {
  if (isoFirstOfMonth < CCA_RULES.effectiveFrom) return 0;
  const cfg = CCA_RULES.cities[ccaCity] || CCA_RULES.cities.None;
  return payForCCA <= CCA_RULES.thresholdBasic ? cfg.uptoThreshold : cfg.aboveThreshold;
}
