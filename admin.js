(() => {
  const $ = selector => document.querySelector(selector);
  const dialog = $('#adminDialog');
  const itemDialog = $('#adminItemDialog');
  const passwordDialog = $('#adminPasswordDialog');
  const storageKey = 'montezumaAdminContentV2';
  const supabase = window.montezumaSupabase || null;
  let editingRecord = null;
  let previousValue = null;
  let previousWasChanged = false;
  const changedRecords = new Set();
  let passwordRecoveryMode = false;
  let recoveryEmail = '';

  const loginForm = $('#adminLoginForm');
  const forgotPasswordButton = document.createElement('button');
  forgotPasswordButton.type = 'button';
  forgotPasswordButton.id = 'adminForgotPassword';
  forgotPasswordButton.className = 'admin-forgot-password';
  forgotPasswordButton.textContent = 'Enviar ou reenviar e-mail de recuperação';
  loginForm.querySelector('button[type="submit"]').insertAdjacentElement('beforebegin', forgotPasswordButton);

  const passwordForm = $('#adminPasswordForm');
  const resendRecoveryButton = document.createElement('button');
  resendRecoveryButton.type = 'button';
  resendRecoveryButton.id = 'adminResendRecovery';
  resendRecoveryButton.className = 'admin-forgot-password';
  resendRecoveryButton.textContent = 'Reenviar e-mail de recuperação';
  resendRecoveryButton.hidden = true;
  passwordForm.querySelector('button[type="submit"]').insertAdjacentElement('beforebegin', resendRecoveryButton);

  async function sendRecoveryEmail(email, button, status) {
    button.disabled = true;
    status.textContent = 'Enviando e-mail de recuperação…';
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) throw error;
      status.textContent = 'Pedido enviado. Confira a caixa de entrada e o spam.';
      return true;
    } catch (error) {
      console.warn('Falha ao solicitar redefinição de senha.', error);
      status.textContent = 'Não foi possível enviar agora. Aguarde um pouco e tente novamente.';
      return false;
    } finally {
      button.disabled = false;
    }
  }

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
  const originals = new Map(records.map(record => [record.index, {
    html: record.type === 'text' ? record.element.innerHTML : '',
    src: record.type === 'image' ? record.element.getAttribute('src') || '' : '',
    alt: record.type === 'image' ? record.element.alt || '' : ''
  }]));

  let savedContent = {};
  try {
    savedContent = JSON.parse(localStorage.getItem(storageKey) || '{}');
  } catch {}
  const localContent = savedContent;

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

  function applyContent(content) {
    if (!content || typeof content !== 'object' || Array.isArray(content)) return;
    records.forEach(record => {
      const value = content[record.index];
      if (value !== undefined) apply(record, value);
    });
  }

  records.forEach(record => {
    const value = localContent[record.index];
    if (value === undefined) return;
    const initial = record.type === 'image'
      ? { src: originals.get(record.index).src, alt: originals.get(record.index).alt }
      : record.element.textContent;
    const savedSrc = typeof value === 'string' ? value : value && value.src;
    const differs = record.type === 'image'
      ? savedSrc && savedSrc !== initial.src || Boolean(value && value.altEdited)
      : typeof value === 'string' && value !== initial;
    if (differs) {
      apply(record, value);
      changedRecords.add(record.index);
    }
  });

  function restoreOriginals() {
    records.forEach(record => {
      const original = originals.get(record.index);
      if (record.type === 'image') {
        record.element.setAttribute('src', original.src);
        record.element.alt = original.alt;
        record.element.removeAttribute('data-admin-alt-edited');
      } else {
        record.element.innerHTML = original.html;
        record.element.removeAttribute('data-admin-edited');
      }
    });
  }

  let cloudLoadError = null;
  async function loadCloudContent() {
    if (!supabase) return false;
    try {
      const { data, error } = await supabase
        .from('site_content')
        .select('content')
        .eq('id', 1)
        .maybeSingle();
      if (error) throw error;
      if (data && data.content && typeof data.content === 'object' && !Array.isArray(data.content)) {
        restoreOriginals();
        savedContent = data.content;
        applyContent(savedContent);
        changedRecords.clear();
        try { localStorage.setItem(storageKey, JSON.stringify(savedContent)); } catch {}
      }
      cloudLoadError = null;
      return true;
    } catch (error) {
      cloudLoadError = error;
      console.warn('Não foi possível carregar o conteúdo do Supabase.', error);
      return false;
    }
  }
  const cloudReady = loadCloudContent();

  const editorBar = document.createElement('div');
  editorBar.id = 'adminEditBar';
  editorBar.className = 'admin-edit-bar';
  editorBar.hidden = true;
  editorBar.innerHTML = '<div class="admin-edit-copy"><strong>Modo de edição ligado</strong><span>Clique em qualquer texto ou foto que deseja trocar.</span><small id="adminStatus">As mudanças serão salvas online.</small></div><div class="admin-edit-buttons"><button type="button" id="adminPasswordChange">Trocar senha</button><button type="button" id="adminSave" class="admin-primary">Salvar alterações</button><button type="button" id="adminLogout" class="admin-secondary">Terminar</button></div>';
  document.body.append(editorBar);

  async function uploadEditedImage(record, src) {
    if (!supabase) throw new Error('A conexão com o Supabase não está configurada.');
    const blob = await fetch(src).then(response => response.blob());
    let unique = String(Date.now()) + '-' + Math.random().toString(36).slice(2);
    if (window.crypto && typeof window.crypto.randomUUID === 'function') unique = window.crypto.randomUUID();
    const path = 'site-content/' + record.index + '-' + unique + '.webp';
    const { error } = await supabase.storage.from('site-media').upload(path, blob, {
      contentType: 'image/webp',
      cacheControl: '3600',
      upsert: false
    });
    if (error) throw error;
    return supabase.storage.from('site-media').getPublicUrl(path).data.publicUrl;
  }

  async function saveChanges() {
    const saveButton = $('#adminSave');
    if (!supabase) {
      $('#adminStatus').textContent = 'Conexão pendente: configure o Supabase antes de salvar online.';
      return false;
    }
    if (saveButton) saveButton.disabled = true;
    $('#adminStatus').textContent = 'Salvando no site online…';
    try {
      await cloudReady;
      const values = { ...savedContent };
      for (const index of changedRecords) {
        const record = recordById.get(String(index));
        if (!record) continue;
        const value = currentValue(record);
        if (record.type === 'image') {
          if (value.src.startsWith('data:image/')) {
            value.src = await uploadEditedImage(record, value.src);
            apply(record, value);
          }
          values[index] = value.altEdited ? value : { src: value.src };
        } else {
          values[index] = value;
        }
      }
      const { error } = await supabase.from('site_content').upsert({
        id: 1,
        content: values,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      if (error) throw error;
      savedContent = values;
      changedRecords.clear();
      try { localStorage.setItem(storageKey, JSON.stringify(values)); } catch {}
      $('#adminStatus').textContent = 'Pronto! As mudanças já aparecem para todos no site.';
      return true;
    } catch (error) {
      console.error('Falha ao salvar no Supabase.', error);
      $('#adminStatus').textContent = 'Não salvou online. Confirme se o Supabase foi configurado e se seu e-mail está autorizado.';
      return false;
    } finally {
      if (saveButton) saveButton.disabled = false;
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
    $('#adminItemTitle').textContent = record.type === 'image' ? 'Trocar esta foto' : 'Mudar este texto';
    $('#adminItemDescription').textContent = record.type === 'image'
      ? 'Escolha uma foto do seu computador. Ela será ajustada automaticamente e guardada online.'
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
    $('#adminItemAlt').oninput = () => {
      apply(record, { src: record.element.getAttribute('src') || '', alt: $('#adminItemAlt').value, altEdited: true });
      changedRecords.add(record.index);
    };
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
        $('#adminPhotoError').textContent = 'Foto pronta. Toque em “Salvar esta foto” para enviar ao site.';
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
  $('#adminItemSave').addEventListener('click', async () => {
    if (!editingRecord) return;
    const button = $('#adminItemSave');
    button.disabled = true;
    if (editingRecord.type === 'text') apply(editingRecord, $('#adminItemText').value);
    const saved = await saveChanges();
    button.disabled = false;
    if (!saved) {
      $('#adminPhotoError').textContent = 'Não foi possível salvar no site online. Confira a configuração do Supabase.';
      return;
    }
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
    $('#adminStatus').textContent = 'Clique em um texto ou foto. O botão salvar publica no site online.';
  }

  async function stopEditMode() {
    if (itemDialog.open) cancelItemEditor();
    editMode = false;
    document.body.classList.remove('admin-editing');
    editorBar.hidden = true;
    document.removeEventListener('click', interceptEditClick, true);
    if (supabase) await supabase.auth.signOut();
  }

  $('#adminOpen').addEventListener('click', () => {
    $('#adminLoginForm').reset();
    $('#adminLoginError').textContent = '';
    $('#adminLoginError').classList.remove('is-success');
    dialog.showModal();
    $('#adminEmail').focus();
  });
  $('#adminClose').addEventListener('click', () => dialog.close());
  $('#adminForgotPassword').addEventListener('click', async () => {
    const emailInput = $('#adminEmail');
    const email = emailInput.value.trim().toLowerCase();
    const status = $('#adminLoginError');
    const button = $('#adminForgotPassword');
    recoveryEmail = email;
    status.classList.remove('is-success');
    if (!supabase) {
      status.textContent = 'A conexão com o Supabase ainda não está configurada.';
      return;
    }
    if (!emailInput.checkValidity()) {
      status.textContent = 'Digite o e-mail usado para entrar no painel.';
      emailInput.focus();
      emailInput.reportValidity();
      return;
    }
    const sent = await sendRecoveryEmail(email, button, status);
    if (sent) {
      status.classList.add('is-success');
      status.textContent = 'Pedido enviado. Se este e-mail estiver cadastrado, confira a caixa de entrada e o spam para abrir o link.';
    }
  });
  $('#adminLoginForm').addEventListener('submit', async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button[type="submit"]');
    const email = $('#adminEmail').value.trim().toLowerCase();
    const password = $('#adminPassword').value;
    const errorLine = $('#adminLoginError');
    errorLine.classList.remove('is-success');
    if (!supabase) {
      errorLine.textContent = 'A conexão com o Supabase ainda não está configurada.';
      return;
    }
    button.disabled = true;
    errorLine.textContent = 'Conferindo acesso…';
    try {
      await cloudReady;
      const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
      if (loginError) throw loginError;
      const { data: allowed, error: accessError } = await supabase.rpc('is_site_admin');
      if (accessError || allowed !== true) {
        await supabase.auth.signOut();
        throw new Error('Este e-mail ainda não foi autorizado para administrar o site.');
      }
      dialog.close();
      startEditMode();
    } catch (error) {
      console.warn('Falha no login administrativo.', error);
      errorLine.textContent = error.message && error.message.includes('autorizado')
        ? error.message
        : 'Não foi possível entrar. Confira o e-mail e a senha e tente novamente.';
      $('#adminPassword').select();
    } finally {
      button.disabled = false;
    }
  });
  $('#adminSave').addEventListener('click', saveChanges);
  $('#adminLogout').addEventListener('click', stopEditMode);

  $('#adminPasswordChange').addEventListener('click', () => {
    passwordRecoveryMode = false;
    passwordDialog.querySelector('h2').textContent = 'Trocar senha';
    passwordDialog.querySelector('.admin-login > p').textContent = 'Escolha uma senha com pelo menos 8 caracteres.';
    $('#adminPasswordForm').reset();
    resendRecoveryButton.hidden = true;
    $('#adminPasswordStatus').textContent = '';
    passwordDialog.showModal();
    $('#adminNewPassword').focus();
  });
  $('#adminPasswordClose').addEventListener('click', () => passwordDialog.close());
  passwordDialog.addEventListener('close', () => {
    if (!passwordRecoveryMode) return;
    passwordRecoveryMode = false;
    if (supabase) supabase.auth.signOut();
  });
  if (supabase) {
    supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'PASSWORD_RECOVERY') return;
      passwordRecoveryMode = true;
      recoveryEmail = session?.user?.email || recoveryEmail || $('#adminEmail').value.trim().toLowerCase();
      passwordDialog.querySelector('h2').textContent = 'Crie uma nova senha';
      passwordDialog.querySelector('.admin-login > p').textContent = 'Digite sua nova senha. Se o e-mail não chegou, você pode pedir outro abaixo.';
      $('#adminPasswordForm').reset();
      resendRecoveryButton.hidden = false;
      $('#adminPasswordStatus').textContent = '';
      if (!passwordDialog.open) passwordDialog.showModal();
      $('#adminNewPassword').focus();
    });
  }
  resendRecoveryButton.addEventListener('click', async () => {
    const status = $('#adminPasswordStatus');
    if (!supabase || !recoveryEmail) {
      status.textContent = 'Volte à tela de entrada e informe seu e-mail para pedir um novo link.';
      return;
    }
    await sendRecoveryEmail(recoveryEmail, resendRecoveryButton, status);
  });
  $('#adminPasswordForm').addEventListener('submit', async event => {
    event.preventDefault();
    const next = $('#adminNewPassword').value;
    const status = $('#adminPasswordStatus');
    if (!supabase || next.length < 8) {
      status.textContent = 'A senha deve ter pelo menos 8 caracteres e o serviço online deve estar configurado.';
      return;
    }
    status.textContent = 'Atualizando senha…';
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) {
      status.textContent = 'Não foi possível trocar a senha. Tente novamente.';
      return;
    }
    $('#adminPasswordForm').reset();
    status.textContent = 'Senha atualizada com segurança.';
    if (passwordRecoveryMode) {
      passwordRecoveryMode = false;
      await supabase.auth.signOut();
      passwordDialog.close();
      $('#adminLoginForm').reset();
      $('#adminLoginError').classList.remove('is-success');
      $('#adminLoginError').textContent = 'Senha alterada. Entre no painel com sua nova senha.';
      if (!dialog.open) dialog.showModal();
      $('#adminPassword').focus();
    }
  });
})();

