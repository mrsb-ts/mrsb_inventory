import { CONFIG } from './config.js';
import { uploadFilesToCloudinary } from './cloudinary.js';
import { getItems, insertItem, updateItem, deleteItem as dbDeleteItem, getSetting, saveSetting } from './db.js';

const defaults = {
  theme:'beige',
  showSold:false,
  rates:{ USD:1400, EUR:1550, JPY:10 },
  categories:{
    main:[{code:'A',name:'앤틱'},{code:'V',name:'빈티지'},{code:'C',name:'콜렉티블'}],
    sub:[{code:'TS',name:'찻잔/소서세트'},{code:'TB',name:'트링켓박스'},{code:'SC',name:'슈가볼/크리머'},{code:'VS',name:'화병'},{code:'DP',name:'그림접시'},{code:'RP',name:'일반접시'},{code:'CR',name:'크리스탈'},{code:'SF',name:'실버(식기)'},{code:'SD',name:'실버(기타)'},{code:'BK',name:'책'},{code:'PF',name:'액자'},{code:'DC',name:'인형/조각'},{code:'BL',name:'종'},{code:'WD',name:'우드장식'},{code:'ED',name:'기타 장식'}]
  },
  mapping:{}
};
let settings = structuredClone(defaults);
let items = [];
let current = null;
let editPhotos = [];

const $ = id => document.getElementById(id);
const money = n => Number(n||0).toLocaleString('ko-KR');
const pct = n => Number(n||0).toFixed(1);

function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.remove('hidden'); setTimeout(()=>t.classList.add('hidden'),3000); }
function calc(localPrice,currency,salePrice){
  const krw_cost = Number(localPrice||0) * Number(settings.rates[currency]||0);
  const fee = Number(salePrice||0) * CONFIG.SMARTSTORE_FEE_RATE;
  const profit = Number(salePrice||0) - krw_cost - fee;
  const profit_rate = Number(salePrice||0) ? profit / Number(salePrice) * 100 : 0;
  return { krw_cost, fee, profit, profit_rate };
}
function ensureMapping(){
  if(!settings.mapping || typeof settings.mapping !== 'object') settings.mapping={};
  const mainCodes=settings.categories.main.map(x=>x.code), subCodes=settings.categories.sub.map(x=>x.code);
  Object.keys(settings.mapping).forEach(k=>{ if(!mainCodes.includes(k)) delete settings.mapping[k]; });
  mainCodes.forEach(k=>{ if(!Array.isArray(settings.mapping[k])) settings.mapping[k]=[...subCodes]; else settings.mapping[k]=settings.mapping[k].filter(x=>subCodes.includes(x)); });
}
async function load(){
  const remote = await getSetting('settings');
  if(remote) settings = { ...settings, ...remote };
  ensureMapping();
  items = await getItems();
  applySettingsToUi();
  renderAll();
}
function applySettingsToUi(){
  document.body.dataset.theme=settings.theme;
  $('themeSelect').value=settings.theme;
  $('rateUSD').value=settings.rates.USD; $('rateEUR').value=settings.rates.EUR; $('rateJPY').value=settings.rates.JPY;
  $('showSold').checked=settings.showSold;
}
async function saveSettingsAll(){ ensureMapping(); await saveSetting('settings', settings); }

