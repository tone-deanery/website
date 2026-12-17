(() => {
'use strict';
const PARISHES = ["Ash Priors","Ashbrittle with Greenham","Bagborough","Bathealton","Bishop’s Lydeard","Bradford-on-Tone","Brompton Ralph","Chipstable","Clatworthy","Combe Florey","Cothelstone","Fitzhead","Halse","Heathfield with Cotford St Luke","Hillfarrance","Huish Champflower","Kittisford","Langford Budville","Lydeard St Lawrence","Milverton","Nynehead","Oake","Raddington","Rockwell Green","Runnington","Sampford Arundel","Stawley","Thorne St Margaret","Tolland","Wellington","West Buckland","Wiveliscombe"];
const KEY='tone-deanery-church-editor-v1';
const FIELDS=['name','parish','address','description','services','visiting','web','photo','photoCredit','photoSource','photoLicense'];
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node};
const safeUrl=raw=>{try{const value=new URL(raw);return value.protocol==='https:'&&!value.username&&!value.password?value.href:''}catch{return ''}};
const cleanRecord=x=>{if(!x||typeof x!=='object'||typeof x.id!=='string'||typeof x.name!=='string'||!x.name.trim()||!PARISHES.includes(x.parish))return null;let r={id:x.id};for(const k of FIELDS)r[k]=typeof x[k]==='string'?x[k].trim():'';return r};
function normalize(data){if(!Array.isArray(data))throw Error('Unexpected church data format');return data.map(cleanRecord).filter(Boolean)}
async function getPublished(){const r=await fetch('churches.json',{cache:'no-store'});if(!r.ok)throw Error('Could not load church data');return normalize(await r.json())}
function getDraft(){try{const raw=localStorage.getItem(KEY);return raw?normalize(JSON.parse(raw)):null}catch{return null}}
function persist(records){try{localStorage.setItem(KEY,JSON.stringify(records));return true}catch{return false}}
function options(select,includeAll=false){for(const p of PARISHES){const o=el('option','',p);o.value=p;select.append(o)}}
function textLink(href,label,cls){const a=el('a',cls,label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a}
function renderCard(record,preview=false){
  const article=el('article','record');
  const photo=safeUrl(record.photo);
  if(photo){const img=el('img');img.src=photo;img.alt=record.name||'Church photograph';img.loading=preview?'eager':'lazy';img.addEventListener('error',()=>img.remove());article.append(img)}
  const body=el('div','record-body');body.append(el('p','parish',record.parish||'Select a parish'),el('h3','',record.name||'Church name'));
  for(const [k,label] of [['address','Address'],['description',''],['services','Worship and services'],['visiting','Visiting']]){if(record[k]){if(label)body.append(el('span','detail-label',label));body.append(el('p','',record[k]))}}
  if(!record.description&&preview)body.append(el('p','subtle','Your church introduction will appear here.'));
  const web=safeUrl(record.web);if(web)body.append(textLink(web,'Visit church website','card-link'));
  if(photo&&record.photoCredit){const c=el('p','credits');const source=safeUrl(record.photoSource);if(source)c.append(textLink(source,record.photoCredit));else c.append(document.createTextNode(record.photoCredit));const licence=safeUrl(record.photoLicense);if(licence)c.append(document.createTextNode(' · '),textLink(licence,'Licence'));c.append(document.createTextNode(' (display cropped)'));body.append(c)}
  article.append(body);return article
}
async function directory(){
  options($('parish-filter'));
  for(const p of PARISHES){const li=el('li','',p);$('parishes').append(li)}
  const wantsDraft=new URLSearchParams(location.search).get('draft')==='1';let records;
  try{const draft=wantsDraft?getDraft():null;records=draft!==null?draft:await getPublished();if(wantsDraft){$('draft-notice').hidden=false;if(draft===null)$('draft-notice').textContent='No saved local drafts were found. Showing published examples.'}}
  catch(e){$('directory-status').textContent='The church directory could not load. Try refreshing the page.';return}
  const render=()=>{const search=$('search').value.trim().toLowerCase(),parish=$('parish-filter').value;const matches=records.filter(r=>(!parish||r.parish===parish)&&(!search||[r.name,r.parish,r.address,r.description].join(' ').toLowerCase().includes(search))).sort((a,b)=>a.parish.localeCompare(b.parish)||a.name.localeCompare(b.name));$('directory').replaceChildren(...matches.map(r=>renderCard(r)));$('directory-status').textContent=matches.length?matches.length+' '+(matches.length===1?'church':'churches')+' shown.':'No church entries match yet. Try another search or explore the deanery map.'};
  $('search').addEventListener('input',render);$('parish-filter').addEventListener('change',render);render()
}
async function editor(){
  const form=$('church-form');const list=$('draft-list');options($('parish'));let records,published=[],currentId=null,dirty=false,loaded=false,publishedLoaded=false;
  const status=(s,error=false)=>{$('form-status').textContent=s;$('form-status').classList.toggle('error',error)};
  const makeId=()=>globalThis.crypto&&crypto.randomUUID?crypto.randomUUID():'church-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  try{published=await getPublished();publishedLoaded=true}catch(e){published=[]}
  const cached=getDraft();records=cached!==null?cached:published.map(r=>({...r}));loaded=true;
  function formData(){let r={id:currentId||''};for(const key of FIELDS)r[key]=form.elements[key].value.trim();return r}
  function preview(){ $('preview').replaceChildren(renderCard(formData(),true)) }
  function showList(){
    list.replaceChildren();
    if(!records.length)list.append(el('p','subtle','No church drafts yet. Add one below.'));
    for(const r of [...records].sort((a,b)=>a.parish.localeCompare(b.parish)||a.name.localeCompare(b.name))){
      const b=el('button','draft-item',r.name+' · '+r.parish);b.type='button';b.setAttribute('aria-current',String(r.id===currentId));b.addEventListener('click',()=>select(r.id));list.append(b)
    }
    $('save-status').textContent=records.length+' saved '+(records.length===1?'church record':'church records')+'. '+(getDraft()!==null?'Local draft data is present.':'Showing published examples until your first save.');$('export-records').disabled=!loaded
  }
  function select(id,force=false){
    if(!force&&dirty&&!confirm('Discard unsaved changes to this form?'))return;
    const record=records.find(r=>r.id===id);currentId=record?.id||null;
    for(const key of FIELDS)form.elements[key].value=record?.[key]||'';
    $('form-title').textContent=record?'Edit '+record.name:'Add a church';$('delete-record').hidden=!record;dirty=false;status('');showList();preview()
  }
  form.addEventListener('input',()=>{dirty=true;status('Unsaved changes');preview()});
  form.addEventListener('change',preview);
  form.addEventListener('submit',e=>{
    e.preventDefault();if(!loaded)return;let r=formData();
    if(!r.name||!r.parish){status('Enter a church name and parish.',true);return}
    for(const k of ['web','photo','photoSource','photoLicense'])if(r[k]&&!safeUrl(r[k])){status('Use an HTTPS web address for all links and photographs.',true);form.elements[k].focus();return}
    if(r.photo&&!r.photoCredit){status('Please enter the photographer or image credit and licence.',true);form.elements.photoCredit.focus();return}
    r.id=currentId||makeId();records=records.filter(x=>x.id!==r.id).concat(r);const ok=persist(records);select(r.id,true);status(ok?'Draft saved in this browser. It has not been published.':'Draft held in this page only. Download the data before closing the page.',!ok)
  });
  $('new-record').addEventListener('click',()=>{const hadDirty=dirty;select(null);if(!dirty||!hadDirty)$('name').focus()});
  $('delete-record').addEventListener('click',()=>{if(!currentId)return;if(!confirm('Remove this church from your draft directory? The published file is unchanged.'))return;records=records.filter(r=>r.id!==currentId);const ok=persist(records);select(null,true);status(ok?'Record removed from the local draft.':'Record removed from this page only; export before closing.',!ok)});
  $('export-records').addEventListener('click',()=>{
    if(dirty){status('Save your changes before downloading the directory.',true);return}
    const blob=new Blob([JSON.stringify(records,null,2)+'\n'],{type:'application/json'});const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download='churches.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Church data downloaded. The public website is unchanged.')
  });
  $('reset-drafts').addEventListener('click',()=>{
    if(!publishedLoaded){status('Published data is unavailable. Reload the page before resetting.',true);return}
    if(!confirm('Discard all local church edits and restore the current published examples?'))return;
    try{localStorage.removeItem(KEY)}catch{}
    records=published.map(r=>({...r}));select(records[0]?.id||null,true);status('Drafts reset to published data.')
  });
  select(records[0]?.id||null,true);if(!publishedLoaded&&cached===null)status('Published data could not be loaded. You may create new demo records, but do not replace the published file with this export.',true)
}
if($('directory'))directory();if($('church-form'))editor();
})();
