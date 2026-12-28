const $=id=>document.getElementById(id), ext=!!globalThis.chrome?.runtime?.id;
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const L=(n,u)=>({n,u:'https://'+u});
const all=[L('Google','google.com'),L('Asana','app.asana.com'),L('Office','office.com'),L('Zoom','zoom.us'),L('Square','squareup.com'),L('Deputy','deputy.com'),L('Salesforce','salesforce.com'),L('Mailchimp','mailchimp.com'),L('Dropbox','dropbox.com'),L('Slack','slack.com'),L('GitHub','github.com')];
const pick=(...i)=>i.map(x=>({...all[x]}));
let S={engine:0,clocks:[['Serbia','Europe/Belgrade','rs'],['China','Asia/Shanghai','cn'],['Slovenia','Europe/Ljubljana','si'],['Norway','Europe/Oslo','no']],
cats:[{name:'Recently Used',links:all},{name:'Personal',links:pick(4,7,8,10)},{name:'HR',links:pick(5,9)},{name:'Work',links:pick(1,2,3,6)}]};
try{S=JSON.parse(localStorage.getItem('newtab-v1'))||S}catch(e){}
let tab=0,editing=false,armed=false,onSave;
const save=()=>{try{localStorage.setItem('newtab-v1',JSON.stringify(S))}catch(e){}};
const commit=()=>{save();draw()};
function ask(title,fields,done){$('dt').textContent=title;$('fields').replaceChildren(...fields.map(([label,name,value,options])=>{
  const input=options?el('select',{},...options.map(o=>Array.isArray(o)?el('option',{value:o[0],textContent:o[1]}):el('option',{textContent:o}))):el('input');
  Object.assign(input,{name,required:name!=='c'});if(value)input.value=value;return el('label',{},label,input)}));
  onSave=done;$('dlg').showModal()}
$('cancel').onclick=()=>$('dlg').close();
$('f').onsubmit=e=>{e.preventDefault();if(onSave(Object.fromEntries(new FormData(e.target)))!==false){$('dlg').close();commit()}};
const del=(label,fn)=>el('button',{className:'del',textContent:'×',ariaLabel:'Remove '+label,onclick:()=>{fn();commit()}});

const regions=new Intl.DisplayNames(['en'],{type:'region'});
const flagOptions=()=>[['','No flag'],...Object.keys(FLAGS).map(c=>[c,regions.of(c.toUpperCase())]).sort((a,b)=>a[1].localeCompare(b[1]))];
const clockForm=i=>{const c=S.clocks[i]||['',Intl.DateTimeFormat().resolvedOptions().timeZone];
  const zones=[...new Set([c[1],'UTC','Asia/Kolkata',...Intl.supportedValuesOf('timeZone')])];
  ask(i<S.clocks.length?'Edit clock':'Add clock',[['Name','n',c[0]],['Time zone','z',c[1],zones],['Flag','c',c[2]||'',flagOptions()]],v=>{S.clocks[i]=[v.n,v.z,v.c]})};
function times(){const d=new Date();document.querySelectorAll('[data-z]').forEach(c=>{const z=c.dataset.z;
  c.querySelector('b').textContent=d.toLocaleTimeString('en-GB',{timeZone:z,hour:'2-digit',minute:'2-digit'});
  c.querySelector('small').textContent=new Intl.DateTimeFormat('en-US',{timeZone:z,timeZoneName:'longOffset'}).formatToParts(d).find(p=>p.type==='timeZoneName').value})}

function icon(l){const i=el('i',{textContent:(l.n[0]||'?').toUpperCase()});i.style.setProperty('--c','var(--'+['blue','pink','mauve','peach','green'][l.n.length%5]+')');
  if(ext){i.textContent='';i.style.setProperty('--c','var(--s0)');i.append(el('img',{alt:'',src:chrome.runtime.getURL('/_favicon/')+'?pageUrl='+encodeURIComponent(l.u)+'&size=64'}))}return i}