function renderCategorySelects(){
  const addMain=$('addMain'), addSub=$('addSub'); const prevM=addMain.value, prevS=addSub.value;
  addMain.innerHTML='<option value="">선택</option>' + settings.categories.main.map(c=>`<option value="${c.code}">${c.code} - ${c.name}</option>`).join('');
  addMain.value = settings.categories.main.some(c=>c.code===prevM) ? prevM : '';
  renderSubOptions(addMain.value, prevS);
}
function renderSubOptions(mainCode, prev=''){
  const allowed = mainCode ? new Set(settings.mapping[mainCode]||[]) : null;
  $('addSub').innerHTML='<option value="">선택</option>' + settings.categories.sub.filter(c=>!allowed||allowed.has(c.code)).map(c=>`<option value="${c.code}">${c.code} - ${c.name}</option>`).join('');
  if(prev && [...$('addSub').options].some(o=>o.value===prev)) $('addSub').value=prev;
}
function visibleItems(){
  const kw=($('searchInput').value||'').toLowerCase();
  return [...items].sort((a,b)=>{
    if(a.status==='판매완료'&&b.status!=='판매완료') return 1;
    if(a.status!=='판매완료'&&b.status==='판매완료') return -1;
    return new Date(b.created_at)-new Date(a.created_at);
  }).filter(i=>{
    if(!settings.showSold && i.status==='판매완료') return false;
    if(!kw) return true;
    return `${i.name} ${i.sku} ${i.country||''} ${i.shop||''}`.toLowerCase().includes(kw);
  });
}
function renderGallery(){
  const g=$('gallery'); g.innerHTML=''; const list=visibleItems(); $('emptyGallery').classList.toggle('hidden', list.length>0);
  list.forEach(i=>{
    const d=document.createElement('div'); d.className='card'; d.onclick=()=>openDetail(i.id);
    const photo=(i.photos||[])[0]||'';
    d.innerHTML=`<img src="${photo}" alt=""><div class="card-body"><b>${i.name}</b>${i.status==='판매완료'?'<span class="badge">판매완료</span>':''}<br><span class="muted">${i.sku}</span><br>${i.country||''} / ${money(i.sale_price)}원</div>`;
    g.appendChild(d);
  });
}
function renderList(){
  const l=$('list'); l.innerHTML=''; visibleItems().forEach(i=>{
    const d=document.createElement('div'); d.className='list-card'; d.onclick=()=>openDetail(i.id);
    d.innerHTML=`<b>${i.name}</b>${i.status==='판매완료'?'<span class="badge">판매완료</span>':''}<div class="table-line">SKU: ${i.sku}</div><div class="table-line">분류: ${i.main}/${i.sub}</div><div class="table-line">판매가: ${money(i.sale_price)}원</div><div class="table-line">순이익: ${money(i.profit)}원 / 마진율: ${pct(i.profit_rate)}%</div>`;
    l.appendChild(d);
  });
}
function renderSettings(){
  $('mainCats').innerHTML=''; settings.categories.main.forEach(c=>{
    const row=document.createElement('div'); row.className='cat-row'; row.innerHTML=`<span>${c.code} - ${c.name}</span>`;
    const b=document.createElement('button'); b.className='small-btn'; b.textContent='삭제'; b.onclick=async()=>{ if(items.some(i=>i.main===c.code)) return alert('사용 중인 대분류입니다.'); settings.categories.main=settings.categories.main.filter(x=>x.code!==c.code); delete settings.mapping[c.code]; await saveSettingsAll(); renderAll(); };
    row.appendChild(b); $('mainCats').appendChild(row);
  });
  $('subCats').innerHTML=''; settings.categories.sub.forEach(c=>{
    const row=document.createElement('div'); row.className='cat-row'; row.innerHTML=`<span>${c.code} - ${c.name}</span>`;
    const b=document.createElement('button'); b.className='small-btn'; b.textContent='삭제'; b.onclick=async()=>{ if(items.some(i=>i.sub===c.code)) return alert('사용 중인 중분류입니다.'); settings.categories.sub=settings.categories.sub.filter(x=>x.code!==c.code); ensureMapping(); await saveSettingsAll(); renderAll(); };
    row.appendChild(b); $('subCats').appendChild(row);
  });
  $('mappingArea').innerHTML=''; settings.categories.main.forEach(m=>{
    const box=document.createElement('div'); box.innerHTML=`<b>${m.code} - ${m.name}</b>`; const allowed=new Set(settings.mapping[m.code]||[]);
    settings.categories.sub.forEach(s=>{ const label=document.createElement('label'); label.style.display='inline-flex'; label.style.marginRight='10px'; const cb=document.createElement('input'); cb.type='checkbox'; cb.checked=allowed.has(s.code); cb.onchange=async()=>{ let arr=settings.mapping[m.code]||[]; if(cb.checked&&!arr.includes(s.code)) arr.push(s.code); if(!cb.checked) arr=arr.filter(x=>x!==s.code); settings.mapping[m.code]=arr; await saveSettingsAll(); renderCategorySelects(); }; label.append(cb, ' '+s.code); box.appendChild(label); });
    $('mappingArea').appendChild(box);
  });
}
function renderAll(){ renderCategorySelects(); renderGallery(); renderList(); renderSettings(); }
function nextSku(main,sub){ const n=items.filter(i=>i.main===main&&i.sub===sub).length+1; return `${main}-${sub}-${String(n).padStart(3,'0')}`; }

$('addBtn').onclick=async()=>{
  try{
    const main=$('addMain').value, sub=$('addSub').value, name=$('addName').value.trim();
    if(!main||!sub||!name) return alert('대분류/중분류/상품명은 필수입니다.');
    toast('사진 업로드 중...');
    const photos=await uploadFilesToCloudinary($('addPhotos').files);
    const local_price=Number($('addLocalPrice').value)||0, sale_price=Number($('addSalePrice').value)||0, currency=$('addCurrency').value;
    const c=calc(local_price,currency,sale_price);
    const item={ sku:nextSku(main,sub), main, sub, name, country:$('addCountry').value.trim(), shop:$('addShop').value.trim(), local_price, currency, sale_price, ...c, status:'보유중', note:$('addNote').value.trim(), photos };
    const saved=await insertItem(item); items.unshift(saved); clearAdd(); renderAll(); toast('등록되었습니다.');
  }catch(e){ alert('등록 실패: '+e.message); }
};
function clearAdd(){ ['addName','addCountry','addShop','addLocalPrice','addSalePrice','addNote'].forEach(id=>$(id).value=''); $('addMain').value=''; renderSubOptions(''); $('addCurrency').value='USD'; $('addPhotos').value=''; }

