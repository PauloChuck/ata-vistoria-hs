/* Inspection wording is shared. Only the finding depends on the report model. */
(function(root) {
  'use strict';
  const method = {
    remota: 'mediante análise dos registros fotográficos e das informações disponibilizadas pelo cooperado',
    presencial: 'acompanhados do cooperado'
  };
  const valid = mode => mode === 'remota' || mode === 'presencial';
  const fromText = text => /\bvistoria\s+(remota|presencial)\b/i.exec(text || '')?.[1].toLowerCase();
  function savedMode(data) {
    const f = data.fields || {};
    if (valid(f.inspectionMode)) return f.inspectionMode;
    if (data.reportType === 'electrical' && valid(data.electrical?.inspectionMode)) return data.electrical.inspectionMode;
    // Old contingency forms had no selector, even though a hidden electrical default was stored.
    return fromText(f.inspectionNarrative) || 'presencial';
  }
  function template(date, mode = 'remota', electrical = false) {
    const selected = valid(mode) ? mode : 'remota';
    const finding = electrical
      ? 'foram identificados danos nos equipamentos elétricos relacionados a seguir.'
      : 'foram evidenciados danos característicos da ação de tempos severos, com passagem de ventos intensos.';
    return 'Em vistoria ' + selected + ' realizada no dia ' + (date || '[data da vistoria]') + ', ' + method[selected] + ', ' + finding;
  }

  // Only switch the standard method clause when it still belongs to the original lead-in.
  // A manual description of how the inspection was performed stays under the editor's control.
  function changeMode(text, mode) {
    const current = String(text ?? '');
    if (!valid(mode)) return current;
    const anchor = /\b(vistoria\s+)(remota\b|presencial\b|(?=(?:foi )?(?:realizada|efetuada|concluída)\b))/gi;
    for (const match of current.matchAll(anchor)) {
      const before = current.slice(0,match.index);
      if (/(agend|program|previs|aviso|anterior|outra)/i.test(before.split(/[.!?\n]/).pop())) continue;
      let rest = current.slice(match.index + match[0].length);
      if (/^\s+(anterior|agendada|prevista|programada)\b/i.test(rest)) continue;
      if (!match[2]) return before + match[1] + mode + ' ' + rest;
      const old = match[2].toLowerCase();
      if (old === mode) return current;
      const clause = new RegExp('^(\\s+realizada no dia [^,\\n]+, )' + method[old] + '(?=,|\\.|$)');
      rest = rest.replace(clause, (_,prefix) => prefix + method[mode]);
      return before + match[1] + mode + rest;
    }
    return current;
  }
  const api = {template,savedMode,changeMode,fromText};
  if (typeof module !== 'undefined') module.exports = api;
  else root.FastTrackInspection = api;
})(typeof window !== 'undefined' ? window : globalThis);
