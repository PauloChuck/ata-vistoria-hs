(() => {
  'use strict';
  const report = window.FastTrackV06Report;
  const opinion = 'Mediante exposto e documentado pelas mídias locais, o evento encontra amparo técnico pela cobertura de Vendaval/Granizo contratada na apólice vigente.';
  const oldOpinions = new Set([
    'Análise de cobertura pendente de conclusão pelo regulador.',
    'Diante do exposto, o sinistro está amparado pela cobertura de Vendaval/Granizo da apólice.',
    'Diante do exposto, o sinistro está amparado pela cobertura de Vendaval/Granizo da apólice vigente'
  ]);
  const normalizeOpinion = value => !String(value ?? '').trim() || oldOpinions.has(value) ? opinion : value;

  const inspection = window.FastTrackInspection;
  report.inspectionText = (date,mode) => inspection.template(report.longDate(date),mode);

  // Match the realization of the inspection, never another occurrence of the same date.
  const dateToken = '(?:\\d{1,2}\\s+de\\s+[A-Za-zÀ-ÿ]+\\s+de\\s+\\d{4}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{4}|\\d{4}-\\d{2}-\\d{2}|\\[data da vistoria\\])';
  const inspectionDatePattern = new RegExp('(\\bvistoria(?:\\s+(?:presencial|remota))?(?:\\s+(?:(?:foi\\s+)?(?:realizada|efetuada|concluída)|ocorreu))?(?:\\s+(?:no dia|em|de|do dia)\\s+|:\\s*))(' + dateToken + ')', 'gi');
  const precedingDatePattern = new RegExp('((?:\\bEm|\\bNo dia)\\s+)(' + dateToken + ')(,?\\s+(?:realizamos|efetuamos|foi realizada|foi efetuada)\\s+(?:a |uma )?vistoria\\b)', 'gi');
  function hasInspectionDate(text) {
    return [inspectionDatePattern,precedingDatePattern].some(pattern=>new RegExp(pattern.source,'i').test(text));
  }
  function inspectionText(fields) {
    if (fields.inspectionNarrativeMode === 'default' || !Object.prototype.hasOwnProperty.call(fields,'inspectionNarrative')) return report.inspectionText(fields.inspectionDate,fields.inspectionMode);
    const replacement = report.longDate(fields.inspectionDate) || '[data da vistoria]';
    const format = date => fields.inspectionMode ? replacement : /^\d{1,2}[/-]/.test(date) && report.isValidIsoDate(fields.inspectionDate)
      ? report.formatDate(fields.inspectionDate).replaceAll('/',date.includes('-') ? '-' : '/')
      : /^\d{4}-/.test(date) && report.isValidIsoDate(fields.inspectionDate) ? fields.inspectionDate : replacement;
    let matched=false;
    return String(fields.inspectionNarrative ?? '').replace(inspectionDatePattern,(match,prefix,date,offset,source) => {
      // An appointment/notice is not the inspection itself.
      const sentence = source.slice(0,offset).split(/[.!?\n]/).pop();
      if (matched || /(?:agend|program|previs|aviso|vistoria anterior|outra vistoria)/i.test(sentence)) return match;
      matched=true;
      return prefix + format(date);
    }).replace(precedingDatePattern,(match,prefix,date,suffix,offset,source)=>{
      if (matched || /(?:agend|program|previs|aviso)/i.test(source.slice(0,offset).split(/[.!?\n]/).pop())) return match;
      matched=true;
      return prefix+format(date)+suffix;
    });
  }
  function syncInspection(fields) {
    const updated = inspectionText(fields);
    if (updated !== fields.inspectionNarrative || fields.inspectionNarrativeMode === 'default') {
      fields.inspectionNarrative = updated;
      fields.inspectionNarrativeDate = fields.inspectionDate || '';
    }
  }
  report.effectiveInspectionText = state => {
    const f = state?.fields || {};
    // The editor synchronizes on explicit changes. Never rewrite a manual account on export.
    return f.inspectionMode && f.inspectionNarrativeMode === 'custom' ? String(f.inspectionNarrative ?? '') : inspectionText(f);
  };
  const NO_OTHER_INSURANCE='O cooperado declara não possuir outros seguros contratados para os bens sinistrados.';
  function syncOtherInsurance(fields) {
    fields.otherInsuranceStatementMode ||= fields.otherInsuranceStatement?'custom':'default';
    if(fields.otherInsuranceStatementMode==='default')fields.otherInsuranceStatement=fields.otherInsurance==='nao'?NO_OTHER_INSURANCE:'';
  }
  function otherInsuranceText(fields) {
    const manual=fields.otherInsuranceStatementMode==='custom';
    if(manual)return [String(fields.otherInsuranceStatement ?? ''),fields.otherInsurance==='sim' && fields.otherInsuranceDetails?'Detalhamento dos outros seguros: '+fields.otherInsuranceDetails:''].filter(Boolean).join('\n');
    return fields.otherInsurance==='nao'?NO_OTHER_INSURANCE:fields.otherInsurance==='sim'?'O cooperado declarou a existência de outro(s) seguro(s): '+(fields.otherInsuranceDetails || ''):'Declaração sobre outros seguros não informada.';
  }

  // Shared figure geometry; each renderer flows complete pairs into its remaining
  // page space. A normal pair uses 70 mm, so three fit on a full institutional
  // page and a fourth never does. Captions stay at 10 pt and images at least 32 mm.
  function photoRows(photos) {
    const context = document.createElement('canvas').getContext('2d');
    context.font = '10pt Arial';
    const width = 75 * 96 / 25.4;
    const wrap = value => String(value).split(/\r?\n/).flatMap(paragraph => {
      const lines = []; let line = '';
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        if (line && context.measureText(line + ' ' + word).width > width) { lines.push(line); line = ''; }
        if (line) line+=' ';
        for (const letter of word) {
          if (line && context.measureText(line+letter).width>width) { lines.push(line); line=''; }
          line+=letter;
        }
      }
      lines.push(line); return lines;
    });
    const entries = photos.filter(photo => photo.dataUrl).map((photo,index) => ({photo,index,lines:wrap(`Figura ${index + 1} — ${photo.caption || ''}`)}));
    const rows = [];
    for (let start=0; start<entries.length; start+=2) {
      const cells=entries.slice(start,start+2);
      const captionMm=Math.max(...cells.map(cell=>cell.lines.length))*15*25.4/72+2;
      const imageMm=Math.max(32,Math.min(60,70-captionMm-5));
      rows.push({cells,captionMm,imageMm});
    }
    return rows;
  }
  window.FastTrackReportRefinements = {opinion,normalizeOpinion,inspectionText,hasInspectionDate,syncInspection,photoRows,NO_OTHER_INSURANCE,syncOtherInsurance,otherInsuranceText};
})();