function openDetail(id){
  current=items.find(i=>i.id===id); if(!current) return; editPhotos=[...(current.photos||[])];
  $('detailTitle').textContent=current.name; $('detailSku').textContent=current.sku; $('soldBadge').classList.toggle('hidden', current.status!=='판매완료');
  $('editName').value=current.name; $('editCountry').value=current.country||''; $('editShop').value=current.shop||''; $('editLocalPrice').value=current.local_price||0; $('editCurrency').value=current.currency||'USD'; $('editSalePrice').value=current.sale_price||0; $('editNote').value=current.note||''; $('editSold').checked=current.status==='판매완료';
  renderEditPhotos(); $('editProfit').textContent=`마진금액: ${money(current.profit)}원 / 마진율: ${pct(current.profit_rate)}%`;
  $('detailModal').classList.add('show');
}
function renderEditPhotos(){
  $('detailMainPhoto').src=editPhotos[0]||''; $('detailThumbs').innerHTML='';
  editPhotos.forEach((url,idx)=>{ const w=document.createElement('div'); w.className='thumb-wrap'; const img=document.createElement('img'); img.className='thumb'; img.src=url; img.onclick=()=>{$('detailMainPhoto').src=url}; const b=document.createElement('button'); b.className='thumb-del'; b.textContent='×'; b.onclick=()=>{ editPhotos.splice(idx,1); renderEditPhotos(); }; w.append(img,b); $('detailThumbs').appendChild(w); });
}
$('editPhotos').onchange=async e=>{ try{ const remain=CONFIG.MAX_PHOTOS-editPhotos.length; if(remain<=0) return alert('사진은 최대 5장입니다.'); toast('사진 업로드 중...'); const urls=await uploadFilesToCloudinary(Array.from(e.target.files).slice(0,remain)); editPhotos=editPhotos.concat(urls); renderEditPhotos(); e.target.value=''; toast('사진 추가 완료'); }catch(err){ alert('사진 업로드 실패: '+err.message); } };
$('closeDetail').onclick=()=>$('detailModal').classList.remove('show');
$('saveItemBtn').onclick=async()=>{
  if(!current) return; try{
    const local_price=Number($('editLocalPrice').value)||0, sale_price=Number($('editSalePrice').value)||0, currency=$('editCurrency').value;
    const c=calc(local_price,currency,sale_price);
    const patch={ name:$('editName').value.trim(), country:$('editCountry').value.trim(), shop:$('editShop').value.trim(), local_price, currency, sale_price, ...c, note:$('editNote').value.trim(), status:$('editSold').checked?'판매완료':'보유중', photos:editPhotos, updated_at:new Date().toISOString() };
    const saved=await updateItem(current.id, patch); items=items.map(i=>i.id===saved.id?saved:i); $('detailModal').classList.remove('show'); renderAll(); toast('수정되었습니다.');
  }catch(e){ alert('수정 실패: '+e.message); }
};
$('deleteItemBtn').onclick=async()=>{ if(!current||!confirm(`${current.name} 삭제할까요?`)) return; await dbDeleteItem(current.id); items=items.filter(i=>i.id!==current.id); $('detailModal').classList.remove('show'); renderAll(); toast('삭제되었습니다.'); };

$('saveSettingsBtn').onclick=async()=>{ settings.theme=$('themeSelect').value; settings.showSold=$('showSold').checked; settings.rates={USD:Number($('rateUSD').value)||0,EUR:Number($('rateEUR').value)||0,JPY:Number($('rateJPY').value)||0}; document.body.dataset.theme=settings.theme; await saveSettingsAll(); renderAll(); toast('설정 저장 완료'); };
$('addMainCatBtn').onclick=async()=>{ const code=$('newMainCode').value.trim().toUpperCase(), name=$('newMainName').value.trim(); if(!code||!name) return alert('코드와 이름을 입력하세요.'); if(settings.categories.main.some(x=>x.code===code)) return alert('이미 존재합니다.'); settings.categories.main.push({code,name}); ensureMapping(); await saveSettingsAll(); $('newMainCode').value=''; $('newMainName').value=''; renderAll(); };
$('addSubCatBtn').onclick=async()=>{ const code=$('newSubCode').value.trim().toUpperCase(), name=$('newSubName').value.trim(); if(!code||!name) return alert('코드와 이름을 입력하세요.'); if(settings.categories.sub.some(x=>x.code===code)) return alert('이미 존재합니다.'); settings.categories.sub.push({code,name}); Object.keys(settings.mapping).forEach(k=>settings.mapping[k].push(code)); ensureMapping(); await saveSettingsAll(); $('newSubCode').value=''; $('newSubName').value=''; renderAll(); };
$('addMain').onchange=e=>renderSubOptions(e.target.value,'');
$('searchInput').oninput=()=>{renderGallery();renderList();};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{ document.querySelectorAll('.page').forEach(p=>p.classList.remove('active')); $(b.dataset.page).classList.add('active'); document.querySelectorAll('nav button').forEach(x=>x.classList.remove('active')); b.classList.add('active'); });

load().catch(e=>alert('초기 로드 실패: '+e.message));
if('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
