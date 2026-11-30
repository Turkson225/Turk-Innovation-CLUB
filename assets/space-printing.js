/* Custom 3D printing for SPACE Shop. */
(() => {
  'use strict';
  const size=12, bucket='club-print-gallery';
  const modelBucket='club-print-models',modelMax=20971520;
  const statuses={requested:'Awaiting quote',quoted:'Quote ready',accepted:'Quote accepted',printing:'Printing',ready:'Ready for collection',completed:'Completed',declined:'Quote declined',cancelled:'Cancelled'};
  const next={requested:'quoted',accepted:'printing',printing:'ready',ready:'completed'};
  const actionLabels={quoted:'Send quote',accepted:'Accept quote',declined:'Decline quote',printing:'Start printing',ready:'Mark ready',completed:'Mark collected',cancelled:'Cancel request'};
  const requestCols='id,requester_id,requester_name,title,details,quantity,model_url,status,quote_cents,quote_note,created_at,updated_at';
  const galleryCols='id,title,material,description,image_path,published,created_at';
  const currency=c=>new Intl.NumberFormat('en-GH',{style:'currency',currency:'GHS'}).format(c/100);
  const when=s=>s?new Date(s).toLocaleDateString(undefined,{dateStyle:'medium'}):'';
  const isId=s=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s||'');
  const unavailable=error=>['42703','PGRST202','PGRST204'].includes(error?.code);
  const modelUrl=value=>{
    const s=String(value||'').trim();
    if(!/^https:\/\/[a-z0-9][a-z0-9.-]*\.[a-z]{2,}([/?#][^\s\\\x00-\x1f\x7f]*)?$/i.test(s)||s.length>1000)return '';
    try{const u=new URL(s);return !u.username&&!u.password?u.href:'';}catch{return '';}
  };
  function create(ctx){
    const e=ctx.esc,db=ctx.db,current=ctx.get;
    let scope='',generation=0,loadId=0,detailId=0,opened='',workerOpen=false,loaded=false,loading=false,fault='';
    let gallery=[],requests=[],galleryPage=0,requestPage=0,galleryMore=false,requestMore=false,activeModel=null;
    const photos=new Map(), stagedUploads=new WeakMap(), pickedModels=new WeakMap();
    const button=(text,action,id='',variant='button button-outline button-sm',extra='')=>`<button type="button" class="${variant}" data-action="${action}" ${id?`data-id="${e(id)}"`:''} ${extra}>${text}</button>`;
    const mode=()=>{
      const c=current(),[page,section]=location.hash.slice(1).split('/');
      if(c.club&&c.page===page&&section==='3d-printing'){
        return page==='shop'?'member':page==='shop-admin'&&c.admin?'admin':'';
      }
      return '';
    };
    const key=()=>mode()+'|'+(current().session?.user.id||'');
    const valid=(k,g)=>key()===k&&generation===g;
    function reset(){
      generation++;loadId++;detailId++;scope='';opened='';gallery=[];requests=[];galleryPage=0;requestPage=0;
      galleryMore=false;requestMore=false;workerOpen=false;loaded=false;loading=false;fault='';activeModel=null;photos.clear();
    }
    function sync(){
      const k=key();if(scope!==k){reset();scope=k;}return k;
    }
    async function read(make,timeout='The 3D printing service took too long to respond.',limit=10000){
      const r=await ctx.deadline(make,limit,timeout);
      if(r.error)throw r.error;return r.data;
    }
    const rpc=(name,args)=>read(()=>db.rpc(name,args),'The save could not be confirmed. Check the page before sending again.');
    async function load(){
      const k=sync(),g=generation,admin=mode()==='admin';
      if(!mode())return;
      const request=++loadId, gp=galleryPage, rp=requestPage;
      const person=current().session?.user.id;
      loading=true;
      try{
        const [works,queue,config]=await Promise.all([
          read(()=>{
            let q=db.from('space_print_works').select(galleryCols);
            if(!admin)q=q.eq('published',true);
            return q.order('created_at',{ascending:false}).order('id').range(gp*size,gp*size+size);
          }),
          read(()=>{
            let q=db.from('space_print_requests').select(requestCols);
            if(!admin)q=q.eq('requester_id',person);
            return q.order('updated_at',{ascending:false}).order('id').range(rp*size,rp*size+size);
          }),
          read(()=>db.from('space_shop_settings').select('is_open').eq('singleton',true).single())
        ]);
        if(!valid(k,g)||request!==loadId)return;
        workerOpen=config?.is_open===true;
        galleryMore=works.length>size;requestMore=queue.length>size;
        gallery=works.slice(0,size);requests=queue.slice(0,size);
        const needed=gallery.map(w=>w.image_path).filter(path=>!photos.has(path)||photos.get(path).until<Date.now()+60000);
        if(needed.length){
          try{
            const signed=await read(()=>db.storage.from(bucket).createSignedUrls(needed,600),'Some gallery photos are unavailable.');
            if(!valid(k,g)||request!==loadId)return;
            for(const row of signed||[])if(row.path&&row.signedUrl)photos.set(row.path,{url:row.signedUrl,until:Date.now()+590000});
            // Keep the cache bounded to the current gallery page.
            const retained=new Set(gallery.map(w=>w.image_path));
            for(const path of photos.keys())if(!retained.has(path))photos.delete(path);
          }catch{ /* Titles and descriptions remain available. */ }
        }
        if(!valid(k,g)||request!==loadId)return;
        loaded=true;fault='';
      }catch(err){
        if(valid(k,g)&&request===loadId){
          const missing=/PGRST20|42P01|schema cache|does not exist/i.test(String(err.code||'')+' '+String(err.message||''));
          gallery=[];requests=[];workerOpen=false;galleryMore=false;requestMore=false;
          fault=missing?(admin?'Run 20261130000000_shop_3d_printing.sql in Supabase to activate 3D printing.':'3D printing is being prepared. Please check back soon.'):'3D printing could not load. Please try again.';
        }
      }finally{if(valid(k,g)&&request===loadId)loading=false;}
    }
    async function refresh(){const k=sync(),g=generation;await load();if(valid(k,g))ctx.render();}
    const badge=s=>`<span class="tag ${['requested','quoted','accepted'].includes(s)?'gold':'blue'}">${e(statuses[s]||s)}</span>`;
    function pager(type,page,more){
      if(page===0&&!more)return '';
      return `<nav class="shop-pagination" aria-label="${type==='gallery'?'Gallery':'Print request'} pages">
        ${button('← Previous','printPage','','button button-outline button-sm',`data-list="${type}" data-page="${page-1}" ${page===0?'disabled':''}`)}
        <span>Page ${page+1}</span>
        ${button('Next →','printPage','','button button-outline button-sm',`data-list="${type}" data-page="${page+1}" ${more?'':'disabled'}`)}</nav>`;
    }
    function work(w,admin){
      const src=photos.get(w.image_path)?.url;
      return `<article class="print-work">${src?`<button class="print-photo-button" type="button" data-action="printPhoto" data-id="${e(w.id)}" aria-label="Enlarge photo: ${e(w.title)}"><img src="${e(src)}" loading="lazy" decoding="async" alt=""><span aria-hidden="true">⌕ Zoom</span></button>`:'<div class="print-photo-missing">Photo unavailable</div>'}
        <div class="print-work-copy"><h3>${e(w.title)}</h3>${w.material?`<small>${e(w.material)}</small>`:''}${w.description?`<p>${e(w.description)}</p>`:''}
        ${admin?`<div class="print-actions"><span class="tag ${w.published?'blue':'gold'}">${w.published?'Published':'Draft'}</span>${button('Edit post','printWorkForm',w.id)}</div>`:''}</div></article>`;
    }
    function requestCard(r,admin){
      return `<article class="print-request"><div><div class="print-request-meta">${badge(r.status)}<span>${e(when(r.updated_at))}</span></div>
        <h3>${e(r.title)}</h3><p>${admin?e(r.requester_name)+' · ':''}${r.quantity} ${r.quantity===1?'copy':'copies'}${r.quote_cents?' · '+e(currency(r.quote_cents)):''}</p></div>
        ${button(admin?'Review request':'View request','printOpen',r.id)}</article>`;
    }
    function view(){
      sync();const admin=mode()==='admin';
      return `<div class="print-page"><header class="print-hero"><div><span class="shop-hero-kicker">${admin?'SHOP MANAGEMENT':'SPACE SHOP SERVICE'}</span><h1>${admin?'Manage 3D printing':'Custom 3D printing'}</h1>
        <p>${admin?'Review print requests, send quotes, and publish photos of completed work.':'Need a prototype, enclosure or a replacement part? Tell us what you want to make and we’ll review it and send you a quote.'}</p>
        <div class="print-actions">${admin?`<a class="button button-outline" href="#shop-admin">Back to Manage shop</a><a class="button button-outline" href="#shop/3d-printing">View member page ↗</a>${loaded&&!fault?button('+ Post a printed work','printWorkForm','','button'):''}`:workerOpen&&!fault?button('Request a quote','printRequestForm','','button'):''}</div>
        </div><svg viewBox="0 0 160 160" aria-hidden="true" fill="none"><path d="M80 20 132 50v60l-52 30-52-30V50l52-30Z M28 50l52 30 52-30M80 80v60M52 36l52 30v36l-24 14" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M16 110v21l39 22m50 0 39-22v-21M40 24l40-22 40 22" stroke="currentColor" stroke-width="2" opacity=".55"/></svg></header>
        ${fault?`<p class="notice" role="alert">${e(fault)} ${button('Try again','printReload')}</p>`:!loaded?'<p class="notice" role="status">Loading 3D printing…</p>':`
          ${!admin?`<ul class="print-steps"><li><b>01</b><span>Describe your print</span></li><li><b>02</b><span>Review your quote</span></li><li><b>03</b><span>Collect when ready</span></li></ul>${workerOpen?'':'<p class="notice">New print requests are paused. You can still track a request you already sent.</p>'}`:''}
          <section><div class="shop-section-heading"><h2>${admin?'Gallery posts':'Printed works'}</h2></div>
            ${gallery.length?`<div class="print-gallery">${gallery.map(w=>work(w,admin)).join('')}</div>`:`<p class="print-empty">${galleryPage?'There are no posts on this page.':admin?'No work posted yet. Use “Post a printed work” to upload a photo of your first print.':'Photos of completed prints will appear here as the shop adds them.'}</p>`}
            ${pager('gallery',galleryPage,galleryMore)}</section>
          <section><div class="shop-section-heading"><h2>${admin?'Print requests':'My print requests'}</h2>${button('Refresh','printReload')}</div>
            ${requests.length?`<div class="print-requests">${requests.map(r=>requestCard(r,admin)).join('')}</div>`:`<p class="print-empty">${requestPage?'There are no requests on this page.':admin?'No print requests yet.':'You haven’t requested a print yet.'}</p>`}
            ${pager('requests',requestPage,requestMore)}</section>`}</div>`;
    }
    const feedback='<p class="notice" data-print-feedback role="status" hidden></p>';
    const formFooter=text=>`${feedback}<div class="print-actions">${button('Cancel','printClose')}<button class="button" type="submit">${text}</button></div>`;
    function requestForm(){
      if(!workerOpen)return;
      ctx.modal(`<span class="eyebrow">CUSTOM 3D PRINTING</span><h2>Request a quote</h2><p class="muted">Share enough detail for us to estimate the job. Sending a request does not place an order or take payment.</p>
        <form data-print-form="request" class="form-stack"><input type="hidden" name="token" value="${crypto.randomUUID()}">
          <label class="field">What would you like printed?<input name="title" maxlength="100" minlength="3" required placeholder="e.g. Sensor enclosure"></label>
          <label class="field">Quantity<input name="quantity" type="number" value="1" min="1" max="99" step="1" required></label>
          <label class="field">Print details<textarea name="details" minlength="10" maxlength="2000" rows="5" required placeholder="Dimensions in mm, what it is for, preferred material or colour, and any deadline."></textarea></label>
          <fieldset class="print-model-fields"><legend>Share your model (optional)</legend>
            <label class="field">Choose a model file<input name="model_file" type="file" accept=".stl,.3mf,.obj,.step,.stp" aria-describedby="printFileHint"><small class="hint" id="printFileHint">STL, 3MF, OBJ, STEP or STP, up to 20 MB. Only you and shop administrators can access the upload.</small></label>
            <label class="field">Or paste a model file link<input name="model" type="url" maxlength="1000" placeholder="https://…"><small class="hint">Use a link for larger files or a drawing. Make sure the shop has permission to open it.</small></label>
            <button class="text-button" type="button" data-action="printClearFile">Clear selected file</button>
          </fieldset>
          ${formFooter('Send request')}</form>`);
    }
    function workForm(id){
      if(mode()!=='admin')return;
      const w=gallery.find(row=>row.id===id);
      if(id&&!w)return;
      ctx.modal(`<span class="eyebrow">PRINT GALLERY</span><h2>${w?'Edit a printed work':'Post a printed work'}</h2>
        <form data-print-form="work" class="form-stack"><input type="hidden" name="work" value="${e(w?.id||'')}">
          <label class="field">Name of print<input name="title" minlength="2" maxlength="100" value="${e(w?.title||'')}" required></label>
          <label class="field">Material (optional)<input name="material" maxlength="80" value="${e(w?.material||'')}" placeholder="e.g. PLA"></label>
          <label class="field">Description (optional)<textarea name="description" rows="4" maxlength="1000">${e(w?.description||'')}</textarea></label>
          <label class="field">${w?'Replace photo (optional)':'Photo of your print'}<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" ${w?'':'required'}><small class="hint">JPG, PNG or WebP, up to 8 MB. Use a photo you have permission to share.</small></label>
          <label class="shop-check"><input type="checkbox" name="publish" ${w?.published?'checked':''}> Publish to the member gallery</label>
          ${formFooter('Save post')}</form>`);
    }
    function updateForm(r,status,admin){
      const label=status==='cancelled'&&r.status==='requested'&&r.requester_id===current().session?.user.id&&!admin?'Withdraw request':actionLabels[status];
      return `<form data-print-form="update" class="form-stack"><input type="hidden" name="request" value="${e(r.id)}"><input type="hidden" name="status" value="${e(status)}">
        ${status==='quoted'?'<label class="field">Total quote (GHS)<input name="price" type="number" min="0.01" max="1000000" step="0.01" required></label>':''}
        ${admin&&!['accepted','declined'].includes(status)?`<label class="field">${status==='quoted'?'Timing and collection':status==='cancelled'?'Reason for cancelling':'Update note (optional)'}<textarea name="note" maxlength="1000" rows="2" ${['quoted','cancelled'].includes(status)?'required minlength="5"':''}></textarea></label>`:''}
        ${status==='accepted'?'<p class="hint">Accepting confirms that you want the shop to print at this price. No online payment is taken.</p>':''}
        ${feedback}<button type="submit" class="button ${['declined','cancelled'].includes(status)?'button-outline':''}">${e(label)}</button></form>`;
    }
    async function openRequest(id){
      if(!isId(id)||!mode())return;
      const k=sync(),g=generation,admin=mode()==='admin',request=++detailId,route=location.hash;
      const person=current().session?.user.id;
      activeModel=null;
      const readRequest=columns=>read(()=>{
        let q=db.from('space_print_requests').select(columns).eq('id',id);
        if(!admin)q=q.eq('requester_id',person);
        return q.maybeSingle();
      });
      const [r,events]=await Promise.all([
        readRequest(requestCols+',model_file_path,model_file_name').catch(error=>{if(unavailable(error))return readRequest(requestCols);throw error;}),
        read(()=>db.from('space_print_events').select('status,note,created_at').eq('request_id',id).order('created_at').order('id').limit(20))
      ]);
      if(!valid(k,g)||request!==detailId||route!==location.hash)return;
      if(!r)throw Error('This print request is unavailable.');
      const url=modelUrl(r.model_url),own=r.requester_id===person;
      if(r.model_file_path&&r.model_file_name)activeModel={id:r.id,path:r.model_file_path,name:r.model_file_name};
      const primary=own&&r.status==='quoted'?'accepted':admin?next[r.status]:'';
      const secondary=own&&r.status==='quoted'?'declined':own&&r.status==='requested'||admin&&['requested','quoted','accepted','printing','ready'].includes(r.status)?'cancelled':'';
      ctx.modal(`<span class="eyebrow">3D PRINT REQUEST</span><h2>${e(r.title)}</h2><div class="print-request-meta">${badge(r.status)}<span>${r.quantity} ${r.quantity===1?'copy':'copies'}${admin?' · '+e(r.requester_name):''}</span></div>
        <p class="print-detail-text">${e(r.details)}</p>${activeModel?`<div class="print-model-download"><strong>${e(activeModel.name)}</strong>${button('Download model','printDownload',r.id)}</div>`:url?`<p><a class="link" href="${e(url)}" target="_blank" rel="noopener noreferrer">Open shared model ↗</a></p>`:''}
        ${r.quote_cents?`<section class="print-quote"><small>TOTAL QUOTE</small><strong>${e(currency(r.quote_cents))}</strong><p>${e(r.quote_note)}</p></section>`:''}
        <div class="print-update-forms">${primary?updateForm(r,primary,admin):''}${secondary?`<details><summary>${secondary==='declined'?'Decline quote':own&&r.status==='requested'&&!admin?'Withdraw request':'Cancel request'}</summary>${updateForm(r,secondary,admin)}</details>`:''}</div>
        <details class="print-history"><summary>Request history</summary><ol>${events.map(ev=>`<li><strong>${e(statuses[ev.status]||ev.status)}</strong> <small>${e(when(ev.created_at))}</small>${ev.note?`<p>${e(ev.note)}</p>`:''}</li>`).join('')}</ol></details>`);
    }
    async function downloadModel(id,k,g){
      const model=activeModel,route=location.hash;
      if(!model||model.id!==id)return;
      const data=await read(()=>db.storage.from(modelBucket).download(model.path),'The download took too long. Try again.',60000);
      if(!valid(k,g)||model!==activeModel||route!==location.hash||!data)return;
      const url=URL.createObjectURL(data),link=document.createElement('a');
      link.href=url;link.download=model.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
    async function submitRequest(form,v,k,g){
      const file=form.elements.model_file?.files?.[0],link=String(v.model||'').trim(),url=modelUrl(link);
      if(file&&link)throw Error('Choose either a file or a link. Clear one before sending.');
      if(link&&!url)throw Error('Enter a valid HTTPS link to the model.');
      const args={p_token:v.token,p_title:v.title,p_details:v.details,p_quantity:Number(v.quantity)};
      if(!file)return rpc('space_print_request',{...args,p_model_url:url||null});
      const name=file.name.trim();
      if(!/\.(stl|3mf|obj|step|stp)$/i.test(name)||name.length>120||/[\\/\x00-\x1f\x7f]/.test(name)||file.size<1||file.size>modelMax)
        throw Error('Choose an STL, 3MF, OBJ, STEP or STP file up to 20 MB.');
      const picked=pickedModels.get(form);
      if(picked&&picked!==file)throw Error('A model was already staged. Reopen the request form to select a different file.');
      let slot;
      try{slot=await rpc('space_print_prepare_upload',{p_token:v.token,p_file_name:name,p_size:file.size});}
      catch(error){if(unavailable(error))throw Error('File uploads are still being set up. Clear the file and share a model link for now.');throw error;}
      if(!valid(k,g))return null;
      if(!slot?.path)throw Error('The model could not be prepared. Try again.');
      pickedModels.set(form,file);
      if(!slot.uploaded){
        const feedback=form.querySelector('[data-print-feedback]');
        if(feedback)feedback.textContent='Uploading model…';
        await read(()=>db.storage.from(modelBucket).upload(slot.path,file,{contentType:'application/octet-stream',upsert:false}),'The upload could not be confirmed. Try sending with the same file, or use a model link.',90000);
        if(!valid(k,g))return null;
        if(feedback)feedback.textContent='Sending print request…';
      }
      return rpc('space_print_request_with_file',args);
    }
    async function saveWork(form,values,k,g){
      if(mode()!=='admin')throw Error('Administrator access required.');
      const existing=gallery.find(w=>w.id===values.work), file=form.elements.photo?.files?.[0];
      if(values.work&&!existing)throw Error('Refresh the gallery and reopen this post.');
      let path=existing?.image_path;
      if(file){
        const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];
        if(!ext||file.size<1||file.size>8388608)throw Error('Use a JPG, PNG or WebP photo up to 8 MB.');
        const staged=stagedUploads.get(form);
        if(staged?.file===file){path=staged.path;}
        else{
          path=current().session.user.id+'/'+crypto.randomUUID()+'.'+ext;
          await read(()=>db.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false}),'Photo upload timed out. Check your connection before trying again.');
          stagedUploads.set(form,{path,file});
        }
      }
      if(!valid(k,g))return;
      if(!path)throw Error('Choose a photo for the gallery.');
      // Save metadata after upload. Never delete the new object on a timeout: the save may have committed.
      await rpc('space_print_save_work',{p_id:existing?.id||null,p_title:values.title,p_material:values.material,p_description:values.description,p_image:path,p_published:values.publish==='on'});
      if(!valid(k,g))return;
      if(existing?.image_path&&path!==existing.image_path)void read(()=>db.storage.from(bucket).remove([existing.image_path])).catch(()=>{});
      ctx.close();galleryPage=0;ctx.show(values.publish==='on'?'Published to Printed works.':'Gallery draft saved.');await refresh();
    }
    async function submit(form){
      const k=sync(),g=generation,type=form.dataset.printForm,v=Object.fromEntries(new FormData(form));
      if(!mode())return;
      if(type==='work')return saveWork(form,v,k,g);
      if(type==='request'){
        const id=await submitRequest(form,v,k,g);
        if(!valid(k,g))return;
        ctx.close();requestPage=0;ctx.show('Request sent. Check My print requests for the quote.');await refresh();
        return id;
      }
      if(type==='update'){
        let price=null;
        if(v.status==='quoted'){
          if(!/^\d+(\.\d{1,2})?$/.test(String(v.price||''))||Number(v.price)<0.01||Number(v.price)>1000000)throw Error('Enter a total quote in GHS with up to two decimal places.');
          price=Math.round(Number(v.price)*100);
        }
        await rpc('space_print_update',{p_id:v.request,p_status:v.status,p_note:v.note||'',p_quote:price});
        if(!valid(k,g))return;
        ctx.close();ctx.show(v.status==='quoted'?'Quote sent to the member.':'Print request updated.');
        await refresh();
      }
    }
    function handleSubmit(ev){
      const form=ev.target;
      if(!form.dataset?.printForm)return false;
      ev.preventDefault();
      const k=sync(),g=generation,controls=[...form.querySelectorAll('button')],send=form.querySelector('[type=submit]'),message=form.querySelector('[data-print-feedback]');
      if(send?.disabled)return true;
      for(const b of controls)b.disabled=true;
      if(message){message.hidden=false;message.setAttribute('role','status');message.textContent='Saving…';}
      void submit(form).catch(err=>{
        if(valid(k,g)&&message&&form.isConnected){message.textContent=err.message||'Could not save. Try again.';message.setAttribute('role','alert');}
      }).finally(()=>{if(form.isConnected)for(const b of controls)b.disabled=false;});
      return true;
    }
    function action(action,id,el){
      if(!['printRequestForm','printWorkForm','printPage','printClose','printReload','printOpen','printPhoto','printDownload','printClearFile'].includes(action))return false;
      if(!mode()||el.disabled)return true;
      const k=sync(),g=generation;
      if(action==='printRequestForm')requestForm();
      if(action==='printWorkForm')workForm(id);
      if(action==='printClose')ctx.close();
      if(action==='printPhoto'){
        const w=gallery.find(row=>row.id===id);
        if(w&&photos.has(w.image_path))void ctx.viewPrintPhoto?.(w.image_path,w.title,el);
      }
      if(action==='printClearFile'){
        const file=el.closest('form[data-print-form="request"]')?.elements.model_file;
        if(file){file.value='';file.focus();}
      }
      if(action==='printPage'){
        const p=Number(el.dataset.page);
        if(!Number.isSafeInteger(p)||p<0)return true;
        if(el.dataset.list==='gallery')galleryPage=p;
        else if(el.dataset.list==='requests')requestPage=p;
        else return true;
      }
      if(['printPage','printOpen','printReload','printDownload'].includes(action)){
        el.disabled=true;
        const pending=action==='printOpen'?openRequest(id):action==='printDownload'?downloadModel(id,k,g):refresh();
        void pending.catch(err=>{if(valid(k,g))ctx.fail(err);}).finally(()=>{if(el.isConnected)el.disabled=false;});
      }
      return true;
    }
    function afterRender(){
      if(!mode()){if(scope)reset();return;}
      const k=sync(),g=generation;
      if(!loaded){if(!loading&&!fault&&navigator.onLine!==false)void refresh();return;}
      const [,,focus]=location.hash.slice(1).split('/');
      if(!isId(focus)){opened='';return;}
      if(opened===focus)return;
      opened=focus;
      void openRequest(focus).catch(err=>{if(valid(k,g)&&location.hash.endsWith('/'+focus))ctx.fail(err);});
    }
    return {mode,reset,load,view,handleSubmit,action,afterRender,clearRoute:()=>{opened='';}};
  }
  window.SpacePrinting={create};
})();
