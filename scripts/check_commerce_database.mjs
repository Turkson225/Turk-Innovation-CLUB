// Synthetic accounts and disposable PostgreSQL only. Never connects to Supabase.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {prepareFixture,uuid} from './load_test_fixture.mjs';
const require=createRequire(import.meta.url);let db,root,pool,dispose,native=false;
if(process.env.SPACE_SHOP_TEST_DATABASE_URL){
 const u=new URL(process.env.SPACE_SHOP_TEST_DATABASE_URL);
 if(process.env.SPACE_SHOP_DISPOSABLE!=='1'||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.pathname!=='/postgres')throw Error('Use an explicitly disposable loopback PostgreSQL service with the postgres maintenance database.');
 const {Pool}=require(process.env.SPACE_PG_MODULE||'pg');root=new Pool({connectionString:u.href,max:1});
 assert.equal((await root.query("select count(*)::int n from pg_roles where rolname in ('anon','authenticated','service_role')")).rows[0].n,0,'Service must be fresh, without existing Supabase-style roles');
 const name='space_shop_test_'+crypto.randomBytes(8).toString('hex');await root.query(`create database ${name}`);u.pathname='/'+name;pool=new Pool({connectionString:u.href,max:24});db={query:(...args)=>pool.query(...args)};native=true;
 // Forced disposal can report 57P01 on an idle socket after Pool.end resolves.
 // Do not hide runtime errors, or termination outside this disposable cleanup.
 let disposing=false;pool.on('error',error=>{if(disposing&&error.code==='57P01')return;throw error;});
 dispose=async()=>{disposing=true;await pool.end();await root.query(`drop database ${name} with (force)`);await root.query('drop role if exists anon,authenticated,service_role');await root.end();};
}else{
 const {PGlite}=require(process.env.SPACE_PGLITE_MODULE||'@electric-sql/pglite');const engine=new PGlite();
 db={query:async(sql,args)=>{sql=sql.replace('create extension if not exists pgcrypto;','');return args?engine.query(sql,args):(await engine.exec(sql)).at(-1);},transaction:fn=>engine.transaction(fn)};dispose=()=>engine.close();
}
const as=async(n,sql,args=[])=>{
 if(!native)return db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[uuid(n)]);return tx.query(sql,args);});
 const c=await pool.connect();try{await c.query('begin');await c.query('set local role authenticated');await c.query("select set_config('request.jwt.claim.sub',$1,true)",[uuid(n)]);const r=await c.query(sql,args);await c.query('commit');return r;}catch(e){await c.query('rollback');throw e;}finally{c.release();}
};
const rpc=async(n,name,args={})=>{const entries=Object.entries(args);return (await as(n,`select public.${name}(${entries.map(([k],i)=>k+'=> $'+(i+1)).join(',')}) data`,entries.map(([,v])=>v))).rows[0].data;};
const count=async(table,where='true',args=[])=>Number((await db.query(`select count(*) n from ${table} where ${where}`,args)).rows[0].n);
const denied=(fn,re=/access|required|permission|unavailable|approved/i)=>assert.rejects(fn,re);
const product=(title='Synthetic SPACE shirt',published=true)=>rpc(1,'space_shop_save_product',{p_id:null,p_title:title,p_category:'Merchandise',p_description:'Synthetic cotton shirt for isolated shop checks only.',p_image:null,p_published:published});
const option=(p,stock=10,price=7500,id=null)=>rpc(1,'space_shop_save_variant',{p_id:id,p_product:p,p_sku:'TEST-'+p.slice(0,8)+(id?'EDIT':''),p_label:'Black / Medium',p_price:price,p_stock:stock,p_unit:'shirts',p_low:2,p_active:true,p_note:'Synthetic stock received'});
const basket=(id,q=1)=>JSON.stringify([{variant_id:id,quantity:q}]);
const buy=(n,v,q=1,total=q*7500,token=crypto.randomUUID())=>rpc(n,'space_shop_place_order',{p_items:basket(v,q),p_name:'Synthetic buyer '+n,p_phone:'0240000000',p_note:'Synthetic collection note',p_token:token,p_expected_total:total});
const act=(n,id,status,reference=null)=>rpc(n,'space_shop_order_action',{p_order:id,p_status:status,p_note:'Synthetic '+status+' update',p_payment_reference:reference});
let checks=0,p,v,order,notice;
async function check(name,fn){await fn();checks++;console.log('PASS',name);}
try{
 await prepareFixture(db);
 for(const name of ['upgrade_role_acknowledgements.sql','upgrade_club_shop.sql','upgrade_shop_product_alerts.sql','upgrade_shop_order_tracking.sql','upgrade_order_desk_dm_reads.sql'])await db.query(fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8'));
 await check('Migrations rerun without losing 2,000 accounts',async()=>{for(const name of ['upgrade_role_acknowledgements.sql','upgrade_club_shop.sql','upgrade_shop_product_alerts.sql','upgrade_shop_order_tracking.sql','upgrade_order_desk_dm_reads.sql'])await db.query(fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8'));assert.equal(await count('profiles'),2000);});
 await check('Only administrators can assign roles and every change carries the administrator note',async()=>{
  const args={p_user:uuid(11),p_role:'teacher',p_tracks:['AI & Machine Learning'],p_note:'Lead the practical AI workshops, please.'};
  await denied(()=>rpc(10,'space_assign_account_role',args));await rpc(1,'space_assign_account_role',args);
  const r=await rpc(11,'space_role_updates');assert.equal(r.pending,1);notice=r.rows[0];assert.equal(notice.note,args.p_note);assert.equal(notice.snapshot.role,'teacher');assert.equal(notice.snapshot.change_type,'account');
  const n=(await as(11,"select * from notifications where target_type='role_change' and target_id=$1",[notice.id])).rows;assert.equal(n.length,1);assert.equal(n[0].kind,'role_assignment');
 });
 await check('Role notes are private to their recipient and administrators',async()=>{assert.equal((await as(12,'select * from space_role_notices where id=$1',[notice.id])).rows.length,0);assert.equal((await as(1,'select * from space_role_notices where id=$1',[notice.id])).rows.length,1);await denied(()=>rpc(12,'space_role_updates',{p_admin:true}));await denied(()=>as(11,"update space_role_notices set note='Forged' where id=$1",[notice.id]));});
 await check('Acknowledgement is owner-only, idempotent and marks the notice read',async()=>{await denied(()=>rpc(12,'space_acknowledge_role',{p_notice:notice.id}));await rpc(11,'space_acknowledge_role',{p_notice:notice.id});const a=(await rpc(11,'space_role_updates')).rows[0].acknowledged_at;await rpc(11,'space_acknowledge_role',{p_notice:notice.id});assert.equal((await rpc(11,'space_role_updates')).rows[0].acknowledged_at,a);assert.equal((await rpc(11,'space_role_updates')).pending,0);assert.equal(await count('notifications','target_id=$1 and read_at is not null',[notice.id]),1);});
 await check('Office assignment and removal produce separate notes without regranting revoked access',async()=>{await rpc(1,'space_set_officer_roles',{p_user:uuid(12),p_roles:['secretary','treasurer'],p_note:'Keep meeting records and review approved reports.'});let r=await rpc(12,'space_role_updates');assert.deepEqual(r.rows[0].snapshot.officer_roles,['secretary','treasurer']);const first=r.rows[0].id;await rpc(1,'space_set_officer_roles',{p_user:uuid(12),p_roles:[],p_note:'Responsibilities handed over to the next team.'});await rpc(12,'space_acknowledge_role',{p_notice:first});assert.equal(await count('officer_assignments','user_id=$1 and revoked_at is null',[uuid(12)]),0);r=await rpc(12,'space_role_updates');assert.equal(r.total,2);assert(r.rows.some(x=>x.note.includes('handed over')));});
 await check('Administrator acknowledgement oversight is paginated and ordinary members cannot request it',async()=>{const r=await rpc(1,'space_role_updates',{p_admin:true,p_limit:1});assert.equal(r.rows.length,1);assert.equal(r.total,3);assert(r.rows[0].member_name);await denied(()=>rpc(10,'space_role_updates',{p_admin:true}));});
 await check('Investors receive their own role note while the member shop remains restricted',async()=>{await rpc(1,'space_assign_account_role',{p_user:uuid(13),p_role:'investor',p_tracks:[],p_note:'Welcome to the investor portal.'});const r=await rpc(13,'space_role_updates');assert.equal(r.rows[0].snapshot.role,'investor');await rpc(13,'space_acknowledge_role',{p_notice:r.rows[0].id});await denied(()=>rpc(13,'space_shop_catalog'));});
 await check('The catalog is empty until real administrator products are added',async()=>{assert.equal((await rpc(10,'space_shop_catalog')).total,0);p=await product();v=await option(p);const draft=await product('Synthetic unpublished kit',false);await option(draft);assert.equal((await rpc(10,'space_shop_catalog')).total,1);assert.equal((await rpc(1,'space_shop_catalog',{p_admin:true})).total,2);assert.equal(await rpc(10,'space_shop_product',{p_product:draft}),null);});
 await check('Members cannot change products, prices, settings or sale stock',async()=>{await denied(()=>as(10,'update space_shop_variants set on_hand=999 where id=$1',[v]));await denied(()=>as(10,"insert into space_shop_products(title,category,description,created_by) values('Forged','Other','Forged product description',auth.uid())"));await denied(()=>rpc(10,'space_shop_save_settings',{p_open:false,p_collection:'A location',p_contact:'A contact',p_policy:'A policy'}));await denied(()=>rpc(10,'space_shop_save_variant',{p_id:v,p_product:p,p_sku:'FORGED',p_label:'Fake',p_price:1,p_stock:999,p_unit:'pcs',p_low:0,p_active:true,p_note:'Forged stock'}));});
 await check('Checkout calculates price server-side and rejects changed totals and invalid baskets atomically',async()=>{for(const [items,total] of [[basket(v),1],[basket(v,99),742500],[JSON.stringify([{variant_id:v,quantity:1},{variant_id:v,quantity:1}]),15000],[basket(v,0),0]])await denied(()=>rpc(10,'space_shop_place_order',{p_items:items,p_name:'A buyer',p_phone:'0240000000',p_note:'',p_token:crypto.randomUUID(),p_expected_total:total}),/Prices|stock|duplicate|quantities/i);assert.equal(await count('space_shop_orders'),0);assert.equal(Number((await db.query('select reserved from space_shop_variants where id=$1',[v])).rows[0].reserved),0);});
 await check('Successful checkout reserves stock and a retry returns the same order once',async()=>{const token=crypto.randomUUID();order=await buy(10,v,2,15000,token);assert.equal(await buy(10,v,2,15000,token),order);assert.equal(await count('space_shop_orders'),1);assert.equal(await count('space_shop_stock_moves',"order_id=$1 and kind='reserved'",[order]),1);const row=(await db.query('select * from space_shop_variants where id=$1',[v])).rows[0];assert.equal(row.on_hand,10);assert.equal(row.reserved,2);await denied(()=>buy(10,v,1,7500,token),/checkout was already used/i);});
 await check('Order contact details, messages and line items are owner/admin only',async()=>{for(const table of ['space_shop_orders','space_shop_order_items','space_shop_order_events'])assert.equal((await as(12,'select * from '+table)).rows.length,0);assert.equal(await rpc(12,'space_shop_order',{p_order:order}),null);await denied(()=>act(12,order,'cancelled'));await denied(()=>rpc(12,'space_shop_order_message',{p_order:order,p_note:'Uninvited buyer'}));await rpc(10,'space_shop_order_message',{p_order:order,p_note:'Can I collect tomorrow?'});assert((await rpc(1,'space_shop_order',{p_order:order})).events.some(x=>x.note==='Can I collect tomorrow?'));await denied(()=>act(10,order,'ready'));});
 await check('Stock recount cannot remove reserved items; price edits preserve existing order snapshots',async()=>{await denied(()=>option(p,1,9000,v),/reserved/i);await option(p,10,9000,v);const r=await rpc(10,'space_shop_order',{p_order:order});assert.equal(Number(r.total_cents),15000);assert.equal(Number(r.items[0].unit_price_cents),7500);assert.equal((await rpc(10,'space_shop_cart',{p_items:basket(v)}))[0].price_cents,9000);});
 await check('Cancellation releases reservations exactly once without reducing physical stock',async()=>{await act(10,order,'cancelled');await act(10,order,'cancelled');const row=(await db.query('select * from space_shop_variants where id=$1',[v])).rows[0];assert.equal(row.reserved,0);assert.equal(row.on_hand,10);assert.equal(await count('space_shop_stock_moves',"order_id=$1 and kind='released'",[order]),1);await denied(()=>act(1,order,'collected','TEST-001'),/completed/i);});
 await check('Collection deducts stock and creates one pending Finance income entry with reference',async()=>{order=await buy(10,v,2,18000);await act(1,order,'confirmed');await act(1,order,'ready');await denied(()=>act(1,order,'confirmed'),/backwards/);await denied(()=>act(1,order,'collected'),/payment/);await act(1,order,'collected','SYNTHETIC-RECEIPT-001');await act(1,order,'collected','SYNTHETIC-RECEIPT-001');const row=(await db.query('select * from space_shop_variants where id=$1',[v])).rows[0];assert.equal(row.reserved,0);assert.equal(row.on_hand,8);const r=await rpc(1,'space_shop_order',{p_order:order});assert.equal(r.payment_status,'paid');const f=(await db.query('select * from finance_entries where id=$1',[r.finance_entry_id])).rows[0];assert.equal(Number(f.amount),180);assert.equal(f.entry_type,'income');assert.equal(await count('finance_reviews','entry_id=$1',[f.id]),0);assert.equal(await count('finance_receipts','entry_id=$1',[f.id]),0);assert.equal((await as(10,'select * from finance_entries where id=$1',[f.id])).rows.length,0);await denied(()=>act(10,order,'cancelled'),/completed/);});
 await check('Closing the shop blocks new orders and preserves existing collection records',async()=>{await rpc(1,'space_shop_save_settings',{p_open:false,p_collection:'Collect after the administrator confirms the location.',p_contact:'Contact the club administrator.',p_policy:'Cancel before collection. Ask for support after collection.'});await denied(()=>buy(10,v,1,9000),/temporarily closed/);assert.equal((await rpc(10,'space_shop_orders')).total,2);await rpc(1,'space_shop_save_settings',{p_open:true,p_collection:'Collect after the administrator confirms the location.',p_contact:'Contact the club administrator.',p_policy:'Cancel before collection. Ask for support after collection.'});});
 await check('Order line, status and stock histories reject direct rewrites',async()=>{for(const table of ['space_shop_order_items','space_shop_order_events','space_shop_stock_moves'])await denied(()=>as(1,`delete from ${table}`),/permission/i);assert.equal((await as(10,'select * from space_shop_stock_moves')).rows.length,0);});
 await check('Product images are private, administrator-uploaded and only visible when linked to published products',async()=>{const path=uuid(1)+'/synthetic.png';await as(1,"insert into storage.objects(bucket_id,name,owner) values('club-shop-images',$1,auth.uid())",[path]);await denied(()=>as(10,"insert into storage.objects(bucket_id,name) values('club-shop-images',$1)",[uuid(10)+'/forged.png']),/policy/i);assert.equal((await as(10,"select * from storage.objects where bucket_id='club-shop-images'")).rows.length,0);await rpc(1,'space_shop_save_product',{p_id:p,p_title:'Synthetic SPACE shirt',p_category:'Merchandise',p_description:'Synthetic product for shop security tests.',p_image:path,p_published:true});assert.equal((await as(10,"select * from storage.objects where bucket_id='club-shop-images'")).rows.length,1);assert.equal((await as(1,"delete from storage.objects where bucket_id='club-shop-images' returning id")).rows.length,0);});
 await check('Archive stops new purchases and keeps prior order snapshots and messages',async()=>{await rpc(1,'space_shop_save_product',{p_id:p,p_title:'Archived synthetic shirt',p_category:'Merchandise',p_description:'Synthetic product for archive checks.',p_image:null,p_published:false,p_archived:true});assert.equal((await rpc(10,'space_shop_catalog')).total,0);assert.equal((await rpc(10,'space_shop_order',{p_order:order})).items[0].product_title,'Synthetic SPACE shirt');await denied(()=>buy(10,v,1,9000),/stock|available/i);});
 await check('Product and order pagination returns complete matching records in stable pages',async()=>{await db.query(`insert into space_shop_products(title,category,description,published,created_by) select 'Synthetic part '||n,'Components','Synthetic pagination product',true,$1 from generate_series(1,105) n`,[uuid(1)]);const first=await rpc(10,'space_shop_catalog',{p_limit:50}),second=await rpc(10,'space_shop_catalog',{p_limit:50,p_offset:50}),last=await rpc(10,'space_shop_catalog',{p_limit:50,p_offset:100});assert.equal(first.total,105);assert.equal(new Set([...first.rows,...second.rows,...last.rows].map(x=>x.id)).size,105);await denied(()=>rpc(10,'space_shop_orders',{p_admin:true}));});
 await check('Acknowledging a superseded role notice never restores an older role',async()=>{await rpc(1,'space_assign_account_role',{p_user:uuid(11),p_role:'member',p_tracks:[],p_note:'Return to the student workspace.'});await rpc(11,'space_acknowledge_role',{p_notice:notice.id});assert.equal((await db.query('select role from profiles where id=$1',[uuid(11)])).rows[0].role,'member');});
 if(native){
  await check('Ten simultaneous buyers cannot reserve more than five available items',async()=>{const pp=await product('Synthetic race kit'),vv=await option(pp,5);const results=await Promise.allSettled(Array.from({length:10},(_,i)=>buy(20+i,vv)));assert.equal(results.filter(x=>x.status==='fulfilled').length,5);assert(results.filter(x=>x.status==='rejected').every(x=>/stock/.test(x.reason.message)));const r=(await db.query('select * from space_shop_variants where id=$1',[vv])).rows[0];assert.equal(r.reserved,5);assert.equal(r.available,0);});
  await check('Concurrent duplicate checkout reserves and creates only once',async()=>{const pp=await product('Synthetic retry kit'),vv=await option(pp,10),token=crypto.randomUUID();const ids=await Promise.all(Array.from({length:8},()=>buy(31,vv,1,7500,token)));assert.equal(new Set(ids).size,1);assert.equal(await count('space_shop_stock_moves',"variant_id=$1 and kind='reserved'",[vv]),1);});
  await check('Cancellation racing collection has one final outcome and consistent stock',async()=>{const pp=await product('Synthetic collection race'),vv=await option(pp,5),oo=await buy(32,vv);const results=await Promise.allSettled([act(32,oo,'cancelled'),act(1,oo,'collected','SYNTHETIC-RACE')]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);const o=await rpc(1,'space_shop_order',{p_order:oo}),r=(await db.query('select * from space_shop_variants where id=$1',[vv])).rows[0];assert.equal(r.reserved,0);assert.equal(r.on_hand,o.status==='collected'?4:5);assert.equal(await count('finance_entries','id=$1',[o.finance_entry_id||null]),o.status==='collected'?1:0);});
 }else console.log('INFO Concurrency scenarios run in CI against disposable PostgreSQL 17.');
 await check('Anonymous roles have no table or feature-function privileges',async()=>{assert.equal((await db.query("select has_table_privilege('anon','public.space_shop_orders','select') allowed")).rows[0].allowed,false);for(const signature of ['public.space_shop_place_order(jsonb,text,text,text,uuid,bigint)','public.space_acknowledge_role(uuid)'])assert.equal((await db.query("select has_function_privilege('anon',$1,'execute') allowed",[signature])).rows[0].allowed,false);});
 await check('A published product notifies every approved club member once it has a priced in-stock option',async()=>{
  await db.query("set session_replication_role=replica; update profiles set membership_status='pending' where id='"+uuid(1998)+"'; set session_replication_role=origin");
  const pp=await product('Synthetic announcement test',false),vv=await option(pp,0);
  const notices=()=>count('notifications',"kind='shop_product' and target_id=$1",[pp]);assert.equal(await notices(),0);
  const publish=()=>rpc(1,'space_shop_save_product',{p_id:pp,p_title:'Synthetic announcement test',p_category:'Merchandise',p_description:'Synthetic product for announcements.',p_image:null,p_published:true});
  await publish();assert.equal(await notices(),0);await option(pp,4,7500,vv);
  const expected=await count('profiles',"membership_status='approved' and role in ('member','teacher','founder','admin') and id<>$1",[uuid(1)]);
  assert.equal(await notices(),expected);assert.equal(await count('space_shop_product_announcements','product_id=$1',[pp]),1);
  const own=(await as(15,"select * from notifications where kind='shop_product' and target_id=$1",[pp])).rows;assert.equal(own.length,1);assert.equal(own[0].target_type,'shop_product');assert(own[0].title.includes('Synthetic announcement test'));
  for(const n of [13,1998])assert.equal((await as(n,"select * from notifications where kind='shop_product' and target_id=$1",[pp])).rows.length,0);
  await publish();await option(pp,6,9000,vv);assert.equal(await notices(),expected);
  await rpc(1,'space_shop_save_product',{p_id:pp,p_title:'Edited announcement title',p_category:'Merchandise',p_description:'Synthetic product for announcements.',p_image:null,p_published:false});await publish();assert.equal(await notices(),expected);
  assert.equal((await as(15,'select * from space_shop_product_announcements')).rows.length,0);
  await denied(()=>rpc(15,'space_shop_announce_product',{p_product:pp}),/permission/);
  await denied(()=>as(15,'delete from space_shop_product_announcements'),/permission/);
 });
 await check('Installing or rerunning product alerts never broadcasts the existing catalog',async()=>{const before=await count('notifications',"kind='shop_product'");await db.query(fs.readFileSync(new URL('../supabase/upgrade_shop_product_alerts.sql',import.meta.url),'utf8'));assert.equal(await count('notifications',"kind='shop_product'"),before);});
 if(native)await check('Concurrent stock options publish only one alert per member',async()=>{const pp=await product('Synthetic simultaneous announcement');await Promise.all(['A','B'].map(sku=>rpc(1,'space_shop_save_variant',{p_id:null,p_product:pp,p_sku:'ANNOUNCE-'+sku,p_label:sku,p_price:7500,p_stock:3,p_unit:'kits',p_low:1,p_active:true,p_note:'Concurrent synthetic stock'})));const expected=await count('profiles',"membership_status='approved' and role in ('member','teacher','founder','admin') and id<>$1",[uuid(1)]);assert.equal(await count('notifications',"kind='shop_product' and target_id=$1",[pp]),expected);assert.equal(await count('space_shop_product_announcements','product_id=$1',[pp]),1);});
 await check('Product and stock form submissions create and update records visible to another member',async()=>{
  const state={session:{user:{id:uuid(1)}},me:{role:'admin'},page:'shop-admin',approved:true,club:true,admin:true,offices:[]},errors=[],messages=[];let modal='';
  const api={rpc:async(name,args)=>{try{return{data:await rpc(1,name,args),error:null};}catch(error){return{data:null,error};}},storage:{from(){return{createSignedUrl:async()=>({data:{signedUrl:'unused'},error:null})};}}};
  const ctx={db:api,get:()=>state,esc:value=>String(value??'').replaceAll('<','&lt;'),deadline:fn=>fn(),modal:html=>{modal=html;},close(){},render(){},show:value=>messages.push(value),fail:error=>errors.push(error),go(){},refreshAccess:async()=>{}};
  const environment=vm.createContext({window:{},document:{getElementById:()=>null},localStorage:{getItem:()=>null,setItem(){}},crypto:crypto.webcrypto,FormData:class{constructor(form){return form.entries[Symbol.iterator]();}}});vm.runInContext(fs.readFileSync(new URL('../club-commerce.js',import.meta.url),'utf8'),environment);const shop=environment.window.SpaceClubShop.create(ctx);
  const submit=async(formId,entries)=>{
   let finish,disabled=false,prevented=false;const done=new Promise(resolve=>finish=resolve),button={isConnected:true,textContent:'Save',get disabled(){return disabled;},set disabled(value){disabled=value;if(!value)finish();}};
   // Model browser named-property access, where the hidden ID overrides form.id.
   assert.equal(shop.handleSubmit({preventDefault(){prevented=true;},target:{id:{value:entries.find(([name])=>name==='id')?.[1]},getAttribute:name=>name==='id'?formId:null,querySelector:selector=>selector==='[type=submit]'?button:null,entries}}),true);assert.equal(prevented,true);
   let timeout;try{await Promise.race([done,new Promise((_,reject)=>timeout=setTimeout(()=>reject(Error('UI save did not finish')),15000))]);}finally{clearTimeout(timeout);}assert.deepEqual(errors,[]);
  };
  await submit('shopProductForm',[['id',''],['initial_option','1'],['title','Synthetic UI starter kit'],['category','Kits'],['description','Synthetic product created through the complete UI save handler.'],['price','125.50'],['stock','7'],['unit','kits'],['option_label','Starter kit'],['sku','UI-STARTER-KIT'],['published','on']]);
  assert(messages.some(x=>x.includes('Members can now view it in Store')));let result=await rpc(10,'space_shop_catalog',{p_search:'Synthetic UI starter kit'});assert.equal(result.total,1);const saved=result.rows[0];assert.equal(saved.published,true);assert.equal(saved.variants.length,1);assert.equal(saved.variants[0].price_cents,12550);assert.equal(saved.variants[0].on_hand,7);
  const before=await count('space_shop_products');
  await submit('shopProductForm',[['id',saved.id],['initial_option','0'],['title','Synthetic updated classroom kit'],['category','Kits'],['description','New teaching kit description saved from the product editor.'],['published','on']]);
  result=await rpc(10,'space_shop_catalog',{p_search:'Synthetic updated classroom kit'});assert.equal(result.total,1);assert.equal(result.rows[0].id,saved.id);assert.equal(await count('space_shop_products'),before);assert(modal.includes('Product changes saved.'));assert.equal((await rpc(10,'space_shop_product',{p_product:saved.id})).description,'New teaching kit description saved from the product editor.');
  await submit('shopVariantForm',[['id',saved.variants[0].id],['product',saved.id],['sku','UI-STARTER-KIT'],['label','Advanced classroom kit'],['price','145.75'],['stock','12'],['unit','kits'],['low','3'],['active','on'],['note','Recounted stock and updated kit price']]);
  result=await rpc(10,'space_shop_catalog',{p_search:'Synthetic updated classroom kit'});assert.equal(result.rows[0].variants.length,1);assert.equal(result.rows[0].variants[0].id,saved.variants[0].id);assert.equal(result.rows[0].variants[0].price_cents,14575);assert.equal(result.rows[0].variants[0].on_hand,12);assert(modal.includes('Price and stock saved with history.'));assert.equal(await count('space_shop_stock_moves',"variant_id=$1 and kind='recount'",[saved.variants[0].id]),1);
 });
 await check('Processing, Ready and Delivered updates notify only the buyer and administrators',async()=>{
  const pp=await product('Synthetic tracking item'),vv=await option(pp,5),oo=await buy(51,vv);
  await act(1,oo,'processing');assert.equal((await rpc(51,'space_shop_order',{p_order:oo})).status,'confirmed');
  assert.equal(await rpc(51,'space_shop_order_receipt',{p_order:oo}),null);
  assert.equal(await count('notifications',"user_id=$1 and target_id=$2 and title like '%: Processing'",[uuid(51),oo]),1);
  await act(1,oo,'ready');await denied(()=>act(1,oo,'processing'),/backwards/);
  await denied(()=>act(51,oo,'delivered','FORGED'),/administrator/i);
  await denied(()=>act(1,oo,'delivered'),/payment/);
  assert.equal(await count('space_shop_receipts','order_id=$1',[oo]),0);
  await act(1,oo,'delivered','SYNTHETIC-TRACKING-PAID');
  const r=await rpc(51,'space_shop_order_receipt',{p_order:oo});assert(r);assert.equal(r.seller_name,'TURK INNOVATION CLUB');assert.equal(r.total_cents,7500);assert.equal(r.payment_reference,'SYNTHETIC-TRACKING-PAID');assert.equal(r.items[0].unit_price_cents,7500);assert.equal(r.buyer_name,'Synthetic buyer 51');assert(r.receipt_number.startsWith('TIC-R-'));assert.equal(r.finance_entry_id,undefined);assert.equal(r.buyer_id,undefined);
  assert.equal(await count('notifications',"user_id=$1 and target_id=$2 and title like '%: Delivered'",[uuid(51),oo]),1);
  assert.equal(await count('notifications',"user_id=$1 and target_id=$2 and title like 'Purchase receipt ready:%'",[uuid(51),oo]),1);
  assert.equal((await as(52,'select * from notifications where target_id=$1',[oo])).rows.length,0);
  const before=await count('notifications','target_id=$1',[oo]);await act(1,oo,'delivered','DIFFERENT-RETRY-REF');
  assert.equal(await count('space_shop_receipts','order_id=$1',[oo]),1);assert.equal(await count('notifications','target_id=$1',[oo]),before);assert.equal((await rpc(51,'space_shop_order_receipt',{p_order:oo})).payment_reference,'SYNTHETIC-TRACKING-PAID');
 });
 await check('Receipt snapshots are immutable, private and cannot be issued by a member',async()=>{
  const receipts=(await as(51,'select * from space_shop_receipts')).rows;assert.equal(receipts.length,1);const r=receipts[0];
  assert.equal(await rpc(52,'space_shop_order_receipt',{p_order:r.order_id}),null);assert.equal((await as(52,'select * from space_shop_receipts')).rows.length,0);
  assert.equal((await rpc(1,'space_shop_order_receipt',{p_order:r.order_id})).receipt_number,r.receipt_number);
  await denied(()=>rpc(51,'space_shop_send_receipt',{p_order:r.order_id,p_note:'Forged receipt notice'}));
  await denied(()=>rpc(1,'space_shop_record_receipt',{p_order:r.order_id,p_notify:true}),/permission/);
  for(const sql of ["update space_shop_receipts set total_cents=1",'delete from space_shop_receipts',"insert into space_shop_receipts default values"])await denied(()=>as(1,sql),/permission/);
  await assert.rejects(()=>db.query('delete from space_shop_receipts where id=$1',[r.id]),/history|immutable|cannot|append|permanent/i);
  const before=await count('notifications','user_id=$1 and target_id=$2',[uuid(51),r.order_id]);
  const sent=await rpc(1,'space_shop_send_receipt',{p_order:r.order_id,p_note:'Thank you. Keep this purchase receipt.'});assert.equal(sent,r.id);assert.equal(await count('space_shop_receipts','order_id=$1',[r.order_id]),1);assert.equal(await count('notifications','user_id=$1 and target_id=$2',[uuid(51),r.order_id]),before+1);
  assert.equal(await count('space_shop_order_events',"order_id=$1 and status='receipt' and note like '%Thank you.%'",[r.order_id]),1);
  const item=r.items[0],variant=(await db.query('select * from space_shop_variants where sku=$1',[item.sku])).rows[0];await option(variant.product_id,10,9900,variant.id);assert.equal((await rpc(51,'space_shop_order_receipt',{p_order:r.order_id})).items[0].unit_price_cents,7500);
  assert.equal((await db.query("select has_table_privilege('anon','public.space_shop_receipts','select') allowed")).rows[0].allowed,false);
  assert.equal((await db.query("select has_function_privilege('anon','public.space_shop_order_receipt(uuid)','execute') allowed")).rows[0].allowed,false);
 });
 await check('Receipt sharing rejects unpaid orders and migration reruns backfill paid history without alerts',async()=>{
  const pp=await product('Synthetic historic receipt'),vv=await option(pp,5),oo=await buy(53,vv);
  await denied(()=>rpc(1,'space_shop_send_receipt',{p_order:oo,p_note:'Too early to issue'}),/payment|delivery/i);
  await db.query('alter table public.space_shop_orders disable trigger shop_receipt_after_delivery');try{await act(1,oo,'delivered','SYNTHETIC-HISTORIC');}finally{await db.query('alter table public.space_shop_orders enable trigger shop_receipt_after_delivery');}
  assert.equal(await rpc(53,'space_shop_order_receipt',{p_order:oo}),null);const before=await count('notifications');
  const migration=fs.readFileSync(new URL('../supabase/upgrade_shop_order_tracking.sql',import.meta.url),'utf8');await db.query(migration);assert(await rpc(53,'space_shop_order_receipt',{p_order:oo}));assert.equal(await count('notifications'),before);await db.query(migration);assert.equal(await count('space_shop_receipts','order_id=$1',[oo]),1);assert.equal(await count('notifications'),before);
 });
 await check('The order desk totals include every order and are administrator-only',async()=>{
  const summary=await rpc(1,'space_shop_order_summary');assert.equal(summary.all,await count('space_shop_orders'));
  for(const status of ['pending','confirmed','ready','collected','cancelled'])assert.equal(summary[status],await count('space_shop_orders','status=$1',[status]));
  const sums=(await db.query("select coalesce(sum(total_cents) filter(where status in ('pending','confirmed','ready')),0) active,coalesce(sum(total_cents) filter(where status='collected' and payment_status='paid'),0) paid from space_shop_orders")).rows[0];assert.equal(summary.active_cents,Number(sums.active));assert.equal(summary.paid_cents,Number(sums.paid));
  await denied(()=>rpc(10,'space_shop_order_summary'));await denied(()=>rpc(13,'space_shop_order_summary'));
 });
 let incoming,unseen,ownNotice,foreignNotice;
 await check('The original column grants reject the old read-position upsert',async()=>{
  await db.query('delete from direct_messages where sender_id in ($1,$2) and recipient_id in ($1,$2)',[uuid(1900),uuid(1901)]);await db.query('delete from direct_message_reads where user_id=$1 and peer_id=$2',[uuid(1901),uuid(1900)]);
  await denied(()=>as(1901,"insert into direct_message_reads(user_id,peer_id,last_read_at) values(auth.uid(),$1,now()) on conflict(user_id,peer_id) do update set user_id=excluded.user_id,peer_id=excluded.peer_id,last_read_at=excluded.last_read_at",[uuid(1900)]),/permission/i);
 });
 await check('Atomic reading clears delayed alerts and keeps a newer unseen message unread',async()=>{
  incoming=(await as(1900,"insert into direct_messages(sender_id,recipient_id,body,created_at) values(auth.uid(),$1,'Visible message',now()-interval '3 seconds') returning *",[uuid(1901)])).rows[0];
  ownNotice=(await db.query("select * from notifications where user_id=$1 and target_id=$2 and kind='direct_message' and read_at is null order by created_at desc limit 1",[uuid(1901),uuid(1900)])).rows[0];
  unseen=(await as(1900,"insert into direct_messages(sender_id,recipient_id,body,created_at) values(auth.uid(),$1,'Arrived after the visible snapshot',now()-interval '2 seconds') returning *",[uuid(1901)])).rows[0];
  foreignNotice=(await db.query("insert into notifications(user_id,kind,title,target_type,target_id) values($1,'direct_message','Another account alert','direct_message',$2) returning *",[uuid(1902),uuid(1900)])).rows[0];
  const result=await rpc(1901,'club_mark_dm_read',{p_peer:uuid(1900),p_message:incoming.id,p_notices:[ownNotice.id,foreignNotice.id]});
  assert.equal(new Date(result.last_read_at).getTime(),new Date(incoming.created_at).getTime());assert.equal(result.counts.direct_messages[uuid(1900)],1);assert(result.read_notice_ids.includes(ownNotice.id));assert(!result.read_notice_ids.includes(foreignNotice.id));
  assert.equal(await count('notifications','id=$1 and read_at is not null',[ownNotice.id]),1);assert.equal(await count('notifications','id=$1 and read_at is not null',[foreignNotice.id]),0);
 });
 await check('The sender receives a pair-scoped read receipt and cannot inspect unrelated receipts',async()=>{
  const stamp=await rpc(1900,'club_dm_peer_read_at',{p_peer_id:uuid(1901)});assert.equal(new Date(stamp).getTime(),new Date(incoming.created_at).getTime());
  await db.query('delete from direct_messages where sender_id=$1 and recipient_id=$2',[uuid(1902),uuid(1901)]);assert.equal(await rpc(1902,'club_dm_peer_read_at',{p_peer_id:uuid(1901)}),null);
  await denied(()=>rpc(1902,'club_mark_dm_read',{p_peer:uuid(1900),p_message:incoming.id}),/unavailable/i);await denied(()=>rpc(1901,'club_mark_dm_read',{p_peer:uuid(1902),p_message:incoming.id}),/unavailable/i);await denied(()=>rpc(13,'club_mark_dm_read',{p_peer:uuid(1900),p_message:incoming.id}));
 });
 await check('Read retries cannot move the cursor backwards and already-read alerts are returned',async()=>{
  const latest=await rpc(1901,'club_mark_dm_read',{p_peer:uuid(1900),p_message:unseen.id,p_notices:[ownNotice.id]});assert.equal(latest.counts.direct_messages[uuid(1900)],undefined);assert(latest.read_notice_ids.includes(ownNotice.id));
  const retry=await rpc(1901,'club_mark_dm_read',{p_peer:uuid(1900),p_message:incoming.id});assert.equal(new Date(retry.last_read_at).getTime(),new Date(unseen.created_at).getTime());
  const before=await count('space_shop_orders');await db.query(fs.readFileSync(new URL('../supabase/upgrade_order_desk_dm_reads.sql',import.meta.url),'utf8'));assert.equal(await count('space_shop_orders'),before);assert.equal((await db.query("select has_function_privilege('anon','public.club_mark_dm_read(uuid,uuid,uuid[])','execute') allowed")).rows[0].allowed,false);
 });
 await check('A future-dated incoming message cannot create a future read receipt',async()=>{
  const future=(await as(1900,"insert into direct_messages(sender_id,recipient_id,body,created_at) values(auth.uid(),$1,'Synthetic future timestamp',now()+interval '1 hour') returning id",[uuid(1901)])).rows[0];
  await rpc(1901,'club_mark_dm_read',{p_peer:uuid(1900),p_message:future.id});const allowed=(await db.query('select last_read_at<=now() allowed from direct_message_reads where user_id=$1 and peer_id=$2',[uuid(1901),uuid(1900)])).rows[0].allowed;assert.equal(allowed,true);
 });
 await check('Migration cleanup clears old covered alerts and retains later alerts',async()=>{
  await db.query('update direct_message_reads set last_read_at=$1 where user_id=$2 and peer_id=$3',[unseen.created_at,uuid(1901),uuid(1900)]);
  const rows=(await db.query("insert into notifications(user_id,kind,title,target_type,target_id,created_at) values($1,'direct_message','Covered legacy alert','direct_message',$2,$3::timestamptz-interval '1 second'),($1,'direct_message','Later legacy alert','direct_message',$2,$3::timestamptz+interval '1 second') returning id",[uuid(1901),uuid(1900),unseen.created_at])).rows;
  await db.query(fs.readFileSync(new URL('../supabase/upgrade_order_desk_dm_reads.sql',import.meta.url),'utf8'));assert.equal(await count('notifications','id=$1 and read_at is not null',[rows[0].id]),1);assert.equal(await count('notifications','id=$1 and read_at is not null',[rows[1].id]),0);
 });
 if(native)await check('Concurrent read confirmations retain the latest visible message boundary',async()=>{
  await db.query('delete from direct_message_reads where user_id=$1 and peer_id=$2',[uuid(1901),uuid(1900)]);
  await Promise.all([rpc(1901,'club_mark_dm_read',{p_peer:uuid(1900),p_message:unseen.id}),rpc(1901,'club_mark_dm_read',{p_peer:uuid(1900),p_message:incoming.id})]);const stamp=await rpc(1900,'club_dm_peer_read_at',{p_peer_id:uuid(1901)});assert.equal(new Date(stamp).getTime(),new Date(unseen.created_at).getTime());
 });
 if(native)await check('Concurrent delivery retries issue one receipt and one stock deduction',async()=>{
  const pp=await product('Synthetic receipt delivery race'),vv=await option(pp,5),oo=await buy(54,vv);await Promise.all([act(1,oo,'delivered','SYNTHETIC-DELIVERY'),act(1,oo,'delivered','SYNTHETIC-DELIVERY')]);
  assert.equal(await count('space_shop_receipts','order_id=$1',[oo]),1);assert.equal(await count('space_shop_stock_moves',"order_id=$1 and kind='collected'",[oo]),1);const o=await rpc(1,'space_shop_order',{p_order:oo});assert.equal(await count('finance_entries','id=$1',[o.finance_entry_id]),1);assert.equal((await db.query('select on_hand from space_shop_variants where id=$1',[vv])).rows[0].on_hand,4);
 });
 await check('A closed finance period rolls collection and stock movements back together',async()=>{const pp=await product('Synthetic closed-period item'),vv=await option(pp,5),oo=await buy(40,vv);await db.query("insert into finance_monthly_reviews(month,opening_balance,income,expense,closing_balance,actual_balance,difference,approved_count,rejected_count,note,reviewed_by) values(date_trunc('month',current_date)::date,0,0,0,0,0,0,0,0,'Synthetic closed period for rollback check',$1)",[uuid(1)]);await denied(()=>act(1,oo,'collected','SYNTHETIC-CLOSED'),/period is closed/i);const o=await rpc(1,'space_shop_order',{p_order:oo}),r=(await db.query('select * from space_shop_variants where id=$1',[vv])).rows[0];assert.equal(o.status,'pending');assert.equal(o.finance_entry_id,null);assert.equal(r.on_hand,5);assert.equal(r.reserved,1);assert.equal(await count('space_shop_stock_moves',"order_id=$1 and kind='collected'",[oo]),0);});
 const printingMigration=fs.readFileSync(new URL('../supabase/migrations/20261130000000_shop_3d_printing.sql',import.meta.url),'utf8');
 const printArgs={p_token:crypto.randomUUID(),p_title:'Sensor enclosure',p_details:'100×60×30 mm housing with screw holes.',p_quantity:3,p_model_url:'https://drive.google.com/file/d/synthetic/view?x=1&y=2'};
 let printId;
 const printUpdate=(n,status,extra={})=>rpc(n,'space_print_update',{p_id:printId,p_status:status,...extra});
 await check('3D print submissions are private, idempotent and restricted to approved club members',async()=>{
  await db.query(printingMigration);
  await denied(()=>rpc(13,'space_print_request',printArgs));
  await denied(()=>rpc(61,'space_print_request',{...printArgs,p_model_url:'https://drive.google.com@foreign.invalid/path'}),/HTTPS model/);
  printId=await rpc(61,'space_print_request',printArgs);
  assert.equal(await rpc(61,'space_print_request',printArgs),printId);
  await denied(()=>rpc(61,'space_print_request',{...printArgs,p_quantity:4}),/already received/);
  for(const table of ['space_print_requests','space_print_events'])assert.equal((await as(62,'select * from '+table)).rows.length,0);
  assert.equal((await as(61,'select * from space_print_requests')).rows[0].model_url,printArgs.p_model_url);
  assert.equal((await as(1,'select * from space_print_requests')).rows[0].requester_id,uuid(61));
  assert.equal(await count('notifications',"target_type='shop_print' and target_id=$1 and user_id=$2",[printId,uuid(1)]),1);
  await db.query('update public.space_shop_settings set is_open=false');
  try{await denied(()=>rpc(61,'space_print_request',{...printArgs,p_token:crypto.randomUUID()}),/closed/);}finally{await db.query('update public.space_shop_settings set is_open=true');}
 });
 await check('Only the admin sets the price and only the requester accepts it before printing',async()=>{
  await denied(()=>printUpdate(61,'quoted',{p_quote:4250,p_note:'Collect on Saturday'}));
  await denied(()=>printUpdate(1,'quoted',{p_quote:0,p_note:'Collect on Saturday'}),/total quote/);
  await printUpdate(1,'quoted',{p_quote:4250,p_note:'Collect on Saturday'});
  await denied(()=>printUpdate(1,'printing'),/already changed/);
  await denied(()=>printUpdate(62,'accepted'));
  await denied(()=>printUpdate(1,'accepted'),/only the requester/i);
  await printUpdate(61,'accepted');await printUpdate(61,'accepted');
  await printUpdate(1,'printing');await printUpdate(1,'ready',{p_note:'Collect from the club desk.'});await printUpdate(1,'completed');
  const row=(await as(61,'select status,quote_cents from space_print_requests where id=$1',[printId])).rows[0];
  assert.deepEqual(row,{status:'completed',quote_cents:4250});
  assert.equal(await count('space_print_events','request_id=$1',[printId]),6);
  assert.equal(await count('notifications',"target_type='shop_print' and target_id=$1 and user_id=$2",[printId,uuid(61)]),4);
  await denied(()=>as(61,"update space_print_requests set quote_cents=1 where id=$1",[printId]));
 });
 await check('Only admins can post photos, and gallery objects are readable only while published',async()=>{
  const path=uuid(1)+'/'+crypto.randomUUID()+'.jpg',save={p_id:null,p_title:'Printed prototype',p_material:'PLA',p_description:'First iteration',p_image:path,p_published:false};
  const upload="insert into storage.objects(bucket_id,name) values('club-print-gallery',$1)";
  await denied(()=>as(61,upload,[uuid(61)+'/'+crypto.randomUUID()+'.jpg']),/row-level security/);
  await denied(()=>as(1,upload,[uuid(62)+'/'+crypto.randomUUID()+'.jpg']),/row-level security/);
  await denied(()=>rpc(1,'space_print_save_work',save),/upload a gallery photo/i);
  await as(1,upload,[path]);
  await denied(()=>rpc(61,'space_print_save_work',save));
  const id=await rpc(1,'space_print_save_work',save);
  assert.equal(await rpc(1,'space_print_save_work',save),id);
  const visible=async (reader,table,field,value)=>(await as(reader,'select * from '+table+' where '+field+'=$1',[value])).rows.length;
  async function visibility(n){
   assert.equal(await visible(61,'space_print_works','id',id),n);
   assert.equal(await visible(61,'storage.objects','name',path),n);
  }
  await visibility(0);
  await rpc(1,'space_print_save_work',{...save,p_id:id,p_published:true});await visibility(1);
  assert.equal(await visible(13,'space_print_works','id',id),0);
  const deleted=await as(1,'delete from storage.objects where name=$1 returning id',[path]);assert.equal(deleted.rows.length,0);
  await rpc(1,'space_print_save_work',{...save,p_id:id});await visibility(0);
  await db.query(printingMigration);
  assert.equal(await count('space_print_requests'),1);
  assert.equal(await count('space_print_works'),1);
  assert.equal((await db.query("select has_function_privilege('anon','public.space_print_request(uuid,text,text,integer,text)','execute') allowed")).rows[0].allowed,false);
 });
 const fileMigration=fs.readFileSync(new URL('../supabase/migrations/20261130010000_print_model_uploads.sql',import.meta.url),'utf8');
 await check('Print attachments require an approved upload slot and remain private after submission',async()=>{
  await db.query(fileMigration);
  const token=crypto.randomUUID(),args={p_token:token,p_file_name:'Sensor cover.STL',p_size:1024};
  const reserve=(n,overrides={})=>rpc(n,'space_print_prepare_upload',{...args,...overrides});
  const send=(n)=>rpc(n,'space_print_request_with_file',{p_token:token,p_title:'Sensor cover',p_details:'Flat cover with four screw holes.',p_quantity:1});
  await denied(()=>reserve(13));await denied(()=>reserve(61,{p_size:20971521}),/up to 20 MB/);await denied(()=>reserve(61,{p_file_name:'image.svg'}),/up to 20 MB/);
  const slot=await reserve(61);assert.deepEqual(slot,{path:uuid(61)+'/'+token+'.stl',uploaded:false});
  await denied(()=>send(61),/incomplete/);await denied(()=>send(62),/upload your model/);
  assert.equal(await count('space_print_requests','client_token=$1',[token]),0);
  const put="insert into storage.objects(bucket_id,name) values('club-print-models',$1)";
  const see=async n=>(await as(n,"select id from storage.objects where bucket_id='club-print-models' and name=$1",[slot.path])).rows.length;
  await denied(()=>as(62,put,[slot.path]),/row-level security/);
  await denied(()=>as(61,put,[uuid(61)+'/'+crypto.randomUUID()+'.stl']),/row-level security/);
  await as(61,put,[slot.path]);assert.equal(await see(1),0);assert.equal(await see(61),0);
  assert.deepEqual(await reserve(61),{...slot,uploaded:true});
  await denied(()=>reserve(61,{p_file_name:'Another cover.STL'}),/different model/);
  const id=await send(61);assert.equal(await send(61),id);
  assert.equal(await count('notifications',"target_type='shop_print' and target_id=$1",[id]),1);
  assert.deepEqual((await as(1,'select model_file_path,model_file_name,model_url from space_print_requests where id=$1',[id])).rows[0],
   {model_file_path:slot.path,model_file_name:'Sensor cover.STL',model_url:null});
  assert.equal(await see(1),1);assert.equal(await see(61),1);assert.equal(await see(62),0);assert.equal(await see(13),0);
  await denied(()=>as(61,"update space_print_requests set model_file_name='different.stl' where id=$1",[id]));
  await db.query(fileMigration);
  assert.equal(await see(1),1);
  assert.equal(await count('space_print_requests','id=$1 and model_url is not null and model_file_path is null',[printId]),1);
 });
 console.log(`${checks}/${checks} shop and role database checks passed (${native?'PostgreSQL':'PGlite'}).`);
}finally{await dispose?.();}
