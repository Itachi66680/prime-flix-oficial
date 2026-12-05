import {doc, collection, onSnapshot, setDoc, deleteDoc, addDoc, query, orderBy, limit, serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';

export function installTrailers({db, auth, catalog, category, details}) {
  const feed = document.getElementById('trailerFeed');
  const player = feed.querySelector('video');
  const title = feed.querySelector('h2');
  const status = feed.querySelector('[role=status]');
  const like = feed.querySelector('[data-like]');
  const comments = document.getElementById('trailerComments');
  let filter = 'filme', current, stopLike, stopComments, startY;
  const available = () => catalog().filter(item => category(item) === filter && /^https:\/\//i.test(item.trailer || ''));
  function show(item) {
    stopLike?.();
    current = item;
    player.pause();
    player.removeAttribute('src');
    player.load();
    feed.querySelector('.tr-actions').hidden = !item;
    feed.querySelector('[data-details]').hidden = !item;
    title.textContent = item?.titulo || 'Nenhum trailer disponível';
    status.textContent = '';
    if (!item) return;
    player.src = item.trailer;
    player.play().catch(() => {});
    like.setAttribute('aria-pressed','false');
    if (auth.currentUser) {
      stopLike = onSnapshot(doc(db,'conteudos',item.id,'curtidas',auth.currentUser.uid), snap => {
        like.setAttribute('aria-pressed',String(snap.exists()));
      }, () => { status.textContent = 'Não foi possível carregar a curtida.'; });
    }
  }
  function move(direction) {
    const list = available();
    if (list.length > 1) show(list[(list.findIndex(x => x.id === current?.id) + direction + list.length) % list.length]);
  }
  for (const button of document.querySelectorAll('[data-open-trailers]')) button.onclick = () => {
    feed.showModal();
    show(available()[0]);
  };
  for (const button of feed.querySelectorAll('[data-filter]')) button.onclick = () => {
    filter = button.dataset.filter;
    for (const tab of feed.querySelectorAll('[data-filter]')) tab.setAttribute('aria-pressed',String(button === tab));
    show(available()[0]);
  };
  feed.querySelector('[data-next]').onclick = () => move(1);
  feed.querySelector('[data-prev]').onclick = () => move(-1);
  player.addEventListener('touchstart', e => { startY = e.changedTouches[0].clientY; }, {passive:true});
  player.addEventListener('touchend', e => {
    const delta = e.changedTouches[0].clientY - startY;
    if (Math.abs(delta) > 55) move(delta < 0 ? 1 : -1);
  }, {passive:true});
  player.onerror = () => { if (current && player.hasAttribute('src')) status.textContent = 'Este trailer não carregou.'; };
  feed.querySelector('[data-close]').onclick = () => feed.close();
  feed.onclose = () => show(undefined);
  feed.querySelector('[data-details]').onclick = () => { const item = current; feed.close(); details(item); };
  like.onclick = async () => {
    if (!auth.currentUser) { status.textContent = 'Entre para curtir.'; return; }
    const ref = doc(db,'conteudos',current.id,'curtidas',auth.currentUser.uid);
    like.disabled = true;
    try {
      if (like.getAttribute('aria-pressed') === 'true') await deleteDoc(ref);
      else await setDoc(ref,{curtido:true});
    } catch { status.textContent = 'Não foi possível salvar a curtida.'; }
    finally { like.disabled = false; }
  };
  feed.querySelector('[data-share]').onclick = async () => {
    const url = new URL(location.href);
    url.hash = 'trailer=' + encodeURIComponent(current.id);
    try {
      if (navigator.share) await navigator.share({title:current.titulo,url:url.href});
      else { await navigator.clipboard.writeText(url.href); status.textContent = 'Link copiado.'; }
    } catch (error) { if (error.name !== 'AbortError') status.textContent = 'Não foi possível compartilhar.'; }
  };
  const form = comments.querySelector('form');
  const message = comments.querySelector('[role=status]');
  feed.querySelector('[data-comments]').onclick = () => {
    player.pause();
    comments.showModal();
    form.reset();
    message.textContent = '';
    const list = comments.querySelector('ul');
    list.replaceChildren();
    stopComments = onSnapshot(query(collection(db,'conteudos',current.id,'comentarios'),orderBy('criadoEm','desc'),limit(50)), snap => {
      list.replaceChildren(...snap.docs.map(d => {
        const row = document.createElement('li');
        row.textContent = d.data().texto;
        return row;
      }));
      message.textContent = snap.empty ? 'Seja a primeira pessoa a comentar.' : '';
    }, () => { message.textContent = 'Não foi possível carregar os comentários.'; });
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const texto = form.elements.texto.value.trim();
    if (!texto || !current) return;
    if (!auth.currentUser) { message.textContent = 'Entre para comentar.'; return; }
    form.querySelector('button').disabled = true;
    try {
      await addDoc(collection(db,'conteudos',current.id,'comentarios'),{texto,uid:auth.currentUser.uid,criadoEm:serverTimestamp()});
      form.reset();
    } catch { message.textContent = 'Falha ao enviar. Tente novamente.'; }
    finally { form.querySelector('button').disabled = false; }
  };
  comments.querySelector('[data-close]').onclick = () => comments.close();
  comments.onclose = () => { stopComments?.(); };
  return function refresh() {
    if (feed.open && !current) show(available()[0]);
    const match = location.hash.match(/^#trailer=(.+)$/);
    if (!match || feed.open) return;
    const item = catalog().find(x => encodeURIComponent(x.id) === match[1] && /^https:\/\//i.test(x.trailer || ''));
    if (!item) return;
    filter = category(item);
    for (const tab of feed.querySelectorAll('[data-filter]')) tab.setAttribute('aria-pressed',String(tab.dataset.filter === filter));
    feed.showModal();
    show(item);
    history.replaceState(null,'',location.pathname + location.search);
  };
}
