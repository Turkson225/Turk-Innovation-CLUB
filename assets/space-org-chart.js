const PAGE_SIZE=16;
const emptyBranch=()=>({focus:null,lead:null,peers:[],reports:[],peer_total:0,report_total:0});
const emptySearch=()=>({query:'',offset:0,total:0,rows:[],loading:false,error:''});
const titles={admin:'Administrator',founder:'Founder',teacher:'Teacher',member:'Member'};

export function createSpaceOrgChart({get,call,esc,photo,hydrate,missing,reauth}){
  let root=null,owner='',epoch=0,branchEpoch=0,searchEpoch=0;
  let focusId=null,peerOffset=0,reportOffset=0,branch=emptyBranch(),busy=false,ready=false,error='',notice='';
  let mode='chart',target='member',search=emptySearch(),member=null,lead=null,top=false,remove=false,saving=false,saveError='';
  const title=p=>titles[p.role]||'Member';
  const short=p=>String(p.full_name||'SPACE member').trim().split(/\s+/).slice(0,2).map(x=>[...x][0]).join('').toUpperCase();
  const scope=()=>String(get().id||'')+':'+String(get().generation);
  const active=version=>root?.isConnected&&version===epoch&&owner===scope()&&get().allowed;
  const btn=(label,action,attr='',className='space-org-button')=>`<button type="button" class="${className}" data-org-action="${action}" ${attr}>${label}</button>`;
  function avatar(p){
    const src=photo(p.avatar_path);
    return `<span class="space-org-photo" ${p.avatar_path?`data-org-photo="${esc(p.avatar_path)}"`:''}>${src?`<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`:esc(short(p))}</span>`;
  }
  function person(p,selected=false){
    return `<button type="button" class="space-org-person" data-org-action="focus" data-person="${esc(p.id)}" ${selected?'aria-current="true"':''}>${avatar(p)}<span class="space-org-caption"><strong>${esc(p.full_name)}</strong><span>${esc(p.headline||title(p))}</span></span></button>`;
  }
  function paging(group,offset,total){
    return total>PAGE_SIZE?`<span class="space-org-paging"><span>${offset+1}–${Math.min(offset+PAGE_SIZE,total)} of ${total}</span>${btn('Previous','page',`data-group="${group}" data-offset="${offset-PAGE_SIZE}" ${offset===0?'disabled':''}`)}${btn('Next','page',`data-group="${group}" data-offset="${offset+PAGE_SIZE}" ${offset+PAGE_SIZE>=total?'disabled':''}`)}</span>`:'';
  }
  function rail(label,rows,group,offset,total){
    return `<section class="space-org-row ${group==='reports'?'has-connector':''}" data-org-row="${group}" aria-label="${label}"><div class="space-org-row-head"><h3>${label}</h3><div class="space-org-rail-tools">${paging(group,offset,total)}${rows.length>1?`<span class="space-org-scroll">${btn('‹','scroll','data-direction="-1" aria-label="Scroll ' + label + ' left"')}${btn('›','scroll','data-direction="1" aria-label="Scroll ' + label + ' right"')}</span>`: ''}</div></div>${rows.length?`<div class="space-org-rail" tabindex="0" aria-label="${label} cards">${rows.map(p=>person(p)).join('')}</div>`:'<p class="space-org-muted">No one is listed here yet.</p>'}</section>`;
  }
  function showPortrait(p){
    if(!p)return '';
    return `<aside class="space-org-profile" aria-label="Selected member profile">${avatar(p)}<p class="space-org-kicker">${esc(title(p))}</p><h3>${esc(p.full_name)}</h3>${p.headline?`<p>${esc(p.headline)}</p>`:''}<div class="space-org-report-info"><span>Reports to</span>${branch.lead?btn(esc(branch.lead.full_name),'focus',`data-person="${esc(branch.lead.id)}"`):'<strong>Top level</strong>'}</div><div class="space-org-report-info"><span>Direct reports</span><strong>${branch.report_total}</strong></div><div class="space-org-profile-actions"><a class="button button-outline" href="#members/${esc(p.id)}">Open profile</a>${get().dm&&p.id!==get().id?`<button type="button" class="button" data-action="openDm" data-id="${esc(p.id)}">Message</button>`:''}</div></aside>`;
  }
  function searchBox(){
    const manage=mode==='manage';
    const label=manage?(target==='lead'?'Search for a lead':'Search for a member'):'Find a person on the chart';
    return `<form class="space-org-search" data-org-form="search"><label for="orgChartSearch">${label}</label><div><input id="orgChartSearch" name="query" type="search" autocomplete="off" placeholder="Search by name or headline" maxlength="80" minlength="2" required value="${esc(search.query)}"><button class="button button-outline" type="submit">Search</button></div></form>
    ${search.loading?'<p role="status" class="space-org-muted">Searching…</p>':search.error?`<p role="alert" class="space-org-error">${esc(search.error)}</p>`:search.query?`<div class="space-org-results" aria-label="People found">${search.rows.length?search.rows.map(p=>`<button type="button" class="space-org-result" data-org-action="${manage?'pick':'focus'}" data-person="${esc(p.id)}" ${target==='lead'&&p.id===member?.id&&manage?'disabled':''}><strong>${esc(p.full_name)}</strong><span>${esc(p.headline||title(p))}${manage&&!p.placed?' · Not on chart':''}</span></button>`).join(''):'<p>No matching people.</p>'}${paging('search',search.offset,search.total)}</div>`:''}`;
  }
  function manageView(){
    const box=(key,label,current,helper)=>`<div><p class="space-org-kicker">${label}</p><strong>${esc(current||helper)}</strong>${btn(current?'Change':'Choose','picker',`data-picker="${key}" aria-pressed="${key===target}"`)}</div>`;
    return `<section class="space-org-editor" aria-labelledby="spaceOrgEditor"><h2 id="spaceOrgEditor" tabindex="-1">Edit reporting lines</h2><p>Only approved members whose profiles are visible to the club can appear here. Saving a reporting line does not change anyone’s role or permissions.</p><div class="space-org-editor-picks">${box('member','Person',member?.full_name,'Choose a member')}${box('lead','Reports to',top?'Top level':lead?.full_name,'Choose a lead')}</div><div class="space-org-editor-options">${btn('Set as top level','top',`aria-pressed="${top}"`)}${member?.placed?btn(remove?'Keep on chart':'Remove from chart','remove',`aria-pressed="${remove}"`):''}</div>${remove?'<p class="space-org-muted">Move their direct reports to a different lead before removing this person.</p>':''}
    ${searchBox()}
    <form class="space-org-save" data-org-form="save"><button class="button" type="submit" ${saving||!member||!remove&&!top&&!lead?'disabled':''}>${saving?'Saving…':remove?'Confirm removal':'Save reporting line'}</button>${btn('Cancel','chart')}</form>${saveError?`<p role="alert" class="space-org-error">${esc(saveError)}</p>`:''}</section>`;
  }
  function chartView(){
    if(busy)return '<section class="space-org-loading" role="status"><div aria-hidden="true"></div><p>Loading the org chart…</p></section>';
    if(error)return `<section class="space-org-empty"><h2>Org chart unavailable</h2><p role="alert">${esc(error)}</p>${btn('Try again','retry')}</section>`;
    const f=branch.focus;
    if(focusId&&!f)return `<section class="space-org-empty"><h2>This person is unavailable</h2><p>Their profile or reporting line may have changed.</p>${btn('Back to top level','root')}</section>`;
    if(!focusId&&!branch.peer_total)return `<section class="space-org-empty"><span class="space-org-kicker">CLUB STRUCTURE</span><h2>No reporting lines yet</h2><p>${get().admin?'Open Edit chart to add a top-level lead or connect your first team member.':'An administrator will add the first team to this chart.'}</p></section>`;
    if(!f)return rail('Top-level team',branch.peers,'peers',peerOffset,branch.peer_total);
    return `<div class="space-org-layout"><div class="space-org-chart"><section class="space-org-chain" aria-label="Reporting line">${branch.lead?`<div><p class="space-org-kicker">REPORTS TO</p>${person(branch.lead)}</div>`:''}<div><p class="space-org-kicker">SELECTED MEMBER</p>${person(f,true)}</div></section>${rail('Direct reports',branch.reports,'reports',reportOffset,branch.report_total)}${branch.peer_total?rail(branch.lead?'Others reporting to this lead':'Other top-level members',branch.peers,'peers',peerOffset,branch.peer_total):''}</div>${showPortrait(f)}</div>`;
  }
  function paint(selector=''){
    if(!root?.isConnected||!get().allowed)return;
    root.innerHTML=`<div class="space-org-toolbar"><div class="space-org-nav" aria-label="Chart navigation">${btn('Top level','root',`aria-current="${!focusId&&mode==='chart'}"`)}${branch.lead&&mode==='chart'?btn('Up one level','focus',`data-person="${esc(branch.lead.id)}"`):''}</div>${get().admin&&ready&&mode==='chart'?btn('Edit chart','manage') :''}</div>
      ${notice?`<p class="space-org-note" role="status">${esc(notice)}</p>`:''}
      ${mode==='manage'?manageView():`<section aria-label="Find members in the chart">${searchBox()}</section><div class="space-org-stage" tabindex="-1" aria-label="Org chart results">${chartView()}</div>`}`;
    if(selector)root.querySelector(selector)?.focus({preventScroll:true});
  }
  async function load(id=focusId,{preserve=false,keyboard=false}={}){
    const version=epoch,req=++branchEpoch;
    focusId=id;
    if(!preserve)peerOffset=reportOffset=0;
    busy=true;error='';paint(keyboard?'.space-org-stage':'');
    try{
      const next=await call('space_org_chart_branch',{p_focus:id,p_peer_offset:peerOffset,p_report_offset:reportOffset});
      if(!active(version)||req!==branchEpoch)return;
      if(!next||!Array.isArray(next.peers)||!Array.isArray(next.reports))throw Error('Invalid chart response');
      branch=next;ready=true;
    }catch(e){if(active(version)&&req===branchEpoch)error=missing(e)?(get().admin?'Run the member org chart migration in Supabase, then try again.':'This feature is waiting for an administrator to finish setup.'):'The org chart could not load. Try again.';}
    finally{
      if(active(version)&&req===branchEpoch){
        busy=false;
        const keepFocus=keyboard&&document.activeElement===root.querySelector('.space-org-stage');
        paint(keepFocus?'.space-org-stage':'');
        const paths=[branch.focus,branch.lead,...branch.peers,...branch.reports].map(p=>p?.avatar_path).filter(Boolean);
        if(paths.length&&!error)void Promise.resolve(hydrate(paths)).then(()=>{
          if(!active(version)||req!==branchEpoch)return;
          for(const el of root.querySelectorAll('[data-org-photo]')){
            const src=photo(el.dataset.orgPhoto);
            if(!src||el.querySelector('img'))continue;
            const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';img.src=src;el.replaceChildren(img);
          }
        }).catch(()=>{});
      }
    }
  }
  async function find(query,offset=0){
    query=String(query||'').trim().slice(0,80);
    if(query.length<2)return;
    const version=epoch, req=++searchEpoch;
    search={...emptySearch(),query,offset,loading:true};paint('#orgChartSearch');
    try{
      const data=await call('space_org_chart_search',{p_query:query,p_offset:offset,p_manage:mode==='manage'});
      if(active(version)&&req===searchEpoch)search={...search,rows:data.rows,total:data.total};
    }catch(e){if(active(version)&&req===searchEpoch)search={...search,error:missing(e)?'Chart search will be ready when setup is complete.':'Search could not load. Try again.'};}
    finally{
      if(active(version)&&req===searchEpoch){
        const input=root.querySelector('#orgChartSearch'),keep=document.activeElement===input,draft=input?.value??query;
        search.loading=false;paint(keep?'#orgChartSearch':'');const field=root.querySelector('#orgChartSearch');if(field)field.value=draft;
      }
    }
  }
  function clearSearch(){searchEpoch++;search=emptySearch();}
  function changeMode(next){
    mode=next;notice='';saveError='';clearSearch();
    if(next==='manage'){
      member=branch.focus&&!error?{...branch.focus,placed:true}:null;lead=member?branch.lead:null;
      top=!!member&&!lead;remove=false;target=member?'lead':'member';
    }
    paint(next==='manage'?'#spaceOrgEditor':'.space-org-stage');
  }
  async function save(){
    if(!get().admin||!member||saving||!remove&&!top&&!lead)return;
    const version=epoch,id=member.id,removing=remove;
    saving=true;saveError='';paint();
    try{
      await call('space_save_org_chart_link',{p_member:id,p_lead:remove||top?null:lead.id,p_remove:remove});
      if(!active(version))return;
      changeMode('chart');notice=removing?'Member removed from the org chart.':'Reporting line saved.';
      await load(removing?null:id,{keyboard:true});
    }catch(e){
      if(!active(version))return;
      if(String(e?.details||'').includes('SPACE_ADMIN_MFA')||/authenticator again/.test(e?.message||'')){reauth();return;}
      saveError=/loop|direct reports|approved members|different lead/i.test(e?.message||'')?e.message:'The reporting line could not be saved. Try again.';
    }finally{if(active(version)){saving=false;if(mode==='manage')paint();}}
  }
  function click(event){
    const el=event.target.closest('[data-org-action]');if(!el||el.disabled||!get().allowed)return;
    const {orgAction:a,person:id,group,offset,picker}=el.dataset;
    if(saving)return;
    if(a==='manage'&&get().admin)return changeMode('manage');
    if(a==='chart')return changeMode('chart');
    if(a==='root'){changeMode('chart');return void load(null,{keyboard:true});}
    if(a==='retry')return void load(focusId,{keyboard:true});
    if(a==='focus'){clearSearch();notice='';return void load(id,{keyboard:true});}
    if(a==='picker'){target=picker;clearSearch();return paint('#orgChartSearch');}
    if(a==='pick'){
      const p=search.rows.find(x=>x.id===id);if(!p)return;
      if(target==='member'){member=p;lead=null;top=false;remove=false;target='lead';}
      else if(p.id!==member?.id){lead=p;top=false;remove=false;}
      clearSearch();return paint('#orgChartSearch');
    }
    if(a==='top'){top=true;lead=null;remove=false;return paint('[data-org-action="top"]');}
    if(a==='remove'){remove=!remove;return paint('[data-org-action="remove"]');}
    if(a==='scroll'){
      const rail=el.closest('[data-org-row]')?.querySelector('.space-org-rail');
      const sign=el.dataset.direction==='-1'?-1:1;
      if(rail)rail.scrollBy({left:sign*Math.max(140,rail.clientWidth*.8),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      return;
    }
    if(a==='page'){
      const next=Number(offset);if(!Number.isInteger(next)||next<0)return;
      if(group==='search')return void find(search.query,next);
      if(group==='peers')peerOffset=next;else if(group==='reports')reportOffset=next;else return;
      void load(focusId,{preserve:true,keyboard:true});
    }
  }
  function submit(event){
    const form=event.target;if(!form.dataset.orgForm)return;
    event.preventDefault();
    if(form.dataset.orgForm==='search')void find(form.elements.query.value);
    if(form.dataset.orgForm==='save')void save();
  }
  function reset(){
    epoch++;branchEpoch++;clearSearch();owner='';ready=false;busy=false;error='';notice='';focusId=null;
    branch=emptyBranch();peerOffset=reportOffset=0;mode='chart';target='member';member=lead=null;
    top=remove=saving=false;saveError='';
    if(root){root.removeEventListener('click',click);root.removeEventListener('submit',submit);root.replaceChildren();}
    root=null;
  }
  function connect(el){
    if(!el||!get().allowed){if(root)reset();return;}
    if(el===root&&owner===scope())return;
    reset();root=el;owner=scope();root.addEventListener('click',click);root.addEventListener('submit',submit);
    void load(null);
  }
  return {connect,reset};
}
