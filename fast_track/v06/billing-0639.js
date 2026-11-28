/* Billing is separate from claim settlement. Rates come from a private workbook. */
(() => {
  'use strict';
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  function validateProfile(profile) {
    if (!profile || profile.schema !== 1 || profile.mode !== 'fixed-by-assessed-loss' || !String(profile.id || '').trim()) throw Error('Modelo de faturamento incompatível. Utilize o modelo preparado para o Fast Track.');
    if (profile.insurer !== 'SOMPO' || !Array.isArray(profile.bands) || !profile.bands.length || profile.bands.length > 20) throw Error('Tabela de honorários inválida.');
    let previous = 0;
    for (const band of profile.bands) {
      if (!Number.isSafeInteger(band.upToCents) || band.upToCents <= previous || !Number.isSafeInteger(band.feeCents) || band.feeCents < 0) throw Error('Faixas de honorários inválidas.');
      previous = band.upToCents;
    }
    if (previous !== 20000000 || !/^\d{4}-\d{2}-\d{2}$/.test(profile.effectiveFrom || '')) throw Error('O modelo deve prever honorários fixos somente até R$ 200.000,00.');
    return profile;
  }
  function calculate(state, profile, settlement) {
    validateProfile(profile);
    const result = {fee: null, feeCents: null, status: 'pending', reason: '', profileId: profile.id};
    if (!/\bSOMPO\b/.test(normalize(state.fields?.insurer))) return {...result, reason: 'A tabela deste modelo é exclusiva da SOMPO.'};
    if (!state.fields?.noticeDate || state.fields.noticeDate < profile.effectiveFrom) return {...result, reason: 'A data do aviso não está contemplada pela tabela deste modelo.'};
    const value = settlement.totalAssessed;
    if (value == null || settlement.pending?.length || !Number.isFinite(value) || value <= 0) return {...result, reason: 'Honorários pendentes: confira os prejuízos apurados.'};
    const cents = Math.round(value * 100);
    const band = profile.bands.find(b => cents <= b.upToCents);
    if (!band) return {...result, reason: 'Prejuízo acima de R$ 200.000,00: honorários a definir separadamente.'};
    return {...result, status: 'fixed', fee: band.feeCents / 100, feeCents: band.feeCents, upToCents: band.upToCents};
  }
  function validateCase(state, settlement) {
    const f = state.fields || {};
    const missing = [['claimantName','cooperado'],['insured','segurado'],['insurer','seguradora'],['policyNumber','apólice']].filter(([k]) => !String(f[k] || '').trim()).map(([,label])=>label);
    if (!String(f.insurerClaim || f.hsClaim || '').trim()) missing.push('número do sinistro');
    if (missing.length) throw Error('Preencha: ' + missing.join(', ') + '.');
    if (!state.damages?.length || settlement.pending?.length || [settlement.totalClaimed,settlement.totalAssessed,settlement.deductible,settlement.net].some(v=>!Number.isFinite(v))) throw Error('Conclua os valores reclamados e apurados antes de gerar a planilha.');
  }
  function feeFormula(profile, eligible = true) {
    validateProfile(profile);
    if (!eligible) return '"A definir"';
    let formula = '"A definir"';
    for (const b of [...profile.bands].reverse()) formula = `IF('Produtor APU'!H26<=${b.upToCents/100},${b.feeCents/100},${formula})`;
    return `IF('Produtor APU'!H26>0,${formula},"A definir")`;
  }
  // Projection only: both the workbook and report image consume these final amounts.
  function indemnityData(state,settlement) {
    const f=state.fields || {};
    return {claim:String(f.insurerClaim || f.hsClaim || ''),claimant:String(f.claimantName || ''),assessed:settlement.totalAssessed,deductible:settlement.deductible,net:settlement.net};
  }
  const api = {validateProfile, calculate, validateCase, feeFormula, indemnityData};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.FastTrackBilling = api;
})();
