// Focused UI regression checks with synthetic data. No browser or live database.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import crypto from 'node:crypto';
const root=new URL('../',import.meta.url),source=fs.readFileSync(new URL('club-commerce.js',root),'utf8');
const printingSource=fs.readFileSync(new URL('assets/space-printing.js',root),'utf8');
const uid='00000000-0000-4000-8000-000000000010',pid='00000000-0000-4000-8000-000000000020',vid='00000000-0000-4000-8000-000000000030',nid='00000000-0000-4000-8000-000000000040';
const clone=x=>JSON.parse(JSON.stringify(x));const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve};};
const product=()=>({id:pid,title:'SPACE <shirt>',category:'Merchandise',description:'Synthetic shirt with <unsafe> description.',min_price:7500,available:8,published:true,archived:false,variants:[{id:vid,product_id:pid,sku:'TEE-M',label:'Medium <black>',price_cents:7500,unit:'shirts',on_hand:10,reserved:2,available:8,low_stock:3,active:true}]});
function harness({admin=false,role='member',stored=[],rpc:rpcImpl,from:fromImpl,printStorage,modelStorage}={}){
 const state={session:{user:{id:uid}},me:{full_name:'Member <name>',role,membership_status:'approved'},page:'shop',approved:true,admin,club:role!=='investor',offices:[]},calls=[],storage=new Map([['space.shop.cart.'+uid,JSON.stringify(stored)]]),errors=[],messages=[],destinations=[];let modal='',renders=0;
 const db={rpc:async(name,args)=>{calls.push({name,args});if(rpcImpl)return rpcImpl(name,args);if(name==='space_shop_catalog')return{data:{rows:[product()],total:1,settings:{is_open:true}},error:null};if(name==='space_shop_product')return{data:product(),error:null};if(name==='space_shop_cart')return{data:(args.p_items||[]).map(x=>({...product().variants[0],...x,title:product().title})),error:null};if(name==='space_role_updates')return{data:{rows:[],total:0,pending:0},error:null};return{data:null,error:null};},from(name){if(fromImpl)return fromImpl(name);return{select(){return this;},eq(){return this;},single(){return Promise.resolve({data:{is_open:true},error:null});},maybeSingle(){return Promise.resolve({data:null,error:null});}};},storage:{from(bucket){if(bucket==='club-print-gallery'&&printStorage)return printStorage;if(bucket==='club-print-models'&&modelStorage)return modelStorage;return{createSignedUrl:async()=>({data:{signedUrl:'https://example.invalid/image.png'},error:null})};}}};
 const ctx={db,get:()=>state,esc:x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'),deadline:fn=>fn(),modal:html=>{modal=html;},close:()=>{modal='';},show:x=>messages.push(x),fail:e=>errors.push(e),render:()=>{renders++;},go:hash=>{destinations.push(hash);state.page=hash.split('/')[0];},refreshAccess:async()=>{}};
 const document={getElementById:()=>null,body:{classList:{add(){},remove(){}}},createElement:()=>({click(){}})};
 const context=vm.createContext({window:{},document,console,Intl,Date,Map,Set,Promise,Number,String,Array,Object,JSON,crypto:crypto.webcrypto,Blob,URL,setTimeout,navigator:{onLine:true},location:{hash:''},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},FormData:class{constructor(form){return form.entries[Symbol.iterator]();}}});vm.runInContext(printingSource,context);vm.runInContext(source,context);const app=context.window.SpaceClubShop.create(ctx);
 // HTML forms expose named controls as properties; <input name="id"> shadows form.id.
 const submit=async(id,entries)=>{const feedback={hidden:true,textContent:'',setAttribute(name,value){this[name]=value;}},send={disabled:false,textContent:'Save',isConnected:true,prevented:false,feedback};const form={id:entries.some(([name])=>name==='id')?{value:entries.find(([name])=>name==='id')[1]}:id,getAttribute:name=>name==='id'?id:null,entries,isConnected:true,querySelector:selector=>selector==='[data-shop-form-feedback]'?feedback:send};app.handleSubmit({preventDefault(){send.prevented=true;},target:form});for(let i=0;i<160&&send.disabled;i++)await Promise.resolve();return send;};
 const action=async(name,id='',dataset={})=>{const b={textContent:'Open',isConnected:true,dataset,setAttribute(){},removeAttribute(){}};app.action(name,id,b);for(let i=0;i<160&&b.disabled;i++)await Promise.resolve();return b;};
 return{app,state,calls,storage,errors,messages,destinations,submit,action,ctx,context,get modal(){return modal;},get renders(){return renders;}};
}
let passed=0;const test=async(name,fn)=>{await fn();passed++;console.log('PASS',name);};
const orderFixture=(status='pending')=>({id:nid,order_ref:'TIC-ORDER-TEST',contact_name:'Buyer <name>',contact_phone:'0240000000',status,payment_status:status==='collected'?'paid':'unpaid',total_cents:7500,created_at:'2026-10-16T18:00:00Z',items:[{product_title:'Club <shirt>',variant_label:'Medium',quantity:1,unit:'shirt',unit_price_cents:7500,line_total_cents:7500}],events:[]});
await test('Only administrators can open the order desk or fetch its totals',async()=>{const h=harness();h.state.page='order-desk';await h.app.load('order-desk');assert(h.app.render('order-desk').includes('Administrator access required'));assert(!h.calls.some(c=>c.name==='space_shop_orders'||c.name==='space_shop_order_summary'));});
await test('The dedicated order desk requests a bounded admin queue and server totals',async()=>{const h=harness({admin:true,rpc:async(name,args)=>({data:name==='space_shop_orders'?{rows:[orderFixture()],total:2041}:name==='space_shop_order_summary'?{all:2041,pending:2001,confirmed:20,ready:10,collected:8,cancelled:2,active_cents:750000,paid_cents:60000}:null,error:null})});h.state.page='order-desk';await h.app.load('order-desk');const query=h.calls.find(c=>c.name==='space_shop_orders');assert.equal(query.args.p_admin,true);assert.equal(query.args.p_limit,20);const html=h.app.render('order-desk');assert(html.includes('Orders &amp; fulfilment'));assert(html.includes('2001'));assert(html.includes('Start processing'));assert(html.includes('Buyer &lt;name&gt;'));assert(html.includes('Export matching CSV'));assert(html.includes('Page 1 of 103'));});
await test('Order desk status chips filter on the server and reset pagination',async()=>{const h=harness({admin:true,rpc:async(name)=>({data:name==='space_shop_orders'?{rows:[],total:0}:{all:0},error:null})});h.state.page='order-desk';await h.app.load('order-desk');await h.action('shopOrderStatus','',{status:'ready'});const query=h.calls.filter(c=>c.name==='space_shop_orders').at(-1);assert.equal(query.args.p_status,'ready');assert.equal(query.args.p_offset,0);assert.equal(query.args.p_admin,true);});
await test('A quick processing action opens a review form without changing an order',async()=>{const h=harness({admin:true,rpc:async(name)=>({data:name==='space_shop_order'?orderFixture('confirmed'):null,error:null})});await h.action('shopOrderUpdate',nid,{status:'ready'});assert(h.modal.includes('value="ready" selected'));assert(h.modal.includes('Shared with the member'));assert(!h.calls.some(c=>c.name==='space_shop_order_action'));});
await test('A failed status update stays in the form and never announces success',async()=>{const h=harness({admin:true,rpc:async()=>({error:{message:'This order was already delivered'}})});const form=await h.submit('shopOrderUpdateForm',[['order',nid],['status','ready'],['note','Ready for collection']]);assert.match(form.feedback.textContent,/already delivered/);assert.equal(form.disabled,false);assert.equal(h.messages.length,0);});
await test('A member cannot forge an administrator order update form',async()=>{const h=harness();await h.submit('shopOrderUpdateForm',[['order',nid],['status','ready'],['note','Forged update']]);assert.equal(h.calls.length,0);assert(h.errors.some(error=>/Administrator/.test(error.message)));});
await test('Refreshing after an admin update keeps the order desk in admin scope',async()=>{const h=harness({admin:true,rpc:async(name)=>({data:name==='space_shop_orders'?{rows:[orderFixture('ready')],total:1}:name==='space_shop_order_summary'?{all:1,ready:1}:name==='space_shop_order'?orderFixture('ready'):null,error:null})});h.state.page='order-desk';await h.app.load('order-desk');await h.submit('shopOrderUpdateForm',[['order',nid],['status','ready'],['note','Ready for collection']]);assert(h.calls.filter(c=>c.name==='space_shop_orders').every(c=>c.args.p_admin===true));assert(h.modal.includes('Status updated to Ready'));});
await test('A missing totals migration leaves the order queue usable',async()=>{const h=harness({admin:true,rpc:async(name)=>(name==='space_shop_order_summary'?{error:{code:'PGRST202',message:'Could not find function'}}:{data:{rows:[orderFixture()],total:1},error:null})});h.state.page='order-desk';await h.app.load('order-desk');const html=h.app.render('order-desk');assert(html.includes('upgrade_order_desk_dm_reads.sql'));assert(html.includes('TIC-ORDER-TEST'));assert(html.includes('Start processing'));});
await test('Order data and totals are erased when the account changes',async()=>{const h=harness({admin:true,rpc:async(name)=>({data:name==='space_shop_orders'?{rows:[orderFixture()],total:1}:{all:1,pending:1},error:null})});h.state.page='order-desk';await h.app.load('order-desk');h.state.session={user:{id:pid}};h.state.admin=false;h.app.reset();assert.equal(h.app.inspect().orderSummary,null);assert.equal(h.app.inspect().orders.rows.length,0);});
await test('The administrator sidebar includes a dedicated order desk route',async()=>{const html=fs.readFileSync(new URL('index.html',root),'utf8'),app=fs.readFileSync(new URL('app.js',root),'utf8');assert(html.includes('href="#order-desk" data-page="order-desk" data-admin'));assert(app.includes("['officers','shop-admin','order-desk'].includes(page)"));assert(app.includes("admin()?'order-desk':'orders'"));});
await test('Shop cards escape member-authored product text and display actual GHS prices',async()=>{const h=harness();await h.app.load('shop');const html=h.app.render('shop');assert(html.includes('SPACE &lt;shirt&gt;'));assert(!html.includes('<unsafe>'));assert(/75\.00/.test(html));assert(html.includes('Pay on collection'));assert(html.includes('Choose options'));});
await test('Draft product and stock management controls are administrator-only',async()=>{const member=harness();await member.app.load('shop');assert(!member.app.render('shop').includes('Manage shop'));await member.action('shopProductForm');assert.equal(member.modal,'');const admin=harness({admin:true});await admin.app.load('shop-admin');const html=admin.app.render('shop-admin');assert(html.includes('Edit stock'));assert(html.includes('Export products / stock CSV'));assert(html.includes('Orders'));await admin.action('shopProductForm');assert(admin.modal.includes('shopProductForm'));assert(admin.modal.includes('type="file"'));});
await test('Cart persistence is per account, deduplicated and contains no contact or payment data',async()=>{const h=harness({stored:[{variant_id:vid,quantity:2,phone:'private'},{variant_id:vid,quantity:3},{variant_id:'bad',quantity:1}]});await h.app.load('shop');assert.equal(h.app.inspect().cart.length,1);await h.action('shopProduct',pid);await h.submit('shopAddForm',[['variant',vid],['quantity','1']]);const saved=JSON.parse(h.storage.get('space.shop.cart.'+uid));assert.deepEqual(saved,[{variant_id:vid,quantity:4}]);assert(!JSON.stringify(saved).includes('private'));});
await test('Product option and quantity are validated before a cart item is added',async()=>{const h=harness();await h.app.load('shop');await h.submit('shopAddForm',[['variant',vid],['quantity','99']]);assert.equal(h.app.inspect().cart.length,0);assert(h.errors[0].message.includes('current stock'));await h.submit('shopAddForm',[['variant',vid],['quantity','2']]);assert.equal(h.app.inspect().cart[0].quantity,2);});
await test('A retry of an interrupted checkout reuses the token and sends the displayed server-price total',async()=>{let attempts=0;const h=harness({stored:[{variant_id:vid,quantity:2}],rpc:async(name,args)=>name==='space_shop_place_order'?(++attempts===1?{error:Error('Network interrupted')}:{data:nid,error:null}):name==='space_shop_cart'?{data:[{...product().variants[0],variant_id:vid,quantity:2,title:'Shirt'}],error:null}:{data:null,error:null}});await h.app.load('cart');const entries=[['name','Synthetic buyer'],['phone','0240000000'],['note','After workshop'],['agreement','on']];await h.submit('shopCheckoutForm',entries);assert.equal(h.app.inspect().cart.length,1);await h.submit('shopCheckoutForm',entries);const calls=h.calls.filter(x=>x.name==='space_shop_place_order');assert.equal(calls.length,2);assert.equal(calls[0].args.p_token,calls[1].args.p_token);assert.equal(calls[0].args.p_expected_total,15000);assert.equal(h.app.inspect().cart.length,0);assert.equal(h.destinations[0],'orders/'+nid);});
await test('Stale catalog responses cannot overwrite newer filters',async()=>{const slow=defer();let requests=0;const h=harness({rpc:async()=>++requests===1?slow.promise:{data:{rows:[],total:0,settings:{is_open:true}},error:null}});const old=h.app.load('shop');await h.app.load('shop');slow.resolve({data:{rows:[product()],total:1,settings:{}},error:null});await old;assert.equal(h.app.inspect().catalog.total,0);});
await test('An account change clears private role notes, orders and settings before a late response returns',async()=>{const slow=defer(),h=harness({rpc:()=>slow.promise});const request=h.app.load('shop');h.state.session={user:{id:pid}};h.app.reset();slow.resolve({data:{rows:[product()],total:1,settings:{contact_note:'PRIVATE OLD ADMIN'}},error:null});await request;assert.equal(h.app.inspect().catalog.rows.length,0);assert(!h.app.render('shop').includes('PRIVATE OLD ADMIN'));});
await test('Missing migrations provide a useful setup notice only to administrators',async()=>{for(const admin of [true,false]){const h=harness({admin,rpc:async()=>({error:{code:'PGRST202',message:'Could not find function'}})});await h.app.load('shop');const html=h.app.render('shop');assert(html.includes(admin?'upgrade_club_shop.sql':'shop is being prepared'));}});
await test('Role notification shows the private assignment note and an acknowledgement action',async()=>{const n={id:nid,user_id:uid,title:'New teacher role',note:'Lead <practical> workshops.',assigned_name:'Admin <name>',snapshot:{role:'teacher',teaching_tracks:['AI & Machine Learning'],officer_roles:[]},created_at:'2026-10-15T12:00:00Z'},h=harness({from:()=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:n,error:null})})});await h.app.openRole(nid);assert(h.modal.includes('Lead &lt;practical&gt; workshops.'));assert(h.modal.includes('Acknowledge & open my workspace'));assert(h.modal.includes('Admin &lt;name&gt;'));assert(h.app.notificationExtra({target_type:'role_change',target_id:nid}).includes('Acknowledgement requested'));});
await test('Acknowledgement opens current access instead of granting a role from an old notice',async()=>{const h=harness();h.state.me.role='member';h.state.offices=[];await h.action('roleAcknowledge',nid);assert.equal(h.calls[0].name,'space_acknowledge_role');assert.equal(h.destinations[0],'courses');assert.equal(h.app.roleDestination({snapshot:{role:'admin',officer_roles:['treasurer']}}),'courses');h.state.offices=['secretary'];assert.equal(h.app.roleDestination({snapshot:{change_type:'officer'}}),'office');});
await test('Collection needs administrator confirmation of payment and a reference',async()=>{const h=harness({admin:true});await h.submit('shopOrderUpdateForm',[['order',nid],['status','collected'],['note','Handed over']]);assert.equal(h.calls.length,0);assert(h.errors[0].message.includes('full payment'));});
await test('The published static bundle includes the responsive shop and main application hooks',async()=>{const html=fs.readFileSync(new URL('index.html',root),'utf8'),app=fs.readFileSync(new URL('app.js',root),'utf8'),css=fs.readFileSync(new URL('club-commerce.css',root),'utf8'),workflow=fs.readFileSync(new URL('.github/workflows/pages.yml',root),'utf8');for(const page of ['shop','cart','orders','shop-admin','role-updates'])assert(html.includes('data-page="'+page+'"'));assert(html.indexOf('src="club-commerce.js?')<html.indexOf('src="app.js?'));assert(workflow.includes('club-commerce.css club-commerce.js'));assert(app.includes('if(!n.read_at)void markNotification(id)'));assert(app.includes(".eq('user_id',owner)"));assert(css.includes('@media(max-width:600px)'));assert(css.includes('prefers-reduced-motion'));assert(css.includes('@media print'));});
await test('Every approved member gets a compact Home shop shortcut without administrator controls',async()=>{for(const role of ['member','teacher','founder']){const h=harness({role}),html=h.app.homeShopBanner();assert(html.includes('href="#shop"'));assert(html.includes('Browse products and prices'));assert(!html.includes('Manage shop'));}assert.equal(harness({role:'investor'}).app.homeShopBanner(),'');});
await test('Administrators have a clear publish control while members cannot publish products',async()=>{const h=harness({admin:true});await h.app.load('shop-admin');await h.action('shopManageProduct',pid);assert(h.modal.includes('Hide from shop'));await h.action('shopPublish',pid);assert(h.calls.some(x=>x.name==='space_shop_save_product'&&x.args.p_id===pid&&x.args.p_published===false));const member=harness();await member.action('shopPublish',pid);assert(!member.calls.some(x=>x.name==='space_shop_save_product'));});
await test('Shop is a main sidebar destination rather than a collapsed section link',async()=>{const html=fs.readFileSync(new URL('index.html',root),'utf8');assert(html.slice(html.indexOf('class="nav-primary"'),html.indexOf('<details')).includes('data-page="shop"'));assert.equal((html.match(/data-page="shop"/g)||[]).length,1);});
await test('Adding a product captures price and stock and publishes it through the existing APIs',async()=>{
 let p={...product(),published:false,variants:[]};const h=harness({admin:true,rpc:async(name,args)=>{if(name==='space_shop_save_product'){p={...p,title:args.p_title,published:args.p_published};return{data:pid,error:null};}if(name==='space_shop_save_variant'){p.variants=[{...product().variants[0],price_cents:args.p_price,on_hand:args.p_stock}];return{data:vid,error:null};}if(name==='space_shop_product')return{data:p,error:null};if(name==='space_shop_catalog')return{data:{rows:[p],total:1,settings:{is_open:true}},error:null};return{data:null,error:null};}});h.state.page='shop-admin';await h.app.load('shop-admin');await h.action('shopProductForm');assert(h.modal.includes('name="price"'));assert(h.modal.includes('name="stock"'));assert(/name="published" type="checkbox" checked/.test(h.modal));await h.submit('shopBrowseFilters',[['search','unrelated search'],['category','Components'],['sort','name']]);
 await h.submit('shopProductForm',[['id',''],['initial_option','1'],['title','New kit'],['category','Kits'],['description','A complete electronics kit.'],['price','125.50'],['stock','7'],['unit','kits'],['option_label','Starter kit'],['sku',''],['published','on']]);assert.equal(h.errors.length,0);const writes=h.calls.filter(x=>['space_shop_save_product','space_shop_save_variant'].includes(x.name));assert.deepEqual(writes.map(x=>x.name),['space_shop_save_product','space_shop_save_variant','space_shop_save_product']);assert.equal(writes[0].args.p_published,false);assert.equal(writes[1].args.p_price,12550);assert.equal(writes[1].args.p_stock,7);assert.equal(writes[2].args.p_published,true);assert.equal(h.calls.filter(x=>x.name==='space_shop_catalog').at(-1).args.p_search,'');assert(h.messages.at(-1).includes('Members can now view it in Store'));assert(h.modal.includes('Published: members can view this product'));
});
await test('Invalid opening price or stock cannot create an invisible partial product',async()=>{const h=harness({admin:true});await h.submit('shopProductForm',[['id',''],['initial_option','1'],['price','0'],['stock','7'],['unit','kits'],['option_label','Kit'],['published','on']]);assert.equal(h.calls.length,0);assert(h.errors[0].message.includes('valid price'));});
await test('A failed stock write does not announce success or publish the partial draft',async()=>{const h=harness({admin:true,rpc:async(name)=>name==='space_shop_save_product'?{data:pid,error:null}:name==='space_shop_save_variant'?{error:Error('SKU already exists')}:name==='space_shop_catalog'?{data:{rows:[],total:0,settings:{}},error:null}:name==='space_shop_product'?{data:{...product(),published:false,variants:[]},error:null}:{data:null,error:null}});await h.submit('shopProductForm',[['id',''],['initial_option','1'],['title','New kit'],['category','Kits'],['description','An electronics kit.'],['price','75.00'],['stock','2'],['unit','kits'],['option_label','Standard'],['published','on']]);assert.equal(h.calls.filter(x=>x.name==='space_shop_save_product').length,1);assert(!h.messages.some(x=>x.includes('Product published')));assert(h.errors[0].message.includes('product was saved'));assert(h.modal.includes('Draft: only administrators'));
});
await test('Admin catalog filters do not carry into the member store',async()=>{const h=harness({admin:true});h.state.page='shop-admin';await h.app.load('shop-admin');await h.submit('shopBrowseFilters',[['search','hidden keyword'],['category','Components'],['sort','name']]);h.state.page='shop';await h.app.load('shop');const call=h.calls.filter(x=>x.name==='space_shop_catalog').at(-1);assert.equal(call.args.p_admin,false);assert.equal(call.args.p_search,'');assert.equal(call.args.p_category,'all');});
await test('Editing a product intercepts native submission even when its hidden ID shadows form.id',async()=>{
 let p=product();const h=harness({admin:true,rpc:async(name,args)=>{if(name==='space_shop_save_product'){p={...p,title:args.p_title,description:args.p_description,published:args.p_published};return{data:pid,error:null};}if(name==='space_shop_product')return{data:p,error:null};if(name==='space_shop_catalog')return{data:{rows:[p],total:1,settings:{is_open:true}},error:null};return{data:null,error:null};}});h.state.page='shop-admin';await h.app.load('shop-admin');await h.action('shopProductForm',pid);assert(h.modal.includes('data-shop-form-feedback'));const send=await h.submit('shopProductForm',[['id',pid],['initial_option','0'],['title','Updated SPACE kit'],['category','Kits'],['description','Updated practical kit description.'],['published','on']]);assert(send.prevented);assert.equal(send.disabled,false);assert.equal(h.errors.length,0);const writes=h.calls.filter(x=>x.name==='space_shop_save_product');assert.equal(writes.length,1);assert.equal(writes[0].args.p_id,pid);assert.equal(h.app.inspect().catalog.rows[0].title,'Updated SPACE kit');assert(h.modal.includes('Product changes saved.'));assert(h.modal.includes('<h2>Updated SPACE kit</h2>'));
});
await test('Editing an existing stock option preserves its IDs and displays the updated price and count',async()=>{
 let p=product();const h=harness({admin:true,rpc:async(name,args)=>{if(name==='space_shop_save_variant'){p.variants=[{...p.variants[0],price_cents:args.p_price,on_hand:args.p_stock,available:args.p_stock-2,unit:args.p_unit}];return{data:vid,error:null};}if(name==='space_shop_product')return{data:p,error:null};if(name==='space_shop_catalog')return{data:{rows:[p],total:1,settings:{is_open:true}},error:null};return{data:null,error:null};}});h.state.page='shop-admin';await h.app.load('shop-admin');await h.action('shopVariant',vid);assert(h.modal.includes('data-shop-form-feedback'));const send=await h.submit('shopVariantForm',[['id',vid],['product',pid],['sku','TEE-M'],['label','Medium black'],['price','95.50'],['stock','14'],['unit','shirts'],['low','3'],['active','on'],['note','New stock and price update']]);assert(send.prevented);assert.equal(h.errors.length,0);const write=h.calls.find(x=>x.name==='space_shop_save_variant');assert.equal(write.args.p_id,vid);assert.equal(write.args.p_product,pid);assert.equal(write.args.p_price,9550);assert.equal(write.args.p_stock,14);assert(h.modal.includes('14 on hand / 2 reserved / 12 available'));assert(h.modal.includes('Price and stock saved with history.'));
});
await test('A rejected product update stays in the form and displays its error above the Save button',async()=>{
 const h=harness({admin:true,rpc:async()=>({error:Error('Connection interrupted. Try again.')} )});const send=await h.submit('shopProductForm',[['id',pid],['initial_option','0'],['title','Updated kit'],['category','Kits'],['description','Practical kit description.'],['published','on']]);assert(send.prevented);assert.equal(send.disabled,false);assert.equal(send.textContent,'Save');assert.equal(send.feedback.hidden,false);assert.equal(send.feedback.role,'alert');assert(send.feedback.textContent.includes('Connection interrupted'));assert.equal(h.messages.length,0);assert.equal(h.errors.length,1);
});
await test('A successful write is acknowledged even when refreshing the product detail fails',async()=>{
 const h=harness({admin:true,rpc:async(name)=>name==='space_shop_save_product'?{data:pid,error:null}:name==='space_shop_product'?{error:Error('Detail refresh interrupted')}:name==='space_shop_catalog'?{data:{rows:[],total:0,settings:{}},error:null}:{data:null,error:null}});await h.submit('shopProductForm',[['id',pid],['initial_option','0'],['title','Updated kit'],['category','Kits'],['description','Practical kit description.'],['published','on']]);assert.equal(h.errors.length,0);assert(h.modal.includes('Product saved'));assert(h.modal.includes('Detail refresh interrupted'));assert(h.modal.includes('Reload product'));assert(h.messages.at(-1).includes('Product changes saved'));assert.equal(h.calls.filter(x=>x.name==='space_shop_save_product').length,1);
});
await test('A member cannot submit a forged product or stock management form',async()=>{
 for(const id of ['shopProductForm','shopVariantForm']){const h=harness();const send=await h.submit(id,[['id',pid]]);assert(send.prevented);assert.equal(h.calls.length,0);assert(h.errors[0].message.includes('Administrator access required'));}
});
const trackingOrder=()=>({id:nid,order_ref:'SP-TEST-ORDER',status:'confirmed',contact_name:'Buyer <name>',contact_phone:'0240000000',total_cents:15000,payment_status:'due',collection_note:'Collect from the club desk.',created_at:'2026-10-16T10:00:00Z',items:[{product_title:'Kit <title>',variant_label:'Starter',quantity:2,unit:'kits',unit_price_cents:7500,line_total_cents:15000}],events:[{status:'pending',note:'Order placed',created_at:'2026-10-16T10:00:00Z'},{status:'confirmed',note:'Preparing your kit',created_at:'2026-10-16T10:10:00Z'}]});
const purchaseReceipt=()=>({receipt_number:'TIC-R-SP-TEST',order_ref:'SP-TEST-ORDER',buyer_name:'Buyer <name>',buyer_phone:'0240000000',currency:'GHS',total_cents:15000,payment_reference:'CASH-TEST-001',issued_at:'2026-10-16T12:00:00Z',paid_at:'2026-10-16T12:00:00Z',items:trackingOrder().items});
await test('Members track Processing, Ready and Delivered without administrator controls',async()=>{
 const o=trackingOrder(),h=harness({rpc:async(name)=>({data:name==='space_shop_orders'?{rows:[o],total:1}:name==='space_shop_order'?o:null,error:null})});h.state.page='orders';await h.app.load('orders');const html=h.app.render('orders');for(const value of ['Order placed','Processing','Ready','Delivered'])assert(html.includes(value));assert(html.includes('Track order'));assert(!html.includes('Update order status'));await h.action('shopOrder',nid);assert(h.modal.includes('aria-current="step"'));assert(h.modal.includes('Preparing your kit'));assert(!h.modal.includes('Update order status'));assert(!h.modal.includes('View purchase receipt'));assert(h.modal.includes('Refresh status'));
});
await test('The admin status editor only offers forward updates and sends a note through the protected RPC',async()=>{
 let o=trackingOrder();const h=harness({admin:true,rpc:async(name,args)=>{if(name==='space_shop_order_action'){o={...o,status:args.p_status};return{data:null,error:null};}return{data:name==='space_shop_order'?o:name==='space_shop_orders'?{rows:[o],total:1}:null,error:null};}});await h.action('shopOrderUpdate',nid);assert(h.modal.includes('Ready'));assert(h.modal.includes('Delivered'));assert(!h.modal.includes('<option value="confirmed">'));assert(h.modal.includes('Save status & notify member'));await h.submit('shopOrderUpdateForm',[['order',nid],['status','ready'],['note','Your order is ready at the club desk.']]);const call=h.calls.find(x=>x.name==='space_shop_order_action');assert.equal(call.args.p_status,'ready');assert(call.args.p_note.includes('club desk'));assert(h.modal.includes('Status updated to Ready'));
});
await test('Members can open a safe, printable purchase receipt without issuing or sharing controls',async()=>{
 const h=harness({rpc:async(name)=>({data:name==='space_shop_order_receipt'?purchaseReceipt():trackingOrder(),error:null})});await h.action('shopReceipt',nid);assert(h.modal.includes('Purchase receipt'));assert(h.modal.includes('TURK INNOVATION CLUB'));assert(h.modal.includes('TIC-R-SP-TEST'));assert(h.modal.includes('Buyer &lt;name&gt;'));assert(!h.modal.includes('Kit <title>'));assert(h.modal.includes('Kit &lt;title&gt;'));assert(h.modal.includes('PAID'));assert(h.modal.includes('150.00'));assert(h.modal.includes('Print / Save PDF'));assert(!h.modal.includes('Send to member'));let printed=0;h.context.window.print=()=>printed++;await h.action('shopPrint');assert.equal(printed,1);
});
await test('Only an administrator can send a receipt note and the note is not treated as a new payment',async()=>{
 const h=harness({admin:true,rpc:async(name)=>({data:name==='space_shop_order'?{...trackingOrder(),status:'collected',payment_status:'paid'}:nid,error:null})});await h.action('shopSendReceipt',nid);assert(h.modal.includes('shopReceiptForm'));await h.submit('shopReceiptForm',[['order',nid],['note','Your kit receipt is ready. Thank you.']]);assert(h.calls.some(x=>x.name==='space_shop_send_receipt'&&x.args.p_note.includes('kit receipt')));assert(!h.calls.some(x=>x.name==='space_shop_order_action'));assert(h.modal.includes('Purchase receipt sent'));const member=harness();await member.action('shopSendReceipt',nid);assert.equal(member.modal,'');await member.submit('shopReceiptForm',[['order',nid],['note','Forged receipt']]);assert.equal(member.calls.length,0);assert(member.errors[0].message.includes('Administrator'));
});
await test('Receipt setup errors stay visible in the order with migration guidance only for admins',async()=>{
 for(const admin of [false,true]){const h=harness({admin,rpc:async(name)=>name==='space_shop_order_receipt'?{error:{code:'PGRST202',message:'Could not find function'}}:{data:{...trackingOrder(),status:'collected',payment_status:'paid'},error:null}});await h.action('shopReceipt',nid);assert(h.modal.includes(admin?'upgrade_shop_order_tracking.sql':'receipt is being prepared'));assert.equal(h.errors.length,0);}
});
await test('A page refresh updates the open order and a repeated notification can reopen the same order',async()=>{
 const h=harness({rpc:async(name)=>({data:name==='space_shop_orders'?{rows:[trackingOrder()],total:1}:name==='space_shop_order'?trackingOrder():null,error:null})});h.state.page='orders';h.ctx.openOrderId=()=>nid;await h.app.load('orders');assert(h.modal.includes('SP-TEST-ORDER'));delete h.ctx.openOrderId;h.context.location.hash='#orders/'+nid;h.app.clearOrderRoute();h.app.afterRender();for(let i=0;i<30;i++)await Promise.resolve();const before=h.calls.filter(x=>x.name==='space_shop_order').length;h.app.afterRender();for(let i=0;i<30;i++)await Promise.resolve();assert.equal(h.calls.filter(x=>x.name==='space_shop_order').length,before);h.app.clearOrderRoute();h.app.afterRender();for(let i=0;i<30;i++)await Promise.resolve();assert.equal(h.calls.filter(x=>x.name==='space_shop_order').length,before+1);
});
function printHarness({admin=false,status='requested',failure,uploadFailure}={}){
 const stamp='2026-11-30T09:00:00Z',ops=[],uploads=[],downloads=[];let stagedName;
 let req={id:nid,requester_id:admin?vid:uid,requester_name:'Builder <Name>',title:'Enclosure <prototype>',details:'Board mounting holes',quantity:2,
   model_url:'https://drive.google.com/file/d/example/view?a=1&b=2',status,quote_cents:status==='quoted'?12550:null,quote_note:'Ready on Saturday',created_at:stamp,updated_at:stamp};
 let work={id:pid,title:'First <holder>',description:'Photo of a real print',material:'PLA',image_path:'gallery/photo.jpg',published:true,created_at:stamp};
 const h=harness({admin,from(name){
  const columns=[],conditions=[];
  function finish(kind,arg){ops.push({name,conditions:[...conditions],kind,arg});if(failure&&name==='space_print_works')return Promise.resolve({error:failure});
   const data=name==='space_shop_settings'?{is_open:true}:name==='space_print_works'?[work]:name==='space_print_events'?[{status:req.status,note:'Status update',created_at:stamp}]:kind==='detail'?req:[req];
   return Promise.resolve({data,error:null});}
  return {select(s){columns.push(s);return this;},eq(k,v){conditions.push([k,v]);return this;},order(){return this;},
   range(a,b){return finish('range',[a,b]);},single(){return finish('settings');},maybeSingle(){return finish('detail');},limit(n){return finish('limit',n);}};
 },rpc:async(name,args)=>{
   if(name==='space_print_update')req={...req,status:args.p_status,quote_cents:args.p_quote||req.quote_cents};
   if(name==='space_print_save_work')work={...work,title:args.p_title,image_path:args.p_image,published:args.p_published};
   if(name==='space_print_prepare_upload'){
     if(uploadFailure)return{error:uploadFailure};
     stagedName=args.p_file_name;
     return{data:{path:uid+'/'+args.p_token+'.stl',uploaded:false},error:null};
   }
   if(name==='space_print_request_with_file')req={...req,model_url:null,model_file_path:uid+'/'+args.p_token+'.stl',model_file_name:stagedName};
   return{data:nid,error:null};
 },printStorage:{
  createSignedUrls:async paths=>({data:paths.map(path=>({path,signedUrl:'https://example.invalid/print.jpg'})),error:null}),
  upload:async(path,file)=>{uploads.push({path,file});return{data:{path},error:null};}
 },modelStorage:{
  upload:async(path,file,options)=>{uploads.push({path,file,options,bucket:'club-print-models'});return{data:{path},error:null};},
  download:async path=>{downloads.push(path);return{data:new Blob(['STL']),error:null};}
 }});
 h.state.page=admin?'shop-admin':'shop';
 h.context.location.hash='#'+h.state.page+'/3d-printing';
 async function send(type,entries,photo){
  const button={disabled:false},feedback={hidden:true,setAttribute(key,value){this[key]=value;}};
  const form={dataset:{printForm:type},entries,elements:{photo:{files:type==='work'&&photo?[photo]:[]},model_file:{files:type==='request'&&photo?[photo]:[]}},isConnected:true,
   querySelectorAll:()=>[button],querySelector:s=>s==='[data-print-feedback]'?feedback:button};
  let intercepted=false;
  h.app.handleSubmit({target:form,preventDefault(){intercepted=true;}});
  for(let i=0;i<120&&button.disabled;i++)await Promise.resolve();
  assert(intercepted);assert.equal(button.disabled,false);
  return feedback;
 }
 return Object.assign(h,{ops,uploads,downloads,send});
}
await test('3D Printing shows published work and only the current member’s requests',async()=>{
 const h=printHarness({status:'quoted'});await h.app.load('shop');
 const html=h.app.render('shop');
 assert.match(html,/Custom 3D printing/);assert.match(html,/First &lt;holder&gt;/);assert.match(html,/print\.jpg/);
 assert.match(html,/My print requests/);assert.match(html,/Request a quote/);assert.doesNotMatch(html,/Post a printed work|Review request/);
 assert.deepEqual(h.ops.find(x=>x.name==='space_print_works').conditions,[['published',true]]);
 assert.deepEqual(h.ops.find(x=>x.name==='space_print_requests').conditions,[['requester_id',uid]]);
 assert.deepEqual(h.ops.find(x=>x.name==='space_print_requests').arg,[0,12]);
 await h.action('printOpen',nid);assert.match(h.modal,/Accept quote/);assert.match(h.modal,/125\.50/);assert.match(h.modal,/a=1&amp;b=2/);
 await h.send('update',[['request',nid],['status','accepted']]);assert(h.calls.some(x=>x.name==='space_print_update'&&x.args.p_status==='accepted'));
 const bad=await h.send('request',[['title','Prototype'],['details','Print a small prototype.'],['quantity','1'],['model','https://drive.google.com@other.invalid/']]);
 assert.equal(bad.role,'alert');assert(!h.calls.some(x=>x.name==='space_print_request'));
 const token=crypto.randomUUID();
 await h.action('printRequestForm');assert.match(h.modal,/model file link/i);
 await h.send('request',[['token',token],['title','Prototype'],['details','Print a small prototype.'],['quantity','1'],['model','https://drive.google.com/file/d/test']]);
 const sent=h.calls.find(x=>x.name==='space_print_request');assert.equal(sent.args.p_token,token);assert.equal(sent.args.p_quantity,1);
});
await test('The administrator can upload a print photo and quote a request from its notification link',async()=>{
 const h=printHarness({admin:true});h.context.location.hash+='/'+nid;
 await h.app.load('shop-admin');h.app.afterRender();
 for(let i=0;i<36;i++)await Promise.resolve();
 assert.match(h.app.render('shop-admin'),/Post a printed work/);
 assert.match(h.modal,/Send quote/);
 await h.send('update',[['request',nid],['status','quoted'],['price','149.25'],['note','Pick up on Saturday.']]);
 assert(h.calls.some(x=>x.name==='space_print_update'&&x.args.p_quote===14925));
 await h.action('printWorkForm');assert.match(h.modal,/Publish to the member gallery/);
 const photo={type:'image/jpeg',size:800};
 await h.send('work',[['title','My print'],['material','PLA'],['description','Handmade enclosure'],['publish','on']],photo);
 assert.equal(h.uploads.length,1);
 const call=h.calls.find(x=>x.name==='space_print_save_work');
 assert.equal(call.args.p_image,h.uploads[0].path);assert.equal(call.args.p_published,true);
 assert.match(h.app.render('shop-admin'),/My print/);
});
await test('Missing 3D printing setup does not disable the existing product shop',async()=>{
 const h=printHarness({admin:true,failure:{code:'PGRST205'}});
 await h.app.load('shop-admin');
 assert.match(h.app.render('shop-admin'),/20261130000000_shop_3d_printing\.sql/);
 h.state.page='shop';h.context.location.hash='#shop';
 assert.doesNotMatch(h.app.render('shop'),/20261130000000_shop_3d_printing\.sql/);
 assert.match(h.app.render('shop'),/The collection/);
});
await test('Printed works open the full photo from the gallery without exposing drafts',async()=>{
 const h=printHarness();const viewed=[];
 h.ctx.viewPrintPhoto=(path,title,trigger)=>viewed.push({path,title,trigger});
 await h.app.load('shop');
 const html=h.app.render('shop');
 assert.match(html,/data-action="printPhoto"[^>]*aria-label="Enlarge photo: First &lt;holder&gt;"/);
 const trigger=await h.action('printPhoto',pid);
 assert.deepEqual(viewed,[{path:'gallery/photo.jpg',title:'First <holder>',trigger}]);
 await h.action('printPhoto',vid);assert.equal(viewed.length,1);
});
await test('A model upload is sent to private storage before the quote request, and can be downloaded from its details',async()=>{
 const h=printHarness(), token=crypto.randomUUID(),file={name:'Bracket <v2>.stl',size:4096,type:''};
 const fields=[['token',token],['title','New bracket'],['details','Make a bracket 50 mm long.'],['quantity','1']];
 await h.app.load('shop');
 await h.action('printRequestForm');assert.match(h.modal,/accept="\.stl,\.3mf,\.obj,\.step,\.stp"/);
 const invalid=await h.send('request',[...fields,['model','https://example.invalid/file']],file);
 assert.match(invalid.textContent,/either a file or a link/);assert.equal(h.calls.length,0);
 await h.send('request',fields,file);
 const path=uid+'/'+token+'.stl';
 assert.deepEqual(h.calls.map(x=>x.name),['space_print_prepare_upload','space_print_request_with_file']);
 assert.equal(h.uploads[0].path,path);
 assert.equal(h.uploads[0].bucket,'club-print-models');
 assert.equal(h.uploads[0].options.upsert,false);
 assert(h.messages.at(-1).includes('Request sent'));
 await h.action('printOpen',nid);assert.match(h.modal,/Bracket &lt;v2&gt;\.stl/);assert.match(h.modal,/Download model/);
 const clicks=[];
 h.context.document.createElement=()=>({click(){clicks.push({href:this.href,name:this.download});}});
 h.context.setTimeout=fn=>fn();
 await h.action('printDownload',nid);
 assert.deepEqual(h.downloads,[path]);assert.equal(clicks[0].name,file.name);assert.match(clicks[0].href,/^blob:/);
});
await test('File setup and size errors keep the quote form usable with a link',async()=>{
 const h=printHarness({uploadFailure:{code:'PGRST202'}}),token=crypto.randomUUID();
 const fields=[['token',token],['title','New bracket'],['details','Make a bracket 50 mm long.'],['quantity','1']];
 await h.app.load('shop');
 const large=await h.send('request',fields,{name:'big.stl',size:20971521});
 assert.match(large.textContent,/20 MB/);assert.equal(h.calls.length,0);
 const missing=await h.send('request',fields,{name:'fit.stl',size:80});
 assert.match(missing.textContent,/share a model link/);assert.equal(h.uploads.length,0);
 await h.send('request',[...fields,['model','https://example.invalid/model']]);
 assert(h.calls.some(x=>x.name==='space_print_request'&&x.args.p_model_url==='https://example.invalid/model'));
});
console.log(`${passed}/${passed} commerce UI checks passed.`);
