(async () => {
  const $ = selector => document.querySelector(selector);
  const dialog = $('#adminDialog');
  const itemDialog = $('#adminItemDialog');
  const passwordDialog = $('#adminPasswordDialog');
  const storageKey = 'montezumaAdminContentV2';
  const passwordKey = 'montezumaAdminPasswordV1';
  const cloud = window.montezumaSupabase;
  const db = window.supabase && cloud?.url && cloud?.anonKey && !cloud.url.includes('SEU-PROJETO')
    ? window.supabase.createClient(cloud.url, cloud.anonKey) : null;
  let cloudContent = null;
  if (db) {
    const { data, error } = await db.from('site_content').select('content').eq('id', 1).maybeSingle();
    if (error) console.error('Falha ao carregar conteúdo online:', error.message);
    else cloudContent = data?.content || null;
  }
  let editingRecord = null;
  let previousValue = null;
  let previousWasChanged = false;
  const changedRecords = new Set();
  let editMode = false;

  const candidates = Array.from(document.querySelectorAll('h1,h2,h3,h4,p,figcaption,[data-i18n],img'))
    .filter(element => !element.closest('#adminDialog,#adminItemDialog,#adminPasswordDialog,script,style'));

  const records = candidates.map((element, index) => {
    const record = {
      element,
      index,
      type: element.tagName === 'IMG' ? 'image' : 'text',
      label: element.tagName === 'IMG'
        ? (element.alt || 'Foto do site')
        : element.textContent.trim().replace(/\s+/g, ' ').slice(0, 72) || 'Texto do site'
    };
    element.dataset.adminRecord = String(index);
    return record;
  });
  const recordById = new Map(records.map(record => [String(record.index), record]));

  let savedContent = cloudContent || {};
  if (!cloudContent) {
    try { savedContent = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch {}
  }
  records.forEach(record => {
    const value = savedContent[record.index];
    if (value === undefined) return;
    const initial = currentValue(record);
    const savedSrc = typeof value === 'string' ? value : value && value.src;
    const differs = record.type === 'image'
      ? savedSrc && savedSrc !== initial.src || Boolean(value && value.altEdited)
      : typeof value === 'string' && value !== initial;
    if (differs) {
      apply(record, value);
      changedRecords.add(record.index);
    }
  });

  function currentValue(record) {
    if (record.type === 'image') {
      return { src: record.element.getAttribute('src') || '', alt: record.element.alt || '', altEdited: record.element.dataset.adminAltEdited === 'true' };
    }
    return record.element.textContent;
  }

  function apply(record, value) {
    if (record.type === 'image') {
      const image = typeof value === 'string' ? { src: value, alt: record.element.alt } : value;
      if (image && typeof image.src === 'string') record.element.setAttribute('src', image.src);
      if (image && typeof image.alt === 'string') {
        record.element.alt = image.alt;
        if (image.altEdited) record.element.dataset.adminAltEdited = 'true';
        else record.element.removeAttribute('data-admin-alt-edited');
      }
      return;
    }
    if (typeof value === 'string') {
      record.element.textContent = value;
      record.element.dataset.adminEdited = 'true';
    }
  }

  async function hash(value) {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  const editorBar = document.createElement('div');
  editorBar.id = 'adminEditBar';
  editorBar.className = 'admin-edit-bar';
  editorBar.hidden = true;
  editorBar.innerHTML = '<div class="admin-edit-copy"><strong>Modo de edição ligado</strong><span>Clique em qualquer texto ou foto que deseja trocar.</span><small id="adminStatus">As mudanças salvas ficam neste navegador.</small></div><div class="admin-edit-buttons"><button type="button" id="adminPasswordChange">Trocar senha</button><button type="button" id="adminSave" class="admin-primary">Salvar alterações</button><button type="button" id="adminLogout" class="admin-secondary">Terminar</button></div>';
  document.body.append(editorBar);

  async function saveChanges() {
    if (!db) {
      $('#adminStatus').textContent = 'Configure o Supabase para ativar o salvamento online.';
      return false;
    }
    try {
      const values = { ...savedContent };
      for (const index of changedRecords) {
        const record = recordById.get(String(index));
        if (!record) continue;
        const value = currentValue(record);
        if (record.type === 'image' && value.src.startsWith('data:image/')) {
          const blob = await (await fetch(value.src)).blob();
          const path = `site/${index}-${Date.now()}.webp`;
          const { error: uploadError } = await db.storage.from('site-media').upload(path, blob, {
            upsert: true, contentType: blob.type || 'image/webp', cacheControl: '3600'
          });
          if (uploadError) throw uploadError;
          const { data: publicData } = db.storage.from('site-media').getPublicUrl(path);
          values[index] = { src: publicData.publicUrl, alt: value.alt, altEdited: value.altEdited };
        } else {
          values[index] = record.type === 'image' && !value.altEdited ? { src: value.src } : value;
        }
      }
      const { error } = await db.from('site_content').upsert({
        id: 1, content: values, updated_at: new Date().toISOString()
      });
      if (error) throw error;
      savedContent = values;
      localStorage.setItem(storageKey, JSON.stringify(values));
      changedRecords.clear();
      $('#adminStatus').textContent = 'Publicado online! Todos os visitantes já podem ver as alterações.';
      return true;
    } catch (error) {
      console.error(error);
      $('#adminStatus').textContent = 'Erro ao publicar: ' + (error.message || 'verifique a conexão e as configurações.');
      return false;
    }
  }

  async function photoToWebp(file) {
    if (file.size > 15 * 1024 * 1024) throw new Error('A foto precisa ter até 15 MB.');
    const source = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Não foi possível abrir esta foto.'));
      reader.readAsDataURL(file);
    });
    const image = new Image();
    image.src = source;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Este arquivo não parece ser uma foto.'));
    });
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL('image/webp', 0.82);
    if (result === 'data:,') throw new Error('Não foi possível preparar esta foto.');
    return result;
  }

  function openItemEditor(record) {
    editingRecord = record;
    previousValue = currentValue(record);
    previousWasChanged = changedRecords.has(record.index);
    const title = record.type === 'image'
      ? 'Trocar esta foto'
      : 'Mudar este texto';
    $('#adminItemTitle').textContent = title;
    $('#adminItemDescription').textContent = record.type === 'image'
      ? 'Escolha uma foto do seu computador. Ela será ajustada automaticamente.'
      : 'Digite o texto novo e veja a mudança na página.';
    $('#adminTextEditArea').hidden = record.type === 'image';
    $('#adminPhotoEditArea').hidden = record.type !== 'image';
    $('#adminItemText').value = record.type === 'image' ? '' : record.element.textContent.trim();
    $('#adminItemPhoto').value = '';
    $('#adminItemAlt').value = record.type === 'image' ? record.element.alt : '';
    $('#adminItemPreview').src = record.type === 'image' ? record.element.src : '';
    $('#adminPhotoError').textContent = '';
    $('#adminItemSave').textContent = record.type === 'image' ? 'Salvar esta foto' : 'Salvar este texto';
    itemDialog.showModal();

    $('#adminItemText').oninput = () => { apply(record, $('#adminItemText').value); changedRecords.add(record.index); };
    $('#adminItemAlt').oninput = () => { apply(record, { src: record.element.getAttribute('src') || '', alt: $('#adminItemAlt').value, altEdited: true }); changedRecords.add(record.index); };
    $('#adminItemPhoto').onchange = async () => {
      const file = $('#adminItemPhoto').files && $('#adminItemPhoto').files[0];
      if (!file) return;
      $('#adminPhotoError').textContent = 'Preparando a foto…';
      try {
        const src = await photoToWebp(file);
        const value = { src, alt: $('#adminItemAlt').value || file.name.replace(/\.[^.]+$/, ''), altEdited: true };
        apply(record, value);
        changedRecords.add(record.index);
        $('#adminItemPreview').src = src;
        $('#adminItemAlt').value = value.alt;
        $('#adminPhotoError').textContent = 'Foto pronta. Toque em “Salvar esta foto”.';
      } catch (error) {
        $('#adminPhotoError').textContent = error.message || 'Não foi possível usar esta foto.';
        $('#adminItemPhoto').value = '';
      }
    };
  }

  function cancelItemEditor() {
    if (editingRecord) apply(editingRecord, previousValue);
    if (editingRecord && !previousWasChanged) changedRecords.delete(editingRecord.index);
    editingRecord = null;
    previousValue = null;
    previousWasChanged = false;
    if (itemDialog.open) itemDialog.close();
  }

  $('#adminItemCancel').addEventListener('click', cancelItemEditor);
  $('#adminItemClose').addEventListener('click', cancelItemEditor);
  itemDialog.addEventListener('cancel', () => {
    if (editingRecord) apply(editingRecord, previousValue);
    if (editingRecord && !previousWasChanged) changedRecords.delete(editingRecord.index);
    editingRecord = null;
    previousValue = null;
    previousWasChanged = false;
  });
  $('#adminItemSave').addEventListener('click', () => {
    if (!editingRecord) return;
    if (editingRecord.type === 'text') apply(editingRecord, $('#adminItemText').value);
    if (!(await saveChanges())) return;
    editingRecord = null;
    previousValue = null;
    previousWasChanged = false;
    itemDialog.close();
  });

  function interceptEditClick(event) {
    if (!editMode || event.target.closest('#adminEditBar,#adminItemDialog,#adminPasswordDialog,#adminDialog')) return;
    const element = event.target.closest('[data-admin-record]');
    if (!element) return;
    const record = recordById.get(element.dataset.adminRecord);
    if (!record) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    openItemEditor(record);
  }

  function startEditMode() {
    editMode = true;
    document.body.classList.add('admin-editing');
    editorBar.hidden = false;
    document.addEventListener('click', interceptEditClick, true);
    $('#adminStatus').textContent = 'Clique em um texto ou foto. As mudanças salvas ficam neste navegador.';
  }

  function stopEditMode() {
    if (itemDialog.open) cancelItemEditor();
    editMode = false;
    document.body.classList.remove('admin-editing');
    editorBar.hidden = true;
    document.removeEventListener('click', interceptEditClick, true);
  }

  $('#adminOpen').addEventListener('click', () => {
    $('#adminLoginForm').reset();
    $('#adminLoginError').textContent = '';
    dialog.showModal();
    $('#adminPassword').focus();
  });
  $('#adminClose').addEventListener('click', () => dialog.close());
  $('#adminLoginForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!db) {
      $('#adminLoginError').textContent = 'O serviço online ainda não está configurado.';
      return;
    }
    const { error } = await db.auth.signInWithPassword({
      email: $('#adminEmail').value.trim(),
      password: $('#adminPassword').value
    });
    if (!error) {
      dialog.close();
      startEditMode();
    } else {
      $('#adminLoginError').textContent = 'E-mail ou senha incorretos.';
      $('#adminPassword').select();
    }
  });
  $('#adminSave').addEventListener('click', () => saveChanges());
  $('#adminLogout').addEventListener('click', stopEditMode);

  $('#adminPasswordChange').addEventListener('click', () => {
    $('#adminPasswordForm').reset();
    $('#adminPasswordStatus').textContent = '';
    passwordDialog.showModal();
    $('#adminCurrentPassword').focus();
  });
  $('#adminPasswordClose').addEventListener('click', () => passwordDialog.close());
  $('#adminPasswordForm').addEventListener('submit', async event => {
    event.preventDefault();
    const next = $('#adminNewPassword').value;
    if (!db || next.length < 8) {
      $('#adminPasswordStatus').textContent = 'A senha deve ter pelo menos 8 caracteres e o serviço online deve estar configurado.';
      return;
    }
    const { error } = await db.auth.updateUser({ password: next });
    if (error) {
      $('#adminPasswordStatus').textContent = 'Não foi possível alterar a senha: ' + error.message;
      return;
    }
    $('#adminPasswordForm').reset();
    $('#adminPasswordStatus').textContent = 'Senha administrativa alterada com segurança.';
  });
})();
