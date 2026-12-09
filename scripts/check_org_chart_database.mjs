import fs from 'node:fs';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createServiceShims} from './database_test_helpers.mjs';
import {uuid} from './load_test_fixture.mjs';

const db=new PGlite(),root=new URL('../supabase/migrations/',import.meta.url);
const exec=sql=>db.exec(sql.replaceAll('create extension if not exists pgcrypto;',''));
const migration=name=>exec(fs.readFileSync(new URL(name,root),'utf8'));
const request=(who,sql,args=[],aal=who===1?'aal2':'aal1',recent=true)=>db.transaction(async tx=>{
  await tx.exec('set local role '+(who?'authenticated':'anon'));
  const amr=recent?[{method:'totp',timestamp:Math.floor(Date.now()/1000)}]:[];
  await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[who?uuid(who):'',JSON.stringify({aal,amr})]);
  return (await tx.query(sql,args)).rows[0]?.value;
});
const link=(who,member,lead=null,removal=false,aal,verified)=>request(who,'select space_save_org_chart_link($1,$2,$3) value',[uuid(member),lead?uuid(lead):null,removal],aal,verified);
const branch=(who,focus=null,peer=0,report=0)=>request(who,'select space_org_chart_branch($1,$2,$3) value',[focus?uuid(focus):null,peer,report]);
const search=(who,query,manage=false,offset=0)=>request(who,'select space_org_chart_search($1,$2,$3) value',[query,offset,manage]);
try{
  await createServiceShims({query:exec});
  await exec(`create schema realtime;
    create table realtime.messages(id uuid default gen_random_uuid(),topic text,extension text,payload jsonb);
    alter table realtime.messages enable row level security;
    grant usage on schema realtime to anon,authenticated;
    grant select,insert on realtime.messages to anon,authenticated;
    create function realtime.topic() returns text language sql stable as $$select current_setting('realtime.topic',true)$$;`);
  await migration('20261027000000_legacy_baseline.sql');
  await exec(`set session_replication_role=replica;
    insert into auth.users(id,email,email_confirmed_at)
      select md5('space-load:'||n)::uuid,'chart-'||n||'@example.invalid',now() from generate_series(1,26)n;
    insert into profiles(id,full_name,handle,role,application_type,membership_status,profile_visibility,bio)
      select md5('space-load:'||n)::uuid,'Chart member '||lpad(n::text,2,'0'),'org_'||n,
        case when n=1 then 'admin' when n=7 then 'investor' else 'member' end,'member',
        case when n=8 then 'pending' else 'approved' end,case when n=9 then 'private' else 'club' end,
        'Bio not included in chart responses' from generate_series(1,26)n;
    set session_replication_role=origin;`);
  await migration('20261027010000_security_hardening.sql');
  const file='20261209000000_member_org_chart.sql';
  await migration(file);
  assert.deepEqual((await branch(2)).peers,[]);
  for(const who of [0,7,8])await assert.rejects(()=>branch(who),/permission denied|Approved club access/);
  for(const who of [1,2])await assert.rejects(()=>request(who,'select * from space_org_chart'),/permission denied/);
  await assert.rejects(()=>search(2,'Chart',true),/search access required/);
  await assert.rejects(()=>link(2,3,4),/Administrator access required/);
  await assert.rejects(()=>link(1,3,4,false,'aal1'),/Administrator access required/);
  await assert.rejects(()=>link(1,3,4,false,'aal2',false),/authenticator again/);
  console.log('PASS Approved members can read the chart; only recently verified administrators can change it');
  await assert.rejects(()=>link(1,9,4),/club-visible/);
  await assert.rejects(()=>link(1,4,7),/club-visible/);
  await link(1,3,4);await link(1,4,6);await link(1,5,4);
  assert.equal((await branch(2,4)).report_total,2);
  const subject=await branch(2,3);
  assert.equal(subject.lead.id,uuid(4));
  assert.deepEqual(subject.peers.map(p=>p.id),[uuid(5)]);
  assert(!JSON.stringify(subject).includes('Bio not included'));
  assert(!JSON.stringify(subject).includes('@example.invalid'));
  await assert.rejects(()=>link(1,6,3),/create a loop/);
  await assert.rejects(()=>link(1,4,4),/different lead/);
  await assert.rejects(()=>link(1,4,null,true),/direct reports/);
  await link(1,5,null,true);
  assert.equal((await branch(2,4)).report_total,1);
  console.log('PASS Branches show real leads, peers and reports; loops and orphaning edits are rejected');
  for(let who=10;who<=26;who++)await link(1,who,4);
  const first=await branch(2,4),second=await branch(2,4,0,16);
  assert.equal(first.report_total,18);assert.equal(first.reports.length,16);assert.equal(second.reports.length,2);
  assert.equal(new Set([...first.reports,...second.reports].map(x=>x.id)).size,18);
  assert.equal((await search(2,'Chart member',false,16)).rows.length,4);
  assert.equal((await search(2,'Chart member 02')).total,0);
  assert.equal((await search(1,'Chart member 02',true)).total,1);
  await exec("update profiles set profile_visibility='private' where handle='org_4'");
  const hidden=await branch(2,3);
  assert.equal(hidden.lead,null);assert.equal(hidden.focus.lead_id,null);
  assert(!JSON.stringify(await branch(2)).includes(uuid(4)));
  assert.equal((await search(1,'Chart member 04',true)).total,0);
  assert.equal((await branch(1,4)).focus,null);
  await migration(file);
  assert.equal((await branch(2,3)).focus.id,uuid(3));
  console.log('PASS Pagination, inclusion rules and private reporting lines hold after settings change and migration rerun');
}finally{await db.close();}
