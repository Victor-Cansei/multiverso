/**
 * O Multiverso — Motor Unificado de Catálogo (Hub + 8 Coleções)
 * Funciona via fetch() no GitHub Pages (http/https) e com fallback offline via data/bundle.js (file://).
 */
(function () {
  const COLLECTIONS = [
    { key: 'hqs',        file: 'hqs.html',        label: 'HQs',        desc: 'Quadrinhos, arcos clássicos e arquivos CBZ.' },
    { key: 'albuns',     file: 'albuns.html',     label: 'Álbuns',     desc: 'Discoteca pessoal com links externos para ouvir.' },
    { key: 'filmes',     file: 'filmes.html',     label: 'Filmes',     desc: 'Animações, clássicos e longas catalogados.' },
    { key: 'series',     file: 'series.html',     label: 'Séries',     desc: 'Temporadas, gêneros e status de acompanhamento.' },
    { key: 'livros',     file: 'livros.html',     label: 'Livros',     desc: 'Biblioteca pessoal com edições em PDF / EPUB.' },
    { key: 'tablaturas', file: 'tablaturas.html', label: 'Tablaturas', desc: 'Partituras, afinações e níveis de execução.' },
    { key: 'games',      file: 'games.html',      label: 'Games',      desc: 'Progresso, plataformas e horas registradas.' },
    { key: 'cursos',     file: 'cursos.html',     label: 'Cursos',     desc: 'Formações, carga horária e certificados.' }
  ];

  const SVG = {
    lock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    download: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
    external: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    folder: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>',
    image: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHttpUrl(url) {
    const raw = String(url ?? '').trim();
    if (!raw) return '';
    try {
      const parsed = new URL(raw);
      return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : '';
    } catch (_) {
      return '';
    }
  }

  function getAlbumStreaming(item) {
    const primaryUrl = safeHttpUrl(item.streaming_url) || safeHttpUrl(item.youtube_url);
    const youtubeUrl = safeHttpUrl(item.youtube_url);
    const detectedPlatform = (primaryUrl.includes('youtube.com') || primaryUrl.includes('youtu.be')) ? 'youtube' : 'spotify';
    const platform = String(item.streaming_plataforma || detectedPlatform).toLowerCase();
    const label = platform === 'youtube' ? 'YouTube' : 'Spotify';
    return {
      available: Boolean(primaryUrl),
      primaryUrl,
      youtubeUrl: youtubeUrl && youtubeUrl !== primaryUrl ? youtubeUrl : '',
      platform,
      label
    };
  }

  function isItemReady(item, pageKey) {
    if (pageKey === 'albuns') return getAlbumStreaming(item).available;
    return window.DriveHelper.parse(item.drive_url, item.drive_tipo).available;
  }

  function coverHTML(src, title, extraClass = '') {
    if (!src) {
      return `<div class="cover-placeholder ${extraClass}">${SVG.image}<span>${esc(title)}</span></div>`;
    }
    return `<img src="${esc(src)}" alt="${esc(title)}" class="media-cover" loading="lazy"
      onerror="this.outerHTML='<div class=&quot;cover-placeholder ${extraClass}&quot;>${SVG.image.replace(/"/g, '&quot;')}<span>Capa indisponível</span></div>'">`;
  }

  function starsHTML(n) {
    const val = Math.max(0, Math.min(5, parseInt(n, 10) || 0));
    if (!val) return '';
    return `<span class="stars" title="Nota ${val}/5">${'★'.repeat(val)}${'☆'.repeat(5 - val)}</span>`;
  }

  async function loadJson(key) {
    const bundle = window.MULTIVERSO_DATA || {};
    if (location.protocol !== 'file:') {
      try {
        const res = await fetch(`data/${key}.json`, { cache: 'no-store' });
        if (res.ok) return await res.json();
      } catch (_) {
        // cai no bundle local abaixo
      }
    }
    return bundle[key] ?? (key === 'config' ? {} : []);
  }

  function countDriveReady(items, pageKey) {
    return items.filter(it => isItemReady(it, pageKey)).length;
  }

  /* ========================================================================
     HUB CENTRAL (index.html)
     ======================================================================== */
  async function initHub() {
    const allData = {};
    const config = await loadJson('config');
    let totalItens = 0;
    let totalDrive = 0;

    await Promise.all(COLLECTIONS.map(async col => {
      const items = await loadJson(col.key);
      allData[col.key] = Array.isArray(items) ? items : [];
      totalItens += allData[col.key].length;

      const ready = countDriveReady(allData[col.key], col.key);
      totalDrive += ready;

      const countEl = document.querySelector(`[data-stat-count="${col.key}"]`);
      const driveEl = document.querySelector(`[data-stat-drive="${col.key}"]`);

      if (countEl) countEl.textContent = `${allData[col.key].length} ${allData[col.key].length === 1 ? 'item' : 'itens'}`;
      if (driveEl) {
        if (col.key === 'albuns') {
          driveEl.textContent = ready > 0 ? `${ready} com link` : 'Link pendente';
        } else {
          driveEl.textContent = ready > 0 ? `${ready} no Drive` : 'Drive pendente';
        }
        if (ready > 0) driveEl.classList.add('ready');
      }
    }));

    const elTotal = document.getElementById('statTotalItens');
    const elDrive = document.getElementById('statTotalDrive');
    const elCats = document.getElementById('statTotalCategorias');
    if (elTotal) elTotal.textContent = totalItens;
    if (elDrive) elDrive.textContent = totalDrive;
    if (elCats) elCats.textContent = COLLECTIONS.length;

    const aviso = document.getElementById('driveNoticeText');
    if (aviso && config.aviso_drive) aviso.textContent = config.aviso_drive;

    // Busca global no Hub
    const searchInput = document.getElementById('globalSearch');
    const resultsBox = document.getElementById('globalResults');
    if (searchInput && resultsBox) {
      const flat = [];
      COLLECTIONS.forEach(col => {
        allData[col.key].forEach(it => {
          const haystack = [
            it.titulo, it.edicao, it.roteiro, it.arte, it.artista, it.autor,
            it.compositor, it.diretor, it.plataforma, it.categoria, it.genero
          ].filter(Boolean).join(' ').toLowerCase();
          flat.push({
            col,
            item: it,
            title: it.edicao ? `${it.serie ? it.serie + ' ' : ''}${it.edicao} — ${it.titulo}` : it.titulo,
            sub: [it.artista, it.autor, it.compositor, it.plataforma, it.ano].filter(Boolean).join(' · '),
            haystack
          });
        });
      });

      searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim().toLowerCase();
        if (q.length < 2) {
          resultsBox.classList.remove('open');
          resultsBox.innerHTML = '';
          return;
        }
        const matches = flat.filter(entry => entry.haystack.includes(q)).slice(0, 12);
        if (!matches.length) {
          resultsBox.innerHTML = `<div class="global-result-item"><span class="global-result-meta">Nenhum item encontrado para "${esc(searchInput.value.trim())}".</span></div>`;
          resultsBox.classList.add('open');
          return;
        }
        resultsBox.innerHTML = matches.map(m => {
          const href = `${m.col.file}?busca=${encodeURIComponent(m.item.titulo || m.item.edicao || q)}`;
          return `
            <a class="global-result-item" href="${href}">
              <div>
                <div class="global-result-title">${esc(m.title)}</div>
                <div class="global-result-meta">${esc(m.sub || m.col.desc)}</div>
              </div>
              <span class="tag tag-soft">${esc(m.col.label)}</span>
            </a>`;
        }).join('');
        resultsBox.classList.add('open');
      });

      document.addEventListener('click', e => {
        if (!e.target.closest('.global-search-wrap')) {
          resultsBox.classList.remove('open');
        }
      });
    }
  }

  /* ========================================================================
     MODAL UNIFICADO DE DETALHES + GOOGLE DRIVE / STREAMING
     ======================================================================== */
  function ensureModal() {
    let overlay = document.getElementById('detailModal');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'detailModal';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
        <button class="modal-close" id="modalCloseBtn" aria-label="Fechar detalhes">${SVG.close}</button>
        <div class="modal-cover" id="modalCoverWrap"></div>
        <div class="modal-content">
          <h2 class="modal-title" id="modalTitle"></h2>
          <div class="modal-meta-row" id="modalMeta"></div>
          <p class="modal-desc" id="modalDesc"></p>
          <div class="modal-specs" id="modalSpecs"></div>
          <div class="drive-box" id="modalDrive"></div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeModal();
    });
    overlay.querySelector('#modalCloseBtn').addEventListener('click', closeModal);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal();
    });
    return overlay;
  }

  function closeModal() {
    const overlay = document.getElementById('detailModal');
    if (overlay) overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  function openModal(item, pageKey) {
    const overlay = ensureModal();
    const dialog = overlay.querySelector('.modal-dialog');
    const coverWrap = overlay.querySelector('#modalCoverWrap');
    const titleEl = overlay.querySelector('#modalTitle');
    const metaEl = overlay.querySelector('#modalMeta');
    const descEl = overlay.querySelector('#modalDesc');
    const specsEl = overlay.querySelector('#modalSpecs');
    const driveEl = overlay.querySelector('#modalDrive');

    const imgUrl = item.capa || item.poster || '';
    const hasVisual = !['tablaturas', 'cursos'].includes(pageKey);
    if (hasVisual) {
      dialog.classList.remove('no-cover');
      coverWrap.style.display = 'block';
      coverWrap.innerHTML = coverHTML(imgUrl, item.titulo);
    } else {
      dialog.classList.add('no-cover');
      coverWrap.style.display = 'none';
    }

    titleEl.textContent = pageKey === 'hqs' && item.edicao
      ? `${item.serie ? item.serie + ' ' : ''}${item.edicao} — ${item.titulo}`
      : item.titulo;

    // Meta badges
    const badges = [];
    if (item.ano) badges.push(`<span class="tag tag-soft">${esc(item.ano)}</span>`);
    if (item.categoria) badges.push(`<span class="tag tag-accent">${esc(item.categoria.toUpperCase())}</span>`);
    if (item.resolucao) badges.push(`<span class="tag tag-soft">${esc(item.resolucao)}</span>`);
    if (item.formato) badges.push(`<span class="tag tag-soft">${esc(item.formato)}</span>`);
    if (item.formato_arquivo) badges.push(`<span class="tag tag-soft">${esc(item.formato_arquivo)}</span>`);
    if (item.status) badges.push(`<span class="tag ${item.progresso === 100 || /finaliz|platin/i.test(item.status) ? 'tag-success' : 'tag-accent'}">${esc(item.status)}</span>`);
    if (item.dificuldade) badges.push(`<span class="tag tag-accent">${esc(item.dificuldade)}</span>`);
    if (item.nota) badges.push(starsHTML(item.nota));
    if (item.pendente) badges.push(`<span class="tag tag-warning">Metadados pendentes</span>`);
    metaEl.innerHTML = badges.join('');

    // Descrição
    const descText = item.sinopse || item.notas || '';
    if (descText) {
      descEl.style.display = 'block';
      descEl.textContent = descText;
    } else {
      descEl.style.display = 'none';
    }

    // Ficha técnica dinâmica
    const specs = [];
    const addSpec = (label, val) => { if (val !== undefined && val !== null && String(val).trim() !== '') specs.push({ label, val }); };
    if (pageKey === 'hqs') {
      addSpec('Série', item.serie);
      addSpec('Edição', item.edicao);
      addSpec('Roteiro', item.roteiro);
      addSpec('Arte', item.arte);
      addSpec('Publicação', item.publicacao);
      addSpec('Arquivo', item.formato_arquivo);
    } else if (pageKey === 'albuns') {
      addSpec('Artista', item.artista);
      addSpec('Ano', item.ano);
      addSpec('Gênero', item.genero);
      const stream = getAlbumStreaming(item);
      if (stream.available) addSpec('Plataforma', stream.label);
    } else if (pageKey === 'filmes') {
      addSpec('Direção', item.diretor);
      addSpec('Universo', item.categoria ? item.categoria.toUpperCase() : '');
      addSpec('Duração', item.duracao);
      addSpec('Qualidade', [item.resolucao, item.formato].filter(Boolean).join(' · '));
      if (item.arquivo_local) addSpec('Referência local', item.arquivo_local.replace('file:///D:/Filmes/', ''));
    } else if (pageKey === 'series') {
      addSpec('Temporadas', item.temporadas);
      addSpec('Gênero', item.genero);
      addSpec('Status', item.status);
    } else if (pageKey === 'livros') {
      addSpec('Autor', item.autor);
      addSpec('Páginas', item.paginas ? `${item.paginas} págs.` : '');
      addSpec('Formato', item.formato_arquivo);
    } else if (pageKey === 'tablaturas') {
      addSpec('Compositor', item.compositor);
      addSpec('Instrumento', item.instrumento);
      addSpec('Afinação', item.afinacao);
      addSpec('Nível', item.dificuldade);
    } else if (pageKey === 'games') {
      addSpec('Plataforma', item.plataforma);
      addSpec('Tempo jogado', item.horas ? `${item.horas}h` : '');
      addSpec('Progresso', item.progresso !== undefined ? `${item.progresso}%` : '');
      addSpec('Status', item.status);
    } else if (pageKey === 'cursos') {
      addSpec('Plataforma', item.plataforma);
      addSpec('Status', item.status);
      addSpec('Detalhe 1', item.detalhe_principal);
      addSpec('Detalhe 2', item.detalhe_secundario);
    }

    if (specs.length) {
      specsEl.style.display = 'grid';
      specsEl.innerHTML = specs.map(s => `
        <div class="spec-item">
          <span class="spec-label">${esc(s.label)}</span>
          <span class="spec-val">${esc(s.val)}</span>
        </div>`).join('');
    } else {
      specsEl.style.display = 'none';
    }

    // Painel Streaming (Álbuns) ou Google Drive (demais coleções)
    if (pageKey === 'albuns') {
      const stream = getAlbumStreaming(item);
      if (stream.available) {
        driveEl.className = 'drive-box';
        const primaryBtn = `<a href="${esc(stream.primaryUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">${SVG.external} Ouvir no ${esc(stream.label)}</a>`;
        const ytBtn = stream.youtubeUrl
          ? `<a href="${esc(stream.youtubeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">${SVG.external} Ouvir no YouTube</a>`
          : '';
        driveEl.innerHTML = `
          <div class="drive-box-head">Streaming externo</div>
          <p class="drive-box-note">Arquivos de áudio não ficam disponíveis para download neste portal.</p>
          <div class="drive-actions">${primaryBtn}${ytBtn}</div>
        `;
      } else {
        driveEl.className = 'drive-box unavailable';
        driveEl.innerHTML = `
          <div class="drive-box-head">Streaming — link ainda não vinculado</div>
          <p class="drive-box-note">Adicione <code>streaming_url</code> (Spotify ou YouTube) em <code>data/albuns.json</code> e sincronize o <code>bundle.js</code>.</p>
          <div class="drive-actions">
            <button type="button" class="btn btn-secondary is-disabled" disabled>${SVG.external} Link indisponível</button>
          </div>
        `;
      }
    } else {
      const drive = window.DriveHelper.parse(item.drive_url, item.drive_tipo);
      if (drive.available) {
        driveEl.className = 'drive-box';
        const primaryBtn = drive.downloadUrl
          ? `<a href="${esc(drive.downloadUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">${SVG.download} Baixar do Drive</a>`
          : '';
        const secondaryBtn = `<a href="${esc(drive.viewUrl)}" target="_blank" rel="noopener noreferrer" class="btn ${drive.downloadUrl ? 'btn-secondary' : 'btn-primary'}">${drive.isFolder ? SVG.folder : SVG.external} ${drive.isFolder ? 'Abrir pasta no Drive' : 'Abrir no Drive'}</a>`;
        driveEl.innerHTML = `
          <div class="drive-box-head">${SVG.lock} Arquivo hospedado no Google Drive (acesso restrito)</div>
          <p class="drive-box-note">Para visualizar ou baixar, faça login na conta Google autorizada a acessar esta coleção.</p>
          <div class="drive-actions">${primaryBtn}${secondaryBtn}</div>
        `;
      } else {
        driveEl.className = 'drive-box unavailable';
        driveEl.innerHTML = `
          <div class="drive-box-head">${SVG.lock} Google Drive — link ainda não vinculado</div>
          <p class="drive-box-note">Adicione o link ou ID compartilhado no arquivo <code>data/${esc(pageKey)}.json</code> (ou via <code>scripts/gerenciar_catalogo.py</code>) para liberar o botão de download restrito.</p>
          <div class="drive-actions">
            <button type="button" class="btn btn-secondary is-disabled" disabled>${SVG.download} Download indisponível</button>
          </div>
        `;
      }
    }

    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  /* ========================================================================
     RENDERIZADORES POR COLEÇÃO
     ======================================================================== */
  function quickDownloadButton(item, pageKey) {
    if (pageKey === 'albuns') {
      const stream = getAlbumStreaming(item);
      if (!stream.available) return '';
      return `<a href="${esc(stream.primaryUrl)}" target="_blank" rel="noopener noreferrer" class="quick-dl-btn" title="Ouvir no ${esc(stream.label)}" onclick="event.stopPropagation()">${SVG.external}</a>`;
    }
    const drive = window.DriveHelper.parse(item.drive_url, item.drive_tipo);
    if (!drive.available) return '';
    const href = drive.downloadUrl || drive.viewUrl;
    const title = drive.isFolder ? 'Abrir pasta no Drive' : 'Baixar do Drive';
    return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" class="quick-dl-btn" title="${title}" onclick="event.stopPropagation()">${drive.isFolder ? SVG.folder : SVG.download}</a>`;
  }

  function renderCard(item, pageKey) {
    const drive = pageKey === 'albuns' ? { available: false } : window.DriveHelper.parse(item.drive_url, item.drive_tipo);
    const pendingClass = item.pendente ? 'is-pending' : '';

    if (pageKey === 'hqs') {
      return `
        <article class="media-card ${pendingClass}" data-id="${esc(item.id)}">
          <div class="media-cover-wrap">
            ${coverHTML(item.capa, item.titulo)}
            <div class="card-badges-top">
              <div class="badge-group">
                <span class="tag tag-accent">${esc(item.edicao)}</span>
                ${item.pendente ? '<span class="tag tag-warning">Pendente</span>' : ''}
              </div>
              ${quickDownloadButton(item, pageKey)}
            </div>
          </div>
          <div class="media-body">
            <h2 class="media-title">${esc(item.titulo)}</h2>
            <p class="media-sub">${esc([item.roteiro, item.arte].filter(Boolean).join(' · ') || 'Créditos a preencher')}</p>
            <div class="media-footer">
              <span>${esc(item.publicacao || '—')}</span>
              <span>${drive.available ? '🔒 Drive' : esc(item.formato_arquivo || 'CBZ')}</span>
            </div>
          </div>
        </article>`;
    }

    if (pageKey === 'albuns') {
      return `
        <article class="album-card" data-id="${esc(item.id)}">
          <div class="album-stage">
            <div class="vinyl-disc" aria-hidden="true"></div>
            <div class="album-sleeve">
              ${coverHTML(item.capa, item.titulo)}
              <div class="card-badges-top">
                <div class="badge-group">
                  ${item.ano ? `<span class="tag">${esc(item.ano)}</span>` : ''}
                </div>
                ${quickDownloadButton(item, pageKey)}
              </div>
            </div>
          </div>
          <div class="album-meta">
            <div class="album-meta-row">
              <h2 class="media-title">${esc(item.titulo)}</h2>
            </div>
            <p class="media-sub">${esc(item.artista)}</p>
          </div>
        </article>`;
    }

    if (pageKey === 'filmes') {
      return `
        <article class="media-card ${pendingClass}" data-id="${esc(item.id)}">
          <div class="media-cover-wrap">
            ${coverHTML(item.poster, item.titulo)}
            <div class="card-badges-top">
              <div class="badge-group">
                ${item.resolucao ? `<span class="tag">${esc(item.resolucao)}</span>` : ''}
                ${item.pendente ? '<span class="tag tag-warning">Em cadastro</span>' : ''}
              </div>
              ${quickDownloadButton(item, pageKey)}
            </div>
          </div>
          <div class="media-body">
            <h2 class="media-title">${esc(item.titulo)}</h2>
            <p class="media-sub">${esc(item.categoria ? item.categoria.toUpperCase() : '')}${item.ano ? ' · ' + item.ano : ''}</p>
            <div class="media-footer">
              <span>${item.nota ? starsHTML(item.nota) : (item.duracao || '—')}</span>
              <span>${drive.available ? '🔒 Drive' : esc(item.formato || '')}</span>
            </div>
          </div>
        </article>`;
    }

    if (pageKey === 'series') {
      return `
        <article class="media-card" data-id="${esc(item.id)}">
          <div class="media-cover-wrap ratio-wide">
            ${coverHTML(item.capa, item.titulo)}
            <div class="card-badges-top">
              <div class="badge-group">
                <span class="tag ${/finaliz/i.test(item.status) ? 'tag-success' : 'tag-accent'}">${esc(item.status)}</span>
              </div>
              ${quickDownloadButton(item, pageKey)}
            </div>
          </div>
          <div class="media-body">
            <h2 class="media-title">${esc(item.titulo)}</h2>
            <p class="media-sub">${esc([item.temporadas, item.genero].filter(Boolean).join(' · '))}</p>
            <div class="media-footer">
              <span>${esc(item.genero || 'Série')}</span>
              <span>${drive.available ? '🔒 Drive' : 'Pasta Drive'}</span>
            </div>
          </div>
        </article>`;
    }

    if (pageKey === 'livros') {
      return `
        <article class="media-card" data-id="${esc(item.id)}">
          <div class="media-cover-wrap book-cover-wrap">
            ${coverHTML(item.capa, item.titulo)}
            <div class="card-badges-top">
              <div class="badge-group">
                ${item.formato_arquivo ? `<span class="tag">${esc(item.formato_arquivo)}</span>` : ''}
              </div>
              ${quickDownloadButton(item, pageKey)}
            </div>
          </div>
          <div class="media-body">
            <h2 class="media-title">${esc(item.titulo)}</h2>
            <p class="media-sub">${esc(item.autor)}</p>
            <div class="media-footer">
              <span>${item.paginas ? `${item.paginas} págs.` : '—'}</span>
              <span>${drive.available ? '🔒 Drive' : 'PDF/EPUB'}</span>
            </div>
          </div>
        </article>`;
    }

    if (pageKey === 'tablaturas') {
      return `
        <article class="info-card" data-id="${esc(item.id)}">
          <div class="info-card-header">
            <div>
              <h2 class="info-card-title">${esc(item.titulo)}</h2>
              <p class="info-card-sub">${esc(item.compositor)}</p>
            </div>
            <span class="tag tag-accent">${esc(item.dificuldade)}</span>
          </div>
          <div class="info-details">
            <div><strong>Instrumento:</strong> ${esc(item.instrumento)}</div>
            <div><strong>Afinação:</strong> ${esc(item.afinacao)}</div>
          </div>
          <div class="media-footer">
            <span>${esc(item.formato_arquivo || 'PDF / GP')}</span>
            <span>${drive.available ? '🔒 Baixar no Drive' : 'Drive pendente'}</span>
          </div>
        </article>`;
    }

    if (pageKey === 'games') {
      const done = item.progresso >= 100;
      return `
        <article class="media-card" data-id="${esc(item.id)}">
          <div class="media-cover-wrap">
            ${coverHTML(item.capa, item.titulo)}
            <div class="card-badges-top">
              <div class="badge-group">
                <span class="tag">${esc(item.plataforma)}</span>
              </div>
              ${quickDownloadButton(item, pageKey)}
            </div>
          </div>
          <div class="media-body">
            <h2 class="media-title">${esc(item.titulo)}</h2>
            <p class="media-sub">${item.horas ? `${item.horas}h registradas` : 'Tempo não registrado'}</p>
            <div class="progress-wrap" style="margin-top:6px;">
              <div class="progress-header">
                <span>${esc(item.status || (done ? 'Concluído' : 'Em progresso'))}</span>
                <span>${esc(item.progresso ?? 0)}%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${done ? 'done' : ''}" style="width:${Math.min(100, item.progresso || 0)}%"></div>
              </div>
            </div>
          </div>
        </article>`;
    }

    if (pageKey === 'cursos') {
      const done = item.progresso >= 100 || /finaliz/i.test(item.status);
      return `
        <article class="info-card ${done ? 'status-done' : ''}" data-id="${esc(item.id)}">
          <div class="info-card-header">
            <div>
              <h2 class="info-card-title">${esc(item.titulo)}</h2>
              <p class="info-card-sub">${esc(item.plataforma)}</p>
            </div>
            <span class="tag ${done ? 'tag-success' : 'tag-accent'}">${esc(item.status)}</span>
          </div>
          <div class="info-details">
            <div>${esc(item.detalhe_principal)}</div>
            <div>${esc(item.detalhe_secundario)}</div>
          </div>
          <div class="progress-wrap">
            <div class="progress-header">
              <span>Progresso</span>
              <span>${esc(item.progresso ?? 0)}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${done ? 'done' : ''}" style="width:${Math.min(100, item.progresso || 0)}%"></div>
            </div>
          </div>
        </article>`;
    }

    return '';
  }

  /* ========================================================================
     INICIALIZAÇÃO DE PÁGINA DE COLEÇÃO
     ======================================================================== */
  async function initCollection(pageKey) {
    const items = await loadJson(pageKey);
    const config = await loadJson('config');
    const grid = document.getElementById('catalogGrid');
    const searchInput = document.getElementById('searchInput');
    const sortSelect = document.getElementById('sortSelect');
    const filterContainer = document.getElementById('filterPills');
    const counter = document.getElementById('catalogCounter');
    const folderBtn = document.getElementById('openFolderBtn');

    if (!grid) return;

    // Botão da pasta principal do Drive no header (ignorado em álbuns)
    if (folderBtn && pageKey !== 'albuns' && config.pastas_drive && config.pastas_drive[pageKey]) {
      const folder = window.DriveHelper.parse(config.pastas_drive[pageKey], 'pasta');
      if (folder.available) {
        folderBtn.href = folder.viewUrl;
        folderBtn.style.display = 'inline-flex';
      }
    }

    // Constrói filtros dinâmicos com base nos dados reais
    let activeFilter = 'todos';
    const filterDefs = [{ id: 'todos', label: 'Todos' }];
    const hasReady = items.some(it => isItemReady(it, pageKey));
    const hasPending = items.some(it => it.pendente);

    if (pageKey === 'hqs') {
      const roteiristas = [...new Set(items.filter(i => !i.pendente && i.roteiro).map(i => i.roteiro))];
      roteiristas.forEach(r => filterDefs.push({ id: `rot:${r}`, label: r }));
    } else if (pageKey === 'filmes') {
      const cats = [...new Set(items.map(i => (i.categoria || '').toLowerCase()).filter(Boolean))];
      cats.forEach(c => filterDefs.push({ id: `cat:${c}`, label: c.toUpperCase() }));
    } else if (pageKey === 'series' || pageKey === 'cursos') {
      const sts = [...new Set(items.map(i => i.status).filter(Boolean))];
      sts.forEach(s => filterDefs.push({ id: `st:${s}`, label: s }));
    } else if (pageKey === 'tablaturas') {
      const difs = [...new Set(items.map(i => i.dificuldade).filter(Boolean))];
      difs.forEach(d => filterDefs.push({ id: `dif:${d}`, label: d }));
    } else if (pageKey === 'games') {
      const plats = [...new Set(items.map(i => i.plataforma).filter(Boolean))];
      plats.forEach(p => filterDefs.push({ id: `plat:${p}`, label: p }));
    }

    if (hasReady) {
      if (pageKey === 'albuns') {
        filterDefs.push({ id: 'stream:sim', label: 'Com link' });
      } else {
        filterDefs.push({ id: 'drive:sim', label: '🔒 No Drive' });
      }
    }
    if (hasPending) filterDefs.push({ id: 'pend:sim', label: 'Pendentes' });

    if (filterContainer) {
      filterContainer.innerHTML = filterDefs.map(f =>
        `<button type="button" class="pill ${f.id === 'todos' ? 'active' : ''}" data-filter="${esc(f.id)}">${esc(f.label)}</button>`
      ).join('');

      filterContainer.querySelectorAll('.pill').forEach(btn => {
        btn.addEventListener('click', () => {
          filterContainer.querySelectorAll('.pill').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          activeFilter = btn.getAttribute('data-filter');
          render();
        });
      });
    }

    // Pré-preenche busca via ?busca=... vindo do Hub
    const params = new URLSearchParams(location.search);
    if (searchInput && params.get('busca')) {
      searchInput.value = params.get('busca');
    }

    function matchesFilter(it) {
      if (activeFilter === 'todos') return true;
      if (activeFilter === 'stream:sim') return getAlbumStreaming(it).available;
      if (activeFilter === 'drive:sim') return window.DriveHelper.parse(it.drive_url, it.drive_tipo).available;
      if (activeFilter === 'pend:sim') return Boolean(it.pendente);
      if (activeFilter.startsWith('rot:')) return it.roteiro === activeFilter.slice(4);
      if (activeFilter.startsWith('cat:')) return (it.categoria || '').toLowerCase() === activeFilter.slice(4);
      if (activeFilter.startsWith('st:')) return it.status === activeFilter.slice(3);
      if (activeFilter.startsWith('dif:')) return it.dificuldade === activeFilter.slice(4);
      if (activeFilter.startsWith('plat:')) return it.plataforma === activeFilter.slice(5);
      return true;
    }

    function render() {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const sort = sortSelect ? sortSelect.value : 'default';

      let list = items.filter(it => {
        if (!matchesFilter(it)) return false;
        if (!q) return true;
        const blob = Object.values(it).filter(v => typeof v === 'string' || typeof v === 'number').join(' ').toLowerCase();
        return blob.includes(q);
      });

      list.sort((a, b) => {
        if (sort === 'az') return (a.titulo || '').localeCompare(b.titulo || '', 'pt-BR');
        if (sort === 'za') return (b.titulo || '').localeCompare(a.titulo || '', 'pt-BR');
        if (sort === 'ano-desc') return (b.ano || 0) - (a.ano || 0);
        if (sort === 'ano-asc') return (a.ano || 9999) - (b.ano || 9999);
        if (sort === 'nota-desc') return (b.nota || 0) - (a.nota || 0);
        if (sort === 'num-asc') return (a.numero || 0) - (b.numero || 0);
        if (sort === 'num-desc') return (b.numero || 0) - (a.numero || 0);
        if (sort === 'prog-desc') return (b.progresso || 0) - (a.progresso || 0);
        if (sort === 'horas-desc') return (b.horas || 0) - (a.horas || 0);
        return 0;
      });

      if (!list.length) {
        grid.innerHTML = `
          <div class="empty-state">
            <h3>Nenhum item encontrado</h3>
            <p>Tente ajustar a busca ou limpar os filtros ativos.</p>
          </div>`;
      } else {
        grid.innerHTML = list.map(it => renderCard(it, pageKey)).join('');
        grid.querySelectorAll('[data-id]').forEach(cardEl => {
          cardEl.addEventListener('click', () => {
            const found = items.find(i => i.id === cardEl.getAttribute('data-id'));
            if (found) openModal(found, pageKey);
          });
        });
      }

      if (counter) {
        const readyCount = countDriveReady(items, pageKey);
        const label = pageKey === 'albuns' ? 'com link' : 'no Drive';
        counter.textContent = `${list.length} de ${items.length} · ${readyCount} ${label}`;
      }
    }

    if (searchInput) searchInput.addEventListener('input', render);
    if (sortSelect) sortSelect.addEventListener('change', render);
    render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.getAttribute('data-page');
    if (page === 'hub') {
      initHub();
    } else if (COLLECTIONS.some(c => c.key === page)) {
      initCollection(page);
    }
  });
})();
