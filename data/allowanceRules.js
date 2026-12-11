// Official Allowance Rules (F-RULES-7087, 7088, 7094, 7336)

export const HRA_RULES = {
  effectiveFrom: "2017-10-01", // F.6(4)FD(Rules)/2017 & Feb 2018 Memo F-RULES-7336
  yCities: ["Jaipur (M. Corpn.)", "Jodhpur (UA)", "Bikaner (M. Corpn.)", "Kota (M. Corpn.)", "Ajmer (UA)"],
  // Decoupled city class -> rate by DA% threshold (F.6(4)FD(Rules)/2017 p. 1)
  ratesByClass: {
    None: { base: 0, daAbove25: 0, daAbove50: 0 },
    Z: { base: 8, daAbove25: 9, daAbove50: 10 },
    Y: { base: 16, daAbove25: 18, daAbove50: 20 }
  },
  // 6th Pay HRA rates (w.e.f. 01.09.2008, PARTIALLY_VERIFIED)
  sixthPayByClass: {
    None: 0,
    Z: 10,
    Y: 20
  }
};

export const CCA_RULES = {
  effectiveFrom: "2017-10-01", // F.6(5)FD(Rules)/2017 p. 1
  thresholdBasic: 23100,
  cities: {
    None: { uptoThreshold: 0, aboveThreshold: 0 },
    Jaipur: { uptoThreshold: 620, aboveThreshold: 1000 },
    Ajmer: { uptoThreshold: 320, aboveThreshold: 620 },
    Bikaner: { uptoThreshold: 320, aboveThreshold: 620 },
    Jodhpur: { uptoThreshold: 320, aboveThreshold: 620 },
    Kota: { uptoThreshold: 320, aboveThreshold: 620 }
  }
};

export const NPA_RULES = {
  effectiveFrom: "2017-10-01", // F.6(8)FD/Rules/2017 pp. 1-2
  rate7thPct: 20,
  rate6thPct: 25, // F-RULES-7084 p. 7 Illustration
  ceilingBasicPlusNpa: 218600,
  countsAsPayFor: ["DA", "CCA"] // Clause 5, p. 2: NOT HRA
};
