export function installTrailers({db,auth,catalog,category,details}) {
const feed=document.getElementById('trailerFeed'), player=feed.querySelector('video'), title=feed.querySelector('h2'), status=feed.querySelector('[role=status]'), like=feed.querySelector('[data-like]'), comments=document.getElementById('trailerComments'), follow=feed.querySelector('[data-follow]');
let filter='filme',current,startY=0; const key='cineflix-test-trailers-v1'; let state={};try{state=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}};
const data=()=>state[current.id]??=( {liked:false,comments:[]} );
const available=()=>catalog().filter(i=>category(i)===filter&&/^https:\/\//i.test(i.trailer||''));
function paint(){if(!current)return;const d=data();like.setAttribute('aria-pressed',String(d.liked));like.querySelector('b').textContent=Number(d.liked);feed.querySelector('[data-comments] b').textContent=d.comments.length;follow.textContent=state.following?'✓':'+';follow.setAttribute('aria-pressed',String(!!state.following));}
function show(item){current=item;player.pause();player.removeAttribute('src');player.load();player.hidden=!item;feed.querySelector('.tr-actions').hidden=!item;feed.querySelector('footer').hidden=!item;title.textContent=item?.titulo||'';status.textContent='';if(!item)return;player.src=item.trailer;player.play().catch(()=>{});paint();}
function move(dir){const list=available();if(list.length>1)show(list[(list.findIndex(x=>x.id===current?.id)+dir+list.length)%list.length]);}
for(const b of document.querySelectorAll('[data-open-trailers]'))b.onclick=()=>{feed.showModal();show(available()[0]);};
for(const b of feed.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;for(const t of feed.querySelectorAll('[data-filter]'))t.setAttribute('aria-pressed',String(t===b));show(available()[0]);};
player.addEventListener('touchstart',e=>{startY=e.changedTouches[0].clientY},{passive:true});player.addEventListener('touchend',e=>{const delta=e.changedTouches[0].clientY-startY;if(Math.abs(delta)>55)move(delta<0?1:-1)},{passive:true});player.addEventListener('click',()=>{if(player.paused)player.play().catch(()=>{});else player.pause()});
feed.querySelector('[data-close]').onclick=()=>feed.close();feed.onclose=()=>show(undefined);
feed.querySelector('[data-details]').onclick=()=>{const item=current;feed.close();if(item)details(item);};
like.onclick=()=>{if(!current)return;data().liked=!data().liked;save();paint();};
follow.onclick=()=>{state.following=!state.following;save();paint();};
feed.querySelector('[data-share]').onclick=async()=>{if(!current)return;const url=new URL(location.href);url.hash='trailer='+encodeURIComponent(current.id);try{if(navigator.share)await navigator.share({title:current.titulo,url:url.href});else await navigator.clipboard.writeText(url.href)}catch{}};
const form=comments.querySelector('form');function renderComments(){const list=comments.querySelector('ul');list.replaceChildren(...data().comments.map(t=>{const li=document.createElement('li');li.textContent=t;return li}));}
feed.querySelector('[data-comments]').onclick=()=>{if(!current)return;player.pause();comments.showModal();form.reset();renderComments();};
form.onsubmit=e=>{e.preventDefault();const t=form.elements.texto.value.trim();if(!t||!current)return;data().comments.unshift(t);save();paint();renderComments();form.reset();};
comments.querySelector('[data-close]').onclick=()=>comments.close();comments.onclose=()=>{if(current)player.play().catch(()=>{})};
return function refresh(){if(feed.open&&!current)show(available()[0]);const m=location.hash.match(/^#trailer=(.+)$/);if(!m||feed.open)return;const item=catalog().find(x=>encodeURIComponent(x.id)===m[1]&&/^https:\/\//i.test(x.trailer||''));if(item){filter=category(item);feed.showModal();show(item);history.replaceState(null,'',location.pathname+location.search)}};
}