const linkForm=i=>{const links=S.cats[tab].links,l=links[i]||{n:'',u:''};
  ask(i<links.length?'Edit link':'Add link',[['Name','n',l.n],['Address','u',l.u]],v=>{
    let u;try{u=new URL(/^[a-z]+:\/\//i.test(v.u)?v.u:'https://'+v.u)}catch(e){}
    if(!u||!/^https?:$/.test(u.protocol)){alertField();return false}links[i]={n:v.n,u:u.href}})};
const alertField=()=>{$('dt').textContent='Enter a web address, like github.com'};

function move(from,to){const k=S.cats[tab].links;k.splice(to,0,...k.splice(from,1));commit()}
function draw(){
  $('greet').textContent=S.name?'Welcome back, '+S.name:editing?'Welcome back (add your name)':'Welcome back';
  $('greet').disabled=!editing;
  $('edit').textContent=editing?'Done':'Edit page';
  $('clocks').replaceChildren(...S.clocks.map(([n,z,f],i)=>{const card=el('button',{className:'card clock',disabled:!editing},el('div',{},el('span',{textContent:n}),...(FLAGS[f]?[el('img',{className:'flag',alt:'',src:'data:image/png;base64,'+FLAGS[f]})]:[])),el('b'),el('small'));card.dataset.z=z;card.style.width='100%';card.onclick=()=>clockForm(i);
    return el('div',{className:'it'},card,...(editing?[del(n,()=>S.clocks.splice(i,1))]:[]))}),
    ...(editing?[el('button',{className:'tile',textContent:'＋ Clock',onclick:()=>clockForm(S.clocks.length)})]:[]));times();
  tab=Math.min(tab,S.cats.length-1);
  $('tabs').replaceChildren(...S.cats.map((c,i)=>el('button',{textContent:c.name,ariaPressed:String(i===tab),onclick:()=>{tab=i;armed=false;draw()}})),
    ...(editing?[el('button',{textContent:'＋ Category',onclick:()=>ask('Add category',[['Name','n','']],v=>{S.cats.push({name:v.n,links:[]});tab=S.cats.length-1})})]:[]));
  const c=S.cats[tab];
  $('cat').hidden=!editing||!c;
  if(c)$('cat').replaceChildren(
    el('button',{textContent:'Rename',onclick:()=>ask('Rename category',[['Name','n',c.name]],v=>{c.name=v.n})}),
    el('button',{textContent:'Move left',disabled:!tab,onclick:()=>{S.cats.splice(tab-1,0,...S.cats.splice(tab,1));tab--;commit()}}),
    el('button',{textContent:armed?'Click again to delete':'Delete category',onclick:()=>{if(!armed){armed=true;return draw()}armed=false;S.cats.splice(tab,1);tab=0;commit()}}));
  $('apps').replaceChildren(...(c?c.links:[]).map((l,i)=>{const a=el('a',{href:l.u,rel:'noopener',target:ext?'_self':'_blank'},icon(l),el('span',{textContent:l.n}));
    if(editing)a.onclick=e=>{e.preventDefault();linkForm(i)};
    const it=el('div',{className:'it'},a,...(editing?[del(l.n,()=>c.links.splice(i,1))]:[]));
    if(editing){a.draggable=false;a.querySelectorAll('img').forEach(x=>x.draggable=false);it.draggable=true;it.style.cursor='grab';
      it.ondragstart=e=>{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/x-link',i);it.style.opacity=.4};
      it.ondragend=()=>{it.style.opacity=1};
      it.ondragover=e=>{if(e.dataTransfer.types.includes('text/x-link'))e.preventDefault()};
      it.ondrop=e=>{const from=e.dataTransfer.getData('text/x-link');if(from==='')return;e.preventDefault();move(+from,i)};
      a.onkeydown=e=>{const to=i+({ArrowLeft:-1,ArrowRight:1}[e.key]||0);if(to!==i&&to>=0&&to<c.links.length){e.preventDefault();move(i,to);$('apps').children[to].querySelector('a').focus()}}}
    return it}),
    ...(editing&&c?[el('button',{className:'tile',textContent:'＋ Link',onclick:()=>linkForm(c.links.length)})]:[]))}
$('edit').onclick=()=>{editing=!editing;armed=false;draw()};
$('addBtn').onclick=()=>{if(!S.cats.length)S.cats.push({name:'Links',links:[]});editing=true;draw();linkForm(S.cats[tab].links.length)};

const E=[['Google','https://www.google.com/search?q='],['ChatGPT','https://chatgpt.com/?q='],['Claude','https://claude.ai/new'],['Gemini','https://gemini.google.com/app'],['DuckDuckGo','https://duckduckgo.com/?q=']];
const tint=['blue','green','peach','mauve','#f38ba8'];
function mark(i){const [name,url]=E[i];
  if(ext){const img=el('img',{className:'eng',alt:''});
    img.onerror=()=>{img.onerror=null;img.src=chrome.runtime.getURL('/_favicon/')+'?pageUrl='+encodeURIComponent(new URL(url).origin+'/')+'&size=32'};
    img.src='icons/'+name.toLowerCase()+'.png';return img}
  const b=el('span',{className:'eng',textContent:name[0],ariaHidden:'true'});b.style.background=tint[i].startsWith('#')?tint[i]:'var(--'+tint[i]+')';return b}
const menu=$('menu'),toggle=open=>{menu.hidden=!open;$('engine').ariaExpanded=String(open)};
function engines(){const n=E[S.engine][0];$('engine').replaceChildren(mark(S.engine),' ▾');$('engine').ariaLabel='Search with '+n;$('engine').title=n;$('q').placeholder=(S.engine===0||S.engine===4?'Search ':'Ask ')+n;
  menu.replaceChildren(...E.map(([name],i)=>{const b=el('button',{type:'button',role:'option',title:name,ariaLabel:name,onclick:()=>{S.engine=i;save();engines();toggle(false);$('q').focus()}},mark(i));b.setAttribute('aria-selected',i===S.engine);return b}))}
$('engine').onclick=()=>{toggle(menu.hidden);if(!menu.hidden)menu.children[S.engine].focus()};
menu.onkeydown=e=>{const i=[...menu.children].indexOf(document.activeElement),step={ArrowDown:1,ArrowUp:-1}[e.key];
  if(step){e.preventDefault();menu.children[(i+step+E.length)%E.length].focus()}if(e.key==='Escape'){toggle(false);$('engine').focus()}};
document.addEventListener('click',e=>{if(!e.target.closest('.dd'))toggle(false)});
$('q').oninput=()=>{$('go').disabled=!$('q').value.trim()};
$('search').onsubmit=async e=>{e.preventDefault();const text=$('q').value.trim();if(!text)return;
  const [name,url]=E[S.engine],fill=name==='Claude'||name==='Gemini';
  let target=fill?url:url+encodeURIComponent(text);
  if(!ext){if(fill){navigator.clipboard?.writeText(text).catch(()=>{});if(name==='Claude')target+='?q='+encodeURIComponent(text)}window.open(target,'_blank','noopener');return}
  if(fill){await navigator.clipboard.writeText(text).catch(()=>{});await chrome.storage.local.set({pending:{host:new URL(url).host,text,at:Date.now()}})}
  location.href=target};
engines();draw();setInterval(times,1000);
$('greet').onclick=()=>{ask('Your name',[['Name (leave empty to hide)','n',S.name||'']],v=>{S.name=v.n.trim()});$('fields').querySelector('input').required=false};
