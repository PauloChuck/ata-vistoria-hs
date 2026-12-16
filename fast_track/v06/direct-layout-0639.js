(() => {
  'use strict';

  const REPORT = window.FastTrackV06Report;
  if (!REPORT || typeof REPORT.buildContents !== 'function') return;

  const {ASSETS, esc, attr, money, formatDate, longDate, effectiveOccurrenceText, calculate} = REPORT;

  const clean = (value) => String(value == null ? '' : value).trim();
  const quantityUnit = (item) => [clean(item?.quantity), clean(item?.unit)].filter(Boolean).join(' ');
  const ageText = (item) => {
    const age = clean(item?.age) ? [clean(item.age), clean(item.ageUnit)].filter(Boolean).join(' ') : '';
    return age ? `Idade: ${age}` : 'Idade: não informada';
  };
  const assessedMoney = item => window.FastTrackSettlement.itemMoney(item?.assessedTotal);

  function reportPage(content, pageNo, total, {first = false, draft = false} = {}) {
    return `<section class="report-page${first ? ' first' : ''}">
      <img class="report-logo" src="${ASSETS.logo}" alt="HS beyond solutions">
      <img class="report-watermark" src="${ASSETS.watermark}" alt="">
      <div class="report-content">${content}</div>
      <div class="report-footer">
        <img class="report-footer-mark" src="${ASSETS.footer}" alt="Símbolo Horizon Servitas">
        <div class="report-footer-address">Matriz - Rua XV de novembro 1336, salas 34 e 35 – Blumenau – SC – CEP 89010-903</div>
        <div class="report-footer-contact">www.horizonservitas.com +55 47 3326-1844</div>
        <div class="report-page-number">${pageNo} de ${total}</div>
      </div>
    </section>`;
  }

  function technicalStartBlocks(state,layout,minutes) {
    const f = state.fields || {};
    const map = state.map || {};
    const card = !minutes && layout.has('local') && window.FastTrackRiskCard?.data(state);
    const local = `
      <div class="doc-section">1. LOCAL DO SINISTRO</div>
      <p class="doc-text">${esc(state.electrical?.propertyDescription ?? window.FastTrackIssuance.propertyText)}</p>
      `;
    const mapBlock = map.dataUrl ? `
      <div class="map-report"><img src="${attr(map.dataUrl)}" style="object-fit:${map.fit || 'contain'};object-position:${Number(map.posX ?? 50)}% ${Number(map.posY ?? 50)}%"></div>
      <p class="doc-caption">Localização da propriedade sinistrada.</p>` : '';
    const occurrence = `
      <div class="doc-section">2. DESCRIÇÃO DA OCORRÊNCIA</div>
      <p class="doc-text">${esc(window.FastTrackElectrical.isElectrical(state)?f.occurrenceNarrative:effectiveOccurrenceText(state))}</p>`;
    const blocks=[];
    if(layout.has('local'))blocks.push(local,mapBlock,{card});
    if(layout.has('occurrence'))blocks.push(occurrence);
    if(layout.has('coverage'))blocks.push({policy:true,rows:window.FastTrackPolicies.reportRows(state)});
    return blocks;
  }

  function surveyRow(item) {
    return `<div class="survey-damage-row" role="listitem">
      <div class="survey-damage-quantity">${esc(quantityUnit(item) || '—')}</div>
      <div class="survey-damage-description">${esc(item?.description || '')}</div>
      <div class="survey-damage-age">${esc(ageText(item))}</div>
    </div>`;
  }

  function indemnityRow(item,state) {
    return `<div class="indemnity-clean-row" role="row">
      <div class="indemnity-clean-description" role="cell">
        <div>${esc(item?.description || '')}</div>
        <small>${esc(ageText(item))}</small>
      </div>
      <div class="indemnity-clean-quantity" role="cell">${esc(quantityUnit(item) || '—')}</div>
      <div class="indemnity-clean-money" role="cell">${window.FastTrackSettlement.itemMoney(item?.claimedTotal)}</div>
      <div class="indemnity-clean-money" role="cell">${assessedMoney(item)}</div>
    </div>`;
  }

  function chronologyBlock(fields) {
    const rows = [
      ['Data da ocorrência', formatDate(fields.lossDate)],
      ['Data do aviso', formatDate(fields.noticeDate)],
      ['Data do agendamento da vistoria', formatDate(fields.scheduleDate)],
      ['Data da realização da vistoria', formatDate(fields.inspectionDate)]
    ];
    return `<div class="chronology-clean" role="table" aria-label="Cronologia">
      ${rows.map(([label,date]) => `<div class="chronology-clean-row" role="row"><div role="cell">${esc(label)}</div><div role="cell">${esc(date)}</div></div>`).join('')}
    </div>`;
  }

  const indemnityHeader = `<div class="indemnity-clean-head" role="row">
        <div role="columnheader">Descrição</div>
        <div role="columnheader">Quantidade / unidade</div>
        <div role="columnheader">Valor reclamado</div>
        <div role="columnheader">Valor apurado</div>
      </div>`;

  function financialSummary(calc) {
    return `<div class="financial-summary-clean">
      <div class="financial-summary-row"><span>Total de Prejuízos Reclamados</span><strong>${window.FastTrackSettlement.money(calc.totalClaimed)}</strong></div>
      <div class="financial-summary-row"><span>Total de Prejuízos Apurados</span><strong>${window.FastTrackSettlement.money(calc.totalAssessed)}</strong></div>
      <div class="financial-summary-row"><span>Franquia contratual</span><strong>${window.FastTrackPolicies.money(calc.deductible)}</strong></div>
      <div class="financial-summary-row financial-summary-net"><span>Prejuízo Indenizável</span><strong>${window.FastTrackPolicies.money(calc.net)}</strong></div>
    </div>`;
  }

  function createFlowPaginator({pageClass = ''} = {}) {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden','true');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;visibility:hidden;pointer-events:none;z-index:-10000';
    host.innerHTML = `<section class="report-page ${pageClass}"><div class="report-content"></div></section>`;
    document.body.appendChild(host);
    const probe = host.querySelector('.report-content');
    const pages = [[]];
    const current = () => pages[pages.length - 1];
    const currentHTML = () => current().join('');
    const isEmpty = () => !currentHTML().trim();
    const fits = (extra = '') => {
      probe.innerHTML = currentHTML() + extra;
      return probe.scrollHeight <= probe.clientHeight + 1;
    };
    const newPage = () => {
      if (!isEmpty()) pages.push([]);
    };
    const push = (html) => {
      if (html) current().push(html);
    };
    const add = (html, {forceNew = false, keepWithNext = ''} = {}) => {
      if (!html) return;
      if (forceNew && !isEmpty()) newPage();
      if (keepWithNext && !fits(html + keepWithNext) && !isEmpty()) newPage();
      if (!fits(html) && !isEmpty()) newPage();
      push(html);
    };
    const addRecordList = ({prefix = '', continuationPrefix = '', rows = [], wrapClass = ''}) => {
      if (!rows.length) {
        add(prefix + '<p class="doc-text">Nenhum item cadastrado.</p>');
        return;
      }
      let offset = 0;
      let first = true;
      while (offset < rows.length) {
        const heading = first ? prefix : continuationPrefix;
        const block = (count) => `<div class="${wrapClass}">${rows.slice(offset, offset + count).join('')}</div>`;
        if (heading && !fits(heading + block(1)) && !isEmpty()) newPage();
        if (heading) push(heading);
        let best = 0;
        for (let count = 1; offset + count <= rows.length; count += 1) {
          if (fits(block(count))) best = count;
          else break;
        }
        if (!best) {
          if (!isEmpty()) {
            newPage();
            if (continuationPrefix) push(continuationPrefix);
          }
          for (let count = 1; offset + count <= rows.length; count += 1) {
            if (fits(block(count))) best = count;
            else break;
          }
        }
        if (!best) best = 1;
        push(block(best));
        offset += best;
        first = false;
        if (offset < rows.length) newPage();
      }
    };
    const addList = ({prefix = '', continuationPrefix = '', rows = []}) => {
      if (!rows.length) {
        add(prefix + '<p class="doc-text">Documentos não apresentados até o momento.</p>');
        return;
      }
      let offset = 0;
      let first = true;
      while (offset < rows.length) {
        const heading = first ? prefix : continuationPrefix;
        const list = (count) => `<ol class="document-list" start="${offset + 1}">${rows.slice(offset,offset + count).join('')}</ol>`;
        if (heading && !fits(heading + list(1)) && !isEmpty()) newPage();
        if (heading) push(heading);
        let best = 0;
        for (let count = 1; offset + count <= rows.length; count += 1) {
          if (fits(list(count))) best = count;
          else break;
        }
        if (!best) {
          if (!isEmpty()) {
            newPage();
            if (continuationPrefix) push(continuationPrefix);
          }
          for (let count = 1; offset + count <= rows.length; count += 1) {
            if (fits(list(count))) best = count;
            else break;
          }
        }
        if (!best) best = 1;
        push(list(best));
        offset += best;
        first = false;
        if (offset < rows.length) newPage();
      }
    };
    const addTextSection = (title, value, continuationTitle = '') => {
      const paragraphs = String(value || '').replace(/\r\n/g,'\n').split('\n');
      if (!paragraphs.length) {
        add(title + '<p class="doc-text"></p>');
        return;
      }
      let firstParagraph = true;
      for (const paragraphValue of paragraphs) {
        const words = paragraphValue.trim().split(/\s+/).filter(Boolean);
        if (!words.length) {
          const heading = firstParagraph ? title : '';
          add(`${heading}<p class="doc-text">&nbsp;</p>`);
          firstParagraph = false;
          continue;
        }
        let offset = 0;
        let firstChunk = true;
        while (offset < words.length) {
          const heading = firstParagraph && firstChunk ? title : (firstChunk ? continuationTitle : '');
          const paragraph = (count) => `<p class="doc-text">${esc(words.slice(offset,offset + count).join(' '))}</p>`;
          if (heading && !fits(heading + paragraph(Math.min(12,words.length - offset))) && !isEmpty()) newPage();
          if (heading) push(heading);
          let low = 1;
          let high = words.length - offset;
          let best = 0;
          while (low <= high) {
            const mid = Math.floor((low + high) / 2);
            if (fits(paragraph(mid))) { best = mid; low = mid + 1; }
            else high = mid - 1;
          }
          if (!best) {
            if (!isEmpty()) {
              newPage();
              firstChunk = false;
              continue;
            }
            best = Math.min(20,words.length - offset);
          }
          push(paragraph(best));
          offset += best;
          firstChunk = false;
          if (offset < words.length) newPage();
        }
        firstParagraph = false;
      }
    };
    // Keep the heading with the first lines. Preserve the regulator's paragraph breaks,
    // including blank lines, while allowing a long paragraph to use the remaining page.
    function addAssessmentSummary(value) {
      const text=String(value ?? '').replace(/\r\n?/g,'\n').trim();
      if (!text) return;
      let heading='<div class="doc-subsection assessment-heading">SÍNTESE DE APURAÇÃO</div>';
      const paragraph=line=>'<p class="doc-text assessment-paragraph">'+(line ? esc(line) : '&nbsp;')+'</p>';
      for (let line of text.split('\n')) {
        if (!line.trim()) { if (!isEmpty() && fits(paragraph(''))) push(paragraph('')); continue; }
        while (line) {
          if (fits(heading+paragraph(line))) {
            push(heading+paragraph(line));
            heading='';
            break;
          }
          // Binary search for the longest fitting prefix, then prefer a full word.
          const chars=Array.from(line);
          let low=1,high=chars.length-1,best=0;
          while (low<=high) {
            const mid=Math.floor((low+high)/2);
            if (fits(heading+paragraph(chars.slice(0,mid).join('')))) { best=mid;low=mid+1; }
            else high=mid-1;
          }
          if ((!best || (heading && best<Math.min(chars.length,90))) && !isEmpty()) {
            newPage();
            continue;
          }
          const fit=chars.slice(0,Math.max(1,best)).join('');
          const boundary=fit.search(/\s+\S*$/);
          const chunk=boundary>0 ? fit.slice(0,boundary) : fit;
          push(heading+paragraph(chunk));
          heading='';
          line=line.slice(chunk.length).trimStart();
          newPage();
        }
      }
    }
    const finish = () => pages.filter(page => page.join('').trim()).map(page => page.join(''));
    const destroy = () => host.remove();
    return {add,push,newPage,fits,isEmpty,addRecordList,addList,addTextSection,addAssessmentSummary,finish,destroy};
  }

  function photoRowContent(row) {
    const cells = row.cells.map(({photo,lines}) => `<div class="photo-cell-report">
      <div class="report-image-frame" style="height:${row.imageMm}mm"><img src="${attr(photo.dataUrl)}" alt=""></div>
      <p class="doc-caption">${esc(lines.join('\n'))}</p>
    </div>`).join('');
    return `<div class="photo-row-report">${cells}</div>`;
  }

  function isImageEvidence(item) {
    const mime = String(item?.mime || '').toLowerCase();
    const name = String(item?.name || '').toLowerCase();
    return mime.startsWith('image/') || /\.(jpe?g|png)$/i.test(name);
  }

  function evidenceImageRowContent(items) {
    const cells = items.map((entry) => `<div class="cause-evidence-cell-report">
      <div class="report-image-frame"><img src="${attr(entry.item.dataUrl)}" alt=""></div>
      <p class="doc-caption">Evidência ${entry.index + 1} — ${esc(entry.item.caption || entry.item.name || 'Imagem')}</p>
    </div>`).join('');
    return `<div class="cause-evidence-row-report${items.length === 1 ? ' single' : ''}">${cells}</div>`;
  }

  function evidenceFileRowContent(entry) {
    const item = entry.item;
    const label = item.caption ? ` — ${esc(item.caption)}` : '';
    return `<div class="cause-evidence-file-report"><strong>Evidência ${entry.index + 1}: ${esc(item.name || 'Arquivo')}</strong><span>${esc(item.mime || 'arquivo')}${label}</span></div>`;
  }

  function buildCover(state) {
    const originalCover={html:REPORT.coverContent(state),first:true};
    const aurora=window.FastTrackAuroraReport?.matches(state);
    const displayState=aurora?{...state,fields:window.FastTrackAuroraReport.coverFields(state)}:state;
    const cover={...originalCover,html:originalCover.html.replace(/<table class="claim-table">[\s\S]*?<\/table>/,window.FastTrackPresentation.claimHtml(displayState))};
    if(aurora)cover.html=cover.html.replace(/<table class="meta-table">[\s\S]*?<\/table>/,window.FastTrackAuroraReport.coverHTML(state));
    return cover;
  }

  function buildContents(state,{minutes=false}={}) {
    const layout=window.FastTrackIssuance.outline(state,minutes);
    const f = state.fields || {};
    const damages = Array.isArray(state.damages) ? state.damages : [];
    const photos = Array.isArray(state.photos) ? state.photos.filter(photo => photo.dataUrl) : [];
    const evidence = window.FastTrackIssuance.evidence(Array.isArray(state.causeEvidence)?state.causeEvidence:[]);
    const aurora=window.FastTrackAuroraReport?.matches(state);
    const cover=buildCover(state);
    if(minutes)cover.html=cover.html.replace('RELATÓRIO DE CONTINGÊNCIA','ATA DE VISTORIA');
    const paginator = createFlowPaginator();

    try {
      for (const block of technicalStartBlocks(state,layout,minutes)) {
        if (block.policy) {
          const profileClass=aurora?' aurora-coverage':'';
          const header=`<div class="coverage-report-row coverage-report-header${profileClass}" role="row"><div role="columnheader">Cobertura</div><div role="columnheader">Limite de Indenização</div><div role="columnheader">Franquia</div></div>`;
          const prefix=`<div class="doc-section">3. COBERTURA RECLAMADA</div>${header}`;
          const rows=block.rows.map(row=>`<div class="coverage-report-row${profileClass}" role="row">${row.map(value=>`<div role="cell">${esc(value)}</div>`).join('')}</div>`);
          if (rows.length) paginator.addRecordList({prefix,continuationPrefix:prefix,rows,wrapClass:'coverage-report-table'});
          else paginator.add(prefix);
          continue;
        }
        if (typeof block === 'string') { paginator.add(block); continue; }
        const {card} = block;
        if (!card) continue;
        const view = window.FastTrackRiskCard;
        const firstCard=card.cards[0];
        if (!firstCard) continue;
        for (const item of card.cards) {
          const entries=view.entries(item);
          let offset=0;
          while (offset<entries.length) {
            const chunk=count=>view.chunkHtml(item,entries.slice(offset,offset+count));
            if (!paginator.fits(chunk(1)) && !paginator.isEmpty()) paginator.newPage();
            let count=1;
            while (offset+count<entries.length && paginator.fits(chunk(count+1))) count++;
            paginator.add(chunk(count));
            offset+=count;
            if (offset<entries.length) paginator.newPage();
          }
        }
      }

      const investigation='<div class="doc-section">4. APURAÇÕES DA REGULAÇÃO</div>';
      if(layout.has('inspection')) {
        const damagePrefix = `${investigation}
          <div class="doc-subsection">4.1. LEVANTAMENTOS EM VISTORIA</div>
          <p class="doc-text">${esc(REPORT.effectiveInspectionText(state))}</p>
          <div class="doc-subsection"><u>RELAÇÃO DE DANOS:</u></div>`;
        const damageContinuation = `<div class="doc-section">4.1. LEVANTAMENTOS EM VISTORIA — CONTINUAÇÃO</div>
          <div class="doc-subsection"><u>RELAÇÃO DE DANOS:</u></div>`;
        paginator.addRecordList({
          prefix:damagePrefix,
          continuationPrefix:damageContinuation,
          rows:damages.map(surveyRow),
          wrapClass:'survey-damage-list'
        });

        if (!minutes && photos.length) {
          const rows=window.FastTrackReportRefinements.photoRows(photos);
          let offset=0;
          while (offset<rows.length) {
            const chunk=count=>`<div class="survey-photo-page">${offset===0 ? '<div class="doc-section">REGISTRO FOTOGRÁFICO</div>' : ''}${rows.slice(offset,offset+count).map(photoRowContent).join('')}</div>`;
            if (!paginator.fits(chunk(1)) && !paginator.isEmpty()) paginator.newPage();
            let count=1;
            while (count<3 && offset+count<rows.length && paginator.fits(chunk(count+1))) count++;
            paginator.add(chunk(count));
            offset+=count;
            if (offset<rows.length) paginator.newPage();
          }
        }

      } else if(layout.has('investigation'))paginator.add(investigation,{keepWithNext:'<div class="doc-subsection">Levantamentos documentais</div>'});
      if(layout.has('evidence')) {
        const documentaryRows=[];
        if (!evidence.length) {
          documentaryRows.push('<p class="doc-text">Nenhuma imagem ou arquivo anexado.</p>');
        } else {
          const indexedEvidence = evidence.map((item,index) => ({item,index}));
          let offset = 0;
          while (offset < indexedEvidence.length) {
            const entry = indexedEvidence[offset];
            let row;
            if (isImageEvidence(entry.item) && entry.item.dataUrl) {
              const group = [entry];
              const next = indexedEvidence[offset + 1];
              if (next && isImageEvidence(next.item) && next.item.dataUrl) group.push(next);
              row = evidenceImageRowContent(group);
              offset += group.length;
            } else {
              row = evidenceFileRowContent(entry);
              offset += 1;
            }
            documentaryRows.push(row);
          }
        }
        const documentaryHeading='<div class="doc-subsection">4.2 LEVANTAMENTOS DOCUMENTAIS</div>';
        const documentaryContinuation='<div class="doc-subsection">4.2 LEVANTAMENTOS DOCUMENTAIS — CONTINUAÇÃO</div>';
        if (clean(f.documentaryNarrative)) paginator.addTextSection(documentaryHeading,f.documentaryNarrative,documentaryContinuation);
        else paginator.add(documentaryHeading,{keepWithNext:documentaryRows[0]});
        for (const row of documentaryRows) {
          if (!paginator.fits(row) && !paginator.isEmpty()) {
            paginator.newPage();
            paginator.push(documentaryContinuation);
          }
          paginator.push(row);
        }

      }
      if(layout.has('opinion'))paginator.addTextSection('<div class="doc-section">5. PARECER DO REGULADOR</div>',f.regulatorOpinion || '','<div class="doc-section">5. PARECER DO REGULADOR — CONTINUAÇÃO</div>');

      if(layout.has('settlement')) {
        const calc=calculate(state);
        const indemnityPrefix = `<div class="doc-section">6. DEMONSTRATIVO DE INDENIZAÇÃO</div>
          <p class="doc-text">Conforme alinhado com a seguradora, fixamos os prejuízos juntamente com o cooperado durante a vistoria de acordo com preços médios de mercado e/ou orçamentos apresentados.</p>
          ${indemnityHeader}`;
        const indemnityContinuation = `<div class="doc-section">6. DEMONSTRATIVO DE INDENIZAÇÃO — CONTINUAÇÃO</div>
          ${indemnityHeader}`;
        const indemnityRows = damages.map(item=>indemnityRow(item,state));
        if (indemnityRows.length) {
          paginator.addRecordList({
            prefix:indemnityPrefix,
            continuationPrefix:indemnityContinuation,
            rows:indemnityRows.map((row) => row),
            wrapClass:'indemnity-clean-body'
          });
        } else {
          paginator.add(`<div class="doc-section">6. DEMONSTRATIVO DE INDENIZAÇÃO</div>
            <p class="doc-text">Conforme alinhado com a seguradora, fixamos os prejuízos juntamente com o cooperado durante a vistoria de acordo com preços médios de mercado e/ou orçamentos apresentados.</p>
            <p class="doc-text">Nenhum item cadastrado.</p>`);
        }

        for (const note of calc.pending || []) paginator.addTextSection('',`Pendência da apuração: ${note}`);
        const totals = financialSummary(calc);
        if (!paginator.fits(totals) && !paginator.isEmpty()) {
          paginator.newPage();
          paginator.push('<div class="doc-section">6. DEMONSTRATIVO DE INDENIZAÇÃO — CONTINUAÇÃO</div>');
        }
        paginator.add(totals);
        paginator.addAssessmentSummary(f.assessmentSummary);
      }

      const other = esc(window.FastTrackReportRefinements.otherInsuranceText(f));
      if(layout.has('other'))paginator.add(`<div class="doc-section">7. DECLARAÇÃO DE OUTROS SEGUROS</div><p class="doc-text">${other}</p>`);
      const chronology = `<div class="doc-section">8. CRONOLOGIA</div>${chronologyBlock(f)}`;
      if(layout.has('dates'))paginator.add(chronology,{keepWithNext:'<div class="chronology-clean-row"><div>Data</div><div>00/00/0000</div></div>'});

      if(layout.has('closing')) {
        paginator.add(`<div class="doc-section">9. INFORMAÇÕES COMPLEMENTARES</div><p class="doc-text">As orientações não representam o reconhecimento prévio de cobertura do sinistro ora reclamado ou de eventual valor a indenizar, os quais dependem da análise das Condições do Seguro contratado, e da devida análise e manifestação da Companhia Seguradora.</p>`);

        const signatureBlock = window.FastTrackPresentation.signatureHtml(state);
        paginator.add(signatureBlock);
      }

      return [cover, ...paginator.finish().filter(Boolean).map(html=>({html:layout.html(html)}))];
    } finally {
      paginator.destroy();
    }
  }

  function buildHTML(state, {draft = false,minutes=false} = {}) {
    const contents = buildContents(state,{minutes});
    return contents.map((page,index) => reportPage(page.html,index + 1,contents.length,{first:page.first,draft})).join('');
  }

  window.FastTrackLayoutTools={createFlowPaginator,reportPage,buildCover,photoRowContent,financialSummary,indemnityRow,indemnityHeader};
  REPORT.buildContents = buildContents;
  REPORT.buildHTML = buildHTML;
})();
