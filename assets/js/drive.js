/**
 * O Multiverso — Utilitário de Links do Google Drive (Acesso Restrito)
 * Aceita URL completa de compartilhamento, link de pasta ou apenas o ID do Drive.
 */
window.DriveHelper = (function () {
  function extractId(raw) {
    if (!raw || typeof raw !== 'string') return { id: '', isFolder: false };
    const value = raw.trim();
    if (!value) return { id: '', isFolder: false };

    const folderMatch = value.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (folderMatch) {
      return { id: folderMatch[1], isFolder: true };
    }

    const fileMatch = value.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (fileMatch) {
      return { id: fileMatch[1], isFolder: false };
    }

    const idParamMatch = value.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (idParamMatch) {
      return { id: idParamMatch[1], isFolder: value.includes('/folders/') };
    }

    // Caso o usuário informe apenas o ID puro
    if (/^[a-zA-Z0-9_-]{15,}$/.test(value)) {
      return { id: value, isFolder: false };
    }

    return { id: '', isFolder: false, rawUrl: value };
  }

  function safeHttpUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return '';
  }

  function parse(raw, tipo = 'arquivo') {
    const info = extractId(raw);
    const isFolder = info.isFolder || tipo === 'pasta';

    if (info.id) {
      if (isFolder) {
        const folderUrl = `https://drive.google.com/drive/folders/${info.id}`;
        return {
          available: true,
          isFolder: true,
          id: info.id,
          viewUrl: folderUrl,
          downloadUrl: '' // Pastas abrem direto no Drive para escolha/download
        };
      }
      return {
        available: true,
        isFolder: false,
        id: info.id,
        viewUrl: `https://drive.google.com/file/d/${info.id}/view`,
        downloadUrl: `https://drive.google.com/uc?export=download&id=${info.id}`
      };
    }

    const fallback = safeHttpUrl(info.rawUrl || '');
    if (fallback) {
      return {
        available: true,
        isFolder: tipo === 'pasta',
        id: '',
        viewUrl: fallback,
        downloadUrl: ''
      };
    }

    return { available: false, isFolder: false, id: '', viewUrl: '', downloadUrl: '' };
  }

  return { parse };
})();
