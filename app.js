(() => {
  'use strict';
  // URL publicada do Google Apps Script. Vazio até ser fornecido um endpoint válido.
    const FIXED_API_URL = 'https://script.google.com/macros/s/AKfycbxlNErOylLobHqwpgLDQOiLMicExcHSjVsiIe86RmZdPpI_qEnFGnE0vNfplwl8z78y/exec';
  localStorage.setItem('saborNordesteApiUrl', FIXED_API_URL);
  let API_URL = FIXED_API_URL;
  const PHOTO = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=700&q=82`;
  const initialDishes = [
    {id:'pizza-marguerita',name:'Pizza Marguerita',category:'Pizzas clássicas',price:42,description:'Clássica combinação de molho artesanal, queijo derretido e manjericão fresco.',ingredients:'Massa de fermentação lenta, molho de tomate, muçarela, tomate e manjericão. Tamanho grande, 8 fatias.',image:PHOTO('photo-1579751626657-72bc17010498')},
    {id:'pizza-calabresa',name:'Pizza de Calabresa',category:'Pizzas clássicas',price:46,description:'Calabresa acebolada e muçarela sobre massa leve e crocante.',ingredients:'Molho de tomate, muçarela, calabresa fatiada, cebola e orégano. Tamanho grande, 8 fatias.',image:PHOTO('photo-1571407970349-bc81e7e96d47')},
    {id:'pizza-frango-catupiry',name:'Frango com Catupiry',category:'Pizzas especiais',price:52,description:'Frango temperado e requeijão cremoso em uma das favoritas da casa.',ingredients:'Molho de tomate, muçarela, frango desfiado, requeijão cremoso e orégano. Tamanho grande, 8 fatias.',image:PHOTO('photo-1593560708920-61dd98c46a4e')},
    {id:'pizza-sabor-nordeste',name:'Sabor do Nordeste',category:'Pizzas especiais',price:58,description:'Receita especial da casa com sabores marcantes e ingredientes selecionados.',ingredients:'Carne de sol desfiada, queijo coalho, cebola roxa, toque de manteiga de garrafa e orégano. Tamanho grande, 8 fatias.',image:PHOTO('photo-1513104890138-7c749659a591')},
    {id:'pizza-quatro-queijos',name:'Quatro Queijos',category:'Pizzas especiais',price:54,description:'Mistura cremosa de queijos sobre molho artesanal e massa dourada.',ingredients:'Muçarela, provolone, parmesão, requeijão cremoso e orégano. Tamanho grande, 8 fatias.',image:PHOTO('photo-1574071318508-1cdbab80d002')},
    {id:'pizza-portuguesa',name:'Pizza Portuguesa',category:'Pizzas clássicas',price:49,description:'Combinação farta, saborosa e perfeita para compartilhar.',ingredients:'Molho de tomate, muçarela, presunto, ovo, cebola, azeitona e orégano. Tamanho grande, 8 fatias.',image:PHOTO('photo-1579751626657-72bc17010498')},
    {id:'pizza-chocolate',name:'Pizza de Chocolate',category:'Pizzas doces',price:44,description:'Final doce para dividir: chocolate cremoso servido quentinho.',ingredients:'Massa assada, chocolate ao leite e granulado. Tamanho grande, 8 fatias.',image:PHOTO('photo-1579751626657-72bc17010498')},
    {id:'refrigerante',name:'Refrigerante 2 litros',category:'Bebidas',price:12,description:'Bebida gelada para acompanhar sua pizza favorita.',ingredients:'Garrafa de 2 litros. Consulte os sabores disponíveis no atendimento.',image:PHOTO('photo-1544145945-f90425340c7e')},
  ];
  const $ = (selector) => document.querySelector(selector);
  let selectedDishPhotos=[];
  let removedDishPhotoIndexes=new Set();
  $('#chooseGallery').addEventListener('click',()=>$('#dishGalleryInput').click());
  $('#takePhoto').addEventListener('click',()=>$('#dishCameraInput').click());
  const read = (key, fallback) => { try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); } catch (error) { console.error('Falha ao ler dados salvos:', error); return fallback; } };
  let dishes = read('saborNordesteDishes', initialDishes);
  let catalogDbPromise;
  function openCatalogDB(){
    if(!catalogDbPromise){
      catalogDbPromise=new Promise((resolve,reject)=>{
        if(!window.indexedDB){reject(new Error('IndexedDB indisponível'));return;}
        const request=indexedDB.open('saborNordesteCatalog',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('catalog');
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>{
          const db=request.result;
          db.onversionchange=()=>{db.close();catalogDbPromise=null;};
          resolve(db);
        };
      }).catch(error=>{catalogDbPromise=null;throw error;});
    }
    return catalogDbPromise;
  }
  async function readCatalog(){
    const db=await openCatalogDB();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('catalog','readonly'),request=tx.objectStore('catalog').get('dishes');
      tx.oncomplete=()=>resolve(request.result);
      tx.onerror=tx.onabort=()=>reject(tx.error||request.error);
    });
  }
  async function writeCatalog(items){
    const db=await openCatalogDB();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('catalog','readwrite');
      tx.objectStore('catalog').put(items,'dishes');
      tx.oncomplete=()=>resolve();
      tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Falha ao gravar catálogo'));
    });
  }
  async function initializeCatalog(){
    try{
      const stored=await readCatalog();
      if(Array.isArray(stored))dishes=stored;
      else if(localStorage.getItem('saborNordesteDishes')!==null)await writeCatalog(dishes);
      if(Array.isArray(stored)||localStorage.getItem('saborNordesteDishes')!==null){
        localStorage.removeItem('saborNordesteDishes');
      }
    }catch(error){console.error('Não foi possível abrir o catálogo local:',error);}
  }
  // A chave nova elimina categorias antigas predefinidas sem apagar as criadas daqui em diante.
  let customCategories = read('saborNordesteCategoriesV2', []);
  const fixedCategories = ['Serviços', 'Afiliado', 'Produtos', 'Especial do dia'];
  let categorySchedules = read('saborNordesteCategorySchedules', {});
  // Migra o nome anterior para a categoria fixa atual, preservando os itens cadastrados.
  customCategories = customCategories.filter(name => String(name).trim().toLocaleLowerCase('pt-BR') !== 'produto');
  dishes.forEach(dish => {
    if (String(dish.category || '').trim().toLocaleLowerCase('pt-BR') === 'produto') dish.category = 'Produtos';
  });
  fixedCategories.forEach(name => {
    if (!customCategories.some(item => String(item).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR') === name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR'))) customCategories.push(name);
  });
  localStorage.setItem('saborNordesteCategoriesV2', JSON.stringify(customCategories));
  let business = {...{name:'LANCHONETE SABOR DO NORDESTE',tagline:'Pizzas artesanais com sabor e tradição nordestina.',address:'',whatsapp:'',openTime:'',closeTime:'',deliveryFee:null,specialHours:[]},...read('saborNordesteBusiness', {})};
  const publicPageUrl = new URL(location.href);
  publicPageUrl.hash = '';
  const publicPageLink = publicPageUrl.href;
  const defaultOgImage = new URL('capa-whatsapp.jpg', publicPageLink).href;
  const legacyOgControls=document.createElement('div');legacyOgControls.className='og-settings';legacyOgControls.innerHTML='<h3>Prévia do link de divulgação</h3><p>Veja a imagem e o título usados ao compartilhar o link.</p><label>Endereço da imagem da prévia<input id="editOgImage" type="url" placeholder="https://..."></label><label>Título da prévia pública<input id="editOgTitle" maxlength="90" placeholder="Nome exibido ao compartilhar"></label><div class="og-preview"><img id="ogImagePreview" alt="Imagem da prévia de divulgação"><span id="ogPreviewEmpty" hidden>Imagem indisponível</span><b id="ogTitlePreview"></b></div>';$('#identityForm').append(legacyOgControls);
  $('#editOgImage').value=business.ogImage||defaultOgImage;$('#editOgTitle').value=business.ogTitle||'';
  function applyOgPreview(imageUrl = business.ogImage || defaultOgImage) {
    const normalized = String(imageUrl || '').trim();
    const imageMeta = document.querySelector('meta[property="og:image"]');
    const secureMeta = document.querySelector('meta[property="og:image:secure_url"]');
    const titleMeta = document.querySelector('meta[property="og:title"]');
    const descriptionMeta = document.querySelector('meta[property="og:description"]');
    const title = business.ogTitle || business.name || 'Assis Serviços Digitais';
    const description = business.tagline || 'Serviços digitais. Faça seu pedido online!';
    if (imageMeta) imageMeta.content = normalized;
    if (secureMeta) secureMeta.content = normalized;
    if (titleMeta) titleMeta.content = title;
    if (descriptionMeta) descriptionMeta.content = description;
    const preview = $('#ogImagePreview');
    const empty = $('#ogPreviewEmpty');
    const titlePreview = $('#ogTitlePreview');
    if (preview && empty && titlePreview) {
      preview.hidden = !normalized;
      preview.src = normalized;
      empty.hidden = Boolean(normalized);
      titlePreview.textContent = title;
    }
  }
  applyOgPreview();
  if (business.name === 'ASSIS SERVIÇOS DIGITAIS') business.name = 'LANCHONETE SABOR DO NORDESTE';
  if (business.tagline.startsWith('Impressão, criatividade')) business.tagline = 'Pizzas artesanais com sabor e tradição nordestina.';
  let ownerPassword = localStorage.getItem('saborNordesteOwnerPassword') || '1410';
  let category = 'Todos';
  let searchTerm = '';
  let cart = [];
  let selectedDishId = null;
  let heroTransparencyPreview = null;
  let toastTimer;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let speechRecognition = null;
  let pendingInstallPrompt = null;
  const installPrompt = $('#installPrompt');
  let installAppName = String(business.installAppName || read('assisInstallAppName', 'Sabor do Nordeste')).trim() || 'Sabor do Nordeste';
  let hideInstallPrompt = Boolean(read('assisHideInstallPrompt', false));
  function applyInstallAppName() {
    const title = installAppName;
    installPrompt.querySelector('#installPromptTitle').textContent = `Instale ${title}`;
    installPrompt.querySelector('span:not(.install-prompt-icon)').textContent = `Instale ${title} e acompanhe as novidades da vitrine.`;
    $('#installHelpDialog h2').textContent = `Instale ${title}`;
    document.querySelector('meta[name="apple-mobile-web-app-title"]').content = title.slice(0, 15);
    const manifestLink = document.querySelector('link[rel="manifest"]');
    const appUrl = new URL('./', location.href).href;
    const manifest = {id:appUrl,name:title,short_name:title.slice(0,12),description:`Acesse ${title} no seu celular.`,lang:'pt-BR',start_url:appUrl,scope:appUrl,display:'standalone',background_color:'#fff8ed',theme_color:'#a83220',icons:[{src:new URL('icon.ico', appUrl).href,sizes:'16x16 32x32 48x48',type:'image/x-icon',purpose:'any maskable'}]};
    manifestLink.href = `data:application/manifest+json,${encodeURIComponent(JSON.stringify(manifest))}`;
  }
  applyInstallAppName();
  const installHelpDialog = $('#installHelpDialog');
  const isInstalledApp = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (!isInstalledApp && !hideInstallPrompt) installPrompt.hidden = false;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pendingInstallPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    pendingInstallPrompt = null;
    installPrompt.hidden = true;
    toast('Aplicativo instalado com sucesso!');
  });
  $('#installApp').addEventListener('click', async () => {
    if (pendingInstallPrompt) {
      pendingInstallPrompt.prompt();
      await pendingInstallPrompt.userChoice;
      pendingInstallPrompt = null;
      return;
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    $('#installHelpText').textContent = isIOS
      ? 'No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.'
      : 'Abra o menu do navegador e escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.';
    installHelpDialog.showModal();
  });
  $('#dismissInstall').addEventListener('click', () => {
    installPrompt.hidden = true;
  });
  $('#installHelpClose').addEventListener('click', () => installHelpDialog.close());
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' }).then(registration => {
        const checkForUpdates = () => registration.update().catch(error => console.error('Falha ao buscar atualização:', error));
        checkForUpdates();
        window.addEventListener('focus', checkForUpdates);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdates(); });
      }).catch(error => console.error('Falha ao preparar o aplicativo para instalação:', error));
    });
  }
  const money = value => Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const dishNameCollator=new Intl.Collator('pt-BR',{sensitivity:'base',numeric:true});
  const compareDishNames=(a,b)=>dishNameCollator.compare(String(a.name||'').trim(),String(b.name||'').trim());
  const normalizeCategory = value => String(value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
  const isSpecialCategory = value => normalizeCategory(value) === 'especial do dia';
  const isServiceCategory = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').includes('servic');
  const fallbackPhoto = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540"><rect width="800" height="540" fill="#fff4df"/><rect x="210" y="100" width="380" height="280" rx="22" fill="#a83220"/><circle cx="400" cy="240" r="95" fill="#e7a83e"/><path d="M310 240h180M400 150v180" stroke="#fff4df" stroke-width="12"/><text x="400" y="465" text-anchor="middle" fill="#722518" font-family="sans-serif" font-size="25" font-weight="700">SABOR DO NORDESTE</text></svg>');
  document.addEventListener('error', event => {
    const image = event.target;
    if (image instanceof HTMLImageElement && image.src !== fallbackPhoto) {
      image.src = fallbackPhoto;
      image.classList.add('photo-fallback');
    }
  }, true);
  let dishRevision=0,dishSyncQueue=Promise.resolve(true),lastCatalogSyncError="",catalogSyncBusy=0;
  let catalogPending=localStorage.getItem('saborNordesteCatalogPending')==='1';
  function markCatalogPending(value){
    catalogPending=value;
    try{if(value)localStorage.setItem('saborNordesteCatalogPending','1');else localStorage.removeItem('saborNordesteCatalogPending');}
    catch(error){console.error('Não foi possível registrar a sincronização pendente:',error);}
  }
  async function syncCatalogToDrive(snapshot,revision){
    const check=await fetch(API_URL,{cache:'no-store'});
    if(!check.ok)throw new Error('Apps Script indisponível');
    const capability=await check.json();
    if(capability.imageStorage!=='drive-v1')throw new Error('Publique a nova versão do Apps Script para ativar o Drive');
    if(capability.driveAccounts!=='v1')throw new Error('Publique o script.txt atualizado para ativar as contas Google Drive');
    const operation=Date.now()+'_'+Math.random().toString(36).slice(2);
    await fetch(API_URL,{
      method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'saveDishes',revision:operation,dishes:snapshot})
    });
    let status;
    for(let attempt=0;attempt<120;attempt++){
      const response=await fetch(catalogEndpoint('catalogStatus',{revision:operation}),{cache:'no-store'});
      if(!response.ok)throw new Error('Falha ao consultar a sincronização');
      status=await response.json();
      if(status.status==='ok')break;
      if(status.status==='error'||status.status==='invalid')throw new Error(status.message||'Falha ao gravar no Drive');
      await new Promise(resolve=>setTimeout(resolve,1500));
    }
    if(status?.status!=='ok')throw new Error('A sincronização demorou demais');
    if(revision===dishRevision){
      const response=await fetch(API_URL,{cache:'no-store'});
      const data=await response.json();
      if(!response.ok||!Array.isArray(data.dishes))throw new Error('Não foi possível confirmar o catálogo');
      if(revision===dishRevision){
        await writeCatalog(data.dishes);
        if(revision===dishRevision){
          dishes=data.dishes;markCatalogPending(false);render();
          if($('#adminDialog').open)renderAdmin();
        }
      }
    }
    return true;
  }
  function queueCatalogSync(snapshot,revision){
    catalogSyncBusy++;
    const task=dishSyncQueue.then(()=>{lastCatalogSyncError='';return syncCatalogToDrive(snapshot,revision);});
    dishSyncQueue=task.catch(error=>{
      lastCatalogSyncError=error.message||'Falha de conexao';
      console.error('Falha ao sincronizar fotos com o Drive:',error);
      toast('Catálogo salvo neste aparelho. Sincronização pendente: '+error.message);
      return false;
    }).finally(()=>{catalogSyncBusy--;});
    return dishSyncQueue;
  }
  function retryPendingCatalog(){
    if(catalogPending&&!catalogSyncBusy&&navigator.onLine!==false){
      queueCatalogSync(structuredClone(dishes),dishRevision);
    }
  }
  async function migrateLegacyCatalogPhotos(){
    if(catalogPending){retryPendingCatalog();return;}
    if(catalogSyncBusy||!dishes.some(dish=>dishImages(dish).some(image=>typeof image==='string'&&image.startsWith('data:image/'))))return;
    try{await save();}catch(error){console.error('Falha ao migrar fotos antigas:',error);}
  }
  window.addEventListener('online',retryPendingCatalog);
  async function syncToSheet(payload) {
    if (!API_URL) return;
    try {
      await fetch(API_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
    } catch (error) {
      console.error('Erro ao enviar dados para a planilha:', error);
      toast('Salvo neste aparelho, mas não foi possível sincronizar com a nuvem.');
    }
  }
  async function loadFromSheet() {
    if (!API_URL) return;
    const startingDishRevision=dishRevision;
    try {
      const response = await fetch(API_URL, { method: 'GET', cache: 'no-store' });
      if (!response.ok) throw new Error(`Resposta HTTP ${response.status}`);
      const data = await response.json();
      let changed = false;
      if (!catalogPending && dishRevision===startingDishRevision && data.initialized !== false && Array.isArray(data.dishes)) { dishes = data.dishes; await writeCatalog(dishes); changed = true; }
      if (catalogPending && data.imageStorage==='drive-v1') queueCatalogSync(structuredClone(dishes),dishRevision);
      if (data.initialized !== false && data.business && typeof data.business === 'object' && !Array.isArray(data.business)) { business = { ...business, ...data.business }; localStorage.setItem('saborNordesteBusiness', JSON.stringify(business)); if (business.visualSettings && typeof business.visualSettings === 'object') { visualSettings = { ...visualSettings, ...business.visualSettings }; localStorage.setItem('assisVisualSettings', JSON.stringify(visualSettings)); } if (typeof business.installAppName === 'string' && business.installAppName.trim()) { installAppName = business.installAppName.trim(); localStorage.setItem('assisInstallAppName', JSON.stringify(installAppName)); applyInstallAppName(); } changed = true; }
      if (changed) { render(); applyVisualSettings(); applyFooterSloganSetting(); }
    } catch (error) { console.error('Erro ao carregar dados da planilha:', error); }
  }
  const save = async () => {
    const snapshot=structuredClone(dishes);
    const revision=++dishRevision;
    await writeCatalog(snapshot);
    markCatalogPending(true);
    queueCatalogSync(snapshot,revision);
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function toast(message){
    const element=$('#toast');
    element.textContent=message;
    element.classList.add('show');
    const panel=$('#adminDialog');
    const savedMessages=['Configurações salvas!','Horário salvo!','Aparência salva!','Produto adicionado à vitrine!','Produto atualizado!','Período de Especial do dia salvo.','Senha alterada com sucesso!'];
    if(panel?.open && savedMessages.includes(message))panel.close();
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>element.classList.remove('show'),2300);
  }
  let detailImages=[];let detailImageIndex=0;
  function dishImages(dish){return [...new Set([...(Array.isArray(dish.images)?dish.images:[]),dish.image].filter(Boolean))].slice(0,5);}
  const driveImageCache=new Map(),driveImagePending=new Set(),driveImageFailures=new Map(),driveImageQueue=[];
  const drivePhotoPlaceholder='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" fill="#e8e4d9"/><path d="M35 55l17-19 11 12 9-10 14 17z" fill="#c6c0b3"/><circle cx="72" cy="27" r="6" fill="#c6c0b3"/></svg>');
  let drivePhotoDb;
  function openDrivePhotoDb(){
    if(!drivePhotoDb)drivePhotoDb=new Promise(resolve=>{
      try{
        if(!window.indexedDB){resolve(null);return;}
        const request=indexedDB.open('saborNordesteDrivePhotos',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('photos');
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>resolve(null);
        request.onblocked=()=>resolve(null);
      }catch(error){resolve(null);}
    });
    return drivePhotoDb;
  }
  async function readDrivePhoto(id){
    try{
      const db=await openDrivePhotoDb();
      if(!db)return null;
      return await new Promise(resolve=>{
        const request=db.transaction('photos','readonly').objectStore('photos').get(id);
        request.onsuccess=()=>resolve(request.result||null);
        request.onerror=()=>resolve(null);
      });
    }catch(error){return null;}
  }
  async function writeDrivePhoto(id,data){
    try{
      const db=await openDrivePhotoDb();
      if(!db)return;
      const tx=db.transaction('photos','readwrite');
      tx.objectStore('photos').put(data,id);
      tx.onerror=()=>{};
    }catch(error){/* O navegador pode não permitir armazenamento local. */}
  }
  let activeDriveImages=0;
  function catalogEndpoint(action,params={}){
    const url=new URL(API_URL);
    url.searchParams.set('action',action);
    Object.entries(params).forEach(([key,value])=>url.searchParams.set(key,value));
    return url.href;
  }
  function pumpDriveImages(){
    while(activeDriveImages<5&&driveImageQueue.length){
      const id=driveImageQueue.shift();
      activeDriveImages++;
      readDrivePhoto(id).then(async cached=>{
          if(cached?.startsWith('data:image/'))return cached;
          const response=await fetch(catalogEndpoint('catalogImage',{fileId:id}),{cache:'no-store'});
          if(!response.ok)throw new Error('Falha ao carregar foto');
          const result=await response.json();
          if(!result.data?.startsWith('data:image/'))throw new Error('Foto indisponível');
          void writeDrivePhoto(id,result.data);
          return result.data;
        }).then(data=>{
          driveImageCache.set(id,data);
          document.querySelectorAll('img[data-drive-id]').forEach(image=>{if(image.dataset.driveId===id)image.src=data;});
        })
        .catch(error=>{console.error('Falha ao carregar foto do Drive:',error);driveImageFailures.set(id,Date.now());})
        .finally(()=>{activeDriveImages--;driveImagePending.delete(id);pumpDriveImages();});
    }
  }
  function driveImageId(ref){
    const match=typeof ref==='string'&&ref.match(/^drive:([A-Za-z0-9_-]+(?::[A-Za-z0-9_-]+)?)$/);
    return match?match[1]:null;
  }
  function dishImageSource(ref,load=true){
    const id=driveImageId(ref);
    if(!id)return ref||fallbackPhoto;
    if(driveImageCache.has(id))return driveImageCache.get(id);
    if(load&&!driveImagePending.has(id)&&(!driveImageFailures.has(id)||Date.now()-driveImageFailures.get(id)>30000)){
      driveImagePending.add(id);driveImageQueue.push(id);pumpDriveImages();
    }
    return drivePhotoPlaceholder;
  }
  function dishImageAttributes(ref){
    const id=driveImageId(ref);
    return 'src="'+esc(dishImageSource(ref,false))+'"'+(id?' data-drive-id="'+id+'"':'');
  }
  const drivePhotoObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      const image=entry.target;
      drivePhotoObserver.unobserve(image);
      if(image.dataset.driveId)image.src=dishImageSource('drive:'+image.dataset.driveId);
    });
  },{rootMargin:'350px'}):null;
  function watchDrivePhotos(node){
    if(node.nodeType!==1)return;
    const images=[...(node.matches('img[data-drive-id]')?[node]:[]),...node.querySelectorAll('img[data-drive-id]')];
    images.forEach(image=>{
      if(drivePhotoObserver)drivePhotoObserver.observe(image);
      else image.src=dishImageSource('drive:'+image.dataset.driveId);
    });
  }
  function stopWatchingDrivePhotos(node){
    if(node.nodeType!==1||!drivePhotoObserver)return;
    if(node.matches('img[data-drive-id]'))drivePhotoObserver.unobserve(node);
    node.querySelectorAll('img[data-drive-id]').forEach(image=>drivePhotoObserver.unobserve(image));
  }
  const drivePhotoMutations=new MutationObserver(records=>{
    records.forEach(record=>{
      record.removedNodes.forEach(stopWatchingDrivePhotos);
      record.addedNodes.forEach(watchDrivePhotos);
    });
  });
  drivePhotoMutations.observe(document.body,{childList:true,subtree:true});
  function setDishImage(image,ref){
    const id=driveImageId(ref);
    if(id)image.dataset.driveId=id;else delete image.dataset.driveId;
    image.src=dishImageSource(ref);
  }
  function render(){
    const hero=$('.hero');
    hero.classList.toggle('has-custom-image',Boolean(business.heroImage));
    hero.style.backgroundImage=business.heroImage?`url("${business.heroImage}")`:'';
    hero.style.backgroundPosition=`center ${Number(business.heroPosition??50)}%`;
    hero.style.setProperty('--hero-transparency',String((heroTransparencyPreview??Math.min(100,Math.max(0,Number(business.heroTransparency)||0)))/100));
    $('#businessName').innerHTML=esc(business.name).replace(/\s+/, '<br><em>')+'</em>';
    $('.brand p').textContent=business.tagline;
    const address=$('#businessAddress');
    address.textContent=business.address||'';
    address.hidden=!business.address||visualSettings.footerAddressEnabled===false;
    let footerPhone=$('#businessPhone');
    if(!footerPhone){footerPhone=document.createElement('p');footerPhone.id='businessPhone';$('#businessAddress').after(footerPhone);}
    const phoneDigits=String(business.whatsapp||'').replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
    const formattedPhone=phoneDigits.length===11?`(${phoneDigits.slice(0,2)}) ${phoneDigits.slice(2,7)}-${phoneDigits.slice(7)}`:phoneDigits.length===10?`(${phoneDigits.slice(0,2)}) ${phoneDigits.slice(2,6)}-${phoneDigits.slice(6)}`:'';
    footerPhone.textContent=formattedPhone;
    footerPhone.hidden=!formattedPhone||visualSettings.footerPhoneEnabled===false;
    renderBusinessHours();
    const now=Date.now();
    // Mostra categorias com itens cadastrados. O Especial do dia precisa
    // ter pelo menos um item disponível no período programado.
    const visibleCategories=customCategories.filter(name=>dishes.some(dish=>
      normalizeCategory(dish.category)===normalizeCategory(name)&&
      (!isSpecialCategory(name)||isDishAvailable(dish,now))
    ));
    const categories=['Todos',...new Set(visibleCategories)];
    if(!categories.includes(category)) category='Todos';
    $('#categories').innerHTML=categories.map(item=>`<button class="category-chip ${item===category?'active':''}" data-category="${esc(item)}">${esc(item)}</button>`).join('');
    const query=searchTerm.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
    const filtered=dishes.filter(dish=>isDishAvailable(dish,now)&&visibleCategories.some(name=>normalizeCategory(name)===normalizeCategory(dish.category))&&(category==='Todos'||normalizeCategory(dish.category)===normalizeCategory(category))&&(!query||[dish.name,dish.category,dish.description,dish.ingredients].some(value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').includes(query)))).sort(compareDishNames);
    $('#foodGrid').innerHTML=filtered.length?filtered.map(dish=>{
      return `<article class="food-card ${dish.outOfStock?'out-of-stock':''}" tabindex="0" role="button" data-food="${esc(dish.id)}" aria-label="${dish.outOfStock?'Em falta. ':''}Ver ${esc(dish.name)}">
        <img class="food-photo" ${dishImageAttributes(dish.image)} alt="${esc(dish.name)}" loading="lazy">
        ${dishImages(dish).length>1?`<span class="food-photo-count">${dishImages(dish).length} fotos</span>`:''}
        <div class="food-info"><span class="food-category">${esc(dish.category)}</span><h3 class="food-name">${esc(dish.name)}</h3>
        ${dish.outOfStock?'<span class="stock-badge">Em falta</span>':''}
        <div class="food-bottom"><strong class="food-price">${money(dish.price)}</strong><span class="food-more" aria-hidden="true">+</span></div></div>
      </article>`;
    }).join(''):`<div class="empty-state"><b>${query?'Nenhum resultado encontrado':'Novidades em breve'}</b>${query?'Tente buscar outro produto ou serviço.':'Ainda não há itens nesta categoria.'}</div>`;
  }
  function scheduleTime(value,isEnd=false){
    if(value instanceof Date)return value.getTime();
    if(typeof value==='number')return value;
    const text=String(value??'').trim();
    if(!text)return NaN;
    // datetime-local values have no timezone and must be interpreted in the
    // visitor's local time. Accept persisted ISO values and legacy date formats too.
    const localMatch=text.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if(localMatch){
      const [,year,month,day,hour,minute,second='0']=localMatch;
      const date=new Date(Number(year),Number(month)-1,Number(day),Number(hour),Number(minute),Number(second),isEnd?999:0);
      if(date.getFullYear()!==Number(year)||date.getMonth()!==Number(month)-1||date.getDate()!==Number(day))return NaN;
      return date.getTime();
    }
    const parsed=Date.parse(text);
    return Number.isFinite(parsed)?parsed:NaN;
  }
  function isScheduleActive(schedule,now=Date.now()){
    if(!schedule?.start||!schedule?.end)return false;
    const start=scheduleTime(schedule.start),end=scheduleTime(schedule.end,true);
    return Number.isFinite(start)&&Number.isFinite(end)&&now>=start&&now<=end;
  }
  function isDishAvailable(dish,now=Date.now()){
    if(!isSpecialCategory(dish.category))return true;
    const ownSchedule=dish.specialSchedule;
    const hasOwnSchedule=ownSchedule&&ownSchedule.start&&ownSchedule.end;
    return isScheduleActive(hasOwnSchedule?ownSchedule:categorySchedules['Especial do dia'],now);
  }

  const weekDays=['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
  const weekOrder=[1,2,3,4,5,6,0];
  function businessDateKey(day){return [day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');}
  function hoursForDay(day){
    const special=(business.specialHours||[]).find(item=>item.date===businessDateKey(day));
    if(special)return {...special,special:true};
    return business.weeklyHours?.[day.getDay()] ?? {openTime:business.openTime,closeTime:business.closeTime,closed:false};
  }
  function hoursInterval(day){
    const hours=hoursForDay(day);
    if(hours.closed||!hours.openTime||!hours.closeTime)return null;
    const [oh,om]=hours.openTime.split(':').map(Number),[ch,cm]=hours.closeTime.split(':').map(Number);
    if(![oh,om,ch,cm].every(Number.isFinite))return null;
    const start=new Date(day),end=new Date(day);
    start.setHours(oh,om,0,0);end.setHours(ch,cm,0,0);
    if(end<=start)end.setDate(end.getDate()+1);
    return {start,end};
  }
  function isBusinessOpen(now=new Date()){
    const yesterday=new Date(now);yesterday.setDate(yesterday.getDate()-1);
    return [now,yesterday].some(day=>{const interval=hoursInterval(day);return interval&&now>=interval.start&&now<interval.end;});
  }
  function nextBusinessOpening(now){
    for(let offset=0;offset<=8;offset++){
      const day=new Date(now);day.setDate(day.getDate()+offset);
      const interval=hoursInterval(day);
      if(interval&&interval.start>now)return interval.start;
    }
    return null;
  }
  function renderWeeklyHours(){
    document.querySelectorAll('#weeklyHours [data-day]').forEach(row=>{
      const hours=business.weeklyHours?.[row.dataset.day] ?? {openTime:business.openTime,closeTime:business.closeTime};
      const closed=row.querySelector('[data-closed]');
      closed.checked=Boolean(hours.closed);
      const opening=row.querySelector('[data-open]'),closing=row.querySelector('[data-close]');
      opening.value=hours.openTime||'';closing.value=hours.closeTime||'';
      [opening,closing].forEach(input=>{input.disabled=closed.checked;input.required=!closed.checked;});
    });
  }
  $('#weeklyHours').addEventListener('change',event=>{
    if(!event.target.matches('[data-closed]'))return;
    event.target.closest('[data-day]').querySelectorAll('input[type="time"]').forEach(input=>{input.disabled=event.target.checked;input.required=!event.target.checked;});
  });
  function renderBusinessHours(){const badge=$('#openBadge');const now=new Date();const dateKey=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;const special=hoursForDay(now);const openTime=special.openTime;const closeTime=special.closeTime;const isOpen=isBusinessOpen(now);if(special?.closed){badge.innerHTML='<i></i> Fechado hoje';}else if(!openTime||!closeTime){badge.innerHTML=`<i></i> Horário não informado`;}else{badge.innerHTML=`<i></i> ${isOpen?'Aberto agora':'Fechado'} · ${openTime} às ${closeTime}${special.special?' · especial':''}`;}badge.classList.toggle('closed',!isOpen);const addButton=$('#addToCart');const selected=dishes.find(item=>item.id===selectedDishId);const usesDishSchedule=isSpecialCategory(selected?.category);const available=usesDishSchedule?isDishAvailable(selected):isOpen;addButton.disabled=!available;addButton.setAttribute('aria-disabled',String(!available));addButton.classList.toggle('closed-hours',!available);if(available){addButton.innerHTML='Adicionar à solicitação <span>＋</span>';addButton.removeAttribute('aria-label');}else{const next=usesDishSchedule?null:nextBusinessOpening(now);if(next){const seconds=Math.max(0,Math.floor((next-now)/1000));const hours=Math.floor(seconds/3600);const minutes=Math.floor((seconds%3600)/60);const remaining=seconds%60;const clock=`${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(remaining).padStart(2,'0')}`;addButton.innerHTML=`Adicionar à solicitação <span class="closed-countdown">◷ ${clock}</span>`;addButton.setAttribute('aria-label',`Adicionar à solicitação indisponível. Abre em ${clock}`);}else{addButton.innerHTML=`Adicionar à solicitação <span class="closed-countdown">◷ ${usesDishSchedule?'Fora do período':'Horário indisponível'}</span>`;addButton.setAttribute('aria-label',usesDishSchedule?'Adicionar à solicitação indisponível. Fora do período programado':'Adicionar à solicitação indisponível. Horário de abertura não informado');}}}
  function updateDetailGallery(){const image=$('#detailImage');setDishImage(image,detailImages[detailImageIndex]);$('#detailImageCount').textContent=`${detailImageIndex+1} / ${detailImages.length}`;$('#detailImageCount').hidden=detailImages.length<2;$('#detailPrevious').hidden=detailImages.length<2;$('#detailNext').hidden=detailImages.length<2;}
  $('#detailPrevious').addEventListener('click',()=>{detailImageIndex=(detailImageIndex+detailImages.length-1)%detailImages.length;updateDetailGallery();});$('#detailNext').addEventListener('click',()=>{detailImageIndex=(detailImageIndex+1)%detailImages.length;updateDetailGallery();});
  function showDish(id){
    const dish=dishes.find(item=>item.id===id);
    if(!dish)return;
    detailImages=dishImages(dish);
    detailImageIndex=0;
    $('#detailImage').alt=dish.name;
    updateDetailGallery();
    $('#detailCategory').textContent=dish.category.toUpperCase();
    $('#detailName').textContent=dish.name;
    $('#detailDescription').textContent=dish.description||'';
    $('#detailIngredients').textContent=dish.ingredients;
    $('#detailPrice').textContent=money(dish.price);
    $('#foodDialog').querySelector('.stock-notice')?.remove();
    const addButton=$('#addToCart');
    const unavailable=Boolean(dish.outOfStock);
    const affiliate=isAffiliateCategory(dish.category);
    const service=isServiceCategory(dish.category);
    const affiliateLink=String(dish.affiliateUrl||'').trim();
    addButton.hidden=unavailable||affiliate||service||isCategoryActionHidden(dish.category,'add');
    if(unavailable)$('#detailPrice').insertAdjacentHTML('afterend','<p class="stock-notice">Este produto está em falta no momento.</p>');
    const order=$('#whatsappOrder');
    order.classList.remove('primary-button','whatsapp-button');
    order.removeAttribute('target');
    order.removeAttribute('rel');
    if(affiliate){
      order.hidden=unavailable||!affiliateLink||isCategoryActionHidden(dish.category,'buy');
      if(!order.hidden){
        order.href=affiliateLink;
        order.target='_blank';
        order.rel='noopener noreferrer';
        order.className='primary-button whatsapp-button';
        order.textContent='Comprar agora';
      }else{
        order.removeAttribute('href');
        order.textContent='';
      }
      $('#foodDialog').showModal();
      return;
    }
    const phone=String(business.whatsapp||'').replace(/\D/g,'');
    order.hidden=unavailable||phone.length<10||isCategoryActionHidden(dish.category,'whatsapp');
    if(!order.hidden){
      const number=phone.startsWith('55')?phone:`55${phone}`;
      const message=service
        ? `Olá! Tenho interesse no serviço ${dish.name}. Pode me passar mais informações?`
        : `Olá! Tenho interesse em ${dish.name} — ${money(dish.price)}. Pode me passar mais informações?`;
      order.href=`https://wa.me/${number}?text=${encodeURIComponent(message)}`;
      order.className='primary-button whatsapp-button';
      order.textContent=service?'Perguntar sobre o serviço ↗':'Perguntar pelo WhatsApp ↗';
    }else{
      order.removeAttribute('href');
      order.textContent='';
    }
    renderBusinessHours();
    $('#foodDialog').showModal();
  }
  $('#whatsappOrder').addEventListener('click',event=>{
    const order=event.currentTarget;
    if(order.hidden||!order.href)return;
    const selected=dishes.find(item=>item.id===selectedDishId);if(selected&&!isDishAvailable(selected)){event.preventDefault();event.stopImmediatePropagation();$('#foodDialog').close();render();toast('Este Especial do dia está fora do período programado.');return;}
    if(order.target==='_blank')return;
    event.preventDefault();
    window.location.assign(order.href);
  });
  const adminSearchBox=document.createElement('div');
  adminSearchBox.className='admin-search-box';
  adminSearchBox.innerHTML='<h3>Produtos cadastrados</h3><label for="adminDishSearch">Buscar produto</label><input id="adminDishSearch" type="search" placeholder="Nome ou categoria" autocomplete="off"><small id="adminSearchCount" aria-live="polite"></small>';
  $('#adminList').before(adminSearchBox);
  const normalizeAdminSearch=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
  function renderAdmin(){
    const query=normalizeAdminSearch($('#adminDishSearch').value);
    const matches=dishes.filter(dish=>normalizeAdminSearch(`${dish.name} ${dish.category}`).includes(query)).sort(compareDishNames);
    $('#adminSearchCount').textContent=`${matches.length} de ${dishes.length} produtos`;
    $('#adminList').innerHTML=matches.length?matches.map(dish=>`<div class="admin-row"><img class="admin-thumb" ${dishImageAttributes(dish.image)} alt=""><div class="admin-row-copy"><b>${esc(dish.name)}</b><small>${money(dish.price)} · ${esc(dish.category)}${dish.outOfStock?' · Em falta':''}</small></div><div class="admin-actions"><button data-stock="${esc(dish.id)}">${dish.outOfStock?'Marcar disponível':'Marcar em falta'}</button><button data-edit="${esc(dish.id)}">Editar</button><button class="delete" data-delete="${esc(dish.id)}">Excluir</button></div></div>`).join(''): `<div class="empty-state">${dishes.length?'Nenhum produto encontrado.':'Sua vitrine está vazia. Cadastre o primeiro produto acima.'}</div>`;
  }
  $('#adminDishSearch').addEventListener('input',renderAdmin);
  function openAdmin(){renderAdmin();$('#adminDialog').showModal();void migrateLegacyCatalogPhotos();}
  const adminDialog = $('#adminDialog');
  const enhanceAdminVoiceFields = () => {
    adminDialog.querySelectorAll('.admin-panel:not(#panel-visual) input[type="color"], .admin-panel:not(#panel-visual) textarea:disabled').forEach(field => {
      if (field.dataset.voiceReady) return;
      field.dataset.voiceReady = 'true';
      const wrapper = document.createElement('span');
      wrapper.className = 'admin-voice-field';
      field.parentNode.insertBefore(wrapper, field);
      wrapper.append(field);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'admin-voice-button';
      button.title = 'Preencher por voz';
      button.setAttribute('aria-label', 'Preencher este campo por voz');
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8"></path></svg>';
      button.addEventListener('click', () => {
        if (!SpeechRecognition) { toast('O ditado por voz não é compatível com este navegador.'); return; }
        const recognition = new SpeechRecognition();
        recognition.lang = 'pt-BR';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        button.classList.add('listening');
        button.title = 'Ouvindo...';
        recognition.addEventListener('result', event => {
          const transcript = event.results?.[0]?.[0]?.transcript?.trim();
          if (!transcript) return;
          let value = transcript;
          if (field.type === 'number') {
            const numeric = transcript.replace(/\s/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
            if (numeric) value = numeric[0];
          } else if (field.type === 'time') {
            const time = transcript.match(/\b(\d{1,2})(?:[:h ]\s*(\d{2}))?\b/i);
            if (time) value = `${time[1].padStart(2, '0')}:${(time[2] || '00').padStart(2, '0')}`;
          } else if (field.type === 'date') {
            const date = transcript.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/);
            if (date) value = `${date[3]}-${date[2].padStart(2, '0')}-${date[1].padStart(2, '0')}`;
          } else if (field.value && field.selectionStart !== undefined) {
            const start = field.selectionStart, end = field.selectionEnd;
            field.setRangeText(`${field.value ? ' ' : ''}${transcript}`, start, end, 'end');
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.focus();
            return;
          }
          field.value = value;
          field.dispatchEvent(new Event('input', { bubbles: true }));
          field.dispatchEvent(new Event('change', { bubbles: true }));
          field.focus();
        });
        recognition.addEventListener('error', event => {
          if (event.error !== 'no-speech' && event.error !== 'aborted') toast(event.error === 'not-allowed' ? 'Permita o acesso ao microfone para ditar.' : 'Não foi possível reconhecer a voz. Tente novamente.');
        });
        recognition.addEventListener('end', () => { button.classList.remove('listening'); button.title = 'Preencher por voz'; });
        try { recognition.start(); } catch (error) { button.classList.remove('listening'); if (error.name !== 'InvalidStateError') throw error; }
      });
      wrapper.append(button);
    });
  };
  const voiceFieldObserver = new MutationObserver(enhanceAdminVoiceFields);
  voiceFieldObserver.observe(adminDialog, { childList: true, subtree: true });
  enhanceAdminVoiceFields();
  function resetDishForm(){
    $('#dishForm').reset();
    for(const id of ['dishId','dishName','dishPrice','dishAffiliateUrl','dishDescription','dishIngredients','dishGalleryInput','dishCameraInput']){
      document.getElementById(id).value='';
    }
    const categorySelect=$('#dishCategory');
    categorySelect.selectedIndex=categorySelect.options[0]?.disabled?0:-1;
    selectedDishPhotos=[];
    removedDishPhotoIndexes=new Set();
    $('#dishPhotoPreview').replaceChildren();
    $('#saveDish').innerHTML='Adicionar produto <span>＋</span>';
    $('#cancelEdit').hidden=true;
    updateAffiliateField();
  }
  function isAffiliateCategory(value){return String(value||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR')==='afiliado';}
  function setSplitDateTime(prefix,value){const [date='',time='']=String(value||'').split('T');$(`#${prefix}Date`).value=date;$(`#${prefix}Time`).value=time.slice(0,5);}
  function getSplitDateTime(prefix){const date=$(`#${prefix}Date`).value;const time=$(`#${prefix}Time`).value;return date&&time?`${date}T${time}`:'';}
  function updateAffiliateField(){const active=isAffiliateCategory($('#dishCategory').value);$('#affiliateUrlField').hidden=!active;$('#dishAffiliateUrl').required=active;$('#dishAffiliateUrl').disabled=!active;const special=$('#dishCategory').value==='Especial do dia';$('#dishSpecialSchedule').hidden=!special;['dishSpecialStartDate','dishSpecialStartTime','dishSpecialEndDate','dishSpecialEndTime'].forEach(id=>{ $(`#${id}`).required=special;$(`#${id}`).disabled=!special; });if(special){const dish=dishes.find(item=>item.id===$('#dishId').value);const schedule=dish?.specialSchedule||categorySchedules['Especial do dia']||{};setSplitDateTime('dishSpecialStart',schedule.start);setSplitDateTime('dishSpecialEnd',schedule.end);}else{setSplitDateTime('dishSpecialStart','');setSplitDateTime('dishSpecialEnd','');}}
  function editDish(id){const dish=dishes.find(item=>item.id===id);if(!dish)return;selectedDishPhotos=[];removedDishPhotoIndexes=new Set();$('#dishGalleryInput').value='';$('#dishCameraInput').value='';if(![...$('#dishCategory').options].some(option=>option.value===dish.category))$('#dishCategory').add(new Option(dish.category,dish.category));$('#dishId').value=id;$('#dishName').value=dish.name;$('#dishPrice').value=dish.price;$('#dishCategory').value=dish.category;$('#dishAffiliateUrl').value=dish.affiliateUrl||'';updateAffiliateField();$('#dishDescription').value=dish.description||'';$('#dishIngredients').value=dish.ingredients;renderDishPhotoPreview();$('#saveDish').innerHTML='Salvar alterações <span>✓</span>';$('#cancelEdit').hidden=false;$('#dishName').focus();}
  function renderDishPhotoPreview(){const holder=$('#dishPhotoPreview');holder.replaceChildren();const existing=dishes.find(dish=>dish.id===$('#dishId').value);const current=existing?dishImages(existing):[];const photos=[...current.map((src,index)=>({src,kind:'existing',index})),...selectedDishPhotos.map((file,index)=>({src:URL.createObjectURL(file),kind:'new',index}))];if(!photos.length)return;const title=document.createElement('small');title.textContent=`${photos.length} de 5 fotos`;holder.append(title);for(const photo of photos){if(photo.kind==='existing'&&removedDishPhotoIndexes.has(photo.index))continue;const item=document.createElement('span');item.className='dish-photo-item';const img=document.createElement('img');if(photo.kind==='new'){img.onload=img.onerror=()=>URL.revokeObjectURL(photo.src);}setDishImage(img,photo.src);img.alt='Prévia da foto do produto';const remove=document.createElement('button');remove.type='button';remove.className='dish-photo-remove';remove.dataset.removePhoto=photo.kind;remove.dataset.photoIndex=photo.index;remove.setAttribute('aria-label','Remover esta foto');remove.title='Remover esta foto';remove.textContent='×';item.append(img,remove);holder.append(item);}}
  $('#dishPhotoPreview').addEventListener('click',event=>{const button=event.target.closest('[data-remove-photo]');if(!button)return;const index=Number(button.dataset.photoIndex);if(button.dataset.removePhoto==='existing')removedDishPhotoIndexes.add(index);else selectedDishPhotos.splice(index,1);renderDishPhotoPreview();});
  function addDishPhotoFiles(input){const files=[...input.files];input.value='';if(!files.length)return;const existing=dishes.find(dish=>dish.id===$('#dishId').value);const current=existing?dishImages(existing):[];const remaining=current.filter((_,index)=>!removedDishPhotoIndexes.has(index)).length;if(files.length+selectedDishPhotos.length+remaining>5){toast(`Este produto aceita até 5 fotos. Você ainda pode adicionar ${Math.max(0,5-remaining-selectedDishPhotos.length)} foto(s).`);return;}selectedDishPhotos.push(...files);renderDishPhotoPreview();}
  $('#dishGalleryInput').addEventListener('change',event=>addDishPhotoFiles(event.target));
  $('#dishCameraInput').addEventListener('change',event=>addDishPhotoFiles(event.target));
  function compactImage(file,maxSide=600,quality=0.7,targetSize=null){
    return new Promise((resolve,reject)=>{
      const image=new Image(),url=URL.createObjectURL(file);
      let finished=false;
      const finish=(error,result)=>{if(finished)return;finished=true;clearTimeout(timer);URL.revokeObjectURL(url);image.onload=null;image.onerror=null;if(error)reject(error);else resolve(result);};
      const timer=setTimeout(()=>finish(new Error('Tempo excedido ao carregar a imagem')),20000);
      image.onload=()=>{
        try{
          if(!image.naturalWidth||!image.naturalHeight)throw new Error("Imagem invalida");
          const canvas=document.createElement("canvas");
          const context=canvas.getContext("2d");
          if(!context)throw new Error("Canvas indisponivel");
          if(targetSize){
            canvas.width=targetSize.width;
            canvas.height=targetSize.height;
            const sourceWidth=Math.min(image.naturalWidth,image.naturalHeight*canvas.width/canvas.height);
            const sourceHeight=Math.min(image.naturalHeight,image.naturalWidth*canvas.height/canvas.width);
            context.fillStyle='#ffffff';
            context.fillRect(0,0,canvas.width,canvas.height);
            context.drawImage(image,(image.naturalWidth-sourceWidth)/2,(image.naturalHeight-sourceHeight)/2,sourceWidth,sourceHeight,0,0,canvas.width,canvas.height);
          }else{
            const scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
            canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
            canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
            context.drawImage(image,0,0,canvas.width,canvas.height);
          }
          const result=canvas.toDataURL("image/jpeg",quality);
          if(!result.startsWith("data:image/jpeg"))throw new Error("Falha ao converter imagem");
          canvas.width=canvas.height=0;
          finish(null,result);
        }catch(error){finish(error);}
      };
      image.onerror=()=>finish(new Error("Formato de imagem nao suportado"));
      image.src=url;
    });
  }
  $('#categories').addEventListener('click',event=>{const button=event.target.closest('[data-category]');if(button){category=button.dataset.category;render();}});
  $('#dishSearch').addEventListener('input',event=>{searchTerm=event.target.value.trim();render();const input=$('#dishSearch');input.focus();input.setSelectionRange(input.value.length,input.value.length);});
  const voiceButton=$('#voiceSearch');
  const voiceStatus=$('#voiceStatus');
  if(SpeechRecognition){
    speechRecognition=new SpeechRecognition();
    speechRecognition.lang='pt-BR';
    speechRecognition.interimResults=false;
    speechRecognition.maxAlternatives=1;
    speechRecognition.addEventListener('start',()=>{voiceButton.classList.add('listening');voiceButton.setAttribute('aria-label','Parar busca por voz');voiceButton.title='Parar de ouvir';voiceStatus.hidden=false;voiceStatus.textContent='Estou ouvindo…';});
    speechRecognition.addEventListener('result',event=>{const transcript=event.results?.[0]?.[0]?.transcript?.trim().replace(/[.!?,;:…]+\s*$/u,'').trim();if(transcript){$('#dishSearch').value=transcript;searchTerm=transcript;render();voiceStatus.textContent=`Busca por voz: ${transcript}`;}});
    speechRecognition.addEventListener('error',event=>{const messages={ 'not-allowed':'Permita o acesso ao microfone para pesquisar por voz.','service-not-allowed':'A busca por voz não está disponível neste momento.','no-speech':'Não ouvi nada. Toque no microfone e tente novamente.','audio-capture':'Não encontrei um microfone disponível.' };voiceStatus.hidden=false;voiceStatus.textContent=messages[event.error]||'Não foi possível reconhecer a voz. Tente novamente.';});
    speechRecognition.addEventListener('end',()=>{voiceButton.classList.remove('listening');voiceButton.setAttribute('aria-label','Buscar por voz');voiceButton.title='Buscar por voz';});
    voiceButton.addEventListener('click',()=>{if(voiceButton.classList.contains('listening'))speechRecognition.stop();else{try{speechRecognition.start();}catch(error){if(error.name!=='InvalidStateError')throw error;}}});
  }else{voiceButton.addEventListener('click',()=>{voiceStatus.hidden=false;voiceStatus.textContent='A busca por voz não é compatível com este navegador. Você pode digitar sua busca.';});}
  function activateDish(id){
    const dish=dishes.find(item=>item.id===id);
    if(!dish)return;
    if(!isDishAvailable(dish)){toast('Este Especial do dia está fora do período programado.');return;}
    const affiliate=isAffiliateCategory(dish.category);
    if(visualSettings.cartEnabled===false&&!affiliate&&!isServiceCategory(dish.category))return;
    if(affiliate){
      const link=String(dish.affiliateUrl||'').trim();
      if(!link){toast('O link deste produto afiliado ainda não foi cadastrado.');return;}
      selectedDishId=id;
      showDish(id);
      return;
    }
    selectedDishId=id;
    showDish(id);
  }
  $('#foodGrid').addEventListener('click',event=>{const card=event.target.closest('[data-food]');if(card)activateDish(card.dataset.food);});
  $('#foodGrid').addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-food]')){event.preventDefault();activateDish(event.target.dataset.food);}});
  $('#dishCategory').addEventListener('change',updateAffiliateField);
  $('#ownerButton').addEventListener('click',()=>{$('#loginError').textContent='';$('#ownerPassword').value='';$('#loginDialog').showModal();setTimeout(()=>$('#ownerPassword').focus(),50);});
  $('#numericKeypad').addEventListener('click',event=>{const key=event.target.closest('[data-key]')?.dataset.key;if(!key)return;const input=$('#ownerPassword');if(key==='clear')input.value='';else if(key==='delete')input.value=input.value.slice(0,-1);else input.value+=key;input.dispatchEvent(new Event('input',{bubbles:true}));$('#loginError').textContent='';});
  function requestPassword(message){return new Promise(resolve=>{const dialog=$('#confirmPasswordDialog'),form=$('#confirmPasswordForm'),input=$('#confirmPasswordInput'),error=$('#confirmPasswordError');$('#confirmPasswordMessage').textContent=message;input.value='';error.textContent='';const finish=value=>{form.removeEventListener('submit',submit);dialog.removeEventListener('close',cancel);dialog.close();resolve(value);};const submit=event=>{event.preventDefault();if(input.value!==ownerPassword){error.textContent='Senha incorreta. Tente novamente.';input.value='';return;}finish(input.value);};const cancel=()=>{form.removeEventListener('submit',submit);dialog.removeEventListener('close',cancel);resolve(null);};form.addEventListener('submit',submit);dialog.addEventListener('close',cancel);$('#confirmPasswordKeypad').onclick=event=>{const key=event.target.closest('[data-confirm-key]')?.dataset.confirmKey;if(!key)return;if(key==='clear')input.value='';else if(key==='delete')input.value=input.value.slice(0,-1);else input.value+=key;error.textContent='';};$('#confirmPasswordDialog [data-password-cancel]').onclick=()=>dialog.close();dialog.showModal();setTimeout(()=>input.focus(),50);});}
  let passwordKeypadTarget=$('#currentPassword');
  ['#currentPassword','#newPassword','#confirmPassword'].forEach(selector=>$(selector).addEventListener('focus',event=>{passwordKeypadTarget=event.currentTarget;}));
  $('#passwordNumericKeypad').addEventListener('click',event=>{const key=event.target.closest('[data-password-key]')?.dataset.passwordKey;if(!key)return;const input=passwordKeypadTarget;if(key==='clear')input.value='';else if(key==='delete')input.value=input.value.slice(0,-1);else input.value+=key;input.dispatchEvent(new Event('input',{bubbles:true}));$('#passwordError').textContent='';});
  let pendingConfigAccess=false;
  $('#loginForm').addEventListener('submit',event=>{event.preventDefault();if($('#ownerPassword').value!==ownerPassword){$('#loginError').textContent='Senha incorreta. Tente novamente.';return;}$('#loginDialog').close();if(pendingConfigAccess){pendingConfigAccess=false;openAdmin();document.querySelectorAll('.tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.tab==='config'));document.querySelectorAll('.admin-panel').forEach(panel=>panel.hidden=panel.id!=='panel-config');fillConfigForm();return;}openAdmin();});
  document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>{if(button.closest('#loginDialog'))pendingConfigAccess=false;button.closest('dialog').close();}));
  document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();}));
  function renderSpecialHours(){const items=business.specialHours||[];$('#specialHoursList').innerHTML=items.length?items.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(item=>`<div class="special-hour-row"><span><b>${new Date(`${item.date}T12:00:00`).toLocaleDateString('pt-BR')}</b><small>${item.closed?'Fechado':`${item.openTime} às ${item.closeTime}`}</small></span><button type="button" data-remove-special="${esc(item.date)}" aria-label="Remover horário especial">Remover</button></div>`).join(''):'<p class="special-hours-empty">Nenhuma data especial cadastrada.</p>';}
  $('#addSpecialHours').addEventListener('click',()=>{const date=$('#specialDate').value;const openTime=$('#specialOpen').value;const closeTime=$('#specialClose').value;if(!date){toast('Escolha a data especial.');return;}if(!openTime||!closeTime){toast('Informe os horários de abertura e fechamento.');return;}business.specialHours=business.specialHours||[];business.specialHours=business.specialHours.filter(item=>item.date!==date);business.specialHours.push({date,openTime,closeTime,closed:false});$('#specialDate').value='';$('#specialOpen').value='';$('#specialClose').value='';renderSpecialHours();});
  $('#specialHoursList').addEventListener('click',event=>{const button=event.target.closest('[data-remove-special]');if(!button)return;business.specialHours=(business.specialHours||[]).filter(item=>item.date!==button.dataset.removeSpecial);renderSpecialHours();});
  const heroPositionControl=document.createElement('label');heroPositionControl.className='hero-position-control';heroPositionControl.innerHTML='Posição vertical da imagem <span class="position-labels"><span>Para cima</span><span id="heroPositionValue">50%</span><span>Para baixo</span></span><input id="heroPosition" type="range" min="0" max="100" value="50"><small>Ajuste o enquadramento da foto no topo.</small>';
  $('#editHeroImage').closest('label').after(heroPositionControl);
  const heroTransparencyControl=document.createElement('label');
  heroTransparencyControl.className='hero-position-control wide';
  heroTransparencyControl.innerHTML='Transparência da imagem do topo <span class="position-labels"><span>0%</span><span id="heroTransparencyValue">0%</span><span>100%</span></span><input id="heroTransparency" type="range" min="0" max="100" value="0"><small>Quanto maior o valor, mais transparente fica a imagem.</small>';
  heroPositionControl.after(heroTransparencyControl);
  $('#heroTransparency').addEventListener('input',event=>{
    $('#heroTransparencyValue').textContent=`${event.target.value}%`;
    heroTransparencyPreview=Number(event.target.value);
    $('.hero').style.setProperty('--hero-transparency',String(Number(event.target.value)/100));
  });
  const apiUrlLabel=document.createElement('label');apiUrlLabel.innerHTML='URL da planilha online<input id="editApiUrl" type="password" autocomplete="off" readonly placeholder="••••••••••••••••"><small>A URL fica protegida. Para visualizar ou alterar, confirme a senha da área restrita.</small><button id="unlockApiUrl" class="text-button" type="button">Desproteger URL</button>';
  $('#identityForm').querySelector('.primary-button').before(apiUrlLabel);
  const mapsLabel=document.createElement('label');mapsLabel.innerHTML='Link da localização no Google Maps<input id="editMapsUrl" type="url" maxlength="500" inputmode="url" autocomplete="url" placeholder="https://maps.google.com/..." pattern="https://.*"><small>Cole o link de compartilhamento do Google Maps. Ele aparecerá no rodapé da página inicial.</small>';
  apiUrlLabel.before(mapsLabel);
  $('#editApiUrl').value=API_URL;
  const shareLinkLabel=document.createElement('label');shareLinkLabel.textContent='Link para divulgar';const shareLinkInput=document.createElement('input');shareLinkInput.id='publicShareLink';shareLinkInput.type='url';shareLinkInput.readOnly=true;shareLinkInput.value=publicPageLink;shareLinkInput.setAttribute('aria-label','Link público para divulgar');shareLinkLabel.append(shareLinkInput);const shareLinkActions=document.createElement('div');shareLinkActions.className='share-link-actions';const copyShareLink=document.createElement('button');copyShareLink.type='button';copyShareLink.className='primary-button';copyShareLink.textContent='Copiar link';const nativeShareLink=document.createElement('button');nativeShareLink.type='button';nativeShareLink.className='text-button';nativeShareLink.textContent='Compartilhar';shareLinkActions.append(copyShareLink,nativeShareLink);shareLinkLabel.append(shareLinkActions);$('#ogImagePreview').closest('.og-preview').after(shareLinkLabel);
  copyShareLink.addEventListener('click',async()=>{try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(publicPageLink);else{shareLinkInput.focus();shareLinkInput.select();if(!document.execCommand('copy'))throw new Error('Cópia indisponível');}toast('Link copiado para divulgar!');}catch(error){console.error('Não foi possível copiar o link:',error);toast('Selecione e copie o link exibido.');shareLinkInput.focus();shareLinkInput.select();}});
  nativeShareLink.addEventListener('click',async()=>{const title=$('#editOgTitle').value.trim()||business.ogTitle||business.name||'Assis Serviços Digitais';if(!navigator.share){copyShareLink.click();return;}try{await navigator.share({title,text:`Confira ${title}`,url:publicPageLink});}catch(error){if(error.name!=='AbortError'){console.error('Não foi possível compartilhar o link:',error);toast('Não foi possível abrir o compartilhamento.');}}});
  $('#identityForm .primary-button').before(shareLinkLabel);
  const apiUrlInput=$('#editApiUrl');
  const unlockApiUrl=$('#unlockApiUrl');
  unlockApiUrl.addEventListener('click',async()=>{
    if(unlockApiUrl.dataset.unlocked==='true'){
      apiUrlInput.type='password';
      apiUrlInput.readOnly=true;
      unlockApiUrl.textContent='Desproteger URL';
      delete unlockApiUrl.dataset.unlocked;
      return;
    }
    const password=await requestPassword('Digite sua senha para desproteger a URL da planilha.');
    if(password===null)return;
    if(password!==ownerPassword){toast('Senha incorreta. A URL continua protegida.');return;}
    apiUrlInput.type='url';
    apiUrlInput.readOnly=false;
    apiUrlInput.focus();
    unlockApiUrl.textContent='Proteger URL';
    unlockApiUrl.dataset.unlocked='true';
  });
  apiUrlInput.addEventListener('change',event=>{if(unlockApiUrl.dataset.unlocked!=='true')return;API_URL=event.target.value.trim();localStorage.setItem('saborNordesteApiUrl',API_URL);});
  $('#heroPosition').addEventListener('input',event=>{$('#heroPositionValue').textContent=`${event.target.value}%`;});
  const visualDefaults={page:'#f4ead8',heroText:'#fffaf0',sectionText:'#39231d',productText:'#39231d',footerText:'#765f50',button:'#a83220',backgroundImage:'',opacity:35,bgX:50,bgY:50,bgSize:100,headingFont:'Georgia',bodyFont:'Arial',productFont:'Georgia',specificationsTitle:'Especificações',menuTitle:'Nosso cardápio',menuTitleHidden:false,menuEyebrow:'PIZZAS ARTESANAIS',menuEyebrowHidden:false,heroEyebrowHidden:false,footerSloganHidden:false,cartEnabled:true};
  visualDefaults.heroTextBorder='#172343';
  visualDefaults.heroTextBorderWidth=1;
  visualDefaults.heroTextX=0;
  visualDefaults.heroTextY=100;
  const defaultHeroImage='https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1200&q=85';
  let visualSettings={...visualDefaults,...read('assisVisualSettings',{})};
  let visualSyncTimer;
  function persistVisualSettings(syncNow = false) {
    localStorage.setItem('assisVisualSettings', JSON.stringify(visualSettings));
    business = { ...business, visualSettings: { ...visualSettings } };
    localStorage.setItem('saborNordesteBusiness', JSON.stringify(business));
    clearTimeout(visualSyncTimer);
    const sync = () => { void syncToSheet({ action: 'saveBusiness', business }); };
    if (syncNow) sync(); else visualSyncTimer = setTimeout(sync, 450);
  }
  if(!Object.prototype.hasOwnProperty.call(read('assisVisualSettings',{}),'backgroundImage')){
    visualSettings.backgroundImage=business.heroImage||defaultHeroImage;
  }
  document.body.dataset.theme='light';
  localStorage.removeItem('assisTheme');
  if(!$('.admin-tabs [data-tab="visual"]')){const visualButton=document.createElement('button');visualButton.type='button';visualButton.className='tab';visualButton.dataset.tab='visual';visualButton.textContent='Visual';$('.admin-tabs').append(visualButton);}
  const visualPanel=document.createElement('section');visualPanel.className='admin-panel';visualPanel.id='panel-visual';visualPanel.hidden=true;
  visualPanel.innerHTML='<form id="visualForm"><p>Personalize as cores e a aparência da imagem de fundo da vitrine.</p><div class="form-grid"><label>Cor de fundo da página<input id="visualPageColor" type="color"></label><label>Cor dos textos do topo<input id="visualHeroText" type="color"></label><label>Cor dos textos da vitrine<input id="visualSectionText" type="color"></label><label>Cor dos textos dos produtos<input id="visualProductText" type="color"></label><label>Cor dos textos do rodapé<input id="visualFooterText" type="color"></label><label>Cor dos botões<input id="visualButtonColor" type="color"></label><label class="wide"><input id="visualCartEnabled" type="checkbox"> Exibir carrinho e permitir abrir produtos e serviços</label><label class="wide">Imagem de fundo<input id="visualBackgroundImage" type="file" accept="image/*"></label><label class="wide">Transparência <span id="visualOpacityValue">35%</span><input id="visualBackgroundOpacity" type="range" min="0" max="100" value="35"></label></div><button type="button" id="removeVisualBackground" class="text-button">Remover imagem</button><div class="form-actions"><button type="button" id="resetVisual" class="text-button">Voltar ao normal</button><button class="primary-button">Salvar visual <span>✓</span></button></div></form>';
  $('#panel-security').before(visualPanel);
  const configButton=document.createElement('button');configButton.type='button';configButton.className='tab';configButton.dataset.tab='config';configButton.textContent='Config';$('.admin-tabs').append(configButton);
  const configPanel=document.createElement('section');configPanel.className='admin-panel';configPanel.id='panel-config';configPanel.hidden=true;configPanel.innerHTML='<form id="configForm"><p>Configure os textos exibidos nas seções da vitrine.</p><div class="form-grid"><label class="wide">Título do cardápio na tela inicial<input id="configMenuTitle" type="text" maxlength="60" placeholder="Ex.: Nosso cardápio"></label><label class="wide"><input id="configMenuTitleHidden" type="checkbox"> Ocultar “Nosso cardápio” na tela inicial</label><label class="wide">Texto superior do cardápio<input id="configMenuEyebrow" type="text" maxlength="60" placeholder="Ex.: PIZZAS ARTESANAIS"></label><label class="wide"><input id="configMenuEyebrowHidden" type="checkbox"> Ocultar “PIZZAS ARTESANAIS” na tela inicial</label><label class="wide">Título da seção de especificações<input id="configSpecificationsTitle" type="text" placeholder="Ex.: Ingredientes"></label><label>Cor de fundo da página<input id="configPageColor" type="color"></label></div><div class="form-actions"><button class="primary-button">Salvar configurações <span>✓</span></button></div></form>';$('#panel-security').after(configPanel);
  configPanel.querySelector('#configMenuEyebrowHidden').closest('label').insertAdjacentHTML('afterend','<label class="wide"><input id="configFooterSloganHidden" type="checkbox"> Ocultar “Sua ideia impressa com capricho” no rodapé</label>');
  configPanel.querySelector('#configFooterSloganHidden').closest('label').insertAdjacentHTML('beforebegin','<label class="wide"><input id="configHeroEyebrowHidden" type="checkbox"> Ocultar “TRADIÇÃO EM CADA FATIA” no topo</label>');
  configPanel.querySelector('.form-grid').insertAdjacentHTML('afterbegin','<label class="wide">Nome do aplicativo instalado<input id="configInstallAppName" type="text" maxlength="40" placeholder="Ex.: Sabor do Nordeste" required><small>Este nome será usado quando o cliente adicionar a vitrine à tela inicial.</small></label><label class="wide"><input id="configHideInstallPrompt" type="checkbox"> Ocultar aviso de instalação do aplicativo</label>');
  const menuTitleLabel=configPanel.querySelector('#configMenuTitle').closest('label');
  const menuTitleHiddenLabel=configPanel.querySelector('#configMenuTitleHidden').closest('label');
  const menuTitleRow=document.createElement('div');menuTitleRow.className='wide config-title-row';
  menuTitleLabel.before(menuTitleRow);menuTitleRow.append(menuTitleLabel,menuTitleHiddenLabel);
  menuTitleHiddenLabel.classList.add('config-inline-toggle');
  const menuEyebrowLabel=configPanel.querySelector('#configMenuEyebrow').closest('label');
  const menuEyebrowHiddenLabel=configPanel.querySelector('#configMenuEyebrowHidden').closest('label');
  const menuEyebrowRow=document.createElement('div');menuEyebrowRow.className='wide config-title-row';
  menuEyebrowLabel.before(menuEyebrowRow);menuEyebrowRow.append(menuEyebrowLabel,menuEyebrowHiddenLabel);
  menuEyebrowHiddenLabel.classList.add('config-inline-toggle');
  $('#configInstallAppName').value=installAppName;
  configPanel.querySelector('.form-grid').append(visualPanel.querySelector('#visualCartEnabled').closest('label'));
  configPanel.querySelector('.form-grid').append($('#identityForm #editMapsUrl').closest('label'));
  configPanel.querySelector('.form-grid').append(apiUrlLabel);
  const heroImageLabel=$('#editHeroImage').closest('label');
  const heroPositionLabel=$('#heroPosition').closest('label');
  const visualImageLabel=visualPanel.querySelector('#visualBackgroundImage').closest('label');
  configPanel.querySelector('.form-grid').append(heroImageLabel,heroPositionLabel);
  configPanel.querySelector('.form-actions').before($('#removeHeroImage'));
  configPanel.querySelector('.form-actions').before($('#removeVisualBackground'));
  const configSubnav=document.createElement('div');configSubnav.className='config-subtabs';configSubnav.setAttribute('role','tablist');
  const configSections=[['brand','Marca'],['hero','Imagem do topo'],['integrations','Integrações'],['storage','Contas Google Drive'],['more','Outras opções']];
  configSubnav.innerHTML=configSections.map(([id,title],index)=>`<button type="button" class="config-subtab${index===0?' active':''}" role="tab" aria-selected="${index===0}" data-config-view="${id}">${title}</button>`).join('');
  const configViews=Object.fromEntries(configSections.map(([id],index)=>{const panel=document.createElement('div');panel.className='config-view form-grid';panel.dataset.configViewPanel=id;panel.hidden=index!==0;return[id,panel];}));
  const configBrandView=configViews.brand;const configMoreView=configViews.more;
  const configFormGrid=configPanel.querySelector('.form-grid');
  configFormGrid.before(configSubnav);
  configFormGrid.before(configBrandView,configMoreView);
  const fieldView={configInstallAppName:'integrations',configHideInstallPrompt:'more',visualCartEnabled:'more',configMenuTitle:'hero',configMenuTitleHidden:'hero',configMenuEyebrow:'hero',configMenuEyebrowHidden:'hero',configSpecificationsTitle:'hero',configPageColor:'brand',configHeroEyebrowHidden:'hero',configFooterSloganHidden:'hero',configFooterAddressEnabled:'more',configFooterPhoneEnabled:'more',editHeroImage:'hero',heroPosition:'hero',editOgImage:'integrations',editOgTitle:'integrations',editMapsUrl:'integrations',editApiUrl:'integrations'};
  configFormGrid.querySelectorAll('label').forEach(label=>{
    if(label.closest('.config-title-row'))return;
    const control=label.querySelector('input,select,textarea');
    configViews[fieldView[control?.id]||'brand'].append(label);
  });
  configViews.hero.append(menuTitleRow,menuEyebrowRow);
  heroPositionLabel.after(heroTransparencyControl);
  $('.admin-tabs [data-tab="config"]').addEventListener('click',()=>{
    const value=Math.min(100,Math.max(0,Number(business.heroTransparency)||0));
    heroTransparencyPreview=null;
    $('#heroTransparency').value=String(value);
    $('#heroTransparencyValue').textContent=`${value}%`;
    $('.hero').style.setProperty('--hero-transparency',String(value/100));
  });
  configViews.hero.append($('#removeHeroImage'));
  configViews.hero.append($('#removeVisualBackground'));
  configViews.integrations.append(legacyOgControls,shareLinkLabel);
  const coverUpload=document.createElement('div');
  coverUpload.className='cover-upload';
  coverUpload.innerHTML='<label>Escolher capa do WhatsApp<input id="whatsappCoverFile" type="file" accept="image/*"></label><small>A capa será recortada pelo centro e salva automaticamente em 1200 × 630 pixels. Ela será pública para quem tiver o link e ficará em Fotos do catalogo no Google Drive.</small><button type="button" class="text-button" id="saveWhatsAppCover">Salvar capa no Google Drive</button><p id="whatsappCoverStatus" role="status" aria-live="polite"></p><label id="coverLinkLabel" hidden>Link público da capa<input id="coverPublicLink" readonly></label><button type="button" class="text-button" id="copyCoverLink" hidden>Copiar link da capa</button><details><summary>Como atualizar a prévia do WhatsApp</summary><p>Depois do primeiro envio, copie o link da capa e coloque-o nas duas tags og:image e og:image:secure_url do index.html publicado. O WhatsApp pode manter a prévia antiga em cache. O Google Drive pode limitar a exibição da imagem para serviços externos.</p></details>';
  legacyOgControls.querySelector('h3').after(coverUpload);
  const coverFile=coverUpload.querySelector('#whatsappCoverFile');
  const coverButton=coverUpload.querySelector('#saveWhatsAppCover');
  const coverStatus=coverUpload.querySelector('#whatsappCoverStatus');
  const coverLink=coverUpload.querySelector('#coverPublicLink');
  const copyCoverLink=coverUpload.querySelector('#copyCoverLink');
  let coverPublication=null;
  const publicationHelp=document.createElement('div');
  publicationHelp.hidden=true;
  publicationHelp.innerHTML='<p>Para publicar esta nova capa no WhatsApp, baixe os dois arquivos e envie-os ao repositório do GitHub Pages.</p><button type="button" class="text-button" id="downloadCoverPublication">Baixar capa para publicar</button><button type="button" class="text-button" id="downloadIndexPublication">Baixar index.html atualizado</button>';
  coverUpload.append(publicationHelp);
  function downloadCoverFile(href,name){
    const link=document.createElement('a');
    link.href=href;link.download=name;document.body.append(link);link.click();link.remove();
  }
  publicationHelp.querySelector('#downloadCoverPublication').addEventListener('click',()=>{
    if(coverPublication)downloadCoverFile(coverPublication.image,coverPublication.name);
  });
  publicationHelp.querySelector('#downloadIndexPublication').addEventListener('click',async()=>{
    if(!coverPublication)return;
    try{
      const response=await fetch(new URL('index.html',publicPageLink),{cache:'no-store'});
      if(!response.ok)throw new Error('Não foi possível carregar o index.html.');
      let html=await response.text();
      const imageUrl=new URL(coverPublication.name,publicPageLink).href;
      for(const property of ['og:image','og:image:secure_url']){
        const pattern=new RegExp('<meta\\b[^>]*\\bproperty=["\x27]'+property+'["\x27][^>]*>','g');
        let found=false;
        html=html.replace(pattern,tag=>{
          found=true;
          return tag.replace(/content=["'][^"']*["']/, 'content="'+imageUrl.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"');
        });
        if(!found)throw new Error('A tag da capa não foi encontrada no HTML.');
      }
      const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
      downloadCoverFile(url,'index.html');
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch(error){coverStatus.textContent=error.message||'Não foi possível preparar o arquivo.';}
  });
  function showCoverLink(url){
    coverLink.value=url;
    coverUpload.querySelector('#coverLinkLabel').hidden=false;
    copyCoverLink.hidden=false;
  }
  if(business.ogImage && business.ogImage.startsWith('https://drive.google.com/thumbnail?'))showCoverLink(business.ogImage);
  copyCoverLink.addEventListener('click',async()=>{
    try{
      if(navigator.clipboard && window.isSecureContext)await navigator.clipboard.writeText(coverLink.value);
      else{coverLink.focus();coverLink.select();if(!document.execCommand('copy'))throw new Error('Cópia indisponível');}
      coverStatus.textContent='Link da capa copiado.';
    }catch(error){coverLink.focus();coverLink.select();coverStatus.textContent='Copie o link selecionado.';}
  });
  coverButton.addEventListener('click',async()=>{
    const file=coverFile.files[0];
    if(!file){coverStatus.textContent='Escolha uma imagem primeiro.';return;}
    if(file.size>20*1024*1024){coverStatus.textContent='Escolha uma imagem de até 20 MB.';return;}
    coverButton.disabled=true;
    coverStatus.textContent='Salvando a capa no Google Drive...';
    try{
      const check=await fetch(API_URL,{cache:'no-store'});
      if(!check.ok || (await check.json()).whatsappCover!=='v1')throw new Error('Atualize e publique o script.txt no Apps Script primeiro.');
      const image=await compactImage(file,1200,0.85,{width:1200,height:630});
      const revision=Date.now()+'_'+Math.random().toString(36).slice(2);
      await fetch(API_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'saveWhatsAppCover',revision,image})});
      let status;
      for(let attempt=0;attempt<120;attempt++){
        const response=await fetch(catalogEndpoint('catalogStatus',{revision}),{cache:'no-store'});
        if(!response.ok)throw new Error('Não foi possível confirmar o envio.');
        status=await response.json();
        if(status.status==='ok'||status.status==='error'||status.status==='invalid')break;
        await new Promise(resolve=>setTimeout(resolve,1500));
      }
      if(status?.status!=='ok'||!status.imageUrl)throw new Error(status?.message||'Não foi possível confirmar o envio.');
      business.ogImage=status.imageUrl;
      localStorage.setItem('saborNordesteBusiness',JSON.stringify(business));
      $('#editOgImage').value=status.imageUrl;
      applyOgPreview(status.imageUrl);
      showCoverLink(status.imageUrl);
      coverPublication={image,name:'capa-compartilhamento-'+Date.now()+'.jpg'};
      publicationHelp.hidden=false;
      coverFile.value='';
      coverStatus.textContent='Capa salva no Google Drive. Você também pode baixar os arquivos para publicar a prévia do WhatsApp.';
    }catch(error){coverStatus.textContent=error.message||'Não foi possível salvar a capa.';}
    finally{coverButton.disabled=false;}
  });
  const driveAccountsPanel=document.createElement('section');
  driveAccountsPanel.className='drive-accounts wide';
  driveAccountsPanel.innerHTML='<h3>Contas Google Drive</h3><p>As novas fotos usam a conta preferida. Quando ela fica sem espaço, o sistema tenta a próxima conta ativa. Fotos antigas continuam na conta original.</p><div id="driveAccountsList" aria-live="polite"></div><label>Chave de gerenciamento<input id="driveManagerKey" type="password" autocomplete="off"></label><label>Nome da conta adicional<input id="driveAccountName" maxlength="60" placeholder="Ex.: Drive 2"></label><label>URL do aplicativo da Web da conta adicional<input id="driveAccountUrl" type="url" placeholder="https://script.google.com/macros/s/.../exec"></label><label>Chave de conexão da conta adicional<input id="driveWorkerKey" type="password" autocomplete="off"></label><button type="button" class="text-button" id="addDriveAccount">Conectar conta Google Drive</button><p id="driveAccountsNotice" role="status" aria-live="polite" hidden></p><details><summary>Como conectar outra conta</summary><ol><li>Na conta principal, atualize e publique o script.txt. Execute initializeDriveManager e copie a chave do registro.</li><li>Na conta adicional, crie um projeto Apps Script e cole o conteúdo de <a href="drive-conta-adicional.txt" target="_blank" rel="noopener">drive-conta-adicional.txt</a>.</li><li>Execute initializeDriveWorker e copie a chave do registro. Publique como aplicativo da Web executado como você.</li><li>Copie a URL publicada terminada em /exec. Preencha os campos acima e clique em Conectar conta Google Drive.</li></ol></details>';
  configViews.storage.append(driveAccountsPanel);
  function formatDriveBytes(bytes){
    if(bytes==null)return 'indisponível';
    return (bytes/1073741824).toLocaleString('pt-BR',{maximumFractionDigits:2})+' GB';
  }
  async function refreshDriveAccounts(){
    const list=driveAccountsPanel.querySelector('#driveAccountsList');
    const notice=driveAccountsPanel.querySelector('#driveAccountsNotice');
    list.textContent='Consultando contas...';
    try{
      const response=await fetch(catalogEndpoint('driveAccounts'),{cache:'no-store'});
      const data=await response.json();
      if(!response.ok||!Array.isArray(data.accounts))throw new Error('Publique o script.txt atualizado no Apps Script.');
      list.replaceChildren();
      for(const account of data.accounts){
        const row=document.createElement('div');row.className='drive-account-row';
        const title=document.createElement('strong');title.textContent=account.name+(data.preferred===account.id?' · Preferida':'');
        const info=document.createElement('small');
        info.textContent=!account.available?'Indisponível':(account.enabled?'Ativa':'Pausada')+' · '+formatDriveBytes(account.used)+' usados de '+formatDriveBytes(account.limit);
        row.append(title,info);
        for(const [label,operation] of [['Usar primeiro','prefer'],[account.enabled?'Pausar novos envios':'Ativar novos envios','toggle']]){
          const button=document.createElement('button');button.type='button';button.className='text-button';button.textContent=label;
          button.addEventListener('click',()=>changeDriveAccount(operation,{accountId:account.id}));
          row.append(button);
        }
        list.append(row);
      }
    }catch(error){list.textContent='';notice.hidden=false;notice.textContent=error.message||'Falha ao consultar contas.';}
  }
  async function changeDriveAccount(operation,fields={}){
    const notice=driveAccountsPanel.querySelector('#driveAccountsNotice');
    const managerKey=driveAccountsPanel.querySelector('#driveManagerKey').value.trim();
    notice.hidden=false;
    if(!managerKey){notice.textContent='Informe a chave de gerenciamento criada no Apps Script principal.';return;}
    notice.textContent='Salvando conexão...';
    try{
      const revision='drive_'+Date.now()+'_'+Math.random().toString(36).slice(2);
      await fetch(API_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},
        body:JSON.stringify({action:'manageDriveAccount',operation,revision,managerKey,...fields})});
      let result;
      for(let i=0;i<60;i++){
        const response=await fetch(catalogEndpoint('catalogStatus',{revision}),{cache:'no-store'});
        result=await response.json();
        if(result.status!=='pending')break;
        await new Promise(resolve=>setTimeout(resolve,1500));
      }
      if(result?.status!=='ok')throw new Error(result?.message||'Não foi possível confirmar a conexão.');
      driveAccountsPanel.querySelector('#driveWorkerKey').value='';
      notice.textContent='Configuração salva.';
      await refreshDriveAccounts();
    }catch(error){notice.textContent=error.message||'Falha ao conectar conta.';}
  }
  driveAccountsPanel.querySelector('#addDriveAccount').addEventListener('click',()=>changeDriveAccount('add',{
    name:driveAccountsPanel.querySelector('#driveAccountName').value,
    url:driveAccountsPanel.querySelector('#driveAccountUrl').value,
    workerKey:driveAccountsPanel.querySelector('#driveWorkerKey').value
  }));
  configPanel.querySelector('.form-actions').before(...Object.values(configViews));
  configSubnav.addEventListener('click',event=>{
    const button=event.target.closest('[data-config-view]');if(!button)return;
    if(button.dataset.configView==='more')updateCategoryActionOptions();
    if(button.dataset.configView==='storage')void refreshDriveAccounts();
    configSubnav.querySelectorAll('[data-config-view]').forEach(tab=>{const active=tab===button;tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));});
    configPanel.querySelectorAll('[data-config-view-panel]').forEach(panel=>{panel.hidden=panel.dataset.configViewPanel!==button.dataset.configView;});
  });
  function fillConfigForm(){
    if(!$('#configFooterAddressEnabled'))$('#configFooterSloganHidden').closest('label').insertAdjacentHTML('afterend','<label class="wide"><input id="configFooterAddressEnabled" type="checkbox"> Exibir endereço no rodapé</label><label class="wide"><input id="configFooterPhoneEnabled" type="checkbox"> Exibir telefone no rodapé</label>');
    $('#configInstallAppName').value=installAppName;
    $('#configHideInstallPrompt').checked=hideInstallPrompt;
    $('#configMenuTitle').value=visualSettings.menuTitle??visualDefaults.menuTitle;
    $('#configMenuTitleHidden').checked=Boolean(visualSettings.menuTitleHidden);
    $('#configMenuEyebrow').value=visualSettings.menuEyebrow??visualDefaults.menuEyebrow;
    $('#configMenuEyebrowHidden').checked=Boolean(visualSettings.menuEyebrowHidden);
    $('#configFooterSloganHidden').checked=Boolean(visualSettings.footerSloganHidden);
    $('#configFooterAddressEnabled').checked=visualSettings.footerAddressEnabled!==false;
    $('#configFooterPhoneEnabled').checked=visualSettings.footerPhoneEnabled!==false;
    $('#configHeroEyebrowHidden').checked=Boolean(visualSettings.heroEyebrowHidden);
    $('#configSpecificationsTitle').value=visualSettings.specificationsTitle||visualDefaults.specificationsTitle;
    $('#configPageColor').value=visualSettings.page||visualDefaults.page;
    $('#configPageColor').style.backgroundColor=$('#configPageColor').value;
  }
  $('#configForm').addEventListener('submit',async event=>{event.preventDefault();const nextAppName=$('#configInstallAppName').value.trim();if(!nextAppName){toast('Informe o nome do aplicativo.');return;}installAppName=nextAppName;localStorage.setItem('assisInstallAppName',JSON.stringify(installAppName));applyInstallAppName();business={...business,installAppName,ogImage:$('#editOgImage').value.trim()||defaultOgImage,ogTitle:$('#editOgTitle').value.trim(),mapsUrl:$('#editMapsUrl').value.trim()};localStorage.setItem('saborNordesteBusiness',JSON.stringify(business));applyOgPreview(business.ogImage);try{await syncToSheet({action:'saveBusiness',business});toast('Configurações salvas!');}catch(error){console.error('Não foi possível salvar a prévia ao compartilhar:',error);toast('Prévia salva neste aparelho.');}});
  $('.admin-tabs [data-tab="config"]').addEventListener('click',()=>{ fillConfigForm();$('#editOgImage').value=business.ogImage||defaultOgImage;$('#editOgTitle').value=business.ogTitle||'';$('#editMapsUrl').value=business.mapsUrl||'';$('#editHeroImage').value='';$('#visualBackgroundImage').value='';$('#heroPosition').value=business.heroPosition??50;$('#heroPositionValue').textContent=`${$('#heroPosition').value}%`;applyOgPreview($('#editOgImage').value);});
  visualPanel.querySelector('#visualBackgroundImage').closest('label').insertAdjacentHTML('beforebegin','<label>Fonte dos títulos<select id="visualHeadingFont"><option value="Georgia">Georgia (clássica)</option><option value="Arial">Arial (simples)</option><option value="Trebuchet MS">Trebuchet (moderna)</option><option value="Times New Roman">Times New Roman (elegante)</option></select></label><label>Fonte dos textos<select id="visualBodyFont"><option value="Arial">Arial (simples)</option><option value="Georgia">Georgia (clássica)</option><option value="Trebuchet MS">Trebuchet (moderna)</option><option value="Verdana">Verdana (ampla)</option></select></label><label class="wide">Fonte dos nomes dos produtos<select id="visualProductFont"><option value="Georgia">Georgia (clássica)</option><option value="Arial">Arial (simples)</option><option value="Trebuchet MS">Trebuchet (moderna)</option><option value="Times New Roman">Times New Roman (elegante)</option></select></label>');
  function applyVisualSettings(){const root=document.documentElement;root.style.setProperty('--visual-hero-text-border',visualSettings.heroTextBorder||visualDefaults.heroTextBorder);root.style.setProperty('--visual-hero-text-border-width',Math.min(6,Math.max(0,Number(visualSettings.heroTextBorderWidth??1)))+'px');root.style.setProperty('--hero-text-x',String(Math.min(100,Math.max(0,Number(visualSettings.heroTextX??0)))/100));root.style.setProperty('--hero-text-y',String(Math.min(100,Math.max(0,Number(visualSettings.heroTextY??100)))/100));$('#cartLaunch').hidden=visualSettings.cartEnabled===false;root.style.setProperty('--visual-page',visualSettings.page);root.style.setProperty('--visual-hero-text',visualSettings.heroText);root.style.setProperty('--visual-section-text',visualSettings.sectionText);root.style.setProperty('--visual-product-text',visualSettings.productText);root.style.setProperty('--visual-footer-text',visualSettings.footerText);root.style.setProperty('--visual-button',visualSettings.button);root.style.setProperty('--visual-heading-font',`"${visualSettings.headingFont||visualDefaults.headingFont}",serif`);root.style.setProperty('--visual-body-font',`"${visualSettings.bodyFont||visualDefaults.bodyFont}",sans-serif`);root.style.setProperty('--visual-product-font',`"${visualSettings.productFont||visualDefaults.productFont}",serif`);root.style.setProperty('--visual-background',visualSettings.backgroundImage?`url("${visualSettings.backgroundImage}")`:'none');root.style.setProperty('--visual-opacity',String(Number(visualSettings.opacity)/100));root.style.setProperty('--visual-bg-x',`${visualSettings.bgX}%`);root.style.setProperty('--visual-bg-y',`${visualSettings.bgY}%`);root.style.setProperty('--visual-bg-size',`${visualSettings.bgSize}%`);const menuTitleEl=$('.section-heading h2');if(menuTitleEl){menuTitleEl.textContent=String(visualSettings.menuTitle??visualDefaults.menuTitle).trim()||visualDefaults.menuTitle;menuTitleEl.hidden=Boolean(visualSettings.menuTitleHidden);}const menuEyebrowEl=$('.section-heading .eyebrow.dark');if(menuEyebrowEl){menuEyebrowEl.textContent=String(visualSettings.menuEyebrow??visualDefaults.menuEyebrow).trim()||visualDefaults.menuEyebrow;menuEyebrowEl.hidden=Boolean(visualSettings.menuEyebrowHidden);}const title=String(visualSettings.specificationsTitle||visualDefaults.specificationsTitle).trim()||visualDefaults.specificationsTitle;$('#detailIngredients').closest('.ingredients').querySelector('span').textContent=title.toLocaleUpperCase('pt-BR');$('#dishIngredients').closest('label').firstChild.textContent=title;}
  function applyFooterSloganSetting(){const slogan=$('#footerSlogan');if(slogan)slogan.hidden=Boolean(visualSettings.footerSloganHidden);const heroEyebrow=$('.hero .eyebrow');if(heroEyebrow)heroEyebrow.hidden=Boolean(visualSettings.heroEyebrowHidden);}
  function updateVisualPreview(){applyVisualSettings();applyFooterSloganSetting();}
  function fillVisualForm(){fillHeroTextPositions();fillHeroBorderWidth();const border=$('#heroTextBorder');border.value=visualSettings.heroTextBorder||visualDefaults.heroTextBorder;border.style.backgroundColor=border.value;for(const [id,key] of [['visualPageColor','page'],['visualHeroText','heroText'],['visualSectionText','sectionText'],['visualProductText','productText'],['visualFooterText','footerText'],['visualButtonColor','button']]){const input=$(`#${id}`);input.value=visualSettings[key];input.style.backgroundColor=visualSettings[key];}$('#visualCartEnabled').checked=visualSettings.cartEnabled!==false;$('#visualBackgroundOpacity').value=visualSettings.opacity;$('#visualOpacityValue').textContent=`${visualSettings.opacity}%`;$('#visualBackgroundImage').value='';updateVisualPreview();}
  fillConfigForm();
  $('#configPageColor').addEventListener('input',event=>{event.target.style.backgroundColor=event.target.value;});
  const pageColorOptions=[['Creme','#f4ead8'],['Areia','#e9dfca'],['Baunilha','#fff4dc'],['Pêssego','#f7dfd0'],['Rosa claro','#f4dfe3'],['Lavanda','#e8e0f2'],['Azul céu','#dcebf3'],['Azul petróleo','#d6e5e3'],['Menta','#dcebdd'],['Sálvia','#dfe5d5'],['Verde oliva','#e7e5cf'],['Cinza claro','#e8e8e5'],['Carvão','#343a3d'],['Vinho','#4a2632']];
  const pageColorPalette=pageColorOptions.map(([name,color])=>`<button type="button" class="page-color-swatch" data-page-color="${color}" title="${name}" aria-label="${name}" style="--swatch:${color}"></button>`).join('');
  for(const id of ['visualPageColor','configPageColor']){$(`#${id}`).insertAdjacentHTML('afterend',`<span class="page-color-options-label">Opções de cor</span><div class="page-color-options" aria-label="Cores prontas">${pageColorPalette}</div>`);}
  document.addEventListener('click',event=>{const swatch=event.target.closest('.page-color-swatch');if(!swatch)return;const color=swatch.dataset.pageColor;const panel=swatch.closest('.admin-panel');const input=panel.querySelector('#visualPageColor, #configPageColor');input.value=color;input.style.backgroundColor=color;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));});
  const updateConfigPreview = () => {
    visualSettings.menuTitle=$('#configMenuTitle').value.trim()||visualDefaults.menuTitle;
    visualSettings.menuTitleHidden=$('#configMenuTitleHidden').checked;
    visualSettings.menuEyebrow=$('#configMenuEyebrow').value.trim()||visualDefaults.menuEyebrow;
    visualSettings.menuEyebrowHidden=$('#configMenuEyebrowHidden').checked;
    visualSettings.footerSloganHidden=$('#configFooterSloganHidden').checked;
    visualSettings.footerAddressEnabled=$('#configFooterAddressEnabled').checked;
    visualSettings.footerPhoneEnabled=$('#configFooterPhoneEnabled').checked;
    visualSettings.heroEyebrowHidden=$('#configHeroEyebrowHidden').checked;
    visualSettings.specificationsTitle=$('#configSpecificationsTitle').value.trim()||visualDefaults.specificationsTitle;
    visualSettings.page=$('#configPageColor').value||visualDefaults.page;
    applyVisualSettings(); applyFooterSloganSetting(); render(); persistVisualSettings();
  };
  configPanel.querySelectorAll('#configMenuTitle,#configMenuTitleHidden,#configMenuEyebrow,#configMenuEyebrowHidden,#configFooterSloganHidden,#configFooterAddressEnabled,#configFooterPhoneEnabled,#configHeroEyebrowHidden,#configSpecificationsTitle,#configPageColor').forEach(input=>input.addEventListener(input.type==='checkbox'||input.type==='color'?'change':'input',updateConfigPreview));
  $('#configForm').addEventListener('submit',()=>{visualSettings.footerSloganHidden=$('#configFooterSloganHidden').checked;visualSettings.heroEyebrowHidden=$('#configHeroEyebrowHidden').checked;});
  $('#configForm').addEventListener('submit',async event=>{event.preventDefault();visualSettings.menuTitle=$('#configMenuTitle').value.trim()||visualDefaults.menuTitle;visualSettings.menuTitleHidden=$('#configMenuTitleHidden').checked;visualSettings.menuEyebrow=$('#configMenuEyebrow').value.trim()||visualDefaults.menuEyebrow;visualSettings.menuEyebrowHidden=$('#configMenuEyebrowHidden').checked;visualSettings.specificationsTitle=$('#configSpecificationsTitle').value.trim()||visualDefaults.specificationsTitle;visualSettings.page=$('#configPageColor').value||visualDefaults.page;hideInstallPrompt=$('#configHideInstallPrompt').checked;localStorage.setItem('assisHideInstallPrompt',JSON.stringify(hideInstallPrompt));installPrompt.hidden=hideInstallPrompt||isInstalledApp;const heroFile=$('#editHeroImage').files[0],backgroundFile=$('#visualBackgroundImage').files[0];try{if(backgroundFile){if(backgroundFile.size>8*1024*1024){toast('A imagem deve ter até 8 MB.');return;}visualSettings.backgroundImage=await compactImage(backgroundFile);}if(heroFile){if(heroFile.size>8*1024*1024){toast('A imagem deve ter até 8 MB.');return;}business={...business,heroImage:await compactImage(heroFile),heroPosition:Number($('#heroPosition').value)};visualSettings.backgroundImage=business.heroImage;localStorage.setItem('saborNordesteBusiness',JSON.stringify(business));await syncToSheet({action:'saveBusiness',business});}localStorage.setItem('assisVisualSettings',JSON.stringify(visualSettings));applyVisualSettings();applyFooterSloganSetting();fillVisualForm();render();toast('Configurações salvas!');}catch(error){console.error('Não foi possível salvar as configurações:',error);toast('Não foi possível salvar. Escolha uma imagem menor.');}});
  document.querySelectorAll('#panel-visual input[type="color"]').forEach(input=>input.addEventListener('input',()=>{input.style.backgroundColor=input.value;}));
  $('#panel-visual').querySelectorAll('input[type="color"],input[type="range"],select').forEach(input=>input.addEventListener('input',()=>{
    const keys={visualPageColor:'page',visualHeroText:'heroText',visualSectionText:'sectionText',visualProductText:'productText',visualFooterText:'footerText',visualButtonColor:'button',visualBackgroundOpacity:'opacity',visualHeadingFont:'headingFont',visualBodyFont:'bodyFont',visualProductFont:'productFont'};
    const key=keys[input.id]; if(!key)return;
    visualSettings[key]=key==='opacity'?Number(input.value):input.value;
    if(input.type==='color')input.style.backgroundColor=input.value;
    $('#visualOpacityValue').textContent=`${visualSettings.opacity}%`;
    updateVisualPreview(); persistVisualSettings();
  }));
  const heroTextLabel=$('#visualHeroText').closest('label');
  heroImageLabel.after(heroTextLabel);
  const heroTextBorderLabel=document.createElement('label');
  heroTextBorderLabel.textContent='Cor da borda dos textos do topo';
  const heroTextBorderInput=document.createElement('input');
  heroTextBorderInput.type='color';
  heroTextBorderInput.id='heroTextBorder';
  heroTextBorderLabel.append(heroTextBorderInput);
  heroTextLabel.after(heroTextBorderLabel);
  heroTextBorderInput.value=visualSettings.heroTextBorder||visualDefaults.heroTextBorder;
  heroTextBorderInput.style.backgroundColor=heroTextBorderInput.value;
  heroTextBorderInput.addEventListener('input',()=>{
    visualSettings.heroTextBorder=heroTextBorderInput.value;
    heroTextBorderInput.style.backgroundColor=heroTextBorderInput.value;
    updateVisualPreview();
    persistVisualSettings();
  });
  const heroBorderWidthLabel=document.createElement('label');
  heroBorderWidthLabel.className='hero-position-control wide';
  heroBorderWidthLabel.innerHTML='Espessura da borda dos textos do topo <span class="position-labels"><span>0 px</span><span id="heroBorderWidthValue"></span><span>6 px</span></span><input id="heroBorderWidth" type="range" min="0" max="6" step="0.5"><small>Em 0 px a borda fica invisível.</small>';
  heroTextBorderLabel.after(heroBorderWidthLabel);
  const heroBorderWidthInput=$('#heroBorderWidth');
  function fillHeroBorderWidth(){
    const width=Math.min(6,Math.max(0,Number(visualSettings.heroTextBorderWidth??visualDefaults.heroTextBorderWidth)));
    heroBorderWidthInput.value=String(width);
    $('#heroBorderWidthValue').textContent=`${width} px`;
  }
  fillHeroBorderWidth();
  heroBorderWidthInput.addEventListener('input',()=>{
    visualSettings.heroTextBorderWidth=Number(heroBorderWidthInput.value);
    $('#heroBorderWidthValue').textContent=`${heroBorderWidthInput.value} px`;
    updateVisualPreview();
    persistVisualSettings();
  });
  const heroTextPositionControls=document.createElement('div');
  heroTextPositionControls.className='wide';
  heroBorderWidthLabel.after(heroTextPositionControls);
  for(const [key,title,start,end] of [
    ['heroTextX','Posição horizontal dos textos','Esquerda','Direita'],
    ['heroTextY','Posição vertical dos textos','Topo','Base']
  ]){
    const label=document.createElement('label');
    label.className='hero-position-control wide';
    label.innerHTML=`${title} <span class="position-labels"><span>${start}</span><span class="text-position-value"></span><span>${end}</span></span><input type="range" min="0" max="100" step="1">`;
    heroTextPositionControls.append(label);
    const input=label.querySelector('input');
    const value=label.querySelector('.text-position-value');
    input.dataset.positionKey=key;
    const width=Math.min(100,Math.max(0,Number(visualSettings[key]??visualDefaults[key])));
    input.value=String(width);
    value.textContent=`${width}%`;
    input.addEventListener('input',()=>{
      visualSettings[key]=Number(input.value);
      value.textContent=`${input.value}%`;
      updateVisualPreview();
      persistVisualSettings();
    });
  }
  function fillHeroTextPositions(){
    heroTextPositionControls.querySelectorAll('input').forEach(input=>{
      const key=input.dataset.positionKey;
      const value=Math.min(100,Math.max(0,Number(visualSettings[key]??visualDefaults[key])));
      input.value=String(value);
      input.closest('label').querySelector('.text-position-value').textContent=`${value}%`;
    });
  }
  applyVisualSettings();applyFooterSloganSetting();fillVisualForm();
  $('#visualCartEnabled').addEventListener('change',event=>{visualSettings.cartEnabled=event.target.checked;persistVisualSettings(true);applyVisualSettings();});
  $('#visualBackgroundOpacity').addEventListener('input',event=>{visualSettings.opacity=Number(event.target.value);$('#visualOpacityValue').textContent=`${visualSettings.opacity}%`;updateVisualPreview();persistVisualSettings();});
  $('#resetVisual').addEventListener('click',()=>queueMicrotask(fillVisualForm));
  $('#visualBackgroundImage').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>8*1024*1024){toast('A imagem deve ter até 8 MB.');event.target.value='';return;}visualSettings.backgroundImage=await compactImage(file);updateVisualPreview();}catch(error){console.error('Não foi possível carregar a imagem de fundo:',error);toast('Não foi possível carregar a imagem.');}});
  $('#visualForm').addEventListener('submit',async event=>{event.preventDefault();try{visualSettings={...visualSettings,page:$('#visualPageColor').value,heroText:$('#visualHeroText').value,sectionText:$('#visualSectionText').value,productText:$('#visualProductText').value,footerText:$('#visualFooterText').value,button:$('#visualButtonColor').value,opacity:Number($('#visualBackgroundOpacity').value)};localStorage.setItem('assisVisualSettings',JSON.stringify(visualSettings));applyVisualSettings();render();fillVisualForm();toast('Aparência salva!');}catch(error){console.error('Não foi possível salvar a aparência:',error);toast('Não foi possível salvar.');}});
  $('#removeVisualBackground').addEventListener('click',()=>{visualSettings.backgroundImage='';applyVisualSettings();localStorage.setItem('assisVisualSettings',JSON.stringify(visualSettings));fillVisualForm();toast('Imagem de fundo removida.');});
  $('#resetVisual').addEventListener('click',()=>{visualSettings={...visualDefaults,backgroundImage:business.heroImage||''};applyVisualSettings();applyFooterSloganSetting();localStorage.setItem('assisVisualSettings',JSON.stringify(visualSettings));fillVisualForm();toast('Aparência original restaurada.');});
  document.querySelectorAll('.tab').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.tab==='config'){pendingConfigAccess=true;$('#loginError').textContent='';$('#ownerPassword').value='';$('#loginDialog').showModal();setTimeout(()=>$('#ownerPassword').focus(),50);return;}document.querySelectorAll('.tab').forEach(tab=>tab.classList.toggle('active',tab===button));document.querySelectorAll('.admin-panel').forEach(panel=>panel.hidden=panel.id!==`panel-${button.dataset.tab}`);if(button.dataset.tab==='visual')fillVisualForm();if(button.dataset.tab==='identity'){ $('#editBusinessName').value=business.name;$('#editTagline').value=business.tagline;$('#editAddress').value=business.address||'';$('#editMapsUrl').value=business.mapsUrl||'';$('#editWhatsapp').value=business.whatsapp||'';$('#editDeliveryFee').value=business.deliveryFee??0;$('#editHeroImage').value='';$('#heroPosition').value=business.heroPosition??50;$('#heroPositionValue').textContent=`${$('#heroPosition').value}%`;$('#editOgImage').value=business.ogImage||defaultOgImage;applyOgPreview($('#editOgImage').value);}if(button.dataset.tab==='hours'){renderWeeklyHours();renderSpecialHours();}}));
  $('#editOgTitle').addEventListener('input', event => {
    const value = event.target.value.trim();
    $('#ogTitlePreview').textContent = value || business.name || 'Assis Serviços Digitais';
  });
  $('#editOgImage').addEventListener('input', event => {
    const value = event.target.value.trim();
    if (!value) { applyOgPreview(''); return; }
    try {
      const url = new URL(value);
      if (url.protocol === 'https:') applyOgPreview(url.href);
    } catch (error) { /* Aguarda uma URL completa antes de atualizar a prévia. */ }
  });
  $('#ogImagePreview').addEventListener('error', () => {
    $('#ogPreviewEmpty').hidden = false;
    $('#ogPreviewEmpty').textContent = 'Não foi possível carregar esta imagem. Confira o endereço público.';
    $('#ogImagePreview').hidden = true;
  });
  $('#ogImagePreview').addEventListener('load', () => {
    $('#ogImagePreview').hidden = false;
    $('#ogPreviewEmpty').hidden = true;
  });
  $('#dishForm').addEventListener('invalid',event=>showDishNotice(event.target.validationMessage||'Confira os campos obrigatórios do produto.'),true);
  function showDishNotice(message,kind="error"){
    const notice=$('#dishSaveNotice');
    notice.textContent=message;notice.dataset.kind=kind;notice.hidden=false;
  }
  let dishSaveInProgress=false;
  $('#dishForm').addEventListener('submit',async event=>{event.preventDefault();if(dishSaveInProgress)return;const id=$('#dishId').value;const existing=dishes.find(dish=>dish.id===id);const name=$('#dishName').value.trim();const ingredients=$('#dishIngredients').value.trim();if(existing&&(name!==existing.name||ingredients!==existing.ingredients)){const password=window.prompt('Digite a senha da área restrita para alterar o nome ou as especificações.');if(password===null)return;if(password!==ownerPassword){showDishNotice('Senha incorreta. O nome e as especificações não foram alterados.');return;}}dishSaveInProgress=true;const form=$('#dishForm'),button=$('#saveDish'),previousLabel=button.innerHTML;let completed=false;form.inert=true;button.disabled=true;button.textContent='Salvando...';showDishNotice('Processando fotos e salvando o produto...','progress');try{let images=dishImages(existing||{}).filter((_,index)=>!removedDishPhotoIndexes.has(index));try{const files=selectedDishPhotos;if(files.length+images.length>5){showDishNotice(`Este produto aceita até 5 fotos. Já existem ${images.length}; remova algumas ou escolha menos fotos.`);return;}for(const file of files){if(file.size>30*1024*1024){showDishNotice('Cada foto deve ter até 30 MB.');return;}}for(const file of files)images.push(await compactImage(file));}catch(error){console.error('Não foi possível carregar as fotos:',error);showDishNotice('Não foi possível carregar as fotos.');return;}const image=images[0]||PHOTO('photo-1547592180-85f173990554');const selectedCategory=$('#dishCategory').value;let affiliateUrl='';if(isAffiliateCategory(selectedCategory)){try{const parsed=new URL($('#dishAffiliateUrl').value.trim());if(!['http:','https:'].includes(parsed.protocol))throw new Error('URL inválida');affiliateUrl=parsed.href;}catch(error){showDishNotice('Informe um link de afiliado válido começando com http:// ou https://.');$('#dishAffiliateUrl').focus();return;}}const specialSchedule=selectedCategory==='Especial do dia'?{start:getSplitDateTime('dishSpecialStart'),end:getSplitDateTime('dishSpecialEnd')}:undefined;const dish={id:id||`dish-${Date.now()}`,name,category:selectedCategory,price:Number($('#dishPrice').value),description:$('#dishDescription').value.trim(),ingredients,image,images,affiliateUrl,outOfStock:Boolean(existing?.outOfStock),...(specialSchedule?{specialSchedule}:{})};const previousDishes=dishes;dishes=existing?dishes.map(item=>item.id===id?dish:item):[...dishes,dish];try{await save();}catch(error){dishes=previousDishes;console.error('Não foi possível salvar a vitrine:',error);showDishNotice('Não foi possível gravar no armazenamento do navegador. Verifique o espaço disponível no aparelho.');return;}const cloudSynced=await dishSyncQueue;completed=true;resetDishForm();updateAffiliateField();render();renderAdmin();if(cloudSynced){toast(existing?'Produto atualizado!':'Produto adicionado à vitrine!');}else{showDishNotice('Produto salvo neste aparelho. A sincronizacao com o Drive esta pendente. Use o botao de sincronizar fotos.');}}catch(error){console.error('Falha ao salvar produto:',error);showDishNotice('Não foi possível concluir o salvamento. Tente novamente.');}finally{dishSaveInProgress=false;form.inert=false;button.disabled=false;if(!completed)button.innerHTML=previousLabel;}});
  customCategories.forEach(name=>{if(![...$('#dishCategory').options].some(option=>option.value===name))$('#dishCategory').add(new Option(name,name));});
  const dishSchedule=document.createElement('div');dishSchedule.id='dishSpecialSchedule';dishSchedule.className='dish-special-schedule wide';dishSchedule.hidden=true;dishSchedule.innerHTML='<p>Defina quando este item ficará disponível na vitrine. Ao chegar ao fim programado, os botões para abrir e adicionar o item serão bloqueados.</p><fieldset class="schedule-point"><legend>Disponível a partir de</legend><label>Data<input id="dishSpecialStartDate" type="date" required></label><label>Hora<input id="dishSpecialStartTime" type="time" required></label></fieldset><fieldset class="schedule-point"><legend>Disponível até</legend><label>Data<input id="dishSpecialEndDate" type="date" required></label><label>Hora<input id="dishSpecialEndTime" type="time" required></label></fieldset>';$('#dishCategory').closest('label').after(dishSchedule);
  $('#dishForm').addEventListener('submit',event=>{if($('#dishCategory').value!=='Especial do dia')return;const start=getSplitDateTime('dishSpecialStart'),end=getSplitDateTime('dishSpecialEnd');if(!start||!end||new Date(end)<=new Date(start)){event.preventDefault();event.stopImmediatePropagation();toast('Informe um período válido, com o fim depois do início.');return;}categorySchedules['Especial do dia']={start,end};localStorage.setItem('saborNordesteCategorySchedules',JSON.stringify(categorySchedules));},true);
  const categoryTools=document.createElement('div');categoryTools.className='category-tools';categoryTools.innerHTML='<form id="categoryForm"><label for="newCategory">Criar categoria</label><div><input id="newCategory" maxlength="30" placeholder="Ex.: Combos" required><button class="primary-button" type="submit">Adicionar</button></div><div id="categoryManager" class="category-manager"></div></form><section class="special-category-settings"><label for="scheduleCategory">Configurar período da categoria</label><select id="scheduleCategory"></select><div id="specialCategoryFields" hidden><p>Defina quando “Especial do dia” ficará visível na vitrine.</p><fieldset class="schedule-point"><legend>Início</legend><label>Data<input id="specialCategoryStartDate" type="date"></label><label>Hora<input id="specialCategoryStartTime" type="time"></label></fieldset><fieldset class="schedule-point"><legend>Fim</legend><label>Data<input id="specialCategoryEndDate" type="date"></label><label>Hora<input id="specialCategoryEndTime" type="time"></label></fieldset><button id="saveCategorySchedule" class="primary-button" type="button">Salvar período</button><button id="clearCategorySchedule" class="text-button" type="button">Remover período</button></div></section>';
  configViews.more.append(categoryTools);
  const platformReset=document.createElement('section');
  platformReset.className='platform-reset';
  platformReset.innerHTML='<h3>Zerar plataforma</h3><p>Apaga todos os produtos e serviços cadastrados na vitrine. As demais configurações serão mantidas.</p><button id="resetPlatform" class="danger-button" type="button">Zerar produtos cadastrados</button>';
  configViews.more.append(platformReset);
  $('#resetPlatform').addEventListener('click',async()=>{
    const password=await requestPassword('Digite sua senha para apagar todos os produtos cadastrados.');
    if(password===null)return;
    if(!window.confirm('Tem certeza que deseja apagar todos os produtos cadastrados? Esta ação não pode ser desfeita.'))return;
    const previousDishes=dishes;dishes=[];
    try{
      await save();
      render();
      renderAdmin();
      toast('Produtos cadastrados apagados.');
    }catch(error){
      dishes=previousDishes;console.error('Não foi possível zerar os produtos cadastrados:',error);
      toast('Não foi possível apagar os produtos.');
    }
  });
  function isCategoryActionHidden(categoryName,action){
    return Boolean(visualSettings.categoryHiddenActions?.[normalizeCategory(categoryName)]?.[action]);
  }
  const categoryActionSettings=document.createElement('section');
  categoryActionSettings.className='category-action-settings';
  categoryActionSettings.innerHTML='<h3>Botões por categoria</h3><p>Escolha a categoria e marque os botões que deseja ocultar na janela de detalhes.</p><label>Categoria<select id="actionCategory"></select></label><div class="category-action-toggles"></div>';
  categoryTools.append(categoryActionSettings);
  const actionCategorySelect=categoryActionSettings.querySelector('select');
  const actionToggles=categoryActionSettings.querySelector('.category-action-toggles');
  for(const [key,title] of [
    ['add','Adicionar à solicitação'],
    ['whatsapp','Perguntar pelo WhatsApp'],
    ['buy','Comprar agora']
  ]){
    const label=document.createElement('label');
    const input=document.createElement('input');
    input.type='checkbox';
    input.dataset.action=key;
    label.append(input,document.createTextNode(`Ocultar ${title}`));
    actionToggles.append(label);
    input.addEventListener('change',()=>{
      if(!actionCategorySelect.value)return;
      const categoryKey=normalizeCategory(actionCategorySelect.value);
      const settings={...visualSettings.categoryHiddenActions};
      settings[categoryKey]={...settings[categoryKey],[key]:input.checked};
      visualSettings.categoryHiddenActions=settings;
      persistVisualSettings();
    });
  }
  function updateCategoryActionToggles(){
    actionToggles.querySelectorAll('input').forEach(input=>{
      input.checked=isCategoryActionHidden(actionCategorySelect.value,input.dataset.action);
    });
  }
  function updateCategoryActionOptions(){
    const selected=actionCategorySelect.value;
    actionCategorySelect.replaceChildren(...customCategories.map(name=>new Option(name,name)));
    if(customCategories.includes(selected))actionCategorySelect.value=selected;
    updateCategoryActionToggles();
  }
  actionCategorySelect.addEventListener('change',updateCategoryActionToggles);
  function makeHeroSettingsGroup(title,...controls){
    const group=document.createElement('section');
    group.className='hero-settings-group wide';
    const heading=document.createElement('h3');
    heading.textContent=title;
    const fields=document.createElement('div');
    fields.className='hero-settings-fields';
    fields.append(...controls);
    group.append(heading,fields);
    return group;
  }
  const heroImageGroup=makeHeroSettingsGroup('Imagem do topo',
    heroImageLabel,heroPositionLabel,heroTransparencyControl,$('#removeHeroImage'));
  const heroTextGroup=makeHeroSettingsGroup('Textos do topo',
    heroTextLabel,heroTextBorderLabel,heroBorderWidthLabel,heroTextPositionControls);
  const menuTextGroup=makeHeroSettingsGroup('Textos do cardápio',
    menuTitleRow,menuEyebrowRow,$('#configSpecificationsTitle').closest('label'));
  const pageImageGroup=makeHeroSettingsGroup('Imagem de fundo da página',
    visualImageLabel,$('#visualBackgroundOpacity').closest('label'),$('#removeVisualBackground'));
  configViews.more.append(...configViews.hero.children);
  configViews.hero.replaceChildren(heroImageGroup,heroTextGroup,menuTextGroup,pageImageGroup);
  const scheduleCategory=$('#scheduleCategory');
  scheduleCategory.innerHTML=fixedCategories.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
  function updateCategoryScheduleFields(){const active=scheduleCategory.value==='Especial do dia';$('#specialCategoryFields').hidden=!active;const schedule=categorySchedules[scheduleCategory.value]||{};setSplitDateTime('specialCategoryStart',schedule.start);setSplitDateTime('specialCategoryEnd',schedule.end);}
  scheduleCategory.addEventListener('change',updateCategoryScheduleFields);
  $('#saveCategorySchedule').addEventListener('click',()=>{const start=getSplitDateTime('specialCategoryStart');const end=getSplitDateTime('specialCategoryEnd');if(!start||!end){toast('Informe a data e a hora de início e fim.');return;}if(new Date(end)<=new Date(start)){toast('O fim precisa ser posterior ao início.');return;}categorySchedules['Especial do dia']={start,end};localStorage.setItem('saborNordesteCategorySchedules',JSON.stringify(categorySchedules));render();toast('Período de Especial do dia salvo.');});
  $('#clearCategorySchedule').addEventListener('click',()=>{delete categorySchedules['Especial do dia'];localStorage.setItem('saborNordesteCategorySchedules',JSON.stringify(categorySchedules));updateCategoryScheduleFields();render();toast('Período removido.');});
  updateCategoryScheduleFields();
  function renderCategoryManager(){updateCategoryActionOptions();categoryTools.querySelector('#categoryManager').innerHTML=customCategories.map(name=>fixedCategories.includes(name)?`<span class="managed-category">${esc(name)} <small>Fixo</small></span>`:`<span class="managed-category">${esc(name)} <button type="button" data-remove-category="${esc(name)}">×</button></span>`).join('');}
  renderCategoryManager();
  $('#categoryForm').addEventListener('submit',event=>{event.preventDefault();const input=$('#newCategory');const name=input.value.trim();if(!name)return;if(customCategories.some(item=>item.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR'))){toast('Essa categoria já existe.');return;}customCategories.push(name);localStorage.setItem('saborNordesteCategoriesV2',JSON.stringify(customCategories));$('#dishCategory').add(new Option(name,name));renderCategoryManager();render();input.value='';toast('Categoria criada.');});
  $('#categoryManager').addEventListener('click',event=>{const button=event.target.closest('[data-remove-category]');if(!button)return;const name=button.dataset.removeCategory;if(fixedCategories.includes(name)){toast('Essa categoria é fixa.');return;}const password=window.prompt(`Digite a senha da área restrita para remover a categoria “${name}”.`);if(password===null)return;if(password!==ownerPassword){toast('Senha incorreta. A categoria não foi removida.');return;}if(dishes.some(item=>item.category===name)){toast('Mova os produtos desta categoria antes de excluí-la.');return;}customCategories=customCategories.filter(item=>item!==name);localStorage.setItem('saborNordesteCategoriesV2',JSON.stringify(customCategories));$('#dishCategory').querySelector(`option[value="${CSS.escape(name)}"]`)?.remove();renderCategoryManager();render();toast('Categoria removida.');});
  $('#cancelEdit').addEventListener('click',resetDishForm);
  $('#adminList').addEventListener('click',async event=>{const stock=event.target.closest('[data-stock]');const edit=event.target.closest('[data-edit]');const remove=event.target.closest('[data-delete]');if(stock){const dish=dishes.find(item=>item.id===stock.dataset.stock);if(!dish)return;const password=window.prompt(`Digite a senha da área restrita para ${dish.outOfStock?'marcar como disponível':'marcar como em falta'} “${dish.name}”.`);if(password===null)return;if(password!==ownerPassword){toast('Senha incorreta. O estoque não foi alterado.');return;}dish.outOfStock=!dish.outOfStock;try{await save();render();renderAdmin();toast(dish.outOfStock?'Produto marcado como em falta.':'Produto marcado como disponível.');}catch(error){dish.outOfStock=!dish.outOfStock;console.error('Não foi possível salvar o estoque:',error);toast('Não foi possível salvar a alteração.');}return;}if(edit)editDish(edit.dataset.edit);if(remove){const dish=dishes.find(item=>item.id===remove.dataset.delete);if(dish&&confirm(`Excluir “${dish.name}” do cardápio?`)){const previousDishes=dishes;dishes=dishes.filter(item=>item.id!==dish.id);try{await save();render();renderAdmin();toast('Produto removido.');}catch(error){dishes=previousDishes;console.error(error);toast('Não foi possível remover o produto.');}}}});
  $('#editBusinessName').required = false;
  $('#editTagline').required = false;
  $('#hoursForm').addEventListener('submit',async event=>{event.preventDefault();business.weeklyHours={};document.querySelectorAll('#weeklyHours [data-day]').forEach(row=>{business.weeklyHours[row.dataset.day]={closed:row.querySelector('[data-closed]').checked,openTime:row.querySelector('[data-open]').value,closeTime:row.querySelector('[data-close]').value};});try{localStorage.setItem('saborNordesteBusiness',JSON.stringify(business));renderBusinessHours();toast('Horário salvo!');await syncToSheet({action:'saveBusiness',business});}catch(error){console.error('Não foi possível salvar o horário:',error);toast('Não foi possível salvar o horário.');}});
  $('#identityForm').addEventListener('submit', async event => {
    event.preventDefault();
    const whatsapp = $('#editWhatsapp').value.trim();
    const digits = whatsapp.replace(/\D/g, '');
    if (whatsapp && digits.length < 10) {
      $('#editWhatsapp').setCustomValidity('Informe um número com DDD.');
      $('#editWhatsapp').reportValidity();
      return;
    }
    $('#editWhatsapp').setCustomValidity('');
    const file = $('#editHeroImage').files[0];
    try {
      let newHeroImage = business.heroImage;
      if (file) {
        if (file.size > 8 * 1024 * 1024) {
          toast('A imagem deve ter até 8 MB.');
          return;
        }
        newHeroImage = await compactImage(file);
      }
      business = {
        ...business,
        name: $('#editBusinessName').value.trim(),
        tagline: $('#editTagline').value.trim(),
        address: $('#editAddress').value.trim(),
        mapsUrl: $('#editMapsUrl').value.trim(),
        ogImage: $('#editOgImage').value.trim() || defaultOgImage,
        ogTitle: $('#editOgTitle').value.trim(),
        whatsapp,
        deliveryFee: Number($('#editDeliveryFee').value),
        heroPosition: Number($('#heroPosition').value),
        heroTransparency: Number($('#heroTransparency').value),
        heroImage: newHeroImage
      };
      heroTransparencyPreview=null;
      localStorage.setItem('saborNordesteBusiness', JSON.stringify(business));
      applyOgPreview(business.ogImage);
      render();
      toast('Configurações salvas!');
      await syncToSheet({ action: 'saveBusiness', business });
    } catch (error) {
      console.error('Não foi possível salvar as configurações:', error);
      toast('Não foi possível salvar. Escolha uma imagem menor.');
    }
  });
  $('#removeHeroImage').addEventListener('click', async () => {
    business = { ...business, heroImage: '' };
    visualSettings.backgroundImage='';
    $('#editHeroImage').value = '';
    try {
      localStorage.setItem('saborNordesteBusiness', JSON.stringify(business));
      localStorage.setItem('assisVisualSettings',JSON.stringify(visualSettings));applyVisualSettings();
      render();
      toast('Imagem original restaurada.');
      await syncToSheet({ action: 'saveBusiness', business });
    } catch (error) {
      console.error('Não foi possível restaurar a imagem:', error);
    }
  });
  $('#passwordForm').addEventListener('submit',event=>{event.preventDefault();const error=$('#passwordError');error.textContent='';if($('#currentPassword').value!==ownerPassword){error.textContent='A senha atual não confere.';return;}if($('#newPassword').value!==$('#confirmPassword').value){error.textContent='As senhas novas não conferem.';return;}ownerPassword=$('#newPassword').value;localStorage.setItem('saborNordesteOwnerPassword',ownerPassword);event.target.reset();toast('Senha alterada com sucesso!');});
  function renderCart(){const count=cart.reduce((sum,item)=>sum+item.quantity,0);$('#cartCount').textContent=count;$('#cartItems').innerHTML=cart.length?cart.map(item=>`<div class="cart-row"><div class="cart-row-copy"><b>${esc(item.name)}</b><small>${money(item.price)} cada</small></div><div class="quantity-control"><button type="button" data-cart-minus="${esc(item.id)}">−</button><span>${item.quantity}</span><button type="button" data-cart-plus="${esc(item.id)}">＋</button></div><strong>${money(item.price*item.quantity)}</strong></div>`).join(''):'<div class="cart-empty">Sua lista está vazia. Selecione produtos ou serviços da vitrine.</div>';const subtotal=cart.reduce((sum,item)=>sum+item.price*item.quantity,0);const isDelivery=$('#orderMode').value==='delivery';const hasDeliveryFee=business.deliveryFee!==null&&business.deliveryFee!==''&&Number.isFinite(Number(business.deliveryFee));const offersDelivery=!hasDeliveryFee||Number(business.deliveryFee)>0;$('#orderModeLabel').hidden=!offersDelivery;if(!offersDelivery)$('#orderMode').value='pickup';const fee=isDelivery&&hasDeliveryFee?Number(business.deliveryFee):0;const total=subtotal+fee;$('#deliveryRow').hidden=!isDelivery||!offersDelivery;$('#cartSubtotal').textContent=money(subtotal);$('#cartDelivery').textContent=hasDeliveryFee?money(fee):'A combinar';$('#cartTotal').textContent=money(total);const phone=String(business.whatsapp||'').replace(/\D/g,'');const checkout=$('#checkoutWhatsapp');checkout.hidden=cart.length===0||phone.length<10;$('#cartHint').textContent=cart.length&&!checkout.hidden?'Confira os itens, a modalidade e o total e envie sua solicitação pelo WhatsApp.':cart.length?'Cadastre o WhatsApp da loja nas configurações para receber solicitações.':'';if(!checkout.hidden){const number=phone.startsWith('55')?phone:`55${phone}`;const lines=cart.map(item=>`${item.quantity}x ${item.name} — ${money(item.price*item.quantity)}`).join('\n');const mode=isDelivery&&offersDelivery?'Receber no endereço':'Retirar na loja';checkout.href=`https://wa.me/${number}?text=${encodeURIComponent(`Olá! Gostaria de solicitar estes produtos/serviços (${mode}):\n${lines}\nSubtotal: ${money(subtotal)}\n${isDelivery&&offersDelivery?`Entrega: ${hasDeliveryFee?money(fee):'A combinar'}\n`:''}Total: ${money(total)}`)}`;}}
  $('#orderMode').addEventListener('change',renderCart);
  $('#checkoutWhatsapp').addEventListener('click',()=>{cart=[];renderCart();});
  $('#addToCart').addEventListener('click',()=>{const dish=dishes.find(item=>item.id===selectedDishId);if(!dish)return;if(!isSpecialCategory(dish.category)&&!isBusinessOpen()){renderBusinessHours();toast('A solicitação fica disponível durante o horário de funcionamento.');return;}if(!isDishAvailable(dish)){render();$('#foodDialog').close();toast('Este Especial do dia está fora do período programado.');return;}const existing=cart.find(item=>item.id===dish.id);if(existing)existing.quantity++;else cart.push({id:dish.id,name:dish.name,price:Number(dish.price),quantity:1});renderCart();$('#foodDialog').close();$('#cartDialog').showModal();});
  $('#cartLaunch').addEventListener('click',()=>{renderCart();$('#cartDialog').showModal();});
  $('#cartItems').addEventListener('click',event=>{const plus=event.target.closest('[data-cart-plus]');const minus=event.target.closest('[data-cart-minus]');const id=plus?.dataset.cartPlus||minus?.dataset.cartMinus;if(!id)return;const item=cart.find(entry=>entry.id===id);if(!item)return;if(plus)item.quantity++;else if(item.quantity>1)item.quantity--;else cart=cart.filter(entry=>entry.id!==id);renderCart();});
  const visualForm=$('#visualForm');
  const brandAppearance=makeHeroSettingsGroup('Aparência da marca');
  const brandAppearanceFields=brandAppearance.querySelector('.hero-settings-fields');
  const visualPageLabel=$('#visualPageColor').closest('label');
  for(const control of [...visualForm.querySelector('.form-grid').children]){
    if(control!==visualPageLabel)brandAppearanceFields.append(control);
  }
  const visualSave=visualForm.querySelector('.form-actions .primary-button');
  const visualReset=$('#resetVisual');
  const brandActions=document.createElement('div');
  brandActions.className='brand-appearance-actions';
  visualSave.type='button';
  visualSave.addEventListener('click',()=>{
    $('#visualPageColor').value=$('#configPageColor').value;
    visualForm.requestSubmit();
  });
  brandActions.append(visualReset,visualSave);
  brandAppearanceFields.append(brandActions);
  configViews.brand.append(brandAppearance);
  $('#configPageColor').addEventListener('input',()=>{
    $('#visualPageColor').value=$('#configPageColor').value;
  });
  visualReset.addEventListener('click',()=>{
    $('#configPageColor').value=visualSettings.page||visualDefaults.page;
    $('#configPageColor').style.backgroundColor=$('#configPageColor').value;
  });
  updateAffiliateField();
  $('.admin-tabs [data-tab="visual"]')?.remove();
  $('#ownerButton').disabled=true;
  void initializeCatalog().then(()=>{
    $('#ownerButton').disabled=false;
    render();
    window.setInterval(()=>{renderBusinessHours();render();}, 1000);
    void loadFromSheet();
  });
})();
