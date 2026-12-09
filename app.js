import { createClient } from './vendor/supabase.js';
import {pages,workspacePageInfo,canOpenWorkspacePage} from './workspace-navigation.js';
import {createAdminSecurity} from './admin-security.js';
import {createDataCenter} from './assets/space-data-center.js';
import {createAuthPersistence} from './auth-session.js';
import {createChapterWorkspace} from './space-chapters.js';
import {createChapterOperations} from './chapter-operations.js';
import {createSpaceOrgChart} from './assets/space-org-chart.js';
import {googleDriveMaterial} from './assets/learning-drive.js?v=space-drive-folder-20261122';
import {renderSpaceHome,selectSpaceHomeTab,spaceHomeKeyboardTarget} from './assets/space-home.js';

const cfg = window.INNOVATEX_CONFIG || {};
const configured = /^https:\/\/.+\.supabase\.co\/?$/.test(cfg.supabaseUrl || '') && !!cfg.supabaseAnonKey;
// Capture auth fragments before the workspace router can replace them.
const startupAuthHash=location.hash||'';
const startupRecovery=/[&#]type=recovery(?:&|$)/.test(startupAuthHash);
const startupAuthCallback=startupRecovery||/[&#](?:access_token|error|error_description)=/.test(startupAuthHash)||/[?&]code=/.test(location.search||'');
let recoveryRedirecting=startupRecovery;
const DRAFT_MAX_AGE_MS=8*60*60*1000;
let accountNavigationPending=false;
const {authTabStorage,authBrowserStorage,authBaseStorageKey,separateAccountMarker,separateAccountTab,separateSessionKey,authStorageKey,authPersistentStorage,SIGNED_OUT_KEY,clearSavedAuthTokens,migrateSavedAuth,clearTabEntries}=createAuthPersistence({cfg,configured,startupAuthCallback,startupRecovery,navigationPending:()=>accountNavigationPending});
const db = configured && !startupRecovery ? createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, storageKey:authStorageKey, storage:authPersistentStorage, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
let commerce=null,certification=null,mobileWorkspace=null,guidance=null,memberWall=null,bento=null,cardSwap=null,memberId=null,sharedGlow=null,avatarStudio=null,spaceMap=null,metrics=null,analytics=null;
let adminSecurity=null,chapters=null,chapterOps=null,dataCenter=null,orgChart=null;
let sessionEnding=false,sessionSignOutPromise=null;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleanUrl = (s) => { try { const u = new URL(s); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
const date = (s) => s ? new Date(s).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}) : 'TBD';
const dateTime = (s) => s ? new Date(s).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}) : 'TBD';
const initials = (s) => String(s || 'S').split(/\s+/).slice(0,2).map(x => x[0]).join('').toUpperCase();
let session = null, me = null, cache = {}, page = 'home', activeProject = null, activeChannelId = null, activeThreadId = null, activeReportTarget = null, pollTimer = null, presenceTimer = null, chatTimer = null, chatRealtime = null, authReady = false, communityReady = false, enhancedReady = false, feedReady = false, dmReady = false, mediaReady = false, avatarReady = false, roleReady = false, learningReady = false, courseReady = false, coursePlanningReady = false, courseLifecycleReady = false, courseSeenReady = false, teacherProfileReady = false, teacherProfile = null, privacyReady = false, inventoryReady = false, inventoryCatalogReady = false, financeReady = false, financeApprovalsReady = false, activePeerId = null, lastRenderedPage = '';
let adminAlertTimer = null, adminAlertDismissTimer = null, adminAudioContext = null, adminDeferredAlert = null;
let deferredInstallPrompt = null;
let memberNoticeRealtime = null, memberAlertTimer = null, memberAlertNotificationId = null, memberDeferredNotification = null, memberNotificationPrimed = false;
let inboxUnreadCount = null, inboxCountRequest = 0, pushBusy = false;
let adminPendingCount = 0, adminAlertsInitialized = false, adminSoundEnabled = false;
let adminSeenApplicationIds = new Set();
let adminAlertPolling = false;
let authGeneration = 0, authStateRequest = 0, authFormEpoch = 0;
let loginWelcomePendingOwner = null, loginWelcomeOwner = null, loginWelcomeTimer = null, loginWelcomeRequest = 0;
let inventoryFilter = 'all', inventorySearchTerm = '', financeFilter = 'all', inventoryLogPage = 0, financePage = 0, financeReviewPage = 0;
let memberDirectoryPage = 0, projectListPage = 0;
const memberPageSize=24;
let memberDirectoryOwner=null,memberSearchTimer=null,memberLinkedProfile=null;
let memberDirectory={search:'',role:'all',presence:'all',skill:'',group:'all',sort:'online',view:'grid',compact:false};
let memberSavedIds=new Set();
let memberRemote={enabled:false,ready:false,loading:false,error:'',rows:[],total:0,stats:{},skills:[]},memberDirectoryRequest=0;
let applicationsPage = 0, approvedAccountsPage = 0, applicationsOwner = null, applicationsLoading = false, applicationsError = '';
let applicationRows = [], approvedAccountRows = [], applicationTotal = 0, approvedAccountTotal = 0, applicationsRequest = 0;
let applicationVerification = new Map(), applicationVerificationError = '';
let applicationAnswersReady = false;
let feedPage = 0, feedTotal = 0, feedLoading = false, feedError = '', feedOwner = null, feedRequest = 0;
let channelPage = 0, channelTotal = 0, channelHistoryId = null, channelHistoryRows = [], channelHistoryReactions = [], channelHistoryLoading = false, channelHistoryError = '', channelRequest = 0;
let dmPage = 0, dmTotal = 0, dmThreadPeer = null, dmThreadRows = [], dmThreadLoading = false, dmThreadError = '', dmRequest = 0;
let dmFilterTerm = '';
let dmListScrollTop = 0;
let dmListView='chats',dmUpgradeChecked=false,dmRepliesReady=false,dmReactionsReady=false,dmInboxReady=false,dmReceiptsReady=false,dmReceiptsChecked=false;
let dmInboxOffset=0,dmInboxMore=false,dmInboxLoading=false,dmHasMore=false,dmEarlierLoading=false,dmEmojiOpen=false,dmReactionTarget=null;
let dmSearchOpen=false,dmSearchTerm='',dmSearchRows=[],dmSearchBusy=false,dmSearchError='',dmSearchRequest=0;
const dmReplyRows=new Map(),dmPeerReceipts=new Map();
let dmReactionRows=[];
const dmReactionInFlight=new Set();
const dmEmojis=['👍','❤️','😂','🎉','👀','🙌','✅','💡','🔧','🤖','🚀','😊'];
const dmDrafts = new Map(), dmLatestMessages = new Map(), dmThreadCoveredNotices = new Map(), dmReadInFlight = new Set(), dmSendingPeers = new Set();
let unreadCounts = {channels:{},direct_messages:{},direct_peers:[],direct_total:0}, unreadCountsReady = false;
let unreadCountRequest=0,dmAtomicReads=null,dmReadError='';
let calendarMonth = new Date(new Date().getFullYear(),new Date().getMonth(),1), calendarSelected = new Date();
let calendarView='month',calendarSearch='',calendarAgendaPage=0,calendarPreferences={weekStart:1,compact:false,kinds:['event','course','course_due','task','meeting'],mine:false,track:'all',response:'all',online:false,hidePast:false};
let workspaceLoading=false,workspaceHydrating=false,workspaceLoadError='';
let officerReady=false,officerAccessChecked=false,ownOfficerRoles=[],officerSearch='',officerMemberPage=0,officeFilter='all',officeWorkPage=0,financeAdminReady=false;
let financeMonth=new Date(Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth()-1,1)).toISOString().slice(0,7),financeReport=null,financeReportRows=[],financeReportPage=0,financeReportError='';
const officerPositions=[['president','President','Set priorities and follow up on club delivery.','project_plan'],['vice_president','Vice president','Coordinate leads and track agreed actions.','project_plan'],['secretary','Secretary','Keep meeting minutes, decisions and action records.','minutes'],['treasurer','Treasurer','Read approved reports and prepare budget notes.','budget_note'],['project_lead','Project lead','Track build milestones, owners and project updates.','project_plan'],['events_coordinator','Events coordinator','Prepare event plans, dates and logistics.','event_plan'],['communications_officer','Communications officer','Prepare announcements, campaigns and outreach.','communication']];
const officerTitle=position=>officerPositions.find(p=>p[0]===position)?.[1]||'Officer';
const officerAccess=()=>clubAccess()&&(admin()||ownOfficerRoles.length>0);
const financeReportAccess=()=>clubAccess()&&(admin()||ownOfficerRoles.includes('treasurer'));
const workspacePageLoads=new Map(),workspacePageRequests=new Map(),workspacePageVersions=new Map();
let workspaceCapabilityTask=null,profilesComplete=false;
let courseTrack = 'all', courseView = 'mine', activeCourseId = null, courseDetailView = 'overview';
let learningChoicesReady=false,learningHubReady=false,ownLearningTracks=[],teachingStudentSearch='',teachingStudentTrack='all',teachingStudentPage=0;
const courseTracks = [
  {name:'Controls and Automation',example:'Build a sensor-driven controller, PLC sequence or motor control system.'},
  {name:'Software and Programming',example:'Code a working app, dashboard, embedded interface or automation tool.'},
  {name:'Electronics and Robotics',example:'Assemble and test a circuit, mobile robot or connected device.'},
  {name:'AI & Machine Learning',example:'Train and evaluate a model using real data and a usable prototype.'}
];
const proposedWorkshops = [
  {track:'Controls and Automation',title:'Build a feedback controller for a small fan',detail:'Compare sensor readings and a setpoint, test a safe low-voltage output, and record what changed when feedback was enabled.'},
  {track:'Software and Programming',title:'Turn sensor readings into a useful dashboard',detail:'Build a responsive display with time-stamped readings, history, connection state, and a tested threshold alert.'},
  {track:'Electronics and Robotics',title:'Calibrate and test a small line-following robot',detail:'Map and calibrate sensors, tune steering, then log three repeatable trials and a recovery from a lost line.'},
  {track:'AI & Machine Learning',title:'Classify simple device states from sensor data',detail:'Build a baseline and a small classifier, compare held-out results, and explain uncertainty in the prototype.'}
];
const courseTrackFor = c => ({Automation:'Controls and Automation',Electronics:'Electronics and Robotics','Embedded systems':'Electronics and Robotics',Robotics:'Electronics and Robotics',CAD:'Software and Programming',Software:'Software and Programming'}[c.category]||c.category);
const mediaUrls = new Map();
const mediaUrl = path => path && mediaUrls.get(path)?.url || '';
async function hydrateMedia(extraPaths=[]) {
  if(!mediaReady)return false;
  const owner=session?.user.id,generation=authGeneration;
  const paths=[...(cache.profiles||[]).slice(0,150).map(p=>p.avatar_path),...extraPaths,...[...(cache.activity_posts||[]).slice(0,80),...(cache.channel_messages||[]).slice(0,180),...(cache.direct_messages||[]).slice(0,160),...channelHistoryRows,...dmThreadRows].map(x=>x.image_path)].filter(Boolean);
  const missing=[...new Set(paths)].filter(p=>!mediaUrls.has(p)||mediaUrls.get(p).expires<Date.now()+60000);
  if(!missing.length)return false;
  const {data,error}=await db.storage.from('club-media').createSignedUrls(missing,900);
  if(session?.user.id!==owner||generation!==authGeneration)return false;
  if(error){console.error(error);return false;}
  for(const [i,item] of (data||[]).entries())if(item.signedUrl)mediaUrls.set(item.path||missing[i],{url:item.signedUrl,expires:Date.now()+900000});
  return true;
}
async function monitoredUpload(bucket,path,file,options){
 const owner=session?.user.id;
 try{const result=await db.storage.from(bucket).upload(path,file,options);if(result.error)void guidance?.report('upload',result.error,owner);return result;}
 catch(error){void guidance?.report('upload',error,owner);throw error;}
}
async function uploadClubImage(file){
  if(!mediaReady)throw Error('Run the Supabase media migration before sharing images.');
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[file?.type];
  if(!ext||file.size<1||file.size>5242880)throw Error('Choose a JPG, PNG, WebP or GIF image up to 5 MB.');
  const path=`${session.user.id}/${crypto.randomUUID()}.${ext}`;
  const {error}=await monitoredUpload('club-media',path,file,{upsert:false,contentType:file.type});
  if(error)throw error;return path;
}
async function removeAvatar(){
  if(!session||!avatarReady)return;
  const old=me?.avatar_path;if(!old)return;
  try{
    const {error}=await db.from('profiles').update({avatar_path:null}).eq('id',session.user.id);if(error)throw error;
    me.avatar_path=null;mediaUrls.delete(old);close();await refresh();
    const removed=await db.storage.from('club-media').remove([old]);if(removed.error)console.error(removed.error);
    show('Profile photo removed.');
  }catch(error){fail(error);}
}
let pendingEmail = sessionStorage.getItem('innovatex.pendingEmail') || '';
let pendingType = sessionStorage.getItem('innovatex.pendingType') || 'member';
let pendingAuthMode = sessionStorage.getItem('innovatex.pendingAuthMode') === 'signup' ? 'signup' : 'signin';
let pendingProtectedPage = '';
let founderPortraitReady = false;
let toastTimer;
let sidebarContext='',sidebarPage='';
let spaceHomeSection='overview',spaceHomeOwner=null;
function workspaceCapabilities(){
  return {signedIn:!!session,approved:approved(),admin:admin(),teacher:teacher(),founder:founder(),
    officer:officerAccess(),financeReport:financeReportAccess(),investor:investor(),club:clubAccess()};
}
function pageGuide(current=page){
  if(!clubAccess())return '';
  const guides={
    courses:['Choose your tracks, join workshops and open each course for lessons, assignments and feedback.',['projects','Find a practical project']],
    classroom:['Everything for your selected course: materials, work, feedback and completion.',['courses','Back to My learning']],
    projects:['Discover a project and open its task board to build with the team.',['courses','Find a related workshop']],
    'project-board':['Plan tasks, milestones and evidence for your selected project.',['projects','Back to all projects']],
    feed:['Share progress, photos and build updates with the club.',['discussions','Ask a lasting technical question']],
    messages:['Private conversations with one member.',['channels','Use Team chat for group conversations']],
    channels:['Group conversations, threads and files.',['messages','Send a private message']],
    notifications:['Your personal mentions, replies and reminders.',['announcements','Read club announcements']],
    announcements:['Updates published by club administrators.',['notifications','Open your personal notifications']],
    discussions:['Questions and decisions members can return to.',['channels','Use Team chat for quick conversations']],
    library:['Files shared with the club. Teacher slides stay with their workshop.',['courses','Open workshop materials in My learning']],
    calendar:['All your dates in one view: events, workshops and deadlines.',['events','Browse club events']],
    events:['Club meetups and scheduled sessions.',['calendar','See all dates in Calendar']],
    teaching:['Manage the workshops you teach here.',['courses','Use My learning for workshops you have joined']]
  };
  const guide=guides[current];
  if(!guide||current==='teaching'&&!teacher())return '';
  return `<div class="workspace-guide"><p>${esc(guide[0])}</p><a href="#${guide[1][0]}">${esc(guide[1][1])} →</a></div>`;
}
function updateWorkspaceNavigation(){
  const nav=$('#nav');if(!nav)return;
  const links=[...nav.querySelectorAll('a[data-page]')];
  const capabilities=workspaceCapabilities();
  const allowed=target=>canOpenWorkspacePage(target,capabilities);
  for(const link of links){
    const active=link.dataset.page===page;
    link.hidden=!allowed(link.dataset.page);link.classList.toggle('active',active);
    if(active&&!link.hidden)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
  const compact=!!window.matchMedia?.('(max-width: 760px)').matches;
  const context=`${compact?'phone':'desktop'}:${session?.user.id||'guest'}:${me?.membership_status||''}:${me?.role||''}:${me?.founder_teaching_enabled===true}:${ownOfficerRoles.join(',')}`;
  const changed=context!==sidebarContext;
  for(const section of nav.querySelectorAll('details[data-nav-group]')){
    const children=[...section.querySelectorAll('a[data-page]')];
    section.hidden=!children.some(link=>!link.hidden);
    if(section.hidden){section.open=false;continue;}
    if(changed){
      section.open=!compact&&(section.dataset.navGroup==='learning'&&clubAccess()
        ||section.dataset.navGroup==='administration'&&admin()
        ||section.dataset.navGroup==='leadership'&&(founderOnly()||investor())
        ||section.dataset.navGroup==='about'&&!clubAccess()&&!investor());
    }
    if((changed||page!==sidebarPage)&&children.some(link=>!link.hidden&&link.dataset.page===page))section.open=true;
  }
  sidebarContext=context;sidebarPage=page;
  const label=$('#workspaceLabel');if(label)label.textContent=!session?'Explore SPACE':!approved()?'Your application':admin()?'Admin workspace':founderOnly()?'Founder workspace':teacher()?'Teaching workspace':investor()?'Investor workspace':'Member workspace';
}
const approved = () => !adminSecurity?.blocked && !!me && (!('membership_status' in me) || me.membership_status==='approved');
const investor = () => approved() && me?.role==='investor';
const clubAccess = () => approved() && !investor();
const teacher = () => clubAccess() && (['teacher','admin'].includes(me?.role)||me?.role==='founder'&&me?.founder_teaching_enabled===true);
const admin = () => approved() && me?.role === 'admin';
const founder = () => approved() && ['founder','admin'].includes(me?.role);
const founderOnly = () => approved() && me?.role === 'founder';
const accessSignature = p => `${p?.membership_status}:${p?.role}:${p?.founder_teaching_enabled===true}`;
const show = (message) => { $('#toast').textContent=message; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4200); };
function updateAdminAlertControls(){
  const visible=admin();
  const bell=$('#adminBell'),sound=$('#adminSoundButton'),count=$('#adminBellCount');
  bell.hidden=!visible;sound.hidden=!visible;
  count.textContent=adminPendingCount>99?'99+':adminPendingCount;
  count.hidden=!visible||!adminPendingCount;
  bell.setAttribute('aria-label',`${adminPendingCount} account${adminPendingCount===1?'':'s'} awaiting approval. Review applications`);
  sound.setAttribute('aria-pressed',String(adminSoundEnabled));
  sound.setAttribute('aria-label',adminSoundEnabled?'Disable application alert sounds':'Enable application alert sounds');
  sound.title=adminSoundEnabled?'Application alert sounds on':'Application alert sounds off';
  sound.classList.toggle('active',adminSoundEnabled);
}
function dismissAdminAlert(){clearTimeout(adminAlertDismissTimer);adminDeferredAlert=null;$('#adminAlert').hidden=true;}
function dismissMemberAlert(){clearTimeout(memberAlertTimer);memberAlertNotificationId=null;$('#memberAlert').hidden=true;}
function updateInboxIndicators(){
  mobileWorkspace?.updateCounts();
  const count=approved()?(inboxUnreadCount??(cache.notifications||[]).filter(n=>!n.read_at).length):0;
  const bell=$('#memberBell'),bubble=$('#memberBellCount');
  bell.hidden=!approved()||!enhancedReady;
  bell.setAttribute('aria-label',`${count} unread club ${count===1?'update':'updates'}. Open Notifications`);
  bubble.textContent=count>99?'99+':String(count);
  bubble.hidden=!count;
  bell.classList.toggle('has-unread',count>0);
  $('#notificationBadge').textContent=count;
  if(!separateAccountTab)void window.InnovateXPush?.updateBadge(count);
}
async function refreshInboxUnreadCount(){
  if(networkOffline())return;
  const owner=session?.user.id,request=++inboxCountRequest;
  if(!owner||!approved()||!enhancedReady){inboxUnreadCount=null;updateInboxIndicators();return;}
  const {count,error}=await db.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',owner).is('read_at',null);
  if(request!==inboxCountRequest||session?.user.id!==owner)return;
  if(error)console.error('Inbox unread count',error);
  else inboxUnreadCount=count||0;
  updateInboxIndicators();
}
// Normalize the legacy system approval title without rewriting member content.
function notificationTitle(notification){
  if(notification?.kind==='shop_order')return String(notification.title||'').replace(/: Confirmed$/,': Processing').replace(/: Collected$/,': Delivered');
  return notification?.kind==='membership'&&notification.title==='Your InnovateX application was approved'
    ?'Your SPACE application was approved':notification?.title||'';
}
function showMemberAlert(notification){
  if(!approved()||!advancedAlertAllowed(notification))return;
  if(document.hidden){memberDeferredNotification=notification;return;}
  if(memberAlertNotificationId===notification.id&&!$('#memberAlert').hidden)return;
  memberDeferredNotification=null;
  memberAlertNotificationId=notification.id;
  $('#memberAlertTitle').textContent=notification.kind==='direct_message'?'New direct message':notification.kind==='shop_product'?'New in SPACE shop':notification.kind==='learning_material'?'New learning material':'New club update';
  $('#memberAlertMessage').textContent=String(notificationTitle(notification)||'Open Notifications for the latest update.').slice(0,180);
  $('#memberAlert').hidden=false;
  void spacePlayNotificationSound();
  clearTimeout(memberAlertTimer);
  memberAlertTimer=setTimeout(dismissMemberAlert,11000);
}
function receiveMemberNotification(notification){
  if(!approved()||!session||notification?.user_id!==session.user.id)return;
  const known=(cache.notifications||[]).some(n=>n.id===notification.id);
  const byId=new Map((cache.notifications||[]).map(n=>[n.id,n]));
  byId.set(notification.id,notification);
  cache.notifications=[...byId.values()].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,1000);
  if(!known&&inboxUnreadCount!==null&&!notification.read_at)inboxUnreadCount++;
  updateInboxIndicators();void refreshInboxUnreadCount();
  if(!known&&['role','role_assignment'].includes(notification.kind))void refreshVisiblePage({force:true}).then(()=>{if(page==='home'||page==='office')render();});
  if(page==='notifications')render();
  if(!known&&notification.kind==='shop_product'&&page==='shop')void refreshVisiblePage({force:true});
  if(!known&&notification.kind==='learning_material'&&['courses','classroom'].includes(page))void refreshVisiblePage({force:true});
  if(!known&&notification.target_type==='shop_order'&&['orders','shop-admin','order-desk'].includes(page))void refreshVisiblePage({force:true});
  if(!known&&notification.target_type==='shop_print'&&commerce?.printingActive())void refreshVisiblePage({force:true});
  if(!known&&notification.kind==='direct_message'&&notification.target_type==='direct_message')void refreshDmAfterNotification(notification.target_id);
  if(!known&&!(page==='messages'&&activePeerId===notification.target_id&&!document.hidden&&notification.kind==='direct_message'))showMemberAlert(notification);
}
function showAdminAlert(title,message){
  if(!admin())return;
  if(document.hidden){clearTimeout(adminAlertDismissTimer);$('#adminAlert').hidden=true;adminDeferredAlert={title,message};return;}
  adminDeferredAlert=null;
  $('#adminAlertTitle').textContent=title;$('#adminAlertMessage').textContent=message;
  $('#adminAlert').hidden=false;
  clearTimeout(adminAlertDismissTimer);
  adminAlertDismissTimer=setTimeout(dismissAdminAlert,12000);
}
async function playAdminAlertSound(){
  if(!adminSoundEnabled||!admin())return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{
    adminAudioContext ||= new Audio();
    if(adminAudioContext.state==='suspended')await adminAudioContext.resume();
    const start=adminAudioContext.currentTime;
    for(const [i,pitch] of [660,880].entries()){
      const oscillator=adminAudioContext.createOscillator(),gain=adminAudioContext.createGain(),at=start+i*.16;
      oscillator.type='sine';oscillator.frequency.value=pitch;
      gain.gain.setValueAtTime(.0001,at);
      gain.gain.exponentialRampToValueAtTime(.09,at+.015);
      gain.gain.exponentialRampToValueAtTime(.0001,at+.15);
      oscillator.connect(gain);gain.connect(adminAudioContext.destination);
      oscillator.start(at);oscillator.stop(at+.16);
    }
  }catch(error){console.error('Application alert sound unavailable',error);}
}
function receiveAdminApplications(rows){
  if(!admin())return 0;
  const applications=rows.filter(n=>n?.kind==='application'&&n.target_type==='application'&&n.user_id===session.user.id);
  const unseen=applications.filter(n=>!adminSeenApplicationIds.has(n.id));
  for(const n of applications)adminSeenApplicationIds.add(n.id);
  if(!adminAlertsInitialized){
    adminAlertsInitialized=true;
    if(adminPendingCount)showAdminAlert(`${adminPendingCount} account${adminPendingCount===1?'':'s'} awaiting review`,'Open Applications to review their submitted details.');
  }else if(unseen.length){
    showAdminAlert(unseen.length===1?'New account awaiting review':`${unseen.length} new accounts awaiting review`,'A new signup has arrived. Open Applications to review its details.');
    void playAdminAlertSound();
  }
  return unseen.length;
}
function mergeAdminNotifications(rows){
  const byId=new Map((cache.notifications||[]).map(n=>[n.id,n]));
  let changed=false;
  for(const n of rows){if(!byId.has(n.id)||byId.get(n.id)?.read_at!==n.read_at)changed=true;byId.set(n.id,n);}
  cache.notifications=[...byId.values()].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,1000);
  if(changed){updateInboxIndicators();void refreshInboxUnreadCount();if(page==='notifications')render();}
}
async function refreshAdminAlerts(){
  if(networkOffline())return;
  if(!admin()||!session||adminAlertPolling)return;
  adminAlertPolling=true;
  const userId=session.user.id;
  try{
    const [pending,notices]=await Promise.all([
      db.from('profiles').select('id',{count:'exact',head:true}).eq('membership_status','pending'),
      db.from('notifications').select('*').eq('user_id',userId).eq('kind','application').order('created_at',{ascending:false}).limit(50)
    ]);
    if(!admin()||session?.user.id!==userId)return;
    const oldCount=adminPendingCount;
    if(pending.error)console.error('Application count',pending.error);
    else adminPendingCount=pending.count||0;
    let newCount=0;
    if(notices.error)console.error('Application notifications',notices.error);
    else {newCount=receiveAdminApplications(notices.data||[]);mergeAdminNotifications(notices.data||[]);}
    updateAdminAlertControls();
    if((page==='admin'||page==='applications')&&(oldCount!==adminPendingCount||newCount))void refresh();
  }catch(error){console.error('Application alerts',error);}
  finally{adminAlertPolling=false;}
}
const button = (label,action,extra='') => `<button class="button ${extra}" data-action="${action}">${label}</button>`;
const empty = (title,body) => `<div class="empty"><strong>${esc(title)}</strong>${esc(body)}</div>`;
const head = (label,title,subtitle,action='') => `<div class="page-head"><div><span class="eyebrow">${esc(workspacePageInfo[page]?.section||label)}</span><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>${action}</div>${pageGuide()}${page==='home'?'':metrics?.view()||''}${analytics?.view()||''}`;
const avatar = (name,large=false,photoPath='') => {const url=mediaUrl(photoPath);return `<span class="avatar ${large?'large':''}">${url?`<img src="${esc(url)}" alt="" loading="lazy">`:esc(initials(name))}</span>`;};
const memberAvatar = (id,large=false) => {const p=(cache.profiles||[]).find(x=>x.id===id),fallback=avatar(p?.full_name||'Member',large,p?.avatar_path);return avatarStudio?.member(id,large,fallback)||fallback;};
const roleBadge = p => {const labels={member:'Member',teacher:'Teacher',founder:'Founder',investor:'Investor',admin:'Administrator'};const role=Object.hasOwn(labels,p?.role)?p.role:'member';return `<span class="member-badge badge-${role}" title="Approved ${esc(labels[role])} account">${labels[role]}</span>${role==='founder'&&p?.founder_teaching_enabled===true?'<span class="member-badge badge-teacher" title="Can lead practical workshops">Teaching lead</span>':''}`;};
const iconPaths={chapters:'<path d="m3 9 9-5 9 5M5 10h14M6 11v7M10 11v7M14 11v7M18 11v7M4 20h16"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',founders:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',privacy:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',application:'<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>',members:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M19 14a5 5 0 0 1 2 4v2"/>',messages:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3 8.5 8.5 0 0 1 21 11.5z"/>',notifications:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',feed:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',channels:'<path d="M4 5h16v11H8l-4 4zM8 9h8M8 12h5"/>',library:'<path d="M4 4h12l4 4v12H4zM16 4v4h4M8 13h8M8 17h6"/>',news:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h4M13 12h4M7 16h10"/>',projects:'<path d="M3 7h7l2 2h9v11H3zM3 7V4h8l2 3"/>',discussions:'<path d="M4 4h16v12H8l-4 4zM8 9h8M8 12h5"/>',courses:'<path d="M3 6 12 3l9 3-9 3-9-3zM5 10v7c4 3 10 3 14 0v-7M21 7v8"/>',events:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 17h3"/>',announcements:'<path d="M3 10h4l12-5v14L7 14H3zM7 14l2 7h4l-2-6M21 9v6"/>','founder-room':'<path d="m12 2 2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z"/>',applications:'<path d="M5 3h14v18H5zM8 8h8M8 13l2 2 5-5"/>',moderation:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM12 7v6M12 17h.01"/>'};
iconPaths.investors='<path d="M3 20h18M5 16l5-5 4 3 5-7M16 7h3v3"/>';
iconPaths['space-map']='<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/>';
iconPaths['avatar-studio']='<circle cx="12" cy="7" r="4"/><path d="m8 13-5 4 3 4 3-3v4h6v-4l3 3 3-4-5-4z"/>';
iconPaths.about='<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>';
iconPaths['investor-portal']='<path d="M3 20h18M5 16l5-5 4 3 5-7M16 7h3v3"/>';
iconPaths.admin='<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>';
iconPaths.teaching='<path d="M3 5h18v13H3zM7 22h10M12 18v4M7 10h10M7 13h6"/>';
iconPaths.finance='<path d="M3 6h18v14H3zM3 10h18M7 15h4M16 15h2"/>';
iconPaths['finance-review']='<path d="M4 3h16v18H4zM8 8h8M8 12h8M8 16l2 2 5-5"/>';
iconPaths['chapter-admin']=iconPaths.chapters;iconPaths['chapter-offices']=iconPaths.office||iconPaths.chapters;
const iconSvg = name => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]||iconPaths.home}</svg>`;
iconPaths.calendar=iconPaths.events;
const modal = (html) => { if($('#modal').open) $('#modal').close(); $('#modalContent').innerHTML=html; $('#modal').showModal(); };
const close = () => $('#modal').close();
const imageView = {scale:1,x:0,y:0,pointers:new Map(),gesture:null,lastTap:null,focus:null,request:0};
const imageStage = () => $('#imageViewerStage');
const imagePhoto = () => $('#imageViewerPhoto');
function applyImageZoom(){
  const photo=imagePhoto();
  photo.style.transform=`translate3d(${imageView.x}px,${imageView.y}px,0) scale(${imageView.scale})`;
  $('#imageViewerZoomLabel').textContent=`${Math.round(imageView.scale*100)}%`;
  $('#imageViewerZoomOut').disabled=imageView.scale<=1;
  $('#imageViewerZoomIn').disabled=imageView.scale>=5;
  $('#imageViewerReset').disabled=imageView.scale<=1;
}
function clampImagePan(){
  const photo=imagePhoto(),stage=imageStage();
  const maxX=Math.max(0,(photo.offsetWidth*imageView.scale-stage.clientWidth)/2);
  const maxY=Math.max(0,(photo.offsetHeight*imageView.scale-stage.clientHeight)/2);
  imageView.x=Math.max(-maxX,Math.min(maxX,imageView.x));
  imageView.y=Math.max(-maxY,Math.min(maxY,imageView.y));
}
function setImageZoom(next,clientX,clientY){
  const stage=imageStage(),rect=stage.getBoundingClientRect();
  const cx=(clientX??rect.left+rect.width/2)-(rect.left+rect.width/2);
  const cy=(clientY??rect.top+rect.height/2)-(rect.top+rect.height/2);
  const scale=Math.max(1,Math.min(5,next));
  imageView.x=cx-(cx-imageView.x)*scale/imageView.scale;
  imageView.y=cy-(cy-imageView.y)*scale/imageView.scale;
  imageView.scale=scale;
  clampImagePan();applyImageZoom();
}
function fitImageViewer(){
  const photo=imagePhoto(),stage=imageStage();
  if(!photo.naturalWidth||!stage.clientWidth)return;
  const factor=Math.min(stage.clientWidth/photo.naturalWidth,stage.clientHeight/photo.naturalHeight);
  photo.style.width=`${photo.naturalWidth*factor}px`;
  photo.style.height=`${photo.naturalHeight*factor}px`;
  imageView.scale=1;imageView.x=0;imageView.y=0;applyImageZoom();
}
function closeImageViewer(restoreFocus=true){
  if(!restoreFocus)imageView.focus=null;
  imageView.request++;
  if($('#imageViewer').open)$('#imageViewer').close();
}
async function openImageViewer(path,caption,trigger,bucket='club-media'){
  const gallery=bucket==='club-print-gallery';
  if(!clubAccess()||(!gallery&&!mediaReady)||!path)return;
  if($('#imageViewer').open)return;
  const user=session?.user.id,request=++imageView.request;
  try{
    let signed=gallery?null:mediaUrls.get(path);
    if(!signed||signed.expires<Date.now()+60000){
      const {data,error}=await requestWithDeadline(()=>db.storage.from(bucket).createSignedUrl(path,gallery?120:900),10000,'The photo took too long to open. Try again.');
      if(error||!data?.signedUrl)throw error||Error('Could not open this image.');
      signed={url:data.signedUrl,expires:Date.now()+900000};
      if(!gallery&&request===imageView.request&&session?.user.id===user)mediaUrls.set(path,signed);
    }
    if(request!==imageView.request||session?.user.id!==user||!clubAccess()||!trigger.isConnected)return;
    const viewer=$('#imageViewer'),photo=imagePhoto(),loading=$('#imageViewerLoading');
    imageView.focus=trigger;imageView.lastTap=null;imageView.gesture=null;imageView.pointers.clear();
    imageView.scale=1;imageView.x=0;imageView.y=0;applyImageZoom();
    $('#imageViewerCaption').textContent=caption||'Photo';
    loading.textContent='Opening photo…';loading.hidden=false;
    photo.style.visibility='hidden';photo.style.width='';photo.style.height='';
    photo.alt=caption||'Photo';
    photo.onload=()=>{if(request!==imageView.request)return;fitImageViewer();photo.style.visibility='visible';loading.hidden=true;};
    photo.onerror=()=>{if(request!==imageView.request)return;loading.textContent='Photo could not be loaded. Close and try again.';photo.style.visibility='hidden';};
    viewer.showModal();
    photo.src=signed.url;
    $('#imageViewerClose').focus();
  }catch(error){if(request===imageView.request)fail(error);}
}
function setupImageViewer(){
  const viewer=$('#imageViewer'),stage=imageStage(),photo=imagePhoto();
  $('#imageViewerClose').onclick=()=>closeImageViewer();
  $('#imageViewerZoomIn').onclick=()=>setImageZoom(imageView.scale*1.5);
  $('#imageViewerZoomOut').onclick=()=>setImageZoom(imageView.scale/1.5);
  $('#imageViewerReset').onclick=()=>setImageZoom(1);
  viewer.addEventListener('close',()=>{
    imageView.request++;imageView.pointers.clear();imageView.gesture=null;imageView.lastTap=null;
    photo.onload=null;photo.onerror=null;photo.removeAttribute('src');photo.style.transform='';
    const focus=imageView.focus;imageView.focus=null;
    if(focus?.isConnected)focus.focus({preventScroll:true});
  });
  viewer.addEventListener('keydown',e=>{
    if(e.key==='+'||e.key==='='){e.preventDefault();setImageZoom(imageView.scale*1.5);}
    if(e.key==='-'){e.preventDefault();setImageZoom(imageView.scale/1.5);}
    if(e.key==='0'){e.preventDefault();setImageZoom(1);}
  });
  stage.addEventListener('wheel',e=>{if(!photo.naturalWidth)return;e.preventDefault();setImageZoom(imageView.scale*(e.deltaY<0?1.15:1/1.15),e.clientX,e.clientY);},{passive:false});
  stage.addEventListener('pointerdown',e=>{
    if(!photo.naturalWidth||e.pointerType==='mouse'&&e.button!==0)return;
    stage.setPointerCapture(e.pointerId);
    imageView.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,time:Date.now()});
    if(imageView.pointers.size===1)imageView.gesture={type:'pan',x:imageView.x,y:imageView.y,startX:e.clientX,startY:e.clientY};
    if(imageView.pointers.size===2){
      const [a,b]=[...imageView.pointers.values()],rect=stage.getBoundingClientRect();
      imageView.gesture={type:'pinch',distance:Math.hypot(a.x-b.x,a.y-b.y)||1,scale:imageView.scale,x:imageView.x,y:imageView.y,
        cx:(a.x+b.x)/2-rect.left-rect.width/2,cy:(a.y+b.y)/2-rect.top-rect.height/2};
      imageView.lastTap=null;
    }
  });
  stage.addEventListener('pointermove',e=>{
    const point=imageView.pointers.get(e.pointerId);if(!point)return;
    point.x=e.clientX;point.y=e.clientY;
    if(imageView.pointers.size===2&&imageView.gesture?.type==='pinch'){
      const [a,b]=[...imageView.pointers.values()],g=imageView.gesture,rect=stage.getBoundingClientRect();
      const scale=Math.max(1,Math.min(5,g.scale*Math.hypot(a.x-b.x,a.y-b.y)/g.distance));
      const cx=(a.x+b.x)/2-rect.left-rect.width/2,cy=(a.y+b.y)/2-rect.top-rect.height/2;
      imageView.scale=scale;imageView.x=cx-(g.cx-g.x)*scale/g.scale;imageView.y=cy-(g.cy-g.y)*scale/g.scale;
      clampImagePan();applyImageZoom();
    }else if(imageView.pointers.size===1&&imageView.gesture?.type==='pan'&&imageView.scale>1){
      imageView.x=imageView.gesture.x+e.clientX-imageView.gesture.startX;
      imageView.y=imageView.gesture.y+e.clientY-imageView.gesture.startY;
      clampImagePan();applyImageZoom();
    }
  });
  const endPointer=e=>{
    const point=imageView.pointers.get(e.pointerId);if(!point)return;
    const wasPinch=imageView.gesture?.type==='pinch';imageView.pointers.delete(e.pointerId);
    if(imageView.pointers.size===1){
      const p=[...imageView.pointers.values()][0];imageView.gesture={type:'pan',x:imageView.x,y:imageView.y,startX:p.x,startY:p.y};
      imageView.lastTap=null;
    }else{
      imageView.gesture=null;
      if(e.type==='pointerup'&&!wasPinch&&Math.hypot(e.clientX-point.startX,e.clientY-point.startY)<12&&Date.now()-point.time<350){
        const tap=imageView.lastTap;
        if(tap&&Date.now()-tap.time<350&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<30){
          setImageZoom(imageView.scale>1?1:2.5,e.clientX,e.clientY);imageView.lastTap=null;
        }else imageView.lastTap={time:Date.now(),x:e.clientX,y:e.clientY};
      }else imageView.lastTap=null;
    }
  };
  stage.addEventListener('pointerup',endPointer);
  stage.addEventListener('pointercancel',endPointer);
  window.addEventListener('resize',()=>{if(viewer.open&&photo.naturalWidth)fitImageViewer();});
}
const fail = (error) => { console.error(error); if(String(error?.details||error?.detail||'').includes('SPACE_ADMIN_MFA')&&me?.role==='admin'){close();void adminSecurity?.check(me,{force:true});return;}show(error?.message || 'Something went wrong. Please try again.'); };
async function requestWithDeadline(request,milliseconds,message){
  let timer;
  try{
    return await Promise.race([
      Promise.resolve().then(request),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),milliseconds);})
    ]);
  }finally{clearTimeout(timer);}
}
async function settledMapLimit(items,limit,task){
  const results=new Array(items.length);let next=0;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    for(;;){const index=next++;if(index>=items.length)return;
      try{results[index]={status:'fulfilled',value:await task(items[index],index)};}
      catch(reason){results[index]={status:'rejected',reason};}
    }
  }));
  return results;
}
const networkOffline=()=>navigator.onLine===false;
const schemaUnavailable=error=>['PGRST202','PGRST204','PGRST205','42P01','42703','42883'].includes(error?.code);
const pageDataReady=(target=page)=>(pageRefreshDependencies[target]||[]).every(name=>Object.hasOwn(cache,name));
function clearWorkspaceLoads(){
  chapters?.reset();chapterOps?.reset();dataCenter?.reset();
  for(const load of workspacePageLoads.values())clearTimeout(load.timer);
  workspacePageLoads.clear();workspacePageRequests.clear();workspacePageVersions.clear();workspaceCapabilityTask=null;profilesComplete=false;
  updateNetworkStatus();
}
function updateNetworkStatus(){
  const banner=$('#networkStatus');if(!banner)return;
  const load=workspacePageLoads.get(page),offline=networkOffline();
  const message=offline?'You’re offline. Previously loaded records are available in this open session. Reconnect to get updates.':load?.status==='error'?'We could not refresh this page. Previously loaded records may be out of date.':load?.status==='loading'&&load.slow?'This is taking longer than usual. Your saved records have not changed.':'';
  banner.hidden=!message;banner.dataset.state=offline?'offline':load?.status||'';
  const text=banner.querySelector('[data-network-message]');if(text)text.textContent=message;
  const retry=banner.querySelector('button');if(retry){retry.hidden=offline||load?.status==='loading';retry.disabled=offline;}
}
function workspaceSkeleton(target=page,{slow=false,offline=networkOffline(),error=false,account=false}={}){
  const title=account?'Opening SPACE…':workspacePageInfo[target]?.title||'Your workspace';
  const message=offline?'You’re offline. Reconnect to load this page.':error?'We could not load this page. Please try again.':slow?'Still loading. Your connection or the service may be slow.':account?'Checking your account access…':'Loading your latest records…';
  const chat=['messages','channels'].includes(target),list=['notifications','applications','library'].includes(target);
  return `<section class="workspace-start workspace-page-loading" aria-busy="${!offline&&!error}"><span class="eyebrow">${account?'SIGNING IN':offline?'NO CONNECTION':error?'TRY AGAIN':'YOUR WORKSPACE'}</span><h1>${esc(title)}</h1><p role="status">${esc(message)}</p>${offline||error?`<button class="button button-outline" type="button" data-action="retryPage">Try again</button>`:`<div class="page-skeleton ${chat?'skeleton-chat':list?'skeleton-list':'skeleton-cards'}" aria-hidden="true"><div class="skeleton-heading"><i></i><i></i></div>${Array.from({length:chat?5:list?4:6},(_,i)=>`<div class="skeleton-block"><span class="skeleton-avatar"></span><div><i></i><i></i>${!chat&&i%2===0?'<i></i>':''}</div></div>`).join('')}</div>`}</section>`;
}
async function detectWorkspaceCapabilities(generation=authGeneration){
  if(workspaceCapabilityTask?.generation===generation)return workspaceCapabilityTask.promise;
  const probes=[['channels','id'],['channel_reads','channel_id'],['direct_messages','id'],['activity_posts','image_path'],['profiles','avatar_path']];
  const promise=(async()=>{
    const results=await settledMapLimit(probes,4,([table,column])=>requestWithDeadline(()=>db.from(table).select(column).limit(1),12000,'Workspace setup check timed out.'));
    if(generation!==authGeneration||!session)return;
    const available=i=>results[i].status==='fulfilled'&&!results[i].value.error;
    communityReady=available(0);enhancedReady=available(1);dmReady=available(2);mediaReady=available(3);avatarReady=available(4);
    if(results.some(r=>r.status==='rejected'||r.value.error&&!schemaUnavailable(r.value.error)))workspaceCapabilityTask=null;
  })();
  workspaceCapabilityTask={generation,promise};return promise;
}
const read = async (table,query=q=>q) => { const {data,error}=await query(db.from(table).select('*')); if(error) throw error; return data || []; };
async function readRecords(table){
  // These relation tables use composite primary keys and do not have an `id` or `created_at`.
  // A stable, unique order is needed when a result is larger than PostgREST's row limit.
  const relationKeys={project_members:['project_id','user_id'],event_rsvps:['event_id','user_id'],founder_meeting_rsvps:['meeting_id','user_id'],member_learning_paths:['user_id'],teaching_track_assignments:['teacher_id','track']};
  const keys=relationKeys[table]||['created_at','id'];
  const rows=[],owner=session?.user.id;
  for(;;){
    let query=db.from(table).select('*',{count:'exact'});
    if(table==='member_learning_paths')query=query.eq('user_id',owner);
    if(!teacher()&&['course_enrollments','course_submissions','course_completions','classroom_assignment_submissions'].includes(table))query=query.eq('learner_id',owner);
    for(const key of keys)query=query.order(key,{ascending:!!relationKeys[table]});
    const {data,error,count}=await query.range(rows.length,rows.length+499);
    if(error)throw error;
    if(count===null)throw Error(`Could not count ${table} records. Please retry.`);
    if(!data?.length && count>rows.length)throw Error(`Could not load all ${table} records. Please retry.`);
    rows.push(...(data||[]));
    if(rows.length>=count)return rows;
  }
}
async function loadAdminApplicationPages(){
  if(!admin()||!session)return;
  const owner=session.user.id,request=++applicationsRequest;
  if(applicationsOwner!==owner){
    applicationsOwner=owner;applicationsPage=0;approvedAccountsPage=0;
    applicationRows=[];approvedAccountRows=[];applicationTotal=0;approvedAccountTotal=0;
  }
  applicationsLoading=true;applicationsError='';
  applicationVerificationError='';
  try{
    const getPages=()=>Promise.all([
      db.from('profiles').select('*',{count:'exact'}).neq('membership_status','approved').order('created_at',{ascending:false}).order('id',{ascending:false}).range(applicationsPage*50,applicationsPage*50+49),
      db.from('profiles').select('*',{count:'exact'}).eq('membership_status','approved').neq('id',owner).order('created_at',{ascending:false}).order('id',{ascending:false}).range(approvedAccountsPage*50,approvedAccountsPage*50+49)
    ]);
    let [applicants,accounts]=await getPages();
    if(applicants.error)throw applicants.error;
    if(accounts.error)throw accounts.error;
    if(applicants.count===null||accounts.count===null)throw Error('Could not count applications. Please retry.');
    if(applicationsPage>0&&applicationsPage*50>=applicants.count||approvedAccountsPage>0&&approvedAccountsPage*50>=accounts.count){
      applicationsPage=Math.min(applicationsPage,Math.max(0,Math.ceil(applicants.count/50)-1));
      approvedAccountsPage=Math.min(approvedAccountsPage,Math.max(0,Math.ceil(accounts.count/50)-1));
      [applicants,accounts]=await getPages();
      if(applicants.error)throw applicants.error;
      if(accounts.error)throw accounts.error;
    }
    let verification=new Map();
    let privateAnswers=new Map();
    if(applicants.data?.length){
      const result=await db.rpc('application_verification_status',{p_users:applicants.data.map(p=>p.id)});
      if(result.error)applicationVerificationError='Verification status unavailable. Run the updated approval migration to see it here.';
      else verification=new Map((result.data||[]).map(row=>[row.user_id,{verified:row.email_verified}]));
      if(applicationAnswersReady){
        const answers=await db.from('application_answers').select('user_id,reason').in('user_id',applicants.data.map(p=>p.id));
        if(answers.error)throw answers.error;
        privateAnswers=new Map((answers.data||[]).map(row=>[row.user_id,row.reason]));
      }
    }
    if(request!==applicationsRequest||session?.user.id!==owner||!admin())return;
    applicationRows=(applicants.data||[]).map(row=>applicationAnswersReady?{...row,application_reason:privateAnswers.get(row.id)||''}:row);
    approvedAccountRows=accounts.data||[];
    applicationVerification=verification;
    applicationTotal=applicants.count||0;approvedAccountTotal=accounts.count||0;
  }catch(error){
    if(request!==applicationsRequest)return;
    applicationRows=[];approvedAccountRows=[];applicationVerification=new Map();applicationsError=error?.message||'Could not load accounts.';
  }finally{
    if(request===applicationsRequest){applicationsLoading=false;if(page==='applications')render();}
  }
}
async function hydrateOwnApplicationReason(){
  if(!me||!session)return;
  const userId=session.user.id,generation=authGeneration;
  applicationAnswersReady=!Object.hasOwn(me,'application_reason');
  if(!applicationAnswersReady)return;
  // Approved accounts cannot edit an application; only applicants need to load it.
  if(me.membership_status==='pending'||me.membership_status==='rejected'){
    const {data,error}=await db.from('application_answers').select('reason').eq('user_id',userId).maybeSingle();
    if(session?.user.id!==userId||me?.id!==userId||generation!==authGeneration)return;
    if(error){console.error('application_answers',error);me.application_reason='';return;}
    me.application_reason=data?.reason||'';
  }
}
async function readFeedRelations(table,ids){
  if(!ids.length)return [];
  const rows=[];
  const keys=table==='activity_likes'?['created_at','post_id','user_id']:['created_at','id'];
  let total=null;
  do{
    let query=db.from(table).select('*',{count:'exact'}).in('post_id',ids);
    for(const key of keys)query=query.order(key,{ascending:true});
    const {data,error,count}=await query.range(rows.length,rows.length+499);
    if(error)throw error;
    if(total===null)total=count;
    if(total===null||!data?.length&&rows.length<total)throw Error('Could not load complete feed discussion. Please retry.');
    rows.push(...(data||[]));
  }while(rows.length<total);
  return rows;
}
async function loadFeedPage(renderAfter=true){
  if(!session||!clubAccess()||!feedReady)return;
  const owner=session.user.id,request=++feedRequest;
  if(feedOwner!==owner){feedOwner=owner;feedPage=0;feedTotal=0;}
  feedLoading=true;feedError='';
  try{
    const fetchPosts=()=>db.from('activity_posts').select('*',{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false}).range(feedPage*30,feedPage*30+29);
    let posts=await fetchPosts();
    if(posts.error)throw posts.error;
    if(posts.count===null)throw Error('Could not count activity posts. Please retry.');
    if(feedPage>0&&feedPage*30>=posts.count){feedPage=Math.max(0,Math.ceil(posts.count/30)-1);posts=await fetchPosts();if(posts.error)throw posts.error;}
    const ids=(posts.data||[]).map(p=>p.id);
    const [comments,likes]=await Promise.all([readFeedRelations('activity_comments',ids),readFeedRelations('activity_likes',ids)]);
    if(request!==feedRequest||session?.user.id!==owner||!clubAccess())return;
    cache.activity_posts=posts.data||[];
    cache.activity_comments=comments;
    cache.activity_likes=likes;
    feedTotal=posts.count||0;
    await hydrateMedia();
  }catch(error){if(request===feedRequest)feedError=error?.message||'Could not load posts.';}
  finally{if(request===feedRequest){feedLoading=false;if(renderAfter&&page==='feed')render();}}
}
async function readRelatedRows(table,column,ids,order){
  const rows=[];
  for(let i=0;i<ids.length;i+=100){
    const subset=ids.slice(i,i+100);
    let total=null,offset=0;
    do{
      let query=db.from(table).select('*',{count:'exact'}).in(column,subset);
      for(const key of order)query=query.order(key,{ascending:true});
      const {data,error,count}=await query.range(offset,offset+499);
      if(error)throw error;
      if(total===null)total=count;
      if(total===null||!data?.length&&offset<total)throw Error(`Could not load complete ${table} history. Please retry.`);
      rows.push(...(data||[]));offset+=(data||[]).length;
    }while(offset<total);
  }
  return rows;
}
async function loadChannelHistory(renderAfter=true){
  if(!clubAccess()||!communityReady||!activeChannelId)return;
  const id=activeChannelId,owner=session.user.id,request=++channelRequest;
  if(channelHistoryId!==id){channelHistoryId=id;channelPage=0;channelTotal=0;channelHistoryRows=[];channelHistoryReactions=[];}
  channelHistoryLoading=true;channelHistoryError='';
  try{
    const fetchRoots=()=>{
      let query=db.from('channel_messages').select('*',{count:'exact'}).eq('channel_id',id);
      if(enhancedReady)query=query.is('parent_id',null);
      return query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(channelPage*50,channelPage*50+49);
    };
    let result=await fetchRoots();
    if(result.error)throw result.error;
    if(result.count===null)throw Error('Could not count channel messages. Please retry.');
    if(channelPage>0&&channelPage*50>=result.count){channelPage=Math.max(0,Math.ceil(result.count/50)-1);result=await fetchRoots();if(result.error)throw result.error;}
    const roots=result.data||[];
    const replies=enhancedReady?await readRelatedRows('channel_messages','parent_id',roots.map(m=>m.id),['created_at','id']):[];
    const rows=roots.concat(replies);
    const reactions=enhancedReady?await readRelatedRows('message_reactions','message_id',rows.map(m=>m.id),['message_id','user_id','emoji']):[];
    if(request!==channelRequest||activeChannelId!==id||session?.user.id!==owner||!clubAccess())return;
    channelHistoryRows=rows;channelHistoryReactions=reactions;channelTotal=result.count||0;
    await hydrateMedia();
  }catch(error){if(request===channelRequest)channelHistoryError=error?.message||'Could not load channel history.';}
  finally{if(request===channelRequest){channelHistoryLoading=false;if(renderAfter&&page==='channels')render();}}
}
async function loadDmCapabilities(){
  if(!clubAccess()||!dmReady||dmUpgradeChecked)return;
  const owner=session.user.id,generation=authGeneration;
  const results=await Promise.allSettled([
    db.from('direct_messages').select('reply_to_id').limit(1),
    db.from('direct_message_reactions').select('message_id').limit(1),
    db.rpc('club_dm_inbox',{p_limit:100,p_offset:0})
  ]);
  if(session?.user.id!==owner||generation!==authGeneration||!clubAccess())return;
  dmUpgradeChecked=true;
  dmRepliesReady=results[0].status==='fulfilled'&&!results[0].value.error;
  dmReactionsReady=results[1].status==='fulfilled'&&!results[1].value.error;
  const inbox=results[2].status==='fulfilled'?results[2].value:null;
  dmInboxReady=!!inbox&&!inbox.error;
  if(dmInboxReady){for(const row of inbox.data||[])dmLatestMessages.set(row.peer_id,{...row,id:row.message_id,recipient_id:row.sender_id===owner?row.peer_id:owner});dmInboxOffset=(inbox.data||[]).length;dmInboxMore=dmInboxOffset===100;}
}
async function loadDmInbox(reset=true){
  if(!dmInboxReady||!clubAccess()||dmInboxLoading)return;
  const owner=session.user.id,generation=authGeneration,offset=reset?0:dmInboxOffset;
  dmInboxLoading=true;
  try{
    const {data,error}=await db.rpc('club_dm_inbox',{p_limit:100,p_offset:offset});
    if(error)throw error;
    if(session?.user.id!==owner||generation!==authGeneration||!clubAccess())return;
    for(const row of data||[])dmLatestMessages.set(row.peer_id,{...row,id:row.message_id,recipient_id:row.sender_id===owner?row.peer_id:owner});
    dmInboxOffset=offset+(data||[]).length;dmInboxMore=(data||[]).length===100;
  }catch(error){console.error('Load conversations',error);}
  finally{if(generation===authGeneration)dmInboxLoading=false;}
}
async function loadDmThread(renderAfter=true,earlier=false){
  if(!clubAccess()||!dmReady||!activePeerId||!session||dmEarlierLoading)return;
  const peer=activePeerId,owner=session.user.id,request=++dmRequest;
  const coveredNotices=new Set((cache.notifications||[]).filter(n=>n.kind==='direct_message'&&n.target_id===peer).map(n=>n.id));
  const stream=$('#dmStream'),priorTop=stream?.scrollTop||0,priorHeight=stream?.scrollHeight||0;
  if(dmThreadPeer!==peer){dmReadError='';dmThreadPeer=peer;dmPage=0;dmTotal=0;dmThreadRows=[];dmReactionRows=[];dmHasMore=false;dmReplyRows.clear();dmSearchOpen=false;dmSearchRows=[];}
  const oldest=earlier?dmThreadRows[dmThreadRows.length-1]:null;
  dmThreadLoading=!earlier;dmEarlierLoading=earlier;dmThreadError='';
  try{
    let query=db.from('direct_messages').select('*',{count:'exact'}).in('sender_id',[owner,peer]).in('recipient_id',[owner,peer]).order('created_at',{ascending:false}).order('id',{ascending:false});
    if(oldest)query=query.or(`created_at.lt.${oldest.created_at},and(created_at.eq.${oldest.created_at},id.lt.${oldest.id})`);
    const result=await query.range(0,49);
    if(result.error)throw result.error;
    if(request!==dmRequest||activePeerId!==peer||session?.user.id!==owner||!clubAccess())return;
    if(result.count===null)throw Error('Could not load conversation history. Please retry.');
    const rows=result.data||[];
    const merged=new Map(dmThreadRows.map(m=>[m.id,m]));for(const row of rows)merged.set(row.id,row);
    dmThreadRows=[...merged.values()].sort((a,b)=>dmTime(b.created_at)-dmTime(a.created_at)||String(b.id).localeCompare(String(a.id)));
    if(!earlier)dmTotal=result.count;
    dmHasMore=earlier?rows.length===50:dmThreadRows.length<dmTotal;
    dmThreadCoveredNotices.set(peer,coveredNotices);
    if(dmThreadRows[0])dmLatestMessages.set(peer,dmThreadRows[0]);
    if(dmRepliesReady){
      const ids=[...new Set(dmThreadRows.map(m=>m.reply_to_id).filter(id=>id&&!merged.has(id)&&!dmReplyRows.has(id)))];
      for(let offset=0;offset<ids.length;offset+=100){const parents=await db.from('direct_messages').select('*').in('id',ids.slice(offset,offset+100)).in('sender_id',[owner,peer]).in('recipient_id',[owner,peer]);if(!parents.error&&request===dmRequest&&session?.user.id===owner)for(const m of parents.data||[])dmReplyRows.set(m.id,m);}
    }
    if(dmReactionsReady&&dmThreadRows.length){
      const reactions=await readRelatedRows('direct_message_reactions','message_id',dmThreadRows.map(m=>m.id),['message_id','user_id']);
      if(request===dmRequest)dmReactionRows=reactions;
    }
    { // Retry read receipts after transient failures; keep chat usable on older schemas.
      const receipt=await db.rpc('club_dm_peer_read_at',{p_peer_id:peer});
      if(request===dmRequest){dmReceiptsChecked=true;if(!receipt.error){dmReceiptsReady=true;dmPeerReceipts.set(peer,receipt.data);}}
    }
    await hydrateMedia();
  }catch(error){if(request===dmRequest)dmThreadError=error?.message||'Could not load direct messages.';}
  finally{
    if(request===dmRequest){
      dmThreadLoading=false;dmEarlierLoading=false;
      if(renderAfter&&page==='messages'){
        if(document.activeElement?.closest('#dmComposer'))dmShowThreadUpdate();else render();
        if(earlier&&$('#dmStream'))$('#dmStream').scrollTop=priorTop+$('#dmStream').scrollHeight-priorHeight;
      }
    }
  }
}
async function refreshDmAfterNotification(peerId){
  if(!clubAccess()||!dmReady||!peerId||!session)return;
  const owner=session.user.id;
  await refreshUnreadCounts();
  if(session?.user.id!==owner||document.hidden)return;
  if(page==='messages'&&activePeerId===peerId){await loadDmThread(false);if(advancedReady)await loadAdvancedDmAssets();render();return;}
  const {data,error}=await db.from('direct_messages').select('*').in('sender_id',[owner,peerId]).in('recipient_id',[owner,peerId]).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1);
  if(error){console.error('Conversation preview',error);return;}
  if(session?.user.id!==owner)return;
  if(data?.[0]){dmLatestMessages.set(peerId,data[0]);cache.direct_messages=[data[0],...(cache.direct_messages||[]).filter(m=>m.id!==data[0].id)].slice(0,120);}
  if(page==='messages'){if(document.activeElement?.closest('#dmComposer'))dmPeerPreview(peerId,data?.[0]);else render();}
}
async function refreshUnreadCounts(){
  if(networkOffline())return;
  if(!session||!clubAccess())return;
  const owner=session.user.id,generation=authGeneration,request=++unreadCountRequest;
  const {data,error}=await db.rpc('club_unread_counts');
  if(session?.user.id!==owner||!clubAccess()||generation!==authGeneration||request!==unreadCountRequest)return;
  if(error){unreadCountsReady=false;console.error('Unread counts',error);return;}
  applyUnreadCounts(data);
}
function applyUnreadCounts(data){
  if(!data||typeof data!=='object')return;
  unreadCounts={channels:data.channels||{},direct_messages:data.direct_messages||{},direct_peers:Array.isArray(data.direct_peers)?data.direct_peers:[],direct_total:Number(data.direct_total)||0};
  unreadCountsReady=true;
  const badge=$('#dmBadge');if(badge){badge.textContent=unreadCounts.direct_total;badge.hidden=!unreadCounts.direct_total;}
  mobileWorkspace?.updateCounts();
  for(const [selector,key,target] of [['[data-action="selectChannel"]','channels','strong'],['[data-action="openDm"]','direct_messages','button']]){
    for(const item of document.querySelectorAll(selector)){
      const parent=target==='button'?(item.querySelector('.dm-peer-meta')||item):item.querySelector(target),value=Number(unreadCounts[key][item.dataset.id]||0);
      if(!parent)continue;
      let chip=parent.querySelector('.unread-badge');
      if(!value){chip?.remove();continue;}
      if(!chip){chip=document.createElement('i');chip.className='unread-badge';parent.append(chip);}
      chip.textContent=value;
    }
  }
}

// Load the open page on demand. Exports fetch complete records independently.
const pageRefreshDependencies={
  'getting-started':['courses','course_enrollments','activity_posts','learning_materials','member_learning_paths','classroom_assignments','classroom_assignment_submissions','teaching_track_assignments'],'system-health':[],'data-center':[],
  shop:[],cart:[],orders:[],'order-desk':[],'shop-admin':[],'role-updates':[],
  classroom:['courses','learning_materials','course_enrollments','course_submissions','course_completions','classroom_assignments','classroom_assignment_submissions'],'meeting-room':['profiles'],'project-board':['projects','project_tasks','project_members','project_milestones','profiles','topics','replies','documents'],
  home:['project_tasks','courses','course_enrollments','course_submissions','course_completions','events','announcements','activity_posts','member_learning_paths','teaching_track_assignments','classroom_assignments','classroom_assignment_submissions'],
  about:[],founders:['founders'],investors:['founders','investor_updates'],
  privacy:['privacy_requests','profiles'],application:[],
  admin:['profiles','projects','reports','privacy_requests','investor_inquiries','activity_posts','founder_meetings','events','channels','news_posts','documents','audit_events'],
  applications:['teaching_track_assignments','member_learning_paths','classroom_assignments','classroom_assignment_submissions'],moderation:['reports','audit_events','profiles'],
  notifications:['events','founder_meetings','project_tasks'],members:['founder_invites'],
  messages:['profiles','direct_messages','direct_message_reads'],
  feed:['profiles','documents','announcements','news_posts','activity_posts'],
  channels:['profiles','channels','channel_reads','documents','channel_messages','message_reactions'],
  library:['documents','document_versions','channels','profiles'],news:['news_posts','profiles'],
  projects:['projects','project_tasks','project_members','project_milestones','profiles'],
  inventory:['inventory_items','profiles'],finance:['finance_entries','finance_reviews','finance_receipts','finance_monthly_reviews','profiles'],
  'finance-review':['finance_entries','finance_reviews','finance_receipts','finance_monthly_reviews','profiles'],
  officers:['officer_assignments','profiles'],office:['officer_assignments','officer_work_items','officer_work_events'],'finance-reports':['finance_monthly_reviews'],
  discussions:['topics','replies','projects','profiles'],
  courses:['courses','learning_materials','course_enrollments','course_submissions','course_completions','profiles','member_learning_paths','teaching_track_assignments','classroom_assignments','classroom_assignment_submissions'],
  teaching:['courses','learning_materials','course_enrollments','course_submissions','course_completions','profiles','member_learning_paths','teaching_track_assignments','classroom_assignments','classroom_assignment_submissions'],
  events:['events','event_rsvps','profiles'],calendar:['events','event_rsvps','founder_meetings','founder_meeting_rsvps','project_tasks','projects','profiles','courses','course_enrollments','course_submissions','course_completions','member_learning_paths','teaching_track_assignments','classroom_assignments','classroom_assignment_submissions'],
  announcements:['announcements'],'founder-room':['founder_meetings','founder_meeting_rsvps','founder_invites','profiles'],
  'investor-portal':['investor_updates','investor_inquiries']
};
let lastProfileRefreshAt=0;
async function refreshVisiblePage({force=false}={}){
  if(session&&checkSessionExpiry())return;
  if(document.hidden||!session||!authReady||!approved())return;
  const target=page,generation=authGeneration,key=`${generation}:${target}`,previous=workspacePageLoads.get(target);
  if(workspacePageRequests.has(key))return workspacePageRequests.get(key);
  if(!force&&previous?.retryAt>Date.now())return;
  const hadData=previous?.status==='error'?previous.hadData:pageDataReady(target),load={status:networkOffline()?'offline':'loading',hadData,slow:false,failures:previous?.failures||0};
  workspacePageLoads.set(target,load);updateNetworkStatus();
  if(networkOffline()){if(!hadData)render();return;}
  load.timer=setTimeout(()=>{if(generation!==authGeneration||workspacePageLoads.get(target)!==load)return;load.slow=true;updateNetworkStatus();if(page===target&&!hadData)render();},3000);
  const task=(async()=>{
    try{
      const result=await requestWithDeadline(()=>refresh('page',target),20000,'The page took too long to load. Please retry.');
      if(generation!==authGeneration||workspacePageLoads.get(target)!==load)return;
      if(result?.failures?.length)throw Error('Some records could not be loaded.');
      load.status='ready';load.failures=0;load.retryAt=0;
    }catch(error){
      if(generation!==authGeneration||workspacePageLoads.get(target)!==load)return;
      load.status='error';load.failures++;load.retryAt=Date.now()+Math.min(120000,15000*2**Math.min(load.failures-1,3))+Math.floor(Math.random()*3000);
      console.error('Page refresh',error);
    }finally{
      clearTimeout(load.timer);workspacePageRequests.delete(key);
      if(generation===authGeneration&&workspacePageLoads.get(target)===load){updateNetworkStatus();if(page===target&&!hadData)render();}
    }
  })();
  workspacePageRequests.set(key,task);return task;
}
async function refresh(mode='page',requestedPage=page) {
  if (!db || !session) return;
  const targetPage=requestedPage,owner=session.user.id,generation=authGeneration,scoped=mode==='page',version=(workspacePageVersions.get(requestedPage)||0)+1;
  workspacePageVersions.set(targetPage,version);
  const knownNotificationIds=new Set((cache.notifications||[]).map(n=>n.id));
  const previous=accessSignature(me);
  const self=await db.from('profiles').select('*').eq('id',session.user.id).single();
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  if(self.error)throw self.error;
  if(!self.error&&self.data){if(self.data.role==='admin'&&me?.role!=='admin'){await signedIn(session);return;}me=self.data;await hydrateOwnApplicationReason();}
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  roleReady=!!me&&'application_type' in me;
  if(previous!==accessSignature(me))return signedIn(session);
  if(!approved()){
    if($('#imageViewer').open)closeImageViewer(false);
    let publicFounders=cache.founders||[];
    if(!scoped||targetPage==='founders')try{publicFounders=await readRecords('founders');}catch(error){console.error('Public founders',error);}
    if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
    cache={profiles:me?[me]:[],founders:publicFounders};
    if(!scoped||targetPage==='founders')await detectFounderPortraits();
    if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
    communityReady=false;enhancedReady=false;feedReady=false;dmReady=false;mediaReady=false;avatarReady=false;learningReady=false;courseReady=false;coursePlanningReady=false;courseLifecycleReady=false;courseSeenReady=false;teacherProfileReady=false;teacherProfile=null;privacyReady=false;inventoryReady=false;inventoryCatalogReady=false;financeReady=false;financeApprovalsReady=false;mediaUrls.clear();if(!document.activeElement?.closest('form[data-kind="application"]'))route();return;
  }
  await loadOwnOfficerAccess(generation);
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  if(investor()){
    const investorTables=['investor_updates','investor_inquiries','privacy_requests','founders'];
    const results=await settledMapLimit(investorTables,4,n=>requestWithDeadline(()=>readRecords(n),16000,'These records took too long to load.'));
    if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
    const failures=[];
    const next={profiles:[me]};
    results.forEach((result,i)=>{const name=investorTables[i];if(result.status==='fulfilled')next[name]=result.value;else{if(Object.hasOwn(cache,name))next[name]=cache[name];else if(schemaUnavailable(result.reason))next[name]=[];if(!schemaUnavailable(result.reason))failures.push(name);}});
    cache=next;
    await detectFounderPortraits();
    if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
    communityReady=false;enhancedReady=false;feedReady=false;dmReady=false;mediaReady=false;avatarReady=false;learningReady=false;courseReady=false;coursePlanningReady=false;courseLifecycleReady=false;courseSeenReady=false;teacherProfileReady=false;teacherProfile=null;privacyReady=results[2].status==='fulfilled';inventoryReady=false;inventoryCatalogReady=false;financeReady=false;financeApprovalsReady=false;mediaUrls.clear();
    if(previous!==accessSignature(me)||!['home','about','founders','investors','investor-portal','privacy','role-updates','notifications','getting-started'].includes(targetPage)) {route();return;}
    if(['role-updates','notifications','home'].includes(targetPage)){
      const notices=await db.from('notifications').select('*').eq('user_id',owner).order('created_at',{ascending:false}).limit(100);
      if(session?.user.id!==owner||generation!==authGeneration)return;
      if(!notices.error){cache.notifications=notices.data||[];enhancedReady=true;}
      await commerce?.load(targetPage);
    }
    render();return {failures};
  }
  await detectWorkspaceCapabilities(generation);
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  const names=['profiles','projects','project_tasks','topics','replies','courses','learning_materials','course_enrollments','course_submissions','course_completions','privacy_requests','events','announcements','founders','channels','documents','channel_messages','news_posts','founder_invites','founder_meetings','message_reactions','channel_reads','notifications','project_members','project_milestones','event_rsvps','founder_meeting_rsvps','document_versions','reports','audit_events','activity_posts','activity_comments','activity_likes','direct_messages','direct_message_reads','investor_updates','investor_inquiries','inventory_items','member_learning_paths','teaching_track_assignments','classroom_assignments','classroom_assignment_submissions','officer_assignments','officer_work_items','officer_work_events'];
  if(founder())names.push('inventory_movements');
  if(admin())names.push('finance_entries','finance_reviews','finance_receipts','finance_monthly_reviews');
  else if(financeReportAccess())names.push('finance_monthly_reviews');
  if(scoped){
    const needed=new Set(['notifications',...(pageRefreshDependencies[targetPage]||[])]);
    for(const table of ['channels','channel_reads'])if(!Object.hasOwn(cache,table))needed.add(table);
    if(targetPage==='home'&&founder()){
      needed.add('founder_meetings');if(admin()){needed.add('finance_entries');needed.add('finance_reviews');needed.add('finance_receipts');needed.add('finance_monthly_reviews');}
    }
    if(targetPage==='home'&&admin())needed.add('reports');
    if(targetPage==='members'||targetPage==='classroom'||targetPage==='courses'&&!teacher())needed.delete('profiles');
    if(targetPage==='home'&&officerAccess())needed.add('officer_work_items');
    if(targetPage==='office'&&admin())needed.add('profiles');
    if(targetPage==='inventory'&&founder())needed.add('inventory_movements');
    if(profilesComplete&&targetPage!=='members'&&Date.now()-lastProfileRefreshAt<120000)needed.delete('profiles');
    for(let i=names.length-1;i>=0;i--)if(!needed.has(names[i]))names.splice(i,1);
  }
  const records=new Set(['profiles','projects','project_tasks','topics','replies','courses','learning_materials','events','announcements','founders','channels','documents','news_posts','founder_invites','founder_meetings','notifications','project_members','project_milestones','event_rsvps','founder_meeting_rsvps','document_versions','reports','audit_events','investor_updates','investor_inquiries','course_enrollments','course_submissions','course_completions','privacy_requests','inventory_items','inventory_movements','finance_entries','finance_reviews','member_learning_paths','teaching_track_assignments','classroom_assignments','classroom_assignment_submissions','officer_assignments','officer_work_items','officer_work_events','finance_receipts','finance_monthly_reviews']);
  const previews={channel_messages:120,direct_messages:120,activity_posts:50,activity_comments:1,activity_likes:1,message_reactions:1,notifications:100};
  const checkTeacherProfile=teacher()&&!admin()&&(!scoped||['teaching','getting-started'].includes(targetPage));
  const [results,teachingProfileResult]=await Promise.all([
    settledMapLimit(names,6,n=>requestWithDeadline(()=>records.has(n)?readRecords(n):read(n,q=>{
      if(n!=='channel_reads')q=q.order('created_at',{ascending:false});
      return Object.hasOwn(previews,n)?q.limit(previews[n]):q;
    }),16000,'These records took too long to load.')),
    checkTeacherProfile?db.from('teacher_profiles').select('*').eq('teacher_id',owner).maybeSingle():Promise.resolve({data:null,error:null})
  ]);
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  if(checkTeacherProfile){
    teacherProfileReady=!teachingProfileResult.error;
    teacherProfile=teacherProfileReady?teachingProfileResult.data:null;
    if(teachingProfileResult.error)console.error('teacher_profiles',teachingProfileResult.error);
  }else if(!scoped){teacherProfileReady=false;teacherProfile=null;}
  const failures=[];
  results.forEach((r,i)=>{if(r.status==='fulfilled')cache[names[i]]=r.value;else{
    if(schemaUnavailable(r.reason)){if(!Object.hasOwn(cache,names[i]))cache[names[i]]=[];}
    else failures.push(names[i]);
    console.error(names[i],r.reason);
  }});
  const succeeded=n=>results[names.indexOf(n)]?.status==='fulfilled'||Object.hasOwn(cache,n)&&!schemaUnavailable(results[names.indexOf(n)]?.reason);
  if(names.includes('member_learning_paths')){learningChoicesReady=succeeded('member_learning_paths');ownLearningTracks=validLearningTracks((cache.member_learning_paths||[]).find(x=>x.user_id===owner)?.tracks);}
  if(names.includes('classroom_assignments'))learningHubReady=['classroom_assignments','classroom_assignment_submissions','teaching_track_assignments','member_learning_paths'].every(succeeded);
  if(names.includes('profiles')&&results[names.indexOf('profiles')].status==='fulfilled'){lastProfileRefreshAt=Date.now();profilesComplete=true;}
  if(!cache.profiles)cache.profiles=[me];
  if(!profilesComplete&&targetPage==='home'){
    const ids=[...new Set((cache.activity_posts||[]).slice(0,50).map(p=>p.author_id).filter(Boolean))];
    if(ids.length){
      try{
        const result=await requestWithDeadline(()=>db.from('profiles').select('*').in('id',ids),8000,'Member names could not be loaded.');
        if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
        if(!result.error){const people=new Map((cache.profiles||[]).map(p=>[p.id,p]));for(const person of result.data||[])people.set(person.id,person);cache.profiles=[...people.values()];}
      }catch(error){console.error('Post authors',error);}
    }
  }
  if(['classroom','courses'].includes(targetPage)&&!profilesComplete){
    const ids=[...new Set((cache.courses||[]).map(c=>c.instructor_id).filter(Boolean))];
    if(ids.length){const people=await db.from('profiles').select('*').in('id',ids);if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;if(!people.error){const known=new Map((cache.profiles||[]).map(p=>[p.id,p]));for(const p of people.data||[])known.set(p.id,p);cache.profiles=[...known.values()];}}
  }
  if(names.includes('founders'))await detectFounderPortraits();
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  if(admin()&&(!scoped||targetPage==='admin')){
    const pending=await db.from('profiles').select('id',{count:'exact',head:true}).eq('membership_status','pending');
    if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
    if(pending.error)console.error('Pending application count',pending.error);
    else adminPendingCount=pending.count||0;
  }
  if(admin()&&names.includes('notifications')&&results[names.indexOf('notifications')].status==='fulfilled')receiveAdminApplications(cache.notifications);
  if(names.includes('notifications')&&succeeded('notifications')){
    if(memberNotificationPrimed){
      const latest=(cache.notifications||[]).find(n=>!n.read_at&&!knownNotificationIds.has(n.id)&&!(admin()&&n.kind==='application'));
      if(latest)showMemberAlert(latest);
    }
    memberNotificationPrimed=true;
  }
  if(names.includes('channels'))communityReady=succeeded('channels');
  if(names.includes('channel_reads'))enhancedReady=succeeded('channel_reads');
  if(names.includes('notifications')&&succeeded('notifications'))void refreshInboxUnreadCount();
  if(names.includes('activity_posts'))feedReady=succeeded('activity_posts');
  if(names.includes('direct_messages'))dmReady=succeeded('direct_messages');
  if(names.includes('learning_materials'))learningReady=succeeded('learning_materials');
  if(!scoped||['course_enrollments','course_submissions','course_completions'].every(n=>names.includes(n)))courseReady=['course_enrollments','course_submissions','course_completions'].every(succeeded);
  if(!scoped||names.includes('courses')){
    const [planningProbe,lifecycleProbe,seenProbe]=courseReady?await Promise.all([
      db.from('courses').select('submission_due_at').limit(1),
      db.from('courses').select('status').limit(1),
      db.from('course_submissions').select('seen_at').limit(1)
    ]):[{error:true},{error:true},{error:true}];
    if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
    coursePlanningReady=!planningProbe.error;
    courseLifecycleReady=!lifecycleProbe.error;
    courseSeenReady=!seenProbe.error;
  }
  if(!scoped||['teaching','classroom'].includes(targetPage))cache.course_roster=[];
  if(coursePlanningReady&&teacher()&&(!scoped||['teaching','classroom'].includes(targetPage))){
    try{
      for(let offset=0;;offset+=500){
        const roster=await db.rpc('teacher_course_roster').order('course_id').order('learner_id').range(offset,offset+499);
        if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
        if(roster.error)throw roster.error;
        cache.course_roster.push(...(roster.data||[]));
        if((roster.data||[]).length<500)break;
      }
    }catch(error){if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;console.error('teacher_course_roster',error);coursePlanningReady=false;cache.course_roster=[];}
  }
  if(teacher()&&learningHubReady&&(!scoped||targetPage==='teaching')){
    cache.learning_track_roster=[];cache.learning_track_roster_error='';
    try{for(let offset=0;;offset+=500){const result=await db.rpc('learning_track_roster').order('track').order('learner_id').range(offset,offset+499);if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;if(result.error)throw result.error;cache.learning_track_roster.push(...(result.data||[]));if((result.data||[]).length<500)break;}}catch(error){if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;console.error('Learning roster',error);cache.learning_track_roster=[];cache.learning_track_roster_error='The course student list could not be loaded. Your existing class rosters are still below.';}
  }
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  if(names.includes('privacy_requests'))privacyReady=succeeded('privacy_requests');
  if(names.includes('inventory_items')){
    inventoryReady=succeeded('inventory_items')&&(!founder()||succeeded('inventory_movements'));
    const {error:catalogError}=inventoryReady?await db.from('inventory_items').select('item_type').limit(1):{error:true};
    if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
    inventoryCatalogReady=!catalogError;
  }
  if(names.includes('finance_entries'))financeReady=admin()&&succeeded('finance_entries');
  if(names.includes('finance_reviews'))financeApprovalsReady=financeReady&&succeeded('finance_reviews');
  if(names.includes('finance_receipts'))financeAdminReady=officerReady&&succeeded('finance_receipts')&&succeeded('finance_monthly_reviews');
  if(['finance','finance-reports'].includes(targetPage)&&financeReportAccess())await loadFinanceMonthReport(generation);
  await refreshUnreadCounts();
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  if(targetPage==='feed'&&feedReady)await loadFeedPage(false);
  if(targetPage==='channels'&&communityReady&&activeChannelId)await loadChannelHistory(false);
  if(dmReady&&!dmUpgradeChecked)await loadDmCapabilities();
  if(targetPage==='messages'&&dmReady){if(dmInboxReady)await loadDmInbox();if(activePeerId)await loadDmThread(false);}
  if(targetPage==='members')await loadMemberDirectory();
  await loadAdvancedPage(targetPage,generation);
  await commerce?.load(targetPage);
  if(guidance){if(['getting-started','system-health'].includes(targetPage))await guidance.load(targetPage);else void guidance.load(targetPage).then(()=>{if(session?.user.id===owner&&generation===authGeneration&&workspacePageVersions.get(targetPage)===version&&page===targetPage&&!document.activeElement?.closest('#teacherProfileForm'))render();});}
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  await hydrateMedia();
  if(session?.user.id!==owner||generation!==authGeneration||workspacePageVersions.get(targetPage)!==version)return;
  if(page!==targetPage)return {failures};
  if(targetPage==='applications'&&admin())void loadAdminApplicationPages();
  if(previous!==accessSignature(me)){route();return;}
  if(targetPage==='notifications' && document.activeElement?.closest('#content')) { render(); return {failures}; }
  if(targetPage==='channels' && document.activeElement?.closest('#chatComposer')) { renderChatMessages(); return {failures}; }
  if(targetPage==='messages' && document.activeElement?.closest('#dmComposer')) {dmShowThreadUpdate();return {failures};}
  if(targetPage==='teaching' && document.activeElement?.closest('#teacherProfileForm')) return {failures};
  render();return {failures};
}
async function refreshChat() {
  if(networkOffline())return;
  if(document.hidden||!session || !clubAccess() || !communityReady) return;
  try { cache.channel_messages=await read('channel_messages',q=>q.order('created_at',{ascending:false}).limit(120));if(page==='channels'&&activeChannelId)await loadChannelHistory(false);await refreshUnreadCounts();await hydrateMedia();
    if(page==='channels') renderChatMessages();
  } catch(e) { console.error(e); }
}
async function loadPublic() {
  if (!db) return;
  try { cache.founders=(await readRecords('founders')).sort((a,b)=>a.sort_order-b.sort_order); } catch(e) { console.error(e); }
  await detectFounderPortraits();
  render();
}
async function detectFounderPortraits(){
  if(cache.founders?.length){founderPortraitReady=Object.hasOwn(cache.founders[0],'portrait_path');return;}
  const {error}=await db.from('founders').select('portrait_path').limit(1);
  founderPortraitReady=!error;
}
async function touchPresence(online=true) {
  if(networkOffline())return;
  if (!session || !db) return;
  const {error}=await db.from('profiles').update({last_seen_at:online?new Date().toISOString():null}).eq('id',session.user.id);
  if(error) console.error(error);
}
function dismissLoginWelcome(){
  loginWelcomeRequest++;
  clearTimeout(loginWelcomeTimer);loginWelcomeTimer=null;loginWelcomeOwner=null;
  const video=$('#loginWelcomeVideo'),dialog=$('#loginWelcome');
  if(video){video.onended=null;video.onerror=null;video.pause();try{video.currentTime=0;}catch{}}
  if(dialog?.open)dialog.close();
}
function showLoginWelcome(){
  const owner=session?.user.id,dialog=$('#loginWelcome'),video=$('#loginWelcomeVideo'),still=$('#loginWelcomeStill');
  if(!owner||!dialog||!still)return;
  dismissLoginWelcome();loginWelcomeOwner=owner;
  const request=loginWelcomeRequest;
  still.hidden=true;if(video)video.hidden=false;
  try{dialog.show();}catch{loginWelcomeOwner=null;return;}
  const active=()=>request===loginWelcomeRequest&&session?.user.id===owner&&loginWelcomeOwner===owner&&dialog.open;
  const showStill=(duration=1100)=>{
    if(!active())return;
    if(video){video.pause();video.hidden=true;}
    still.hidden=false;
    clearTimeout(loginWelcomeTimer);
    loginWelcomeTimer=setTimeout(()=>{if(active())dismissLoginWelcome();},duration);
  };
  if(!video||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){showStill();return;}
  video.onended=()=>showStill(400);
  video.onerror=()=>showStill();
  loginWelcomeTimer=setTimeout(()=>{if(active())showStill(400);},4200);
  try{video.play()?.catch(()=>showStill());}catch{showStill();}
}
function completeLoginWelcome(generation){
  if(generation!==authGeneration||!session||loginWelcomePendingOwner!==session.user.id)return;
  loginWelcomePendingOwner=null;showLoginWelcome();
}
// Guard requests during explicit sign-out; there is no app-imposed idle timeout.
function checkSessionExpiry(){return sessionEnding;}
function expireSession(message,prompt=true) {
  analytics?.reset();metrics?.reset();spaceMap?.reset();avatarStudio?.reset();sharedGlow?.reset();memberId?.reset();cardSwap?.reset();bento?.reset();memberWall?.reset();guidance?.reset();classroomView='overview';classroomPeoplePage=0;classroomProjectPage=0;classroomWorkPage=0;classroomTaskPage=0;
  if(!session||sessionEnding)return;
  sessionEnding=true;authStateRequest++;authFormEpoch++;authPersistentStorage.setItem(SIGNED_OUT_KEY,String(Date.now()));
  // Clear private UI and invalidate pending loads before waiting for any network.
  void touchPresence(false).catch(console.error);
  close();pendingProtectedPage='';page='home';history.replaceState(null,'','#home');
  void signedIn(null).catch(console.error);render();
  void db.auth.stopAutoRefresh().catch(console.error);
  sessionSignOutPromise=db.auth.signOut({scope:'local'}).then(({error})=>{if(error)console.error('Session sign-out failed',error);}).catch(console.error).finally(clearSavedAuthTokens);
  if(prompt){signInDialog('signin');show(message);}
}
function handleAuthStorageChange(event){
  if(event.key!==SIGNED_OUT_KEY||!event.newValue)return;
  sessionEnding=true;authStateRequest++;authFormEpoch++;close();void signedIn(null).catch(console.error);void db.auth.stopAutoRefresh().catch(console.error);
}
function handleAuthStateChange(_event,newSession){
  if(_event==='PASSWORD_RECOVERY'){
    recoveryRedirecting=true;
    // Recovery belongs to the isolated password page, never a workspace login.
    if(newSession)setTimeout(()=>{
      clearSavedAuthTokens();
      const target=new URL('reset-password.html',location.origin+location.pathname);
      target.hash=new URLSearchParams({access_token:newSession.access_token,refresh_token:newSession.refresh_token,token_type:'bearer',type:'recovery'}).toString();
      location.replace(target.href);
    },0);
    return;
  }
  if(recoveryRedirecting)return;
  // A delayed refresh must not reopen a workspace after explicit sign-out.
  if(sessionEnding&&newSession)return;
  const request=++authStateRequest;
  if(newSession?.user.id!==session?.user.id)setTimeout(()=>{
    if(request===authStateRequest&&newSession?.user.id!==session?.user.id)void signedIn(newSession);
  },0);
}
async function signedIn(newSession,showWelcome=false) {
  if(newSession&&recoveryRedirecting)return;
  if(newSession&&sessionEnding&&!showWelcome)return;
  if(newSession&&!showWelcome&&newSession.user.id===session?.user.id&&checkSessionExpiry())return;
  const previousOwner=session?.user.id;
  if(!newSession||previousOwner&&previousOwner!==newSession.user.id)spaceClearDrafts(previousOwner);
  advancedReady=false;advancedChecked=false;advancedPreferenceTask=null;advancedLoadError='';advancedPreferences={muted_categories:[],popups:true,sound:false,push_enabled:true};dmAssets={peer:null,pins:[],files:[],total:0};dmAssetsPage=0;spaceEventSummaries=new Map();activeMeetingId=null;advancedMeetingPage=0;advancedClassPage=0;advancedSessionPage=0;advancedProjectPage=0;advancedNotificationPage=0;advancedNotificationFilter='all';spaceEventPage=0;spaceEventRosterSearch='';spaceEventRosterPage=0;advancedBoardPages={};
  if(newSession&&showWelcome){authPersistentStorage.removeItem(SIGNED_OUT_KEY);sessionEnding=false;void db.auth.startAutoRefresh().catch(console.error);}
  const generation=++authGeneration;
  clearWorkspaceLoads();
  if(!newSession||loginWelcomePendingOwner&&loginWelcomePendingOwner!==newSession.user.id)loginWelcomePendingOwner=null;
  if(!newSession||loginWelcomeOwner&&loginWelcomeOwner!==newSession.user.id)dismissLoginWelcome();
  if(showWelcome&&newSession?.user.id)loginWelcomePendingOwner=newSession.user.id;
  closeImageViewer(false);
  if($('#workspaceSearchInput'))close();
  adminSecurity?.reset();
  session=newSession;commerce?.reset();certification?.reset();
  officerReady=false;officerAccessChecked=false;ownOfficerRoles=[];financeAdminReady=false;financeReport=null;financeReportRows=[];financeReportError='';
  learningChoicesReady=false;learningHubReady=false;ownLearningTracks=[];teachingStudentSearch='';teachingStudentTrack='all';teachingStudentPage=0;
  resetMemberDirectory();orgChart?.reset();
  me=null;cache={};applicationAnswersReady=false;workspaceLoading=!!session;workspaceHydrating=!!session;workspaceLoadError='';
  if(spaceHomeOwner!==session?.user.id){spaceHomeOwner=session?.user.id;spaceHomeSection='overview';}
  communityReady=false;enhancedReady=false;feedReady=false;dmReady=false;mediaReady=false;avatarReady=false;roleReady=false;learningReady=false;courseReady=false;coursePlanningReady=false;courseLifecycleReady=false;courseSeenReady=false;teacherProfileReady=false;teacherProfile=null;privacyReady=false;inventoryReady=false;inventoryCatalogReady=false;financeReady=false;financeApprovalsReady=false;mediaUrls.clear();
  inboxUnreadCount=null;inboxCountRequest++;dismissMemberAlert();memberDeferredNotification=null;memberNotificationPrimed=false;
  unreadCounts={channels:{},direct_messages:{},direct_peers:[],direct_total:0};unreadCountsReady=false;
  for(const draft of dmDrafts.values())clearDmDraftFile(draft);
  dmDrafts.clear();dmLatestMessages.clear();dmThreadCoveredNotices.clear();dmReplyRows.clear();dmPeerReceipts.clear();dmReactionRows=[];dmUpgradeChecked=false;dmRepliesReady=false;dmReactionsReady=false;dmInboxReady=false;dmReceiptsReady=false;dmReceiptsChecked=false;dmInboxOffset=0;dmInboxMore=false;dmInboxLoading=false;dmHasMore=false;dmEarlierLoading=false;dmReactionInFlight.clear();dmSearchTerm='';dmSearchBusy=false;dmSearchError='';dmListView='chats';dmEmojiOpen=false;dmSearchOpen=false;dmSearchRows=[];dmSearchRequest++;dmReadInFlight.clear();dmAtomicReads=null;dmReadError='';unreadCountRequest++;dmSendingPeers.clear();dmFilterTerm='';dmListScrollTop=0;activePeerId=null;dmRequest++;
  applicationVerification=new Map();applicationsOwner=null;feedOwner=null;channelHistoryId=null;dmThreadPeer=null;
  applicationRows=[];approvedAccountRows=[];channelHistoryRows=[];dmThreadRows=[];
  authReady=!session;
  clearInterval(pollTimer); clearInterval(presenceTimer);
  clearInterval(chatTimer);clearInterval(adminAlertTimer);dismissAdminAlert();
  adminPendingCount=0;adminAlertsInitialized=false;adminSeenApplicationIds=new Set();adminAlertPolling=false;
  if(chatRealtime) { void db.removeChannel(chatRealtime).catch(console.error); chatRealtime=null; }
  if(memberNoticeRealtime) { void db.removeChannel(memberNoticeRealtime).catch(console.error); memberNoticeRealtime=null; }
  if(generation!==authGeneration)return;
  if(!separateAccountTab)void window.InnovateXPush?.authChanged(session?.user.id||null,db).then(()=>{if(page==='notifications')render();}).catch(error=>{console.error('Push state',error);if(!session)show(error.message);});
  if(session) {
    render();
    pendingEmail=''; sessionStorage.removeItem('innovatex.pendingEmail');sessionStorage.removeItem('innovatex.pendingAuthMode');
    let profile;
    try{profile=await requestWithDeadline(()=>db.from('profiles').select('*').eq('id',newSession.user.id).single(),15000,'The account check took too long. Please retry.');}
    catch(error){profile={data:null,error};}
    const {data,error}=profile;
    if(generation!==authGeneration)return;
    if(error||!data) { loginWelcomePendingOwner=null;workspaceLoading=false;workspaceHydrating=false;workspaceLoadError='We could not check your account access. Please retry.';authReady=true;render();fail(error||Error(workspaceLoadError)); return; }
    me=data;
    if(adminSecurity&&!await adminSecurity.check(me)){
      if(generation!==authGeneration)return;
      workspaceLoading=false;workspaceHydrating=false;authReady=true;close();render();return;
    }
    if(generation!==authGeneration)return;
    loadCalendarPreferences();
    if(!approved())await hydrateOwnApplicationReason();
    if(generation!==authGeneration)return;
    roleReady='application_type' in me;
    if(roleReady){
      if(!approved()&&['pending','rejected'].includes(me.membership_status)&&sessionStorage.getItem('innovatex.pendingType')){
        const {error:typeError}=await db.rpc('set_application_type',{p_type:pendingType});
        if(generation!==authGeneration)return;
        if(typeError)fail(typeError);else me.application_type=pendingType;
      }
      sessionStorage.removeItem('innovatex.pendingType');pendingType='member';
    }
    workspaceLoading=false;authReady=true;
    if(approved())void touchPresence().catch(console.error);
  } else { me=null;applicationAnswersReady=false;roleReady=false;courseReady=false;coursePlanningReady=false;courseLifecycleReady=false;courseSeenReady=false;teacherProfileReady=false;teacherProfile=null;privacyReady=false;inventoryReady=false;inventoryCatalogReady=false;financeReady=false;financeApprovalsReady=false;cache={};mediaUrls.clear(); await loadPublic(); }
  if(session&&!approved()&&!['about','founders','investors','application','privacy'].includes(page)){page='application';history.replaceState(null,'','#application');}
  if(investor()&&!['home','about','founders','investors','investor-portal','privacy','role-updates','notifications','getting-started'].includes(page)){page='investor-portal';history.replaceState(null,'','#investor-portal');}
  if(page==='founder-room'&&!founder()) {page='founders';history.replaceState(null,'','#founders');}
  if(['finance','finance-review'].includes(page)&&!admin()){page='home';history.replaceState(null,'','#home');}
  if(page==='finance-review'&&admin()){page='finance';history.replaceState(null,'','#finance');}
  if(pendingProtectedPage&&clubAccess()){
    history.replaceState(null,'','#'+pendingProtectedPage);
    pendingProtectedPage='';
  }
  if(generation!==authGeneration)return;
  route();completeLoginWelcome(generation);
  if(session)void finishWorkspaceSignIn(generation).catch(error=>{
    if(generation!==authGeneration)return;
    if(workspaceHydrating)workspaceLoadError='Your account is signed in, but we could not load the workspace. Please retry.';
    workspaceHydrating=false;render();fail(error);
  });
}
async function finishWorkspaceSignIn(generation){
    if(generation!==authGeneration)return;
    // Course setup is optional workspace data, never part of the OTP exchange.
    const learningPath=loadOwnLearningPath(generation);
    if(!approved()){
      await learningPath;
      if(generation!==authGeneration)return;
      workspaceHydrating=false;render();pollTimer=setInterval(refreshVisiblePage,45000);return;
    }
    await hydrateOwnApplicationReason();
    if(generation!==authGeneration)return;
    await Promise.all([learningPath,refreshVisiblePage({force:true})]);
    if(generation!==authGeneration)return;
    // Other pages load only when opened, rather than preloading the workspace.
    workspaceHydrating=false;
    if(learningSelectionRequired())route();else render();
    if(generation!==authGeneration)return;
    workspaceHydrating=false;render();
    pollTimer=setInterval(refreshVisiblePage,45000+Math.floor(Math.random()*15000));
    if(approved()){
      presenceTimer=setInterval(()=>{if(!document.hidden)void touchPresence();},20000);
      if(clubAccess())chatTimer=setInterval(()=>{if(document.hidden||networkOffline())return;if(page==='messages'){if(activePeerId&&!dmThreadLoading&&!dmEarlierLoading)void loadDmThread();void refreshUnreadCounts();}else if(page==='channels')void refreshChat();},9000);
    }
    if(communityReady && clubAccess()) chatRealtime=db.channel('innovatex-chat')
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'channel_messages'},refreshChat).subscribe();
    if(approved()){
      memberNoticeRealtime=db.channel(`innovatex-inbox-${session.user.id}`)
        .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:`user_id=eq.${session.user.id}`},payload=>{
          const notification=payload.new;
          if(admin()&&notification?.kind==='application'&&notification.target_type==='application'){
            receiveAdminApplications([notification]);mergeAdminNotifications([notification]);
            void refreshAdminAlerts();
          }else receiveMemberNotification(notification);
        }).subscribe();
    }
    if(admin()){void refreshAdminAlerts();adminAlertTimer=setInterval(()=>{if(!document.hidden)void refreshAdminAlerts();},10000);}
}
async function init() {
  if(startupRecovery){const target=new URL('reset-password.html',location.origin+location.pathname);target.hash=startupAuthHash;location.replace(target.href);return;}
  document.querySelectorAll('#nav a[data-page]').forEach(a=>{const slot=a.querySelector('span');if(slot)slot.innerHTML=iconSvg(a.dataset.page);});
  let savedTheme='';try{savedTheme=localStorage.getItem('innovatex.theme')||'';}catch{}
  try{adminSoundEnabled=localStorage.getItem('innovatex.adminSound')==='on';}catch{}
  document.documentElement.dataset.theme=savedTheme==='dark'?'dark':'light';
  $('#themeButton').onclick=()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('innovatex.theme',next);}catch{}updateThemeButton();};
  updateThemeButton();
  mobileWorkspace=window.SpaceMobile?.create({get:mobileWorkspaceState,esc,icon:name=>iconSvg(name==='more'?'menu':name),menu:setSidebarOpen,viewportChange:updateWorkspaceNavigation,action:action=>{if(action==='theme')$('#themeButton').click();else if(action==='accounts')accountsDialog();else if(action==='memberId'){if(memberId)memberId.open();else show('Reload SPACE to open your member ID.');}else if(action==='sound')$('#adminSoundButton').click();else if(action==='signout')void signOut();else if(action==='signin')signInDialog('signin');}})||null;
  $('#todayLabel').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  $('#menuBtn').onclick=()=>setSidebarOpen(!$('#sidebar').classList.contains('open'));
  $('#sidebar').addEventListener('click',e=>{
    if(e.target.closest('a[href],button[data-action]'))setSidebarOpen(false);
  });
  document.addEventListener('click',e=>{
    if($('#sidebar').classList.contains('open')&&!e.target.closest('#sidebar,#menuBtn,#mobileNav'))setSidebarOpen(false);
  });
  $('#installAppButton').onclick=installInnovateX;
  updateInstallButton();
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();
    deferredInstallPrompt=event;
    updateInstallButton();
  });
  window.addEventListener('appinstalled',()=>{deferredInstallPrompt=null;updateInstallButton();show('SPACE is ready on your home screen.');});
  window.addEventListener('innovatexpush',()=>{if(session){void refreshInboxUnreadCount();void refreshVisiblePage();}});
  $('#modal').addEventListener('click',e=>{ if(e.target===$('#modal')) close(); });
  $('#modal').addEventListener('close',e=>{if(!e.currentTarget.open)e.currentTarget.querySelector('.drive-material-viewer')?.remove();});
  $('.modal-close').onclick=close;
  setupImageViewer();
  updateDmViewport();
  window.visualViewport?.addEventListener('resize',updateDmViewport);
  window.visualViewport?.addEventListener('scroll',updateDmViewport);
  window.addEventListener('beforeprint',prepareCalendarPrint);
  window.addEventListener('afterprint',()=>{document.body.classList.remove('finance-printing','space-document-printing');const list=$('#calendarPrintList');if(list)list.innerHTML='';});
  window.addEventListener('hashchange',route);
  $('#authButton').onclick=()=>session ? signOut() : signInDialog();
  $('#loginWelcomeSkip')?.addEventListener('click',dismissLoginWelcome);
  $('#loginWelcome')?.addEventListener('cancel',event=>{event.preventDefault();dismissLoginWelcome();});
  $('#loginWelcome')?.addEventListener('close',dismissLoginWelcome);
  document.addEventListener('click',actions);
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openWorkspaceSearch();return;}
    const homeTab=spaceHomeKeyboardTarget(e,e.target.closest?.('[data-home-tab]'));
    if(homeTab&&page==='home'&&approved()){e.preventDefault();activateSpaceHomeSection(homeTab);return;}
    if(calendarKeyboard(e))return;
    if(memberDirectoryKeyboard(e))return;
    if(e.target.id==='workspaceSearchInput'||e.target.closest?.('.workspace-search-results')){
      const input=$('#workspaceSearchInput'),rows=[...document.querySelectorAll('.workspace-search-result')],current=rows.indexOf(document.activeElement);
      if(e.key==='ArrowDown'){e.preventDefault();rows[Math.min(current+1,rows.length-1)]?.focus();return;}
      if(e.key==='ArrowUp'){e.preventDefault();if(current<=0)input?.focus();else rows[current-1]?.focus();return;}
      if(e.key==='Enter'&&e.target===input){e.preventDefault();rows[0]?.click();return;}
    }
    if(e.target.id==='dmBody'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
      e.preventDefault();e.target.form?.requestSubmit();return;
    }
    const tab=e.target.closest?.('.teaching-tabs [role="tab"]');
    if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    const tabs=[...tab.parentElement.querySelectorAll('[role="tab"]')];
    const current=tabs.indexOf(tab);
    const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(current+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    e.preventDefault();tabs[next]?.click();
  });
  document.addEventListener('submit',submit);
  document.addEventListener('scroll',e=>{
    if(e.target.id==='dmStream'&&page==='messages'&&activePeerId&&dmPage===0)void markDmRead(activePeerId);
  },true);
  document.addEventListener('input',e=>{advancedInput(e);if(e.target.id==='workspaceSearchInput')updateWorkspaceSearch(e.target.value);
    if(e.target.id==='memberSearch')memberDirectorySearch(e.target);
    if(e.target.id==='dmFilter'){dmFilterTerm=e.target.value;const term=dmFilterTerm.toLowerCase();document.querySelectorAll('.dm-peer').forEach(b=>b.hidden=!b.querySelector('strong')?.textContent.toLowerCase().includes(term));}
    if(e.target.id==='dmBody'&&activePeerId){dmDraftFor(activePeerId).text=e.target.value;resizeDmTextarea(e.target);}
    if(e.target.id==='inventorySearch'){inventorySearchTerm=e.target.value;applyInventorySearch();}
  });
  document.addEventListener('change',e=>{
    if(commerce?.change(e.target))return;
    if(advancedChange(e))return;
    if(e.target.name==='assignment'&&e.target.form?.dataset.kind==='officerWork'){const position=String(e.target.value).split('|')[1],kind=e.target.form.elements.kind;if(kind)kind.innerHTML=['task',officerPositions.find(p=>p[0]===position)?.[3]||'project_plan'].map(value=>`<option value="${value}">${value.replaceAll('_',' ')}</option>`).join('');}
    if(e.target.dataset.memberSetting){memberDirectoryChange(e.target);return;}
    if(e.target.id?.startsWith('calendar')&&(e.target.dataset.calendarSetting||['calendarJump','calendarMonthJump','calendarYearJump'].includes(e.target.id))){calendarChange(e.target);return;}
    if(e.target.name==='dm_image'&&activePeerId&&e.target.form?.dataset.peer===activePeerId){
      const file=e.target.files?.[0];
      if(file){
        if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||file.size<1||file.size>5242880){e.target.value='';show('Choose a JPG, PNG, WebP or GIF image up to 5 MB.');return;}
        const draft=dmDraftFor(activePeerId);
        draft.document=null;draft.documentPath=null;draft.documentMime=null;draft.token=null;draft.imagePath=null;clearDmDraftFile(draft);draft.file=file;draft.url=URL.createObjectURL(file);
        render();
      }
      return;
    }
    if(e.target.name==='chat_image'){const label=$('#chatImageName');if(label){label.textContent=e.target.files?.[0]?.name||'';label.hidden=!e.target.files?.length;}}
    if(e.target.name==='movement_kind'&&e.target.closest('form[data-kind="inventoryMovement"]')){const member=$('#movementMember'),input=member?.querySelector('select'),needsMember=['check_out','return','issue_stock'].includes(e.target.value);if(member&&input){member.hidden=!needsMember;input.disabled=!needsMember;input.required=needsMember;if(needsMember)input.innerHTML=movementMemberOptions(e.target.form.elements.item_id.value,e.target.value);}}
  });
  if(!startupAuthCallback)route();
  if(!db) return;
  window.addEventListener('storage',handleAuthStorageChange);
  db.auth.onAuthStateChange(handleAuthStateChange);
  const {data,error}=await db.auth.getSession();
  if(error){route();fail(error);}else await signedIn(data.session,!!data.session&&startupAuthCallback);
  if(separateAccountTab&&!/[?&]account=separate(?:&|$)/.test(location.search||''))history.replaceState(null,'',accountTabUrl(true));
  if(separateAccountTab&&!session&&!error&&!$('#modal').open)signInDialog('signin');
  window.addEventListener('focus',checkSessionExpiry);
  window.addEventListener('pageshow',event=>{if(sessionEnding&&!session)signInDialog('signin');else if(!checkSessionExpiry()&&event.persisted&&session)void signedIn(session);});
  document.addEventListener('visibilitychange',()=>{
    if(checkSessionExpiry())return;
    if(!session)return;
    if(document.hidden){if(approved())void touchPresence(false);return;}
    if(adminDeferredAlert)showAdminAlert(adminDeferredAlert.title,adminDeferredAlert.message);
    if(memberDeferredNotification&&(cache.notifications||[]).some(n=>n.id===memberDeferredNotification.id&&!n.read_at))showMemberAlert(memberDeferredNotification);
    if(approved())void touchPresence();
    void refreshInboxUnreadCount();
    void refreshVisiblePage();
    if(page==='channels')void refreshChat();
    if(admin())void refreshAdminAlerts();
  });
  window.addEventListener('pagehide',()=>{if(!session)return;dismissLoginWelcome();closeImageViewer(false);close();workspaceLoading=true;$('#content').innerHTML=workspaceSkeleton(page,{account:true});});
  window.addEventListener('offline',()=>{updateNetworkStatus();if(session&&!pageDataReady())render();});
  window.addEventListener('online',()=>{updateNetworkStatus();if(session)void refreshVisiblePage({force:true});});
}
function updateInstallButton(){
  $('#installAppButton').hidden=window.matchMedia?.('(display-mode: standalone)').matches===true||navigator.standalone===true;
}
async function installInnovateX(){
  if(deferredInstallPrompt){
    const prompt=deferredInstallPrompt;deferredInstallPrompt=null;
    try{
      await prompt.prompt();
      const choice=await prompt.userChoice;
      if(choice?.outcome==='accepted')show('SPACE is being added to your device.');
    }catch(error){console.error('Install prompt unavailable',error);}
    return;
  }
  const iphone=/iPad|iPhone|iPod/i.test(navigator.userAgent);
  const directions=iphone?
    '<li>Open this page in Safari.</li><li>Tap the Share button, then <strong>Add to Home Screen</strong>.</li><li>Choose <strong>Open as Web App</strong> if shown, then tap Add.</li>':
    '<li>Open your browser menu while viewing this page.</li><li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li><li>Confirm the SPACE icon and name.</li>';
  modal(`<span class="eyebrow">SPACE ON YOUR PHONE</span><h2>Install the club app</h2><p>Keep SPACE on your home screen and open it without a browser tab.</p><ol class="install-steps">${directions}</ol><p class="subtle">Chats, courses, account approvals and shared files still need an internet connection.</p>`);
}
function updateThemeButton(){const dark=document.documentElement.dataset.theme==='dark';$('#themeButton').textContent=dark?'☀':'☾';$('#themeButton').setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');}

function updateDmViewport(){
  const viewport=window.visualViewport,style=document.documentElement?.style;
  if(!viewport||!style||viewport.scale!==1)return;
  const stream=$('#dmStream'),atBottom=stream&&stream.scrollHeight-stream.scrollTop-stream.clientHeight<96;
  style.setProperty('--dm-viewport-top',Math.round(viewport.offsetTop+64)+'px');
  style.setProperty('--dm-viewport-height',Math.max(120,Math.round(viewport.height-64))+'px');
  if(page==='messages'&&atBottom)requestAnimationFrame(()=>{if(stream.isConnected)stream.scrollTop=stream.scrollHeight;});
}
function setSidebarOpen(open){
  $('#sidebar').classList.toggle('open',open);
  $('#menuBtn').setAttribute('aria-expanded',String(open));
  $('#menuBtn').setAttribute('aria-label',open?'Close menu':'Open menu');
  mobileWorkspace?.menuState(open);
}
function route() {
  const requested=location.hash.slice(1).split('/')[0] || 'home';page=pages.includes(requested)?requested:'home';
  if(page==='classroom'&&!location.hash.slice(1).split('/')[1]&&!activeCourseId){page='courses';history.replaceState(null,'','#courses');}
  if(page==='project-board'&&!location.hash.slice(1).split('/')[1]&&!activeProject){page='projects';history.replaceState(null,'','#projects');}
  if(page==='org-chart'&&session&&authReady&&!clubAccess()){page='home';history.replaceState(null,'','#home');}
  if(['space-map','avatar-studio'].includes(page)&&$('#modal')?.open)close();
  if(learningSelectionRequired()&&!['courses','privacy','application','role-updates','notifications','shop','cart','orders','getting-started','chapter-offices'].includes(page)){page='courses';history.replaceState(null,'','#courses');}
  if(page==='classroom'){const [,id,tab]=location.hash.slice(1).split('/');if(id&&id!==activeCourseId){classroomPeoplePage=0;classroomProjectPage=0;classroomWorkPage=0;classroomTaskPage=0;advancedClassPage=0;advancedSessionPage=0;}activeCourseId=id||activeCourseId;classroomView=classroomTabAliases[tab]||(['overview','learn','work','sessions','students','certificates'].includes(tab)?tab:'overview');}
  if(page==='meeting-room')activeMeetingId=location.hash.slice(1).split('/')[1]||activeMeetingId;
  if(page==='project-board')activeProject=location.hash.slice(1).split('/')[1]||activeProject;
  if(page==='calendar'){
    const [,date,view]=location.hash.slice(1).split('/'),parsed=calendarParseDay(date);
    if(parsed){calendarSelected=parsed;calendarMonth=new Date(parsed.getFullYear(),parsed.getMonth(),1);calendarAgendaPage=0;}
    if(calendarViews.includes(view))calendarView=view;
  }
  const protectedGuestPage=!session&&!['home','about','founders','investors','privacy'].includes(page);
  if(protectedGuestPage){
    page='home';
    if(authReady||!configured){
      const [,date,view]=location.hash.slice(1).split('/');
      pendingProtectedPage=requested==='calendar'&&calendarParseDay(date)?`calendar/${date}/${calendarViews.includes(view)?view:'month'}`:requested==='chapters'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(date||'')&&date.length<=48?`chapters/${date}`:requested==='shop'&&date==='3d-printing'?'shop/3d-printing':['members','shop','orders','chapter-admin','chapter-offices'].includes(requested)&&memberProfileId(date)?`${requested}/${date}`:requested;
      history.replaceState(null,'','#home');
    }
  }else if(!session&&authReady)pendingProtectedPage='';
  if(session&&!approved()&&!['about','founders','investors','application','privacy'].includes(page)){page='application';history.replaceState(null,'','#application');}
  if(investor()&&!['home','about','founders','investors','investor-portal','privacy','role-updates','notifications','getting-started'].includes(page)){page='investor-portal';history.replaceState(null,'','#investor-portal');}
  if(page==='investor-portal'&&authReady&&!investor()&&!admin()){page='investors';history.replaceState(null,'','#investors');}
  if(page==='teaching'&&authReady&&!teacher()){page=clubAccess()?'courses':'home';history.replaceState(null,'','#'+page);}
  if(['finance','finance-review'].includes(page)&&authReady&&!admin()){page='home';history.replaceState(null,'','#home');}
  if(page==='finance-review'&&admin()){page='finance';history.replaceState(null,'','#finance');}
  if(['officers','shop-admin','order-desk'].includes(page)&&authReady&&!admin()){page='home';history.replaceState(null,'','#home');}
  if(officerAccessChecked&&(page==='office'&&!officerAccess()||page==='finance-reports'&&!financeReportAccess())){page='home';history.replaceState(null,'','#home');}
  if(page==='founder-room'&&authReady&&!founder()){page='founders';history.replaceState(null,'','#founders');show('Founder access required.');}
  if(['admin','applications','moderation','system-health','chapter-admin','data-center'].includes(page)&&authReady&&!admin()){page='home';history.replaceState(null,'','#home');}
  if(page==='messages'){const peer=location.hash.slice(1).split('/')[1]||'';const next=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(peer)?peer:null;if(next!==activePeerId){activePeerId=next;dmRequest++;dmSearchRequest++;dmThreadLoading=false;dmEarlierLoading=false;dmSearchOpen=false;dmSearchBusy=false;dmReactionTarget=null;dmEmojiOpen=false;}}
  setSidebarOpen(false);
  if(session&&authReady&&approved()&&!workspaceHydrating)void refreshVisiblePage({force:true});
  render();
  if(protectedGuestPage&&(authReady||!configured))signInDialog('signin');
  if(!networkOffline()&&page==='applications'&&admin())void loadAdminApplicationPages();
  if(!networkOffline()&&page==='feed'&&feedReady)void loadFeedPage();
  if(!networkOffline()&&page==='channels'&&communityReady&&activeChannelId)void loadChannelHistory();
  if(!networkOffline()&&page==='messages'&&dmReady){if(dmInboxReady)void loadDmInbox().then(()=>{if(page==='messages'&&!activePeerId)render();});if(activePeerId)void loadDmThread();}
}
function render() {
  if(page!=='org-chart'||!clubAccess()||adminSecurity?.blocked)orgChart?.connect(null);
  const retainedOrgChart=page==='org-chart'&&clubAccess()?$('#spaceOrgChart'):null;
  chapters?.sync();chapterOps?.sync();dataCenter?.sync();
  updateNetworkStatus();
  const ownProfile=$('#myProfileLink');if(ownProfile&&session?.user.id)ownProfile.href='#members/'+session.user.id;
  if(adminSecurity?.blocked){
    updateWorkspaceNavigation();
    $('#content').innerHTML=adminSecurity.view();
    $('#authButton').textContent='Sign out';
    $('#pageCrumb').textContent='Administrator verification';
    return;
  }
  memberId?.check();
  const compactHome=page==='home'&&!!session&&approved();
  const homeFocus=compactHome&&document.activeElement?.closest?.('.space-home')?document.activeElement.dataset:null;
  const memberFocus=page==='members'&&document.activeElement?.id==='memberSearch'?{start:document.activeElement.selectionStart,end:document.activeElement.selectionEnd}:null;
  const previousDmStream=page==='messages'?$('#dmStream'):null;
  const previousDmList=page==='messages'?$('.dm-list'):null;
  if(previousDmList&&!$('#content .dm-layout.thread-open'))dmListScrollTop=previousDmList.scrollTop;
  const sameDmThread=previousDmStream?.dataset.peer===activePeerId&&Number(previousDmStream.dataset.page)===dmPage;
  const dmWasAtBottom=sameDmThread&&previousDmStream.scrollHeight-previousDmStream.scrollTop-previousDmStream.clientHeight<96;
  const dmScrollTop=sameDmThread?previousDmStream.scrollTop:0;
  $('#workspaceSearchButton')?.setAttribute('aria-label',clubAccess()?'Search workspace':'Find a page');
  $('#authButton').textContent=session?'Sign out':'Join / sign in';
  const accountsButton=$('#accountsButton');if(accountsButton){accountsButton.hidden=!session&&!separateAccountTab;accountsButton.title=separateAccountTab?'Accounts · separate account tab':'Accounts';accountsButton.setAttribute('aria-label',session?'Accounts: '+(session.user.email||me?.full_name||'signed in'):'Accounts');}
  const storeLink=$('#memberStoreButton');if(storeLink)storeLink.hidden=!clubAccess();
  $('#connectionLabel').textContent=!configured?'Setup required':session&&!approved()?'Application pending':investor()?'Investor portal live':session?'Member workspace live':'Public preview';
  $('#accountBadge').hidden=!approved();$('#accountBadge').innerHTML=approved()?roleBadge(me):'';
  $('#pageCrumb').textContent=workspacePageInfo[page]?.title||'Home';
  updateWorkspaceNavigation();
  $('#guestSidebarCta').hidden=!!session||configured&&!authReady;
  const online=(cache.profiles||[]).filter(p=>p.last_seen_at&&Date.now()-new Date(p.last_seen_at).getTime()<65000).length;
  $('#onlineBadge').textContent=profilesComplete?online:'—';
  updateInboxIndicators();
  updateAdminAlertControls();
  mobileWorkspace?.sync();
  const pendingFinance=admin()&&financeApprovalsReady?(cache.finance_entries||[]).filter(x=>financeStatus(x)==='pending').length:0;
  const financeBadge=$('#financeReviewBadge');if(financeBadge){financeBadge.textContent=pendingFinance;financeBadge.hidden=!pendingFinance;}
  const unreadDm=unreadCountsReady?unreadCounts.direct_total:(cache.direct_messages||[]).filter(m=>m.recipient_id===session?.user.id&&(!((cache.direct_message_reads||[]).find(r=>r.peer_id===m.sender_id))||new Date(m.created_at)>new Date((cache.direct_message_reads||[]).find(r=>r.peer_id===m.sender_id).last_read_at))).length;
  $('#dmBadge').textContent=unreadDm;$('#dmBadge').hidden=!unreadDm;
  if(workspaceLoadError||workspaceLoading||workspaceHydrating&&!learningSelectionRequired()&&!(pageRefreshDependencies[page]||[]).every(name=>Object.hasOwn(cache,name))){
    $('#content').classList.remove('dm-view');
    analytics?.sync(null);metrics?.sync(null);spaceMap?.sync(null);avatarStudio?.sync(null);sharedGlow?.sync(null);window.SpaceChatWaves?.sync(null);memberWall?.sync(null);bento?.sync(null);cardSwap?.sync(null);
    const load=workspacePageLoads.get(page);
    $('#content').innerHTML=workspaceLoadError?`<section class="workspace-start"><h1>Let’s open your workspace</h1><p>${esc(workspaceLoadError)}</p><button class="button" data-action="retryWorkspace">Retry account check</button></section>`:workspaceSkeleton(page,{account:workspaceLoading,slow:load?.slow,error:load?.status==='error'});
    return;
  }
  const load=workspacePageLoads.get(page);
  if(session&&approved()&&load&&!load.hadData&&['loading','offline','error'].includes(load.status)&&!learningSelectionRequired()){
    analytics?.sync(null);metrics?.sync(null);spaceMap?.sync(null);avatarStudio?.sync(null);sharedGlow?.sync(null);window.SpaceChatWaves?.sync(null);memberWall?.sync(null);bento?.sync(null);cardSwap?.sync(null);$('#content').classList.remove('dm-view');$('#content').innerHTML=workspaceSkeleton(page,{slow:load.slow,error:load.status==='error'});return;
  }
  const views={'data-center':()=>dataCenter.view(),chapters:()=>chapters.view(),'chapter-admin':()=>chapterOps.view(),'chapter-offices':()=>chapterOps.view(),'space-map':()=>spaceMap?.view()||head('COMMUNITY','SPACE Map','Reload SPACE to open the map.'),'avatar-studio':()=>avatarStudio?.view()||head('YOUR SPACE','Avatar studio','Reload SPACE to open the studio.'),'getting-started':()=>guidance?.welcome()||head('WELCOME','Getting started','Reload SPACE to open your welcome guide.'),'system-health':()=>admin()?(guidance?.healthView()||head('ADMINISTRATION','System health','Reload SPACE to open the checks.')):'',...Object.fromEntries(['shop','cart','orders','order-desk','shop-admin','role-updates'].map(name=>[name,()=>commerce?commerce.render(name):head('WORKSPACE','Please reload SPACE','The shop and role update tools could not download. Check your connection and reload.')])),classroom:classroomWorkspace,'meeting-room':advancedMeetingWorkspace,'project-board':advancedProjectWorkspace,home,about,founders,investors,'investor-portal':investorPortal,admin:adminDashboard,privacy,application,applications,moderation,notifications,members,'org-chart':orgChartPage,messages,feed,channels,library,news,projects,inventory,finance,'finance-review':financeReview,'finance-reports':financeReportsPage,officers:officersPage,office:officePage,discussions,courses,teaching,events,calendar:calendarPage,announcements,'founder-room':founderRoom};
  $('#content').classList.toggle('dm-view',page==='messages');
  $('#content').innerHTML=(!compactHome&&advancedReady&&advancedLoadError&&page!=='classroom'?`<div class="notice">${esc(advancedLoadError)} <button class="text-button" data-action="spaceReload">Reload workspace</button></div>`:'')+(page==='home'&&!compactHome?(guidance?.banner()||''):'')+(page==='admin'?'<a class="admin-order-shortcut" href="#order-desk"><strong>Orders &amp; fulfilment</strong><span>Process new purchases, update status and send receipts →</span></a>':'')+views[page]();
  if(page==='org-chart'&&$('#spaceOrgChart')){
    if(retainedOrgChart)$('#spaceOrgChart').replaceWith(retainedOrgChart);
    orgChart?.connect($('#spaceOrgChart'));
  }
  if(homeFocus?.homeTab)$('#space-home-tab-'+homeFocus.homeTab)?.focus({preventScroll:true});
  if(homeFocus?.homeCard)$('#content .space-home-panel:not([hidden]) [data-home-card="'+homeFocus.homeCard+'"]')?.focus({preventScroll:true});
  metrics?.sync($('#content'));
  analytics?.sync($('#content'));
  window.SpaceChatWaves?.sync($('#content'));
  sharedGlow?.sync($('#content'));
  avatarStudio?.sync($('#content'));spaceMap?.sync($('#content'));
  memberWall?.sync($('#content'));
  bento?.sync($('#content'));
  cardSwap?.sync($('#content'));
  commerce?.afterRender();
  if(page==='members'){hydrateDirectoryPhotos();openLinkedMemberProfile();}
  if(memberFocus&&page==='members'&&!$('#modal')?.open){const search=$('#memberSearch');search?.focus({preventScroll:true});search?.setSelectionRange?.(memberFocus.start,memberFocus.end);}
  if(page==='inventory')applyInventorySearch();
  $('#content').classList.toggle('view-enter',page!==lastRenderedPage);lastRenderedPage=page;
  if(page==='channels'){const stream=$('#messageStream');if(stream)stream.scrollTop=channelPage>0?0:stream.scrollHeight;if(channelPage===0&&activeChannelId&&enhancedReady)markChannelRead(activeChannelId);}
  if(page==='messages'){
    updateDmViewport();
    const list=$('.dm-list');if(list)list.scrollTop=dmListScrollTop;
    const stream=$('#dmStream');
    if(stream)stream.scrollTop=sameDmThread&&!dmWasAtBottom?dmScrollTop:dmPage>0?0:stream.scrollHeight;
    resizeDmTextarea($('#dmBody'));
    if(stream&&dmPage===0&&activePeerId&&dmReady&&!dmThreadLoading&&!dmThreadError)void markDmRead(activePeerId);
  }
}

function workspaceSearchItems(){
  const result=[],add=(key,label,meta,page,action='',id='',text='')=>result.push({key,label,meta,page,action,id,text:label+' '+meta+' '+text});
  const destinations=[['home','Home','Your workspace'],['about','About the club','Our mission and vision'],['founders','Founders','Meet the founding team'],['privacy','Privacy & conduct','Profile choices and data requests']];
  if(session&&!approved())destinations.push(['application','My application','Check your membership request']);
  if(approved())destinations.push(['getting-started','Getting started','Welcome and setup checklist'],['role-updates','Role updates','Assignment notes and acknowledgements']);
  if(investor())destinations.push(['notifications','Notifications','Personal role and club updates']);
  if(clubAccess())destinations.push(['space-map','SPACE Map','Selected people location sharing places and meetups'],['avatar-studio','Avatar studio','Character outfits looks and clothing'],['shop','SPACE shop','Club merchandise components and kits'],['cart','Basket','Review items and collection'],['orders','My orders','Order tracking and messages'],['classroom','Classrooms','Lessons files assignments feedback attendance gradebook certificates'],['meeting-room','Meetings & actions','Club agendas minutes and follow-up'],['project-board','Project workspace','Task boards and build evidence'],['feed','Activity feed','Build updates and conversations'],['messages','Messages','Private conversations'],['channels','Team channels','Discuss and share files'],['members','Members','Find a collaborator'],['courses','Courses','Your practical learning plan'],['projects','Projects','Plans, tasks and progress'],['library','Document library','Shared resources'],['news','Technology news','Ideas worth exploring'],['calendar','Calendar','Workshops and deadlines'],['events','Events','Club meetups and sessions'],['notifications','Inbox','Your notifications'],['announcements','Alerts','Club announcements'],['discussions','Discussions','Questions and ideas'],['inventory','Inventory','Club tools and components']);
  if(clubAccess())destinations.push(['chapters','University chapters','Campus chapter membership, workshops and projects'],['chapter-offices','My chapter offices','Local role and task queue']);
  if(admin())destinations.push(['chapter-admin','Chapter control centre','Campus oversight, chapter roles and metrics']);
  if(teacher())destinations.push(['teaching','Teaching studio','Workshops, students and feedback']);
  if(founder())destinations.push(['founder-room','Founder room','Meetings and decisions'],['investors','Investors','Club partnerships']);
  if(officerAccess())destinations.push(['office','My office','Officer duties and work records']);
  if(admin())destinations.push(['system-health','System health','Delivery queues and configuration'],['data-center','Data Center','Records change history daily activity data CSV JSON exports'],['order-desk','Orders & fulfilment','Process incoming orders update status and receipts'],['shop-admin','Manage shop','Products prices sale stock and orders'],['officers','Roles & offices','Assign club responsibilities']);
  if(financeReportAccess())destinations.push(['finance-reports','Finance reports','Approved monthly reports']);
  if(investor()||admin())destinations.push(['investor-portal','Investor portal','Approved investor updates']);
  if(admin())destinations.push(['admin','Admin dashboard','Club oversight'],['applications','Applications','Review new accounts'],['moderation','Moderation','Review reports'],['finance','Finance','Funds and records']);
  for(const [id,label,meta] of destinations)add('page:'+id,workspacePageInfo[id]?.title||label,meta,id,'','',label+' '+(workspacePageInfo[id]?.aliases||''));
  if(!clubAccess())return result;
  for(const c of cache.courses||[])add('course:'+c.id,c.title,'Workshop · '+courseTrackFor(c),'courses','focusCourse',c.id,c.description||'');
  for(const p of cache.projects||[])add('project:'+p.id,p.title,'Project · '+(p.status||'planning'),'projects','projectDetail',p.id,p.summary||'');
  for(const p of directoryPeople())add('member:'+p.id,memberDisplayName(p),'Member · '+(p.headline||p.role),'members','memberProfile',p.id);
  for(const e of cache.events||[])add('event:'+e.id,e.title,'Event · '+dateTime(e.starts_at),'events','event',e.id,e.description||'');
  for(const d of cache.documents||[])add('document:'+d.id,d.title,'Document · Open file','library','document',d.id,d.description||'');
  for(const n of cache.news_posts||[])if(n.status==='published')add('news:'+n.id,n.title,'Technology news · Open news page','news','',n.id,n.summary||'');
  return result;
}
function workspaceSearchMatches(term=''){
  const words=String(term).trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return workspaceSearchItems().filter(r=>words.every(word=>r.text.toLocaleLowerCase().includes(word))).slice(0,30);
}
function updateWorkspaceSearch(term=''){
  const target=$('#workspaceSearchResults');if(!target)return;
  const matches=workspaceSearchMatches(term);
  target.innerHTML=matches.length?matches.map(r=>`<button type="button" class="workspace-search-result" data-action="workspaceResult" data-key="${esc(r.key)}"><span><strong>${esc(r.label)}</strong><small>${esc(r.meta)}</small></span>${iconSvg(r.page)}</button>`).join(''):empty('No matches','Try a name, workshop or project, or open its page from the sidebar.');
  const status=$('#workspaceSearchStatus');if(status)status.textContent=matches.length?`${matches.length}${matches.length===30?' or more':''} results`:'No results';
}
function openWorkspaceSearch(){
  if($('#modal').open&&!$('#workspaceSearchInput'))return;
  if(!$('#workspaceSearchInput'))modal('<span class="eyebrow">FIND YOUR NEXT MOVE</span><h2>Search workspace</h2><p class="subtle">Find pages and loaded club records you have access to.</p><label class="sr-only" for="workspaceSearchInput">Search pages, members, workshops and projects</label><input id="workspaceSearchInput" class="workspace-search-input" type="search" placeholder="A workshop, teammate, project…" autocomplete="off"><p id="workspaceSearchStatus" class="sr-only" role="status" aria-live="polite"></p><div id="workspaceSearchResults" class="workspace-search-results"></div>');
  updateWorkspaceSearch($('#workspaceSearchInput')?.value||'');$('#workspaceSearchInput')?.focus();
}
function openWorkspaceCourse(id,detailView='overview'){
  if(clubAccess()&&advancedCourses().some(c=>c.id===id)){activeCourseId=id;courseView='mine';courseDetailView=['overview','materials','classwork','submit','feedback'].includes(detailView)?detailView:'overview';return navigateClassroom(id,classroomTabAliases[courseDetailView]||'overview');}
  if(!clubAccess()||!(cache.courses||[]).some(c=>c.id===id))return;
  if($('#modal').open)close();
  const enrolled=(cache.course_enrollments||[]).some(e=>e.course_id===id&&e.learner_id===session?.user.id);
  courseView=enrolled?'mine':'explore';activeCourseId=enrolled?id:null;
  courseDetailView=enrolled&&['overview','materials','classwork','submit','feedback'].includes(detailView)?detailView:'overview';courseTrack='all';location.hash='#courses';render();
  setTimeout(()=>{const target=document.getElementById(`course-${id}`);target?.querySelector('h2,h3')?.focus({preventScroll:true});target?.scrollIntoView({behavior:'smooth',block:'center'});},80);
}
function guidanceState(){
 const id=session?.user.id||'',ownCourses=(cache.courses||[]).filter(c=>c.instructor_id===id),ownIds=new Set(ownCourses.map(c=>c.id));
 return {id,generation:authGeneration,approved:!!id&&approved(),club:!!id&&clubAccess(),admin:admin(),teacher:teacher(),profileDone:!!(me?.headline?.trim()||me?.bio?.trim())&&memberSkills(me).length>0,
  tracksDone:ownLearningTracks.length?true:learningChoicesReady?false:null,enrolled:courseReady?(cache.course_enrollments||[]).some(x=>x.learner_id===id):null,
  firstPost:(cache.activity_posts||[]).some(p=>p.author_id===id&&!p.deleted_at)?true:null,teachingProfile:teacherProfileReady?!!teacherProfile:null,
  hasWorkshop:Object.hasOwn(cache,'courses')?ownCourses.some(courseOpen):null,hasMaterial:Object.hasOwn(cache,'learning_materials')?(cache.learning_materials||[]).some(m=>m.uploaded_by===id&&ownIds.has(m.course_id)&&!m.hidden_at):null,
  hasAssignment:learningHubReady?(cache.classroom_assignments||[]).some(a=>ownIds.has(a.course_id)):null};
}
function mobileWorkspaceState(){
  const id=session?.user.id||'',now=Date.now(),name=me?.full_name||session?.user.email||'member';
  const role=admin()?'Administrator':founderOnly()?'Founder':teacher()?'Teacher':investor()?'Investor':'Member';
  const mine=new Set((cache.course_enrollments||[]).filter(x=>x.learner_id===id&&x.status!=='completed').map(x=>x.course_id));
  const assigned=teacher()?(cache.courses||[]).filter(c=>c.instructor_id===id):[],assignedIds=new Set(assigned.map(c=>c.id));
  const courses=(cache.courses||[]).filter(c=>mine.has(c.id)||assignedIds.has(c.id)),actions=[],agenda=[];
  const add=(href,title,detail,rank=5,urgent=false,courseId='',view='overview')=>actions.push({href,title,detail,rank,urgent,courseId,view});
  const scheduled=(href,title,at,kind,courseId='')=>{const stamp=new Date(at).getTime();if(at&&Number.isFinite(stamp)&&stamp>=now)agenda.push({href,title,detail:kind+' · '+dateTime(at),stamp,courseId});};
  if(admin()&&adminPendingCount)add('#applications',`${adminPendingCount} membership ${adminPendingCount===1?'application':'applications'}`,'Review accounts waiting for approval',0,true);
  if(teacher()){
    const workIds=new Set(managedClasswork().map(a=>a.id));
    const reviews=(cache.course_submissions||[]).filter(x=>assignedIds.has(x.course_id)&&x.review_status==='submitted').length+(cache.classroom_assignment_submissions||[]).filter(x=>workIds.has(x.assignment_id)&&x.review_status==='submitted'&&x.learner_id!==id).length;
    if(reviews)add('#teaching',`${reviews} student ${reviews===1?'submission':'submissions'}`,'Review work and give feedback',1,true);
  }
  if(learningHubReady){const work=classworkForStudent().find(a=>!classworkAttempts(a.id)[0]||classworkAttempts(a.id)[0].review_status==='revision_requested');if(work)add('#courses',work.title,work.due_at?'Classwork · due '+dateTime(work.due_at):'Classwork from your teacher',2,!!work.due_at&&new Date(work.due_at).getTime()<now,work.course_id,'classwork');}
  const enrolledIds=new Set((cache.course_enrollments||[]).filter(x=>x.learner_id===id).map(x=>x.course_id));
  const feedback=(cache.course_submissions||[]).filter(x=>x.learner_id===id&&enrolledIds.has(x.course_id)&&x.review_status==='revision_requested').sort((a,b)=>new Date(b.reviewed_at||b.created_at)-new Date(a.reviewed_at||a.created_at))[0];
  if(feedback)add('#courses','Your teacher has feedback','Read the review and improve your submission',2,true,feedback.course_id,'feedback');
  const task=(cache.project_tasks||[]).filter(x=>x.assignee_id===id&&x.status!=='done').sort((a,b)=>new Date(a.due_at||'9999-12-31')-new Date(b.due_at||'9999-12-31'))[0];
  if(task)add('#projects',task.title,task.due_at?'Project task · due '+dateTime(task.due_at):'Your assigned project task',3,!!task.due_at&&new Date(task.due_at).getTime()<now);
  for(const c of courses){scheduled('#courses',c.title,c.starts_at,assignedIds.has(c.id)?'Teaching session':'Workshop',c.id);if(mine.has(c.id)&&coursePlanningReady&&c.submission_due_at)add('#courses',c.title,'Project deadline · '+dateTime(c.submission_due_at),new Date(c.submission_due_at).getTime()<now?2:6,new Date(c.submission_due_at).getTime()<now,c.id,'submit');}
  for(const event of cache.events||[])scheduled('#calendar',event.title,event.starts_at,'Club event');
  if(founder())for(const m of cache.founder_meetings||[])scheduled('#founder-room',m.title,m.starts_at,'Founder meeting');
  for(const c of cache.space_class_sessions||[])if(mine.has(c.course_id)||assignedIds.has(c.course_id))scheduled('#classroom/'+c.course_id,c.title,c.starts_at,'Class session');
  const work=admin()?['Club overview','Approvals, orders and club operations','admin workspace']:teacher()?['Teaching studio','Your students, classes and feedback','teaching workspace']:founderOnly()?['Founder workspace','Meetings and leadership updates','founder workspace']:investor()?['Investor portal','Club updates and your inquiries','investor portal']:['My learning','Your courses, tasks and teacher feedback','learning workspace'];
  const visible=[...document.querySelectorAll('#nav a[data-page]')].filter(a=>!a.hidden).map(a=>a.dataset.page);
  return {id,name,firstName:name.trim().split(/\s+/)[0],role,approved:!!id&&approved(),club:!!id&&clubAccess(),admin:admin(),teacher:teacher(),founder:founderOnly(),investor:investor(),office:officerAccess(),allowed:visible,page,peer:activePeerId,day:new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}),messages:unreadCountsReady?unreadCounts.direct_total:null,notices:inboxUnreadCount??(cache.notifications||[]).filter(n=>!n.read_at).length,pending:adminPendingCount,workTitle:work[0],workCopy:work[1],workLabel:work[2],actions:actions.sort((a,b)=>a.rank-b.rank),agenda:agenda.sort((a,b)=>a.stamp-b.stamp)};
}
function homeViews(desktop){
  return (metrics?.view()||'')+(mobileWorkspace?`<div class="mobile-home">${mobileWorkspace.home()}</div><div class="desktop-home">${desktop}</div>`:desktop);
}
function activateSpaceHomeSection(id){
  if(selectSpaceHomeTab($('#content .space-home'),id,true))spaceHomeSection=id;
}
function signedInSpaceHome(){
  const state=mobileWorkspaceState();
  const capabilities=workspaceCapabilities();
  return renderSpaceHome({state,capabilities:{...capabilities,office:capabilities.officer},
    allowed:target=>canOpenWorkspacePage(target,capabilities),esc,icon:iconSvg,selected:spaceHomeSection,
    visitNext:state.actions.find(item=>item.href!=='#applications')||state.agenda[0],pendingRole:!!commerce?.homeRoleBanner()});
}
function home() {
  if(session&&approved())return signedInSpaceHome();
  const count=n=>(cache[n]||[]).length;
  const latest=(cache.announcements||[]).slice(0,3);
  const upcoming=(cache.events||[]).filter(e=>new Date(e.starts_at)>new Date()).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at)).slice(0,3);
  return homeViews(`<section class="hero"><div class="hero-copy"><span class="eyebrow">A COMMUNITY FOR ENGINEERS &amp; MAKERS</span><h1>Ideas become<br>working systems.</h1><p>Learn control, automation, electronics, software and robotics. Build prototypes together and prepare for regional and national competitions.</p><div class="hero-actions">${session?`<a class="button" href="#projects">Explore projects ↗</a>`:button('Join the workspace ↗','login')}<a class="button button-outline" href="about/">About the club</a></div></div><div class="hero-graphic">S✦</div></section>
  <p class="notice">Sign in to see your courses, conversations and club activity. New accounts are reviewed by an administrator.</p>
  <div class="section-heading"><div><span class="eyebrow">OUR MISSION</span><h2>From the workbench to the world.</h2></div></div><div class="grid grid-3" data-bento="mission">${[['courses','Learn','Hands-on courses in Arduino, Proteus, CAD, OpenPLC and electrical systems.'],['projects','Build','Plan and test real prototypes with multidisciplinary teams and mentors.'],['founder-room','Compete','Turn the strongest projects into competition-ready demonstrations.']].map(x=>`<div class="card mission-card"><div class="icon-box">${iconSvg(x[0])}</div><h3>${x[1]}</h3><p>${x[2]}</p></div>`).join('')}</div>
  <section class="studio-banner"><img src="assets/robotics-workbench.webp" alt="Concept artwork of hands assembling a robotics prototype" loading="lazy"><div><span class="eyebrow">ENGINEERING INSPIRATION · CONCEPT ARTWORK</span><h2>Make something that works.</h2><p>Find your team, share your next test and turn a good idea into a working prototype.</p><a class="button" href="${session?'#projects':'about/'}">${session?'Explore club projects':'Discover the club'} →</a></div></section>
  ${session?`<div class="section-heading"><h2>Your community</h2><p>Find a conversation or share what you’re learning.</p></div><div class="grid grid-4"><a class="card feature-card" href="#feed"><span class="feature-icon">${iconSvg('feed')}</span><h3>Activity feed</h3><p>Share progress and hear from club members.</p><span class="link">Open feed →</span></a><a class="card feature-card" href="#channels"><span class="feature-icon">${iconSvg('channels')}</span><h3>Member channels</h3><p>Get help and work through ideas together.</p><span class="link">Open channels →</span></a><a class="card feature-card" href="#library"><span class="feature-icon">${iconSvg('library')}</span><h3>Document library</h3><p>Notes, schematics and useful resources in one place.</p><span class="link">Browse files →</span></a><a class="card feature-card" href="#news"><span class="feature-icon">${iconSvg('news')}</span><h3>Technology news</h3><p>Discover engineering stories worth discussing.</p><span class="link">Read stories →</span></a></div>`:''}
  ${session?`<div class="section-heading"><h2>What’s happening</h2><a class="link" href="#events">View calendar →</a></div><div class="split"><div class="panel"><h3>Latest alerts</h3>${latest.length?latest.map(a=>`<div class="list-item"><span class="icon-box" style="margin:0">◈</span><div><strong>${esc(a.title)}</strong><small>${date(a.created_at)}</small><p class="subtle">${esc(a.body)}</p></div></div>`).join(''):empty('No alerts yet','Official club updates will appear here.')}</div><div class="panel"><h3>Coming up</h3>${upcoming.length?upcoming.map(e=>eventRow(e)).join(''):empty('Nothing scheduled','The next club event will appear here.')}</div></div>`:''}`);
}
function about() {
  const tracks=[
    {name:'Controls and Automation',detail:'Wire sensors and actuators, design control logic, and test systems that respond to the real world.',outcome:'Prototype: a working controller',icon:'projects'},
    {name:'Software and Programming',detail:'Write code, build interfaces and connect data to useful tools for people and projects.',outcome:'Prototype: an app or dashboard',icon:'courses'},
    {name:'Electronics and Robotics',detail:'Assemble circuits, integrate microcontrollers and bring moving or connected machines to life.',outcome:'Prototype: a tested device or robot',icon:'projects'},
    {name:'AI & Machine Learning',detail:'Explore data, train and evaluate models, and put a useful idea into a working demonstration.',outcome:'Prototype: a usable model',icon:'news'}
  ];
  const join=clubAccess()?'<a class="button" href="#courses">Explore practical courses ↗</a>':investor()?'<a class="button" href="#investor-portal">Explore the investor portal ↗</a>':session?'<a class="button" href="#application">View my application ↗</a>':button('Apply to join ↗','login');
  return `<section class="about-hero">
    <div class="about-hero-media"><img class="about-hero-image" src="assets/club-about-lab.webp" alt="Illustration of club members working together on a prototype"><div class="about-hero-overlay"></div></div>
    <div class="about-hero-copy"><span class="eyebrow about-kicker">ABOUT TURK INNOVATION CLUB</span><h1>Learn it. Build it.<br>Make it matter.</h1><p>TURK INNOVATION CLUB brings curious builders, learners and mentors together across disciplines to learn practical skills, test ideas and turn promising prototypes into work we can share.</p><div class="hero-actions">${join}<a class="button button-outline" href="#founders">Meet the founders</a></div></div>
    <small class="about-image-note">Illustrative imagery</small>
  </section>
  <section class="about-section" aria-labelledby="about-purpose"><div class="section-heading"><div><span class="eyebrow">OUR PURPOSE</span><h2 id="about-purpose">Engineering grows when we build together.</h2></div></div>
    <div class="about-split"><div class="about-intro"><p class="lead">We are a community of people who learn by building, sharing and testing ideas together. Members share knowledge, help each other through technical challenges and create work they can demonstrate.</p><p>Our focus is practical: define a problem, make a first version, test it, learn from the result and improve it. The club platform connects those steps through courses, project planning, member channels, documents and events.</p></div>
    <div class="about-photo"><img src="assets/club-about-team.webp" alt="Illustration of club members collaborating around an engineering project" loading="lazy"><span class="about-photo-caption">People + practical skills + shared projects <small>Illustrative imagery</small></span></div></div>
  </section>
  <section class="about-section" aria-labelledby="about-direction"><div class="section-heading"><div><span class="eyebrow">THE DIRECTION</span><h2 id="about-direction">A clear reason to come together.</h2></div></div>
    <div class="grid grid-2"><article class="card about-statement"><span class="eyebrow">01 / VISION</span><h3>A community of engineers who turn ideas into useful solutions.</h3><p>We want members to gain the confidence, skills and collaborators to solve problems in the world around them.</p></article>
    <article class="card about-statement"><span class="eyebrow">02 / MISSION</span><h3>Learn by doing, then share what works.</h3><p>We connect members with practical workshops, team projects, constructive feedback and opportunities to present their work.</p></article></div>
  </section>
  <section class="about-section" id="about-tracks" aria-labelledby="about-tracks-title"><div class="section-heading"><div><span class="eyebrow">FOUR LEARNING TRACKS</span><h2 id="about-tracks-title">Pick a skill. Leave with a working result.</h2></div><p>Workshops centre on a build, a test and what members learned.</p></div>
    ${window.SpaceCardSwap?.markup(false,investor())||`<div class="about-track-grid">${tracks.map((track,i)=>`<article class="card about-track-card"><span class="about-track-number">0${i+1}</span><span class="feature-icon">${iconSvg(track.icon)}</span><h3>${track.name}</h3><p>${track.detail}</p><span class="about-outcome">${track.outcome}</span></article>`).join('')}</div>`}
  </section>
  <section class="about-section" aria-labelledby="about-process-title"><div class="section-heading"><div><span class="eyebrow">HOW WE WORK</span><h2 id="about-process-title">A place to begin. A team to keep going.</h2></div></div>
    <div class="about-process"><article class="about-step"><span>01</span><h3>Find your people</h3><p>Meet members across disciplines, introduce an idea or join a conversation.</p></article><article class="about-step"><span>02</span><h3>Build and test</h3><p>Learn a practical skill, plan with a team and document what you discover.</p></article><article class="about-step"><span>03</span><h3>Show your work</h3><p>Share your progress, get feedback and prepare strong projects for demonstrations and competitions.</p></article></div>
  </section>
  <section class="about-section" aria-labelledby="about-values-title"><div class="section-heading"><div><span class="eyebrow">OUR CULTURE</span><h2 id="about-values-title">The habits behind good work.</h2></div></div>
    <div class="about-values"><div class="about-value"><strong>Curiosity</strong><p>Ask good questions and keep learning.</p></div><div class="about-value"><strong>Collaboration</strong><p>Bring different skills to one challenge.</p></div><div class="about-value"><strong>Care</strong><p>Work safely, respect people and build responsibly.</p></div><div class="about-value"><strong>Follow-through</strong><p>Test the idea and share honest results.</p></div></div>
  </section>
  <section class="about-section" aria-labelledby="about-leadership-title"><div class="section-heading"><div><span class="eyebrow">PEOPLE &amp; LEADERSHIP</span><h2 id="about-leadership-title">Built by members, strengthened by mentors.</h2></div></div>
    <div class="grid grid-3"><div class="card"><h3>Members</h3><p>Learn, collaborate, share projects and help shape the community.</p></div><div class="card"><h3>Founders &amp; teachers</h3><p>Approved founders coordinate the club; approved teachers can guide practical learning and share materials.</p></div><div class="card"><h3>Independent club</h3><p>Founders and members set the direction, make decisions and keep the club accountable.</p></div></div><p class="subtle">We plan to inform the Dean of Students’ Affairs about the independent club and seek acknowledgement of its existence.</p><p class="subtle">Founders are introduced on the <a class="link" href="#founders">Founders page</a> once each person confirms their profile.</p>
  </section>
  <section class="about-cta"><span class="eyebrow">YOUR NEXT BUILD STARTS HERE</span><h2>Bring an idea. Bring a question.<br>Bring your willingness to learn.</h2><p>Discover the people and projects behind TURK INNOVATION CLUB.</p><div class="hero-actions">${join}<a class="button button-outline" href="#founders">Explore the team →</a></div></section>`;
}
function founderPortraitUrl(f){
  if(!db||!founderPortraitReady||!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/.test(f.portrait_path||''))return '';
  return cleanUrl(db.storage.from('club-founder-portraits').getPublicUrl(f.portrait_path).data.publicUrl);
}
function founderBio(f){
  const bio=String(f.bio||'Founding team member').trim();
  if(bio.length<=195)return `<p class="founder-bio">${esc(bio)}</p>`;
  const cut=bio.slice(0,195).replace(/\s+\S*$/,'').trim();
  return `<p class="founder-bio">${esc(cut)}…</p><details class="founder-full-bio"><summary>Read full bio</summary><p>${esc(bio)}</p></details>`;
}
function founderProfile(f){
  const portrait=founderPortraitUrl(f),profile=cleanUrl(f.link_url||'');
  return `<article class="card founder-profile"><div class="founder-portrait">${portrait?`<img src="${esc(portrait)}" alt="Portrait of ${esc(f.name)}" loading="lazy" onerror="this.remove()">`:''}<span class="founder-portrait-fallback" aria-hidden="true">${esc(initials(f.name))}</span></div><div class="founder-profile-body"><span class="role">${esc(f.role)}</span><h3>${esc(f.name)}</h3>${founderBio(f)}<div class="founder-actions">${profile?`<a class="button button-outline button-sm" target="_blank" rel="noopener noreferrer" href="${esc(profile)}">View profile ↗</a>`:''}${admin()&&founderPortraitReady?`<button class="button button-outline button-sm" data-action="editFounderForm" data-id="${esc(f.id)}">Edit profile</button>`:''}${admin()?`<button class="text-button founder-card-remove" data-action="removeFounderCard" data-id="${esc(f.id)}">Remove public profile</button>`:''}</div></div></article>`;
}
function founders() {
  const list=cache.founders||[];
  return `${head('ABOUT SPACE','Club leadership','Meet the founders and mentors guiding SPACE.',admin()?button('+ Add founder','founderForm'):'')}
  <div class="notice">Founder profiles are added only after each person agrees to be listed.</div>
  <div class="section-heading"><h2>Meet the founders</h2></div><div class="founder-list ${list.length===1?'single':''}">${list.length?list.map(founderProfile).join(''):`<div class="founder-empty"><h3>Meet the team soon</h3><p>Founders will appear here after they approve their public profiles.</p></div>`}</div>
  <div class="founder-invite-banner"><div><span class="eyebrow">FOUNDER ACCESS</span><h3>Build the club together.</h3><p>Administrators approve founder applications. Accepted founders can plan together and meet in a private room.</p></div>${founder()?`<a class="button" href="#founder-room">Open founder room →</a>`:!session?button('Apply as founder','login'):''}</div>
  <div class="section-heading"><h2>How the club is led</h2></div><div class="grid grid-3"><div class="card"><h3>Club leadership</h3><p>Club leaders coordinate training, projects, communications and finance.</p></div><div class="card"><h3>Founders</h3><p>Founders set the club’s direction and lead its mentoring and partnerships.</p></div><div class="card"><h3>Internal accountability</h3><p>Administrators keep records of club funds, inventory and approvals; founders review financial entries.</p></div></div>`;
}
function investors(){
  return `${head('PARTNER WITH SPACE','Investors & partners','Explore how engineering ideas become useful prototypes through shared learning and practical projects.')}
  <div class="founder-invite-banner"><div><span class="eyebrow">INVESTOR ACCESS</span><h3>See the work behind the vision.</h3><p>Apply as an investor with your verified email. An administrator reviews each application before access is granted.</p></div>${investor()||admin()?`<a class="button" href="#investor-portal">Open investor portal →</a>`:!session?button('Apply as investor','login'):''}</div>
  <div class="section-heading"><h2>What partners can explore</h2></div><div class="grid grid-3"><div class="card"><div class="icon-box">${iconSvg('projects')}</div><h3>Project milestones</h3><p>Updates selected for investors by the club leadership.</p></div><div class="card"><div class="icon-box">${iconSvg('events')}</div><h3>Demonstrations</h3><p>Progress toward showcases, competitions and collaboration.</p></div><div class="card"><div class="icon-box">${iconSvg('messages')}</div><h3>Direct inquiries</h3><p>Send a question or partnership idea to administrators in the private portal.</p></div></div><p class="subtle" style="margin-top:20px">No investment terms or funding claims are published here. Opportunities require a conversation with the team.</p>`;
}
function investorPortal(){
  if(!investor()&&!admin())return '';
  if(!roleReady)return head('PARTNERS','Investor portal','Run the roles and investors migration to enable this page.')+communityNotice();
  const updates=(cache.investor_updates||[]).filter(u=>u.published||admin());
  const inquiries=cache.investor_inquiries||[];
  return `${head('PARTNERS','Investor portal','Curated club milestones and private conversations with the administration.',admin()?button('+ Publish update','investorUpdateForm'):button('Send an inquiry','investorInquiryForm'))}
  <div class="notice">Only approved investors and administrators can read published investor updates. Inquiries are visible to their sender and administrators.</div>
  <div class="section-heading"><h2>Updates</h2><p>${updates.length} curated ${updates.length===1?'update':'updates'}</p></div><div class="grid grid-2">${updates.length?updates.map(u=>`<article class="card investor-update"><div class="row"><span class="tag blue">${esc(u.category)}</span><small class="subtle">${date(u.published_at)}</small></div><h3>${esc(u.title)}</h3><p>${esc(u.summary)}</p>${admin()?`<div class="card-footer"><span>${u.published?'Published':'Draft'}</span><button class="text-button" data-action="toggleInvestorUpdate" data-id="${esc(u.id)}">${u.published?'Unpublish':'Publish'}</button></div>`:''}</article>`).join(''):empty('Updates coming soon','Administrators will publish reviewed project milestones here.')}</div>
  <div class="section-heading"><h2>${admin()?'Investor inquiries':'My inquiries'}</h2></div><div class="grid">${inquiries.length?inquiries.map(q=>`<div class="card"><div class="row"><span class="tag ${q.status==='new'?'gold':''}">${esc(q.status)}</span><small class="subtle">${dateTime(q.created_at)}</small></div><h3>${esc(q.subject)}</h3><p class="profile-bio">${esc(q.message)}</p><div class="card-footer"><span>${admin()?esc(memberName(q.investor_id)):'Sent to the club administrators'}</span>${admin()&&q.status==='new'?`<button class="text-button" data-action="reviewInquiry" data-id="${esc(q.id)}">Mark reviewed</button>`:''}</div></div>`).join(''):empty('No inquiries yet','Investor questions will appear here.')}</div>`;
}
// Directory preferences and bookmarks stay on this device, scoped to the account.
function resetMemberDirectory(){
  memberDirectoryRequest++;memberRemote={enabled:false,ready:false,loading:false,error:'',rows:[],total:0,stats:{},skills:[]};
  clearTimeout(memberSearchTimer);memberSearchTimer=null;memberDirectoryPage=0;memberDirectoryOwner=null;memberLinkedProfile=null;memberSavedIds=new Set();
  memberDirectory={search:'',role:'all',presence:'all',skill:'',group:'all',sort:'online',view:'grid',compact:false};
}
function ensureMemberDirectory(){
  const owner=session?.user.id||null;
  if(memberDirectoryOwner===owner)return;
  resetMemberDirectory();memberDirectoryOwner=owner;
  if(!owner)return;
  try{
    const saved=JSON.parse(localStorage.getItem(`space.members.${owner}`)||'{}');
    if(['grid','list','wall'].includes(saved.view))memberDirectory.view=saved.view;
    memberDirectory.compact=saved.compact===true;
    if(Array.isArray(saved.saved))memberSavedIds=new Set(saved.saved.filter(id=>typeof id==='string'&&id.length<=64).slice(0,500));
  }catch{}
}
function saveMemberDirectory(){
  if(!session?.user.id)return;
  try{localStorage.setItem(`space.members.${session.user.id}`,JSON.stringify({view:memberDirectory.view,compact:memberDirectory.compact,saved:[...memberSavedIds]}));}catch{show('Device storage is unavailable. Your choices will last for this session.');}
}
function memberProfileId(id){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id||'');}
function memberVisible(p){return clubAccess()&&p?.membership_status==='approved'&&p.role!=='investor'&&(p.profile_visibility!=='private'||p.id===session?.user.id||admin());}
function directoryPeople(){return (cache.profiles||[]).filter(memberVisible);}
function memberOnline(p){const seen=new Date(p?.last_seen_at).getTime(),age=Date.now()-seen;return Number.isFinite(seen)&&age>=0&&age<65000;}
function memberNew(p){const joined=new Date(p?.created_at).getTime(),age=Date.now()-joined;return Number.isFinite(joined)&&age>=0&&age<30*86400000;}
function memberDisplayName(p){return String(p?.full_name||'New member').trim()||'New member';}
function memberText(value){return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
function memberSkills(p){
  const seen=new Set();
  return String(p?.skills||'').slice(0,2000).split(/[,;\n]+/).map(s=>s.trim().slice(0,60)).filter(s=>{const key=memberText(s);if(!key||seen.has(key))return false;seen.add(key);return true;}).slice(0,16);
}
function memberSharedSkills(p){const mine=new Set(memberSkills(me).map(memberText));return p?.id===session?.user.id?[]:memberSkills(p).filter(s=>mine.has(memberText(s)));}
function memberAvailability(p){return {available:'Available',busy:'Busy',away:'Away'}[p?.availability]||'Not set';}
function directoryResults(){
  ensureMemberDirectory();
  if(memberRemote.ready)return memberRemote.rows.filter(memberVisible);
  const terms=memberText(memberDirectory.search).split(/\s+/).filter(Boolean);
  const filtered=directoryPeople().filter(p=>{
    const text=memberText([memberDisplayName(p),p.handle?`@${p.handle}`:'',p.headline,p.programme,p.skills].join(' '));
    const role=memberDirectory.role==='leads'?p.role==='teacher'||p.role==='founder'&&p.founder_teaching_enabled===true:memberDirectory.role==='all'||p.role===memberDirectory.role;
    const presence=memberDirectory.presence==='all'||(memberDirectory.presence==='online'?memberOnline(p):p.availability===memberDirectory.presence);
    const group=memberDirectory.group==='all'||(memberDirectory.group==='saved'?memberSavedIds.has(p.id):memberDirectory.group==='new'?memberNew(p):memberSharedSkills(p).length>0);
    return role&&presence&&group&&(!memberDirectory.skill||memberSkills(p).some(s=>memberText(s)===memberText(memberDirectory.skill)))&&terms.every(t=>text.includes(t));
  });
  return filtered.sort((a,b)=>{
    const name=memberDisplayName(a).localeCompare(memberDisplayName(b),undefined,{sensitivity:'base'})||String(a.id).localeCompare(String(b.id));
    if(memberDirectory.sort==='newest')return (new Date(b.created_at).getTime()||0)-(new Date(a.created_at).getTime()||0)||name;
    if(memberDirectory.sort==='shared')return memberSharedSkills(b).length-memberSharedSkills(a).length||name;
    return memberDirectory.sort==='name'?name:Number(memberOnline(b))-Number(memberOnline(a))||name;
  });
}
function directorySkillCounts(people){
  if(memberRemote.ready)return memberRemote.skills;
  const skills=new Map();for(const p of people)for(const label of memberSkills(p)){const key=memberText(label),item=skills.get(key)||{label,count:0};item.count++;skills.set(key,item);}
  return [...skills.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
}
function memberDirectoryOptions(options,value){return options.map(([id,label])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`).join('');}
function memberDirectoryFilters(){
  const filters=[];
  if(memberDirectory.search)filters.push(['search',`Search: ${memberDirectory.search}`]);
  if(memberDirectory.role!=='all')filters.push(['role',`Role: ${memberDirectory.role==='leads'?'Teaching leads':memberDirectory.role}`]);
  if(memberDirectory.presence!=='all')filters.push(['presence',`Status: ${memberDirectory.presence}`]);
  if(memberDirectory.skill)filters.push(['skill',memberDirectory.skill]);
  if(memberDirectory.group!=='all')filters.push(['group',{saved:'Saved on this device',new:'Joined in the last 30 days',shared:'Shared interests'}[memberDirectory.group]]);
  return filters.length?`<div class="member-active-filters">${filters.map(([key,label])=>`<button type="button" data-action="memberClearFilter" data-filter="${key}" aria-label="Remove ${esc(label)}">${esc(label)} <span aria-hidden="true">×</span></button>`).join('')}<button type="button" class="member-reset" data-action="memberReset">Clear filters</button></div>`:'';
}
function memberCard(p){
  const name=memberDisplayName(p),own=p.id===session?.user.id,skills=memberSkills(p),shared=memberSharedSkills(p),saved=memberSavedIds.has(p.id),online=memberOnline(p);
  return `<article class="member-card ${own?'is-self':''}" data-member-id="${esc(p.id)}">
    <div class="member-card-top"><span class="member-status ${online?'is-online':''}"><i aria-hidden="true"></i>${online?'Online now':'Offline'}</span>${own?'<span class="member-you">You</span>':`<button type="button" class="member-icon-button ${saved?'is-saved':''}" data-action="memberSave" data-id="${esc(p.id)}" aria-pressed="${saved}" aria-label="${saved?'Unsave':'Save'} ${esc(name)} on this device">${memberDirectoryIcon('save')}</button>`}</div>
    <div class="member-card-identity">${p.avatar_path?`<button type="button" class="person-photo-trigger member-card-photo" data-action="viewProfilePhoto" data-id="${esc(p.id)}" aria-label="Enlarge ${esc(name)}’s profile photo">${memberAvatar(p.id,true)}</button>`:`<button type="button" class="member-card-photo" data-action="memberProfile" data-id="${esc(p.id)}" aria-label="View ${esc(name)}’s profile">${memberAvatar(p.id,true)}</button>`}<div class="member-card-name"><h2><button type="button" data-action="memberProfile" data-id="${esc(p.id)}">${esc(name)}</button></h2><div class="member-card-badges">${roleBadge(p)}${memberNew(p)?'<span class="member-new">New here</span>':''}</div>${p.handle?`<p class="member-handle">@${esc(p.handle)}</p>`:''}</div></div>
    <p class="member-card-headline">${esc(p.headline||p.programme||'SPACE club member')}</p>
    <div class="member-card-skills">${skills.length?skills.slice(0,3).map(s=>`<button type="button" class="member-skill ${shared.some(x=>memberText(x)===memberText(s))?'is-shared':''}" data-action="memberSkill" data-skill="${esc(s)}" title="Find members interested in ${esc(s)}">${esc(s)}</button>`).join('')+(skills.length>3?`<button type="button" class="member-skill member-more-skills" data-action="memberProfile" data-id="${esc(p.id)}">+${skills.length-3} more</button>`:''):'<span class="member-no-skills">Skills to come</span>'}</div>
    <div class="member-card-detail"><span class="member-availability availability-${['available','busy','away'].includes(p.availability)?p.availability:'unset'}">${memberAvailability(p)}</span>${shared.length?`<span class="member-shared-count" title="Based on interests listed in both profiles">${shared.length} shared ${shared.length===1?'interest':'interests'}</span>`:p.profile_visibility==='private'?'<span class="member-private">Private profile</span>':p.created_at?`<span>Joined ${esc(new Date(p.created_at).toLocaleDateString(undefined,{month:'short',year:'numeric'}))}</span>`:''}</div>
    <div class="member-card-actions"><button type="button" class="member-profile-button" data-action="memberProfile" data-id="${esc(p.id)}">View profile ${memberDirectoryIcon('arrow')}</button>${own?`<button type="button" class="member-message-button" data-action="profileForm" aria-label="Edit your profile">${memberDirectoryIcon('edit')} Edit</button>`:dmReady?`<button type="button" class="member-message-button" data-action="openDm" data-id="${esc(p.id)}" aria-label="Message ${esc(name)}">${iconSvg('messages')} Message</button>`:''}</div>
  </article>`;
}
function memberDirectoryIcon(name){
  const paths={save:'<path d="M6 3h12v18l-6-4-6 4z"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',spark:'<path d="m12 3 2.7 6.3L21 12l-6.3 2.7L12 21l-2.7-6.3L3 12l6.3-2.7z"/>',arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',edit:'<path d="m16 3 5 5L8 21H3v-5L16 3ZM13 6l5 5"/>',link:'<path d="m10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 1 2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0"/>'};
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.spark}</svg>`;
}
function memberDirectoryPager(total){
  const pages=Math.ceil(total/memberPageSize);if(pages<=1)return '';
  const numbers=[...new Set([0,memberDirectoryPage-1,memberDirectoryPage,memberDirectoryPage+1,pages-1])].filter(p=>p>=0&&p<pages).sort((a,b)=>a-b);
  return `<nav class="member-pager" aria-label="Member directory pages"><span>Page ${memberDirectoryPage+1} of ${pages}</span><div><button type="button" data-action="memberPage" data-page="${memberDirectoryPage-1}" ${memberDirectoryPage===0?'disabled':''}>Previous</button>${numbers.map((p,i)=>`${i&&p-numbers[i-1]>1?'<span aria-hidden="true">…</span>':''}<button type="button" data-action="memberPage" data-page="${p}" aria-label="Page ${p+1}" ${p===memberDirectoryPage?'aria-current="page"':''}>${p+1}</button>`).join('')}<button type="button" data-action="memberPage" data-page="${memberDirectoryPage+1}" ${memberDirectoryPage===pages-1?'disabled':''}>Next</button></div></nav>`;
}
function memberProfileCompletion(){
  const fields=[['Photo',!!me?.avatar_path],['Headline',!!me?.headline?.trim()],['About',!!me?.bio?.trim()],['Skills',memberSkills(me).length>0],['Handle',!!me?.handle?.trim()]].filter(([label])=>label!=='Photo'||avatarReady).filter(([label])=>!['Headline','About'].includes(label)||dmReady).filter(([label])=>label!=='Handle'||enhancedReady);
  const done=fields.filter(([,ready])=>ready).length;
  return {fields,done,percent:fields.length?Math.round(done/fields.length*100):100};
}
function memberWallItem(p){return {id:p.id,name:memberDisplayName(p),role:p.role,detail:memberSkills(p)[0]||p.headline||p.programme||'SPACE member',online:memberOnline(p),image:mediaUrl(p.avatar_path)};}
function memberDirectoryNavigation(current){
  return `<nav class="space-directory-pages" aria-label="Member directory views"><a href="#members" ${current==='members'?'aria-current="page"':''}>People</a><a href="#org-chart" ${current==='org-chart'?'aria-current="page"':''}>Org chart</a></nav>`;
}
function orgChartPage(){
  if(!clubAccess())return empty('Member access required','Sign in with an approved club account to see the org chart.');
  return head('COMMUNITY','Org chart','See who leads a team and where each person fits.')+memberDirectoryNavigation('org-chart')+'<div class="space-org" id="spaceOrgChart"></div>';
}
function members(){
  if(!clubAccess())return empty('Member access required','Sign in with an approved club account to explore members.');
  ensureMemberDirectory();
  if(memberRemote.error&&!memberRemote.ready)return head('COMMUNITY','People make SPACE.','Find a collaborator, meet a mentor, or start a good conversation.')+memberDirectoryNavigation('members')+`<div class="notice" role="alert">${esc(memberRemote.error)} <button class="text-button" data-action="memberReload">Try again</button></div>`;
  const people=directoryPeople(),results=directoryResults(),skills=directorySkillCounts(people),stats=memberRemote.ready?memberRemote.stats:null,peopleTotal=stats?.all??people.length,total=memberRemote.ready?memberRemote.total:results.length,online=stats?.online??people.filter(memberOnline).length,newCount=stats?.new??people.filter(memberNew).length,saved=stats?.saved??people.filter(p=>memberSavedIds.has(p.id)).length,shared=stats?.shared??people.filter(p=>memberSharedSkills(p).length).length,completion=memberProfileCompletion();
  memberDirectoryPage=Math.min(memberDirectoryPage,Math.max(0,Math.ceil(total/memberPageSize)-1));
  const start=memberDirectoryPage*memberPageSize,visible=memberRemote.ready?results:results.slice(start,start+memberPageSize),invite=(cache.founder_invites||[]).find(i=>i.email===session?.user.email?.toLowerCase()&&!i.accepted_at);
  const tabs=[['all','Everyone',peopleTotal],['shared','Shared interests',shared],['new','New here',newCount],['saved','Saved',saved]];
  return `${head('COMMUNITY','People make SPACE.','Find a collaborator, meet a mentor, or start a good conversation.',`<div class="profile-buttons">${button('Edit my profile','profileForm','button-outline')}<a class="button button-outline" href="#avatar-studio">Avatar studio</a><a class="button button-outline" href="#space-map">SPACE Map</a><a class="button button-outline" href="#privacy">Privacy</a></div>`)}
  ${invite?`<div class="founder-invite-banner"><div><span class="eyebrow">FOUNDER INVITATION</span><h3>You’ve been invited to the founding team.</h3><p>Accept with your verified account to open founder meetings and planning.</p></div>${button('Accept invitation','acceptFounder')}</div>`:''}
  ${memberDirectoryNavigation('members')}
  <section class="member-directory" aria-label="Member directory">
    <div class="member-directory-intro"><div><span class="eyebrow">YOUR COMMUNITY</span><h2>A little curiosity.<br>A great connection.</h2><p>Explore the people and interests behind the builds.</p><div class="member-intro-stats"><span><strong>${peopleTotal}</strong> visible members</span><button type="button" data-action="memberPresence" data-presence="online"><i aria-hidden="true"></i><strong>${online}</strong> online now</button></div></div><div class="member-intro-actions"><span class="member-spark" aria-hidden="true">${memberDirectoryIcon('spark')}</span><strong>Make room for someone new.</strong><p>Discover a member from your current results.</p><button type="button" class="button" data-action="memberDiscover" ${results.some(p=>p.id!==session?.user.id)?'':'disabled'}>${memberDirectoryIcon('spark')} Meet a member</button></div></div>
    ${completion.percent<100?`<aside class="member-completion"><div class="member-completion-ring" style="--completion:${completion.percent}%" aria-hidden="true"><span>${completion.percent}%</span></div><div><strong>Let your profile introduce you.</strong><p>Add ${completion.fields.filter(([,ready])=>!ready).map(([label])=>label.toLowerCase()).join(', ')} to help people find common ground.</p></div><button type="button" data-action="memberCompletion">Finish my profile ${memberDirectoryIcon('arrow')}</button></aside>`:''}
    <div class="member-discovery-tabs" role="group" aria-label="Member groups">${tabs.map(([group,label,count])=>`<button type="button" data-action="memberGroup" data-group="${group}" aria-pressed="${memberDirectory.group===group}">${group==='saved'?memberDirectoryIcon('save'):''}${label}<span>${count}</span></button>`).join('')}</div>
    <div class="member-directory-tools"><div class="member-search-wrap">${dmIcon('search')}<label class="sr-only" for="memberSearch">Search members by name, handle, background or skill</label><input id="memberSearch" type="search" maxlength="120" autocomplete="off" placeholder="Search people, @handles, skills…" value="${esc(memberDirectory.search)}"><kbd aria-hidden="true">/</kbd></div><div class="member-view-options" role="group" aria-label="Directory view"><button type="button" data-action="memberView" data-view="grid" aria-label="Grid view" aria-pressed="${memberDirectory.view==='grid'}">${memberDirectoryIcon('grid')}</button><button type="button" data-action="memberView" data-view="list" aria-label="List view" aria-pressed="${memberDirectory.view==='list'}">${memberDirectoryIcon('list')}</button><button type="button" class="member-wall-view" data-action="memberView" data-view="wall" aria-label="Member wall view" aria-pressed="${memberDirectory.view==='wall'}">${memberDirectoryIcon('grid')} Wall</button><button type="button" class="member-density" ${memberDirectory.view==='wall'?'disabled title="Use Grid or List to adjust density"':''} data-action="memberDensity" aria-pressed="${memberDirectory.compact}">Compact</button></div></div>
    <div class="member-filter-row"><label>Role<select data-member-setting="role">${memberDirectoryOptions([['all','All roles'],['member','Members'],['leads','Teaching leads'],['teacher','Teachers'],['founder','Founders'],['admin','Administrators']],memberDirectory.role)}</select></label><label>Status<select data-member-setting="presence">${memberDirectoryOptions([['all','Any status'],['online','Online now'],['available','Available'],['busy','Busy'],['away','Away']],memberDirectory.presence)}</select></label><label class="member-skill-select">Interest<select data-member-setting="skill">${memberDirectoryOptions([['','Any interest'],...skills.map(s=>[s.label,`${s.label}${s.count==null?'':` (${s.count})`}`])],memberDirectory.skill)}</select></label><label>Sort by<select data-member-setting="sort">${memberDirectoryOptions([['online','Online first'],['name','Name A–Z'],['newest','Newest members'],['shared','Shared interests']],memberDirectory.sort)}</select></label></div>
    ${skills.length?`<div class="member-interest-strip"><span>Explore interests</span>${skills.slice(0,7).map(s=>`<button type="button" class="member-skill" data-action="memberSkill" data-skill="${esc(s.label)}" aria-pressed="${memberText(memberDirectory.skill)===memberText(s.label)}">${esc(s.label)} <span>${s.count}</span></button>`).join('')}</div>`:''}
    ${memberDirectoryFilters()}
    <div class="member-results-heading"><h2 id="memberResultsTitle" tabindex="-1">${{all:'The community',shared:'Common ground',new:'Welcome the new faces',saved:'Your saved members'}[memberDirectory.group]}</h2><span id="memberResultsCount" role="status" aria-live="polite">${total?`${start+1}–${Math.min(start+visible.length,total)} of ${total}`:'0'} ${total===1?'member':'members'}</span></div>
    ${memberRemote.loading?'<p class="hint" role="status">Updating members…</p>':''}${memberRemote.error?`<p class="notice" role="alert">${esc(memberRemote.error)} <button class="text-button" data-action="memberReload">Try again</button></p>`:''}${memberDirectory.view==='wall'&&memberWall&&visible.length?memberWall.markup(visible.filter(memberVisible).map(memberWallItem)):`<div class="member-grid view-${memberDirectory.view} ${memberDirectory.compact?'is-compact':''}" aria-labelledby="memberResultsTitle">${visible.length?visible.map(memberCard).join(''):`<div class="member-directory-empty">${memberDirectoryIcon('members')}<h3>${memberDirectory.group==='saved'?'Your people, a tap away':memberDirectory.group==='shared'&&!memberSkills(me).length?'Start with your interests':'No members match yet'}</h3><p>${memberDirectory.group==='saved'?'Tap a bookmark on a profile card to save a member here. Saved members are private to this account on this device.':memberDirectory.group==='shared'&&!memberSkills(me).length?'Add comma-separated skills or interests to your profile to discover common ground.':'Try another name, interest or status, or clear your filters.'}</p><button type="button" class="button button-outline" data-action="${memberDirectory.group==='shared'&&!memberSkills(me).length?'profileForm':'memberReset'}">${memberDirectory.group==='shared'&&!memberSkills(me).length?'Add my interests':'Show everyone'}</button></div>`}</div>`}
    ${memberDirectoryPager(total)}<p class="member-directory-note">Online status is approximate. Only approved, visible club profiles appear. Bookmarks and display choices are saved for your account on this device.</p>
  </section>`;
}
async function loadMemberDirectory(){
  if(!clubAccess())return;
  ensureMemberDirectory();const owner=session.user.id,generation=authGeneration,request=++memberDirectoryRequest;
  const args={p_search:memberDirectory.search,p_role:memberDirectory.role,p_presence:memberDirectory.presence,p_skill:memberDirectory.skill,p_group:memberDirectory.group,p_sort:memberDirectory.sort,p_saved:[...memberSavedIds].filter(memberProfileId),p_offset:memberDirectoryPage*memberPageSize,p_limit:memberPageSize};
  memberRemote.enabled=true;memberRemote.loading=true;memberRemote.error='';
  try{
    const result=await requestWithDeadline(()=>db.rpc('space_member_directory',args),10000,'Member search took too long. Try again.');
    if(session?.user.id!==owner||authGeneration!==generation||memberDirectoryRequest!==request)return;
    if(result.error)throw result.error;
    const value=result.data;
    if(!value||!Array.isArray(value.rows)||!Number.isSafeInteger(value.total)||value.rows.length>memberPageSize)throw Error('Member search could not load. Try again.');
    memberRemote={enabled:true,ready:true,loading:false,error:'',rows:value.rows.filter(memberVisible),total:value.total,stats:value.stats||{},skills:Array.isArray(value.skills)?value.skills:[]};
    if(args.p_skill&&!memberRemote.skills.some(s=>memberText(s.label)===memberText(args.p_skill)))memberRemote.skills.push({label:args.p_skill,count:null});
    memberDirectoryPage=Math.floor(Number(value.offset||0)/memberPageSize);
    const known=new Map((cache.profiles||[]).map(p=>[p.id,p]));for(const p of memberRemote.rows)known.set(p.id,p);cache.profiles=[...known.values()];
  }catch(error){if(session?.user.id!==owner||authGeneration!==generation||memberDirectoryRequest!==request)return;memberRemote.loading=false;memberRemote.error=schemaUnavailable(error)?'Activate member search by running upgrade_directory_learning_performance.sql in Supabase.':error.message||'Member search could not load. Try again.';}
}
function refreshMemberDirectory(focusId='',selection=null){
  if(!memberRemote.enabled){rerenderMemberDirectory(focusId,selection);return;}
  const owner=session?.user.id;void loadMemberDirectory().then(()=>{if(page==='members'&&session?.user.id===owner)rerenderMemberDirectory(focusId,selection);});render();
}
function rerenderMemberDirectory(focusId='',selection=null){
  render();
  const input=focusId?document.getElementById(focusId):null;
  if(input){input.focus({preventScroll:true});if(selection)input.setSelectionRange?.(...selection);}
}
function memberDirectorySearch(input){
  if(page!=='members'||!clubAccess())return;
  ensureMemberDirectory();memberDirectory.search=String(input.value||'').slice(0,120);memberDirectoryPage=0;if(memberRemote.enabled)memberDirectoryRequest++;
  clearTimeout(memberSearchTimer);const owner=session.user.id;
  memberSearchTimer=setTimeout(()=>{if(page!=='members'||!clubAccess()||session.user.id!==owner)return;const focused=document.activeElement?.id==='memberSearch',current=$('#memberSearch'),selection=current?[current.selectionStart,current.selectionEnd]:null;refreshMemberDirectory(focused?'memberSearch':'',selection);},250);
}
function memberDirectoryChange(input){
  if(page!=='members'||!clubAccess())return;
  ensureMemberDirectory();
  const key=input.dataset.memberSetting,value=input.value,allowed={role:['all','member','leads','teacher','founder','admin'],presence:['all','online','available','busy','away'],sort:['online','name','newest','shared']};
  if(key==='skill'){if(value.length>60)return;}
  else if(!allowed[key]?.includes(value))return;
  memberDirectory[key]=value;memberDirectoryPage=0;refreshMemberDirectory();
  document.querySelector(`[data-member-setting="${key}"]`)?.focus({preventScroll:true});
}
function memberDirectoryKeyboard(e){
  if(page!=='members'||!clubAccess()||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||$('#modal')?.open||$('#imageViewer')?.open)return false;
  if(e.key==='Escape'&&e.target.id==='memberSearch'){clearTimeout(memberSearchTimer);memberDirectory.search='';memberDirectoryPage=0;e.preventDefault();refreshMemberDirectory('memberSearch');return true;}
  if(e.key==='/'&&!e.target.closest?.('input,textarea,select,[contenteditable]')){e.preventDefault();$('#memberSearch')?.focus({preventScroll:true});return true;}
  return false;
}
function hydrateDirectoryPhotos(){
  if(!clubAccess()||!mediaReady||page!=='members')return;
  const owner=session.user.id,paths=(memberRemote.ready?directoryResults():directoryResults().slice(memberDirectoryPage*memberPageSize,(memberDirectoryPage+1)*memberPageSize)).map(p=>p.avatar_path).filter(Boolean);
  void hydrateMedia(paths).then(changed=>{
    if(!changed||page!=='members'||session?.user.id!==owner)return;
    memberWall?.updatePhotos();
    // Update photos in place without moving focus or replacing search controls.
    for(const photo of document.querySelectorAll('.member-card-photo[data-id]')){const profile=directoryPeople().find(p=>p.id===photo.dataset.id),current=photo.querySelector('.avatar');if(profile&&current)current.outerHTML=memberAvatar(profile.id,true);}
  }).catch(console.error);
}
function openLinkedMemberProfile(){
  if(!clubAccess())return;
  ensureMemberDirectory();
  const [route,id]=location.hash.slice(1).split('/');if(route!=='members'||!memberProfileId(id)){memberLinkedProfile=null;return;}
  const token=`${authGeneration}:${location.hash}`;if(memberLinkedProfile===token)return;
  if(directoryPeople().some(p=>p.id===id)){memberLinkedProfile=token;memberProfile(id);}
  else if(!workspaceHydrating){
    memberLinkedProfile=token;
    if(!memberRemote.ready){show('This profile is unavailable or private.');return;}
    const owner=session.user.id;void db.from('profiles').select('*').eq('id',id).maybeSingle().then(({data,error})=>{
      if(session?.user.id!==owner||token!==`${authGeneration}:${location.hash}`)return;
      if(!error&&memberVisible(data)){cache.profiles=[...(cache.profiles||[]).filter(p=>p.id!==id),data];memberProfile(id);}else show('This profile is unavailable or private.');
    }).catch(()=>{if(session?.user.id===owner)show('This profile could not load. Try again.');});
  }
}
function memberCompletionDialog(){
  if(!clubAccess())return;
  const {fields,done}=memberProfileCompletion();
  modal(`<span class="eyebrow">YOUR INTRODUCTION</span><h2>Make yourself easy to meet.</h2><p class="subtle">${done} of ${fields.length} profile details complete. You choose what to share; privacy settings stay in your control.</p><ul class="member-completion-list">${fields.map(([label,ready])=>`<li><span>${ready?'✓':'○'} ${label}</span><strong>${ready?'Added':'To add'}</strong></li>`).join('')}</ul><p class="subtle">Separate skills and interests with commas, for example: Python, robotics, automation.</p><div class="profile-buttons">${avatarReady?button('Update photo','avatarForm','button-outline'):''}${button('Edit profile','profileForm')}</div>`);
}
function memberDirectoryAction(action,el,id){
  const supported=['memberReload','memberSave','memberSkill','memberGroup','memberPresence','memberView','memberDensity','memberReset','memberClearFilter','memberDiscover','memberPage','memberCompletion','memberCopyLink'];
  if(!supported.includes(action))return false;
  if(!clubAccess())return true;
  ensureMemberDirectory();clearTimeout(memberSearchTimer);
  if(action==='memberReload'){const owner=session.user.id;void loadMemberDirectory().then(()=>{if(session?.user.id===owner&&page==='members')render();});return true;}
  if(action==='memberSave'){
    const profile=directoryPeople().find(p=>p.id===id);if(!profile||id===session.user.id)return true;
    if(memberSavedIds.has(id))memberSavedIds.delete(id);
    else if(memberSavedIds.size<500)memberSavedIds.add(id);
    else{show('You have saved 500 members. Remove a bookmark before adding another.');return true;}
    saveMemberDirectory();if(memberRemote.ready){refreshMemberDirectory();return true;}
    if(el.dataset.modal==='true'){el.setAttribute('aria-pressed',String(memberSavedIds.has(id)));el.innerHTML=`${memberDirectoryIcon('save')} ${memberSavedIds.has(id)?'Saved':'Save member'}`;if(page==='members')render();}
    else{render();[...document.querySelectorAll('.member-card')].find(card=>card.dataset.memberId===id)?.querySelector('[data-action="memberSave"]')?.focus({preventScroll:true});}
    return true;
  }
  if(action==='memberCopyLink'){
    const profile=directoryPeople().find(p=>p.id===id);if(!profile||profile.profile_visibility==='private'||!memberProfileId(id))return true;
    const link=`${location.origin}${location.pathname}#members/${id}`,owner=session.user.id;
    if(navigator.clipboard?.writeText)void navigator.clipboard.writeText(link).then(()=>{if(session?.user.id===owner)show('Profile link copied. Approved club members can open it.');}).catch(()=>{if(session?.user.id===owner)show('Copy is unavailable. Open this profile from the Members page.');});
    else modal(`<h2>Share this profile</h2><p class="subtle">The recipient needs an approved club account.</p><label for="memberShareLink">Select and copy the link</label><input id="memberShareLink" class="member-share-link" type="text" readonly value="${esc(link)}">`);
    return true;
  }
  if(action==='memberCompletion'){memberCompletionDialog();return true;}
  if(action==='memberDiscover'){
    const choices=directoryResults().filter(p=>p.id!==session.user.id);
    if(choices.length)memberProfile(choices[Math.floor(Math.random()*choices.length)].id);
    else show('Try clearing the filters to meet another member.');return true;
  }
  if(action==='memberPage'){
    const next=Number(el.dataset.page),total=memberRemote.ready?memberRemote.total:directoryResults().length;
    if(!Number.isInteger(next)||next<0||next*memberPageSize>=total)return true;
    memberDirectoryPage=next;refreshMemberDirectory('memberResultsTitle');$('#memberResultsTitle')?.focus({preventScroll:true});$('#memberResultsTitle')?.scrollIntoView({block:'start',behavior:'auto'});return true;
  }
  if(action==='memberSkill'){
    const skill=directorySkillCounts(directoryPeople()).find(s=>memberText(s.label)===memberText(el.dataset.skill))||(memberRemote.ready&&el.dataset.skill?.length<=60?{label:el.dataset.skill}:null);if(!skill)return true;
    memberDirectory.skill=memberText(memberDirectory.skill)===memberText(skill.label)?'':skill.label;
    if($('#modal')?.open)close();
    memberDirectory.group='all';
  }
  if(action==='memberGroup'){if(!['all','shared','new','saved'].includes(el.dataset.group))return true;memberDirectory.group=el.dataset.group;}
  if(action==='memberPresence'){if(el.dataset.presence!=='online')return true;memberDirectory.presence=memberDirectory.presence==='online'?'all':'online';}
  if(action==='memberView'){if(!['grid','list','wall'].includes(el.dataset.view))return true;if(el.dataset.view==='wall'&&!memberWall){show('The member wall could not load. Reload SPACE to try again.');return true;}memberDirectory.view=el.dataset.view;saveMemberDirectory();}
  if(action==='memberDensity'){memberDirectory.compact=!memberDirectory.compact;saveMemberDirectory();}
  if(action==='memberReset')memberDirectory={...memberDirectory,search:'',role:'all',presence:'all',skill:'',group:'all',sort:'online'};
  if(action==='memberClearFilter'){
    const key=el.dataset.filter;if(!['search','role','presence','skill','group'].includes(key))return true;memberDirectory[key]=['search','skill'].includes(key)?'':'all';
  }
  if(!['memberView','memberDensity'].includes(action))memberDirectoryPage=0;
  if(page!=='members'){location.hash='#members';return true;}
  if(['memberView','memberDensity'].includes(action))render();else refreshMemberDirectory();
  // Keep keyboard focus on the selected control after replacing the directory.
  if(action==='memberClearFilter'||action==='memberReset')$('#memberSearch')?.focus({preventScroll:true});
  else document.querySelector(`[data-action="${action}"]${action==='memberView'?`[data-view="${el.dataset.view}"]`:action==='memberGroup'?`[data-group="${el.dataset.group}"]`:''}`)?.focus({preventScroll:true});
  return true;
}
function memberProfile(id){
  const p=directoryPeople().find(x=>x.id===id);if(!p)return;
  ensureMemberDirectory();
  const online=memberOnline(p),name=memberDisplayName(p),skills=memberSkills(p),shared=memberSharedSkills(p),own=p.id===session?.user.id;
  modal(`<div class="member-profile-hero">${p.avatar_path?`<button type="button" class="profile-photo-trigger" data-action="viewProfilePhoto" data-id="${esc(p.id)}" aria-label="View ${esc(name)}’s profile photo full screen">${memberAvatar(p.id,true)}<span class="profile-photo-hint">Tap to enlarge</span></button>`:memberAvatar(p.id,true)}<span class="tag ${online?'':'blue'}">${online?'Online now':memberAvailability(p)}</span></div><h2>${esc(name)}</h2>${roleBadge(p)}${memberNew(p)?'<span class="member-new">New here</span>':''}<p class="profile-headline">${esc(p.headline||p.programme||'Club member')}</p><p class="subtle">${p.handle?'@'+esc(p.handle)+' · ':''}${esc(p.programme||'TURK INNOVATION CLUB')}</p><div class="profile-facts"><div><small>Role</small><strong>${esc(p.role||'member')}</strong></div><div><small>Availability</small><strong>${memberAvailability(p)}</strong></div><div><small>Joined</small><strong>${date(p.created_at)}</strong></div></div><h3>About</h3><p class="profile-bio">${esc(p.bio||'This member has not added a bio yet.')}</p><h3>Skills & interests</h3><div class="member-profile-skills">${skills.length?skills.map(s=>`<button type="button" class="member-skill ${shared.some(x=>memberText(x)===memberText(s))?'is-shared':''}" data-action="memberSkill" data-skill="${esc(s)}">${esc(s)}</button>`).join(''):'<span class="subtle">Not listed yet.</span>'}</div>${shared.length?`<p class="member-shared-note">${memberDirectoryIcon('spark')} You share ${shared.length} ${shared.length===1?'interest':'interests'}: ${esc(shared.join(', '))}.</p>`:''}<div class="profile-buttons member-profile-tools">${own?`${avatarReady?button('Change photo','avatarForm','button-outline'):''}${button('Edit my profile','profileForm')}${clubAccess()?'<a class="button button-outline" href="#avatar-studio">Avatar studio</a>':''}${approved()?button('My member ID','memberId','button-outline'):''}`:dmReady?`<button class="button" data-action="openDm" data-id="${esc(p.id)}">${iconSvg('messages')} Message ${esc(name.split(/\s+/)[0])}</button>`:''}${!own?`<button type="button" class="button button-outline" data-action="memberSave" data-id="${esc(p.id)}" data-modal="true" aria-pressed="${memberSavedIds.has(p.id)}">${memberDirectoryIcon('save')} ${memberSavedIds.has(p.id)?'Saved':'Save member'}</button>`:''}${memberProfileId(p.id)&&p.profile_visibility!=='private'?`<button type="button" class="button button-outline" data-action="memberCopyLink" data-id="${esc(p.id)}">${memberDirectoryIcon('link')} Copy profile link</button>`:''}</div><p class="subtle member-profile-note">${p.profile_visibility==='private'?'This profile is private.':'Profile links require an approved club account.'} Saved members stay on this device.</p>`);
  if(p.avatar_path&&!mediaUrl(p.avatar_path))void hydrateMedia([p.avatar_path]).then(changed=>{
    const trigger=$('#modal .profile-photo-trigger');
    if(changed&&trigger?.dataset.id===id&&trigger.querySelector('.avatar'))trigger.querySelector('.avatar').outerHTML=memberAvatar(id,true);
  }).catch(console.error);
}
function dmDraftFor(peerId){
  if(!dmDrafts.has(peerId))dmDrafts.set(peerId,{text:'',file:null,url:'',reply:null,...spaceReadDmDraft(peerId)});
  return dmDrafts.get(peerId);
}
function clearDmDraftFile(draft){
  if(draft?.url)URL.revokeObjectURL(draft.url);
  if(draft){draft.file=null;draft.url='';draft.imagePath=null;}
}
function resizeDmTextarea(input){
  if(!input)return;
  input.style.height='auto';
  input.style.height=Math.min(input.scrollHeight,140)+'px';
}
function dmLastMessage(peerId,history){
  const recent=history.filter(m=>m.sender_id===peerId||m.recipient_id===peerId);
  if(dmThreadPeer===peerId&&dmPage===0)recent.push(...dmThreadRows);
  if(dmLatestMessages.has(peerId))recent.push(dmLatestMessages.get(peerId));
  return recent.sort((a,b)=>dmTime(b.created_at)-dmTime(a.created_at)||String(b.id).localeCompare(String(a.id)))[0];
}
function dmThreadFor(peerId,history){
  const rows=dmThreadPeer===peerId?dmThreadRows:history.filter(m=>(m.sender_id===session.user.id&&m.recipient_id===peerId)||(m.recipient_id===session.user.id&&m.sender_id===peerId));
  return rows.slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)||String(a.id).localeCompare(String(b.id)));
}
function dmDayLabel(value){
  const day=new Date(value),today=new Date(),yesterday=new Date(today);
  yesterday.setDate(today.getDate()-1);
  return day.toDateString()===today.toDateString()?'Today':day.toDateString()===yesterday.toDateString()?'Yesterday':date(value);
}
function dmTime(value){
  const text=String(value||''),milliseconds=Date.parse(text),fraction=text.match(/\.(\d+)(?:Z|[+-]\d{2}:?\d{2})$/)?.[1]||'';
  return Number.isFinite(milliseconds)?milliseconds*1000+Number((fraction+'000000').slice(3,6)):0;
}

function dmIcon(kind){
  const paths={back:'<path d="m15 18-6-6 6-6"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',image:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',emoji:'<circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0M8 9h.01M16 9h.01"/>',send:'<path d="m21 3-7 18-4-7-7-4 18-7ZM10 14 21 3"/>',check:'<path d="m5 12 4 4L19 6"/>',read:'<path d="m2 12 4 4L16 6m-5 8 2 2L23 6"/>'};
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]||paths.search}</svg>`;
}
function dmFindMessage(id){return dmThreadRows.find(m=>m.id===id)||dmReplyRows.get(id)||dmSearchRows.find(m=>m.id===id);}
function dmQuoteMarkup(message,peer){
  if(!message.reply_to_id)return '';
  const parent=dmFindMessage(message.reply_to_id);
  return `<div class="dm-quote"><strong>${esc(parent?(parent.sender_id===session.user.id?'You':peer.full_name):'Earlier message')}</strong><span>${esc(parent?dmPreviewText(parent):'Message unavailable')}</span></div>`;
}
function dmMessageMarkup(message,peer,grouped=false){
  const mine=message.sender_id===session.user.id,photo=mediaUrl(message.image_path);
  const image=message.image_path?(photo?`<a href="${esc(photo)}" data-action="viewImage" data-media-path="${esc(message.image_path)}" data-caption="Image shared in this conversation" target="_blank" rel="noopener noreferrer" aria-label="View private image full screen"><img class="dm-photo" src="${esc(photo)}" loading="lazy" alt="Image shared in this conversation"></a>`:'<span class="subtle">Loading photo…</span>'):'';
  const body=message.image_path&&message.body==='Shared an image'?'':`<p>${esc(message.body)}</p>`;
  const when=new Date(message.created_at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
  const read=mine&&dmReceiptsReady&&dmTime(dmPeerReceipts.get(peer.id))>=dmTime(message.created_at);
  const groups=new Map();
  for(const reaction of dmReactionRows.filter(r=>r.message_id===message.id)){const item=groups.get(reaction.emoji)||{count:0,mine:false};item.count++;item.mine||=reaction.user_id===session.user.id;groups.set(reaction.emoji,item);}
  const reactions=groups.size?`<div class="dm-reactions">${[...groups].map(([emoji,r])=>`<button type="button" data-action="dmReact" data-id="${esc(message.id)}" data-emoji="${esc(emoji)}" aria-pressed="${r.mine}" aria-label="${esc(emoji)} reaction, ${r.count}">${esc(emoji)} <small>${r.count}</small></button>`).join('')}</div>`:'';
  const actions=`<div class="dm-message-actions">${advancedReady?`<button type="button" data-action="spaceDmPin" data-id="${esc(message.id)}" data-pin="${!(dmAssets.peer===peer.id&&dmAssets.pins.some(p=>p.id===message.id))}">${dmAssets.peer===peer.id&&dmAssets.pins.some(p=>p.id===message.id)?'Unpin':'Pin'}</button>`:''}${dmRepliesReady?`<button type="button" data-action="dmReply" data-id="${esc(message.id)}">Reply</button>`:''}${dmReactionsReady?`<button type="button" data-action="dmReactMenu" data-id="${esc(message.id)}" aria-expanded="${dmReactionTarget===message.id}">React</button>`:''}<button type="button" data-action="dmCopy" data-id="${esc(message.id)}">Copy</button></div>`;
  const picker=dmReactionTarget===message.id?`<div class="dm-reactions">${dmEmojis.slice(0,6).map(emoji=>`<button type="button" data-action="dmReact" data-id="${esc(message.id)}" data-emoji="${esc(emoji)}" aria-label="React with ${esc(emoji)}">${esc(emoji)}</button>`).join('')}</div>`:'';
  return `<div class="dm-bubble ${mine?'mine':''} ${grouped?'grouped':''}" data-message-id="${esc(message.id)}">${mine?'':memberAvatar(peer.id)}<div>${dmQuoteMarkup(message,peer)}${body}${image}${spaceDmFileMarkup(message)}<div class="dm-message-meta"><time datetime="${esc(message.created_at)}">${esc(when)}</time>${mine?`<span class="dm-message-status ${read?'read':''}" aria-label="${read?'Read':'Sent'}" title="${read?'Read':'Sent'}">${dmIcon(read?'read':'check')}</span>`:''}</div>${reactions}${actions}${picker}</div></div>`;
}
function dmStreamMarkup(peer,history){
  const thread=dmThreadFor(peer.id,history);
  if(!thread.length)return dmThreadLoading?empty('Loading your conversation','Fetching messages…'):empty('A conversation starts here','Say hello, share a build or ask a question.');
  let day='',previous=null;
  const earlier=dmHasMore?`<div class="dm-history-loader"><button type="button" class="text-button" data-action="loadDmEarlier" ${dmThreadLoading||dmEarlierLoading?'disabled':''}>${dmEarlierLoading?'Loading earlier messages…':'Load earlier messages'}</button></div>`:'';
  return earlier+thread.map(message=>{
    const key=new Date(message.created_at).toDateString(),grouped=key===day&&previous?.sender_id===message.sender_id&&new Date(message.created_at)-new Date(previous.created_at)<300000;
    const label=key!==day?`<div class="dm-day"><span>${esc(dmDayLabel(message.created_at))}</span></div>`:'';
    day=key;previous=message;return label+dmMessageMarkup(message,peer,grouped);
  }).join('');
}
function dmPreviewText(message){
  if(!message)return '';
  if(message.image_path)return message.body==='Shared an image'?'Photo':`${message.body} · Photo`;
  return message.body||'';
}
function dmPeerPreview(peerId,message){
  const row=[...document.querySelectorAll('.dm-peer[data-id]')].find(item=>item.dataset.id===peerId),preview=row?.querySelector('.dm-peer-copy small');
  if(preview&&message)preview.textContent=(message.sender_id===session?.user.id?'You: ':'')+dmPreviewText(message);
}
function dmShowThreadUpdate(forceBottom=false){
  if(page!=='messages'||!activePeerId)return;
  const stream=$('#dmStream');
  if(!stream||stream.dataset.peer!==activePeerId){render();if(forceBottom&&$('#dmStream'))$('#dmStream').scrollTop=$('#dmStream').scrollHeight;return;}
  const nearBottom=stream.scrollHeight-stream.scrollTop-stream.clientHeight<96,priorTop=stream.scrollTop;
  const peer=(cache.profiles||[]).find(p=>p.id===activePeerId)||{id:activePeerId,full_name:'Private member'};
  stream.innerHTML=dmStreamMarkup(peer,cache.direct_messages||[]);
  stream.scrollTop=nearBottom||forceBottom?stream.scrollHeight:priorTop;
  dmPeerPreview(activePeerId,dmLastMessage(activePeerId,cache.direct_messages||[]));
  if(!dmThreadLoading&&!dmThreadError)void markDmRead(activePeerId);
}
function dmSearchMarkup(peer){
  if(!dmSearchOpen)return '';
  return `<div class="dm-search-panel"><form id="dmSearchForm" data-peer="${esc(peer.id)}"><label class="sr-only" for="dmSearchInput">Search this conversation</label><input id="dmSearchInput" name="query" type="search" maxlength="120" value="${esc(dmSearchTerm)}" placeholder="Search this conversation"><button type="submit" class="text-button" ${dmSearchBusy?'disabled':''}>${dmSearchBusy?'Searching…':'Search'}</button><button type="button" class="text-button" data-action="toggleDmSearch" aria-label="Close message search">×</button></form>${dmSearchError?`<p class="subtle" role="status">${esc(dmSearchError)}</p>`:dmSearchTerm&&!dmSearchBusy?`<div class="dm-search-results">${dmSearchRows.length?dmSearchRows.map(m=>`<article><small>${esc(m.sender_id===session.user.id?'You':peer.full_name)} · ${esc(dateTime(m.created_at))}</small><p>${esc(dmPreviewText(m))}</p>${dmRepliesReady?`<button type="button" class="text-button" data-action="dmReply" data-id="${esc(m.id)}">Reply to this message</button>`:''}</article>`).join(''):'<p class="subtle">No matching messages.</p>'}${dmSearchRows.length===50?'<p class="subtle">Showing the latest 50 matches. Refine your search to find older messages.</p>':''}</div>`:''}</div>`;
}
function messages(){
  if(!dmReady)return head('YOUR WORKSPACE','Direct messages','Private conversations with club members.')+communityNotice();
  const history=cache.direct_messages||[],peers=new Set(history.map(m=>m.sender_id===session.user.id?m.recipient_id:m.sender_id));
  if(unreadCountsReady)for(const id of unreadCounts.direct_peers)peers.add(id);
  for(const id of dmLatestMessages.keys())peers.add(id);
  for(const [id,draft] of dmDrafts)if(draft.text||draft.file||draft.reply)peers.add(id);
  const people=(cache.profiles||[]).filter(p=>p.id!==session.user.id&&p.membership_status==='approved'&&p.role!=='investor');
  for(const id of peers)if(id!==session.user.id&&!people.some(p=>p.id===id))people.push({id,full_name:'Private member',headline:'Profile not shared',private_placeholder:true});
  if(activePeerId&&activePeerId!==session.user.id&&!people.some(p=>p.id===activePeerId))people.push({id:activePeerId,full_name:'Private member',headline:'Profile not shared',private_placeholder:true});
  const latest=new Map(people.map(p=>[p.id,dmLastMessage(p.id,history)]));
  const ordered=people.filter(p=>dmListView==='people'||peers.has(p.id)||p.id===activePeerId).sort((a,b)=>new Date(latest.get(b.id)?.created_at||0)-new Date(latest.get(a.id)?.created_at||0)||a.full_name.localeCompare(b.full_name));
  const peer=people.find(p=>p.id===activePeerId),draft=peer?dmDraftFor(peer.id):null;
  const online=peer?.last_seen_at&&Date.now()-new Date(peer.last_seen_at).getTime()<65000;
  const preview=draft?.file?`<div class="dm-image-preview"><img src="${esc(draft.url)}" alt="Selected image preview"><span>${esc(draft.file.name)}<small>Ready to share</small></span><button type="button" class="dm-preview-remove" data-action="removeDmImage" aria-label="Remove selected image">×</button></div>`:'';
  const reply=draft?.reply?`<div class="dm-reply-preview"><div><strong>Replying to ${esc(draft.reply.sender_id===session.user.id?'yourself':peer.full_name)}</strong><p>${esc(dmPreviewText(draft.reply))}</p></div><button type="button" data-action="dmCancelReply" aria-label="Cancel reply">×</button></div>`:'';
  return `${head('YOUR WORKSPACE','Direct messages','Start or continue a private conversation with a club member.')}
  <div class="dm-layout ${peer?'thread-open':''}"><div class="dm-list"><div class="dm-heading">Your conversations <span>${peers.size}</span></div><div class="dm-tabs" role="group" aria-label="Conversation list"><button type="button" data-action="setDmListView" data-view="chats" aria-pressed="${dmListView==='chats'}">Chats</button><button type="button" data-action="setDmListView" data-view="people" aria-pressed="${dmListView==='people'}">Find members</button></div><div class="dm-search"><label class="sr-only" for="dmFilter">Find a member</label><input id="dmFilter" type="search" value="${esc(dmFilterTerm)}" placeholder="Search members" autocomplete="off"></div>${ordered.map(p=>{
    const last=latest.get(p.id),seen=(cache.direct_message_reads||[]).find(r=>r.peer_id===p.id)?.last_read_at;
    const unread=unreadCountsReady?Number(unreadCounts.direct_messages[p.id]||0):history.filter(m=>m.sender_id===p.id&&(!seen||new Date(m.created_at)>new Date(seen))).length;
    const hidden=dmFilterTerm&&!p.full_name.toLowerCase().includes(dmFilterTerm.toLowerCase())?'hidden':'',pending=dmDrafts.get(p.id);
    const text=pending?.text?'Draft: '+pending.text:pending?.file?'Draft: Photo':last?(last.sender_id===session.user.id?'You: ':'')+dmPreviewText(last):p.headline||'Start a conversation';
    const stamp=last?new Date(last.created_at).toDateString()===new Date().toDateString()?new Date(last.created_at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):new Date(last.created_at).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
    return `<button type="button" class="dm-peer ${p.id===activePeerId?'selected':''}" data-action="openDm" data-id="${esc(p.id)}" ${hidden}>${memberAvatar(p.id)}<span class="dm-peer-copy"><strong>${esc(p.full_name)}</strong><small>${esc(text)}</small></span><span class="dm-peer-meta"><time>${esc(stamp)}</time>${unread?`<i class="unread-badge" aria-label="${unread} unread messages">${unread}</i>`:''}</span></button>`;
  }).join('')||(dmListView==='chats'?`<div class="dm-empty"><h3>Your next conversation</h3><p>Find a member to share ideas or talk about a project.</p><button type="button" class="button button-outline button-sm" data-action="setDmListView" data-view="people">Find members</button></div>`:empty('No members yet','Approved members will appear here.'))}
  ${dmInboxReady&&dmInboxMore&&dmListView==='chats'?`<div class="dm-history-loader"><button type="button" class="text-button" data-action="loadDmInboxMore" ${dmInboxLoading?'disabled':''}>${dmInboxLoading?'Loading…':'More conversations'}</button></div>`:''}</div>
  <div class="dm-conversation">${peer?`<div class="chat-head"><button type="button" class="dm-back dm-icon-button" data-action="closeDm" aria-label="Back to conversations">${dmIcon('back')}</button><div class="dm-head-person">${memberAvatar(peer.id)}<div class="dm-head-copy"><h2>${esc(peer.full_name)}</h2><p>${online?'Online':esc(peer.headline||peer.programme||'Club member')}</p></div></div><button type="button" class="dm-icon-button" data-action="toggleDmSearch" aria-label="Search conversation" aria-expanded="${dmSearchOpen}">${dmIcon('search')}</button>${window.SpaceChatWaves?.control()||''}${spaceDmTools(peer)}${peer.private_placeholder?'':`<button type="button" class="text-button dm-profile-button" data-action="memberProfile" data-id="${esc(peer.id)}">Profile</button>`}</div>${dmSearchMarkup(peer)}${dmThreadError?`<div class="notice">${esc(dmThreadError)} <button class="text-button" data-action="reloadDmThread">Retry</button></div>`:''}
  ${sharedGlow?.markup()||''}<div class="chat-wave-surface" data-chat-waves><div id="dmStream" class="dm-stream" data-peer="${esc(peer.id)}" data-page="0" role="log" aria-label="Messages with ${esc(peer.full_name)}">${dmStreamMarkup(peer,history)}</div></div>
  <p id="dmReadStatus" class="dm-read-feedback" role="status" ${dmReadError?'':'hidden'}>${esc(dmReadError)}</p>
  <form id="dmComposer" class="chat-composer" data-peer="${esc(peer.id)}">${reply}${preview}${spaceDmDocumentPreview(draft)}${dmEmojiOpen?`<div class="dm-emoji-picker" role="group" aria-label="Choose an emoji">${dmEmojis.map(emoji=>`<button type="button" data-action="insertDmEmoji" data-emoji="${esc(emoji)}" aria-label="Insert ${esc(emoji)}">${esc(emoji)}</button>`).join('')}</div>`:''}<div class="dm-compose-tools">${advancedReady?'<label class="gallery-picker dm-icon-button" title="Share a private file"><span aria-hidden="true">▤</span><span class="sr-only">Choose document</span><input name="dm_document" type="file" accept=".pdf,.txt,.csv,.zip,.docx,.xlsx,.pptx"></label>':''}<button type="button" class="dm-icon-button" data-action="toggleDmEmoji" aria-label="Choose emoji" aria-expanded="${dmEmojiOpen}">${dmIcon('emoji')}</button>${mediaReady?`<label class="gallery-picker dm-icon-button" title="Choose an image from your gallery">${dmIcon('image')}<span class="sr-only">Choose image</span><input name="dm_image" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>`:''}</div><label class="sr-only" for="dmBody">Message</label><textarea id="dmBody" name="body" rows="1" maxlength="3000" placeholder="Message ${esc(peer.full_name)}" aria-label="Write a message" enterkeyhint="send">${esc(draft.text)}</textarea><button class="button dm-send" type="submit" aria-label="Send message" ${dmSendingPeers.has(peer.id)?'disabled':''}>${dmIcon('send')}</button></form>`:`<div class="dm-empty"><span class="dm-empty-icon">${dmIcon('send')}</span><h2>A space for your team</h2><p>Share progress, swap ideas and keep your projects moving. Choose a conversation or find a club member.</p><button type="button" class="button button-outline" data-action="setDmListView" data-view="people">Find members</button></div>`}</div></div>`;
}
async function searchDmConversation(form){
  if(!clubAccess()||!activePeerId||form.dataset.peer!==activePeerId)return;
  const owner=session.user.id,peer=activePeerId,request=++dmSearchRequest,term=form.elements.query.value.trim().slice(0,120);
  dmSearchTerm=term;dmSearchBusy=!!term;dmSearchRows=[];dmSearchError='';render();
  if(!term)return;
  try{
    const pattern='%'+term.replace(/[\\%_]/g,ch=>String.fromCharCode(92)+ch)+'%';
    const {data,error}=await db.from('direct_messages').select('*').in('sender_id',[owner,peer]).in('recipient_id',[owner,peer]).ilike('body',pattern).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(50);
    if(error)throw error;
    if(session?.user.id===owner&&activePeerId===peer&&dmSearchRequest===request)dmSearchRows=data||[];
  }catch(error){if(dmSearchRequest===request&&activePeerId===peer)dmSearchError='Search is unavailable. Please try again.';console.error('Conversation search',error);}
  finally{if(dmSearchRequest===request&&activePeerId===peer&&session?.user.id===owner){dmSearchBusy=false;render();}}
}
async function setDmReaction(messageId,emoji){
  if(!clubAccess()||!dmReactionsReady||!dmEmojis.includes(emoji)||!dmFindMessage(messageId))return;
  const owner=session.user.id,peer=activePeerId,key=owner+'/'+messageId;
  if(dmReactionInFlight.has(key))return;dmReactionInFlight.add(key);
  const prior=dmReactionRows.find(r=>r.message_id===messageId&&r.user_id===owner);
  try{
    if(prior){const {error}=await db.from('direct_message_reactions').delete().eq('message_id',messageId).eq('user_id',owner);if(error)throw error;}
    if(prior?.emoji!==emoji){const {error}=await db.from('direct_message_reactions').insert({message_id:messageId,user_id:owner,emoji});if(error)throw error;}
    if(session?.user.id!==owner||activePeerId!==peer)return;
    dmReactionRows=dmReactionRows.filter(r=>!(r.message_id===messageId&&r.user_id===owner));
    if(prior?.emoji!==emoji)dmReactionRows.push({message_id:messageId,user_id:owner,emoji});
    dmReactionTarget=null;dmShowThreadUpdate();
  }catch(error){if(session?.user.id===owner){fail(error);if(activePeerId===peer)void loadDmThread();}}
  finally{dmReactionInFlight.delete(key);}
}
async function markDmRead(peerId) {
  const readKey=authGeneration+':'+peerId;
  if(!dmReady||!session||!peerId||page!=='messages'||activePeerId!==peerId||document.hidden||dmPage!==0||dmThreadPeer!==peerId||dmThreadLoading||dmThreadError||dmReadInFlight.has(readKey))return;
  const stream=$('#dmStream');
  if(!stream||stream.dataset.peer!==peerId||stream.scrollHeight-stream.scrollTop-stream.clientHeight>=96)return;
  const latest=dmThreadRows.find(m=>m.sender_id===peerId);
  if(!latest)return;
  const readAt=(cache.direct_message_reads||[]).find(r=>r.peer_id===peerId)?.last_read_at;
  const coveredNotices=dmThreadCoveredNotices.get(peerId),noticeIds=(cache.notifications||[]).filter(n=>n.kind==='direct_message'&&n.target_id===peerId&&!n.read_at&&coveredNotices?.has(n.id)).map(n=>n.id).slice(0,1000);
  if(readAt&&dmTime(readAt)>=dmTime(latest.created_at)&&!noticeIds.length)return;
  const boundary=latest.created_at,owner=session.user.id,generation=authGeneration,countVersion=unreadCountRequest;
  const valid=()=>session?.user.id===owner&&authGeneration===generation;
  const readRequest=request=>requestWithDeadline(request,12000,'Read confirmation timed out. It will retry.');
  let stamp=readAt&&dmTime(readAt)>dmTime(boundary)?readAt:boundary,marked=[],counts=null;
  dmReadInFlight.add(readKey);
  try{
    if(dmAtomicReads!==false){
      const result=await readRequest(()=>db.rpc('club_mark_dm_read',{p_peer:peerId,p_message:latest.id,p_notices:noticeIds}));
      if(!valid())return;
      if(result.error){if(['PGRST202','42883'].includes(result.error.code))dmAtomicReads=false;else throw result.error;}
      else{if(!result.data?.last_read_at)throw Error('The read confirmation was incomplete.');dmAtomicReads=true;stamp=result.data.last_read_at;marked=result.data.read_notice_ids||[];counts=result.data.counts;}
    }
    if(dmAtomicReads===false){
      // Older projects grant UPDATE only on last_read_at. An upsert would also
      // request UPDATE on user_id/peer_id and be rejected, even on first insert.
      const existing=await readRequest(()=>db.from('direct_message_reads').select('last_read_at').eq('user_id',owner).eq('peer_id',peerId).maybeSingle());if(existing.error)throw existing.error;
      if(existing.data?.last_read_at&&dmTime(existing.data.last_read_at)>dmTime(stamp))stamp=existing.data.last_read_at;
      const update=()=>readRequest(()=>db.from('direct_message_reads').update({last_read_at:stamp}).eq('user_id',owner).eq('peer_id',peerId).lt('last_read_at',stamp));
      const saved=existing.data?.last_read_at?await update():await readRequest(()=>db.from('direct_message_reads').insert({user_id:owner,peer_id:peerId,last_read_at:stamp}));
      if(saved.error){if(saved.error.code==='23505'){const retry=await update();if(retry.error)throw retry.error;}else throw saved.error;}
      if(!valid())return;
      if(noticeIds.length){
        const notices=await readRequest(()=>db.from('notifications').update({read_at:new Date().toISOString()}).eq('user_id',owner).eq('kind','direct_message').eq('target_id',peerId).in('id',noticeIds).is('read_at',null));
        if(notices.error)throw notices.error;marked=noticeIds;
      }
    }
    if(!valid())return;
    cache.direct_message_reads=(cache.direct_message_reads||[]).filter(r=>r.peer_id!==peerId).concat({user_id:owner,peer_id:peerId,last_read_at:stamp});
    const readStamp=new Date().toISOString();let cleared=0;
    for(const n of cache.notifications||[])if(marked.includes(n.id)&&!n.read_at){n.read_at=readStamp;cleared++;}
    if(inboxUnreadCount!==null)inboxUnreadCount=Math.max(0,inboxUnreadCount-cleared);
    const countsFresh=counts&&countVersion===unreadCountRequest;
    ++unreadCountRequest; // Discard count requests that started before this commit.
    if(countsFresh)applyUnreadCounts(counts);else await refreshUnreadCounts();
    if(!valid())return;
    if(activePeerId===peerId){dmReadError='';const status=$('#dmReadStatus');if(status){status.hidden=true;status.textContent='';}}
    updateInboxIndicators();void refreshInboxUnreadCount();
  }catch(error){if(valid()&&activePeerId===peerId){dmReadError='Read confirmation is waiting for a connection. It will retry automatically.';const status=$('#dmReadStatus');if(status){status.textContent=dmReadError;status.hidden=false;}}console.error('Confirm message read',error);}
  finally{dmReadInFlight.delete(readKey);}
}

function projects() {
  const list=cache.projects||[];
  projectListPage=Math.min(projectListPage,Math.max(0,Math.ceil(list.length/50)-1));
  const visible=list.slice(projectListPage*50,projectListPage*50+50);
  return `${head('BUILD TOGETHER','Projects','Plan prototypes, track work and move ideas toward the next demonstration.',button('+ New project','projectForm'))}
  ${list.length?'':'<div class="notice">Project concepts below are suggestions for members to develop. They are not active club projects; an approved member must take ownership and create a plan.</div>'}
  <div class="grid grid-3" data-bento="projects">${list.length?visible.map(p=>`<div class="card"><div class="row"><span class="tag ${p.status==='complete'?'blue':p.status==='planning'?'gold':''}">${esc(p.status)}</span><span class="subtle">${date(p.created_at)}</span></div><h3 style="margin-top:17px">${esc(p.title)}</h3><p>${esc(p.summary||'No summary yet.')}</p><div class="progress"><span style="width:${Math.max(0,Math.min(100,Number(p.progress)||0))}%"></span></div><div class="card-footer"><span>${esc(p.progress)}% complete</span><button class="text-button" data-action="projectDetail" data-id="${esc(p.id)}">Open plan →</button></div></div>`).join(''):`<article class="card"><span class="tag gold">Proposed concept · owner needed</span><h3 style="margin-top:17px">Instrumented low-voltage energy bench</h3><p>Measure a safe low-voltage load, check readings against a reference meter, and show power estimates and alerts on a dashboard.</p><div class="card-footer"><span>Controls · Software · Electronics</span><button class="text-button" data-action="projectForm">Start a plan →</button></div></article><article class="card"><span class="tag gold">Proposed concept · owner needed</span><h3 style="margin-top:17px">Workshop inventory scanner</h3><p>Prototype QR or barcode check-out and return with sample items. Test duplicate scans and offline behavior before using real stock.</p><div class="card-footer"><span>Software · Electronics</span><button class="text-button" data-action="projectForm">Start a plan →</button></div></article>`}</div>${recordsPager('projectList',projectListPage,list.length)}`;
}
function discussions() {
  const list=cache.topics||[];
  return `${head('COMMUNITY','Discussion forum','Ask a question, explore a design and keep the decision in one thread.',button('+ New discussion','topicForm'))}<div class="grid">${list.length?list.map(t=>{const replies=(cache.replies||[]).filter(r=>r.topic_id===t.id),project=(cache.projects||[]).find(p=>p.id===t.project_id);return `<div class="card topic"><div class="row"><span class="tag">${esc(t.category||'General')}</span><span class="subtle">${date(t.created_at)}</span></div><h3>${esc(t.title)}</h3>${project?`<small class="muted">Project: ${esc(project.title)}</small>`:''}<p>${esc(t.body)}</p><div class="card-footer"><span>${replies.length} replies</span><button class="text-button" data-action="topicDetail" data-id="${esc(t.id)}">Read discussion →</button></div></div>`}).join(''):empty('Start the conversation','Your first discussion could be a workshop idea or a prototype challenge.')}</div>`;
}
const courseDateInput = value => {
  if(!value)return '';
  const d=new Date(value);
  if(!Number.isFinite(d.getTime()))return '';
  const local=new Date(d.getTime()-d.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,16);
};
const courseDeadline = c => c?.submission_due_at&&Number.isFinite(new Date(c.submission_due_at).getTime())?new Date(c.submission_due_at):null;
const courseOpen = c => !courseLifecycleReady||c?.status==='active';
const courseStateLabel = c => c?.status==='archived'?'Archived':c?.status==='ended'?'Ended':'Open for enrollment';
function courseTimeline(c,active=false){
  const due=coursePlanningReady?courseDeadline(c):null,late=!!due&&due.getTime()<Date.now();
  return `<div class="course-timeline"><span class="course-date">${c.starts_at?`Starts ${dateTime(c.starts_at)}`:'Start date to be announced'}</span>${coursePlanningReady?`<span class="course-deadline ${late&&active&&courseOpen(c)?'overdue':''}">${due?`${late&&active&&courseOpen(c)?'Past due · submissions remain open':'Project due'} ${dateTime(due)}`:'Project deadline to be announced'}</span>`:''}</div>`;
}
function courseLearnerName(courseId,learnerId){
  return (cache.course_roster||[]).find(r=>r.course_id===courseId&&r.learner_id===learnerId)?.full_name||memberName(learnerId);
}
function courseProgress(enrollment){
  if(enrollment.status==='completed')return 'Completed';
  const latest=(cache.course_submissions||[]).filter(s=>s.course_id===enrollment.course_id&&s.learner_id===enrollment.learner_id)
    .sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))[0];
  return latest?.review_status==='accepted'?'Completed':latest?.review_status==='submitted'?(courseSeenReady&&latest.seen_at?'Seen · feedback pending':'Awaiting feedback'):latest?.review_status==='revision_requested'?'Revision needed':'In progress';
}
async function enrollAndOpenCourse(id){
  const owner=session?.user.id;
  try{
    const course=(cache.courses||[]).find(c=>c.id===id);
    if(!course||!courseOpen(course))throw Error('This workshop is closed to new students. Choose an active workshop.');
    const {error}=await db.from('course_enrollments').insert({course_id:id,learner_id:owner});
    if(error)throw error;
    if(session?.user.id!==owner)return;
    courseView='mine';activeCourseId=id;courseDetailView='overview';
    await refresh();
    show('Workshop joined. Your classroom is ready.');
    const classroom=document.getElementById(`course-${id}`);
    classroom?.querySelector('h2')?.focus({preventScroll:true});
    classroom?.scrollIntoView({behavior:'smooth',block:'start'});
  }catch(error){fail(error);}
}
async function markCourseSeen(id,buttonEl){
  if(!teacher()||!courseReady||!courseSeenReady)return;
  const attempt=(cache.course_submissions||[]).find(s=>s.id===id&&s.review_status==='submitted'&&!s.seen_at);
  const course=(cache.courses||[]).find(c=>c.id===attempt?.course_id);
  if(!attempt||!course||!admin()&&course.instructor_id!==session.user.id||attempt.learner_id===session.user.id)return;
  buttonEl.disabled=true;
  try{
    const {error}=await db.rpc('mark_course_submission_seen',{p_submission:id});
    if(error)throw error;
    await refresh();show('Submission marked as seen. It stays in your review queue until you give feedback.');
  }catch(error){fail(error);buttonEl.disabled=false;}
}
function courseAttempts(courseId) {
  return (cache.course_submissions||[]).filter(s=>s.course_id===courseId&&s.learner_id===session?.user.id)
    .sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
}
function courseBrief(c){
  const description=String(c?.description||'');
  const structured=description.match(/^Build:\s*([\s\S]*?)\n\s*Practice:\s*([\s\S]*?)\n\s*Tools:\s*([\s\S]*)$/i);
  return structured?{goal:structured[1].trim(),practice:structured[2].trim(),tools:structured[3].trim()}:
    {goal:c?.build_goal||description,practice:c?.practice_steps||'',tools:c?.tools||''};
}
function courseFeedback(c) {
  const attempts=courseAttempts(c.id);
  const reviewed=attempts.filter(s=>s.review_status!=='submitted'&&s.teacher_feedback);
  const completion=(cache.course_completions||[]).find(x=>x.course_id===c.id&&x.learner_id===session?.user.id);
  return `<section id="course-detail-panel" class="course-classroom-panel" aria-label="Teacher feedback">
    <h3>Teacher feedback</h3>
    <p class="subtle">Your teacher’s comments stay here for every reviewed attempt.</p>
    ${completion?`<div class="course-completion"><strong>Course completed</strong><span>Recorded ${date(completion.completed_at)} · Assessed by ${esc(memberName(completion.assessed_by))}</span><button class="button button-outline button-sm" data-action="certificateCourse" data-id="${esc(c.id)}">View and download certificate</button></div>`:''}
    ${reviewed.length?`<div class="course-feedback-list">${reviewed.map((s,i)=>`<article class="course-feedback-entry"><div class="row"><span class="tag ${s.review_status==='accepted'?'blue':'gold'}">${s.review_status==='accepted'?'Accepted':'Changes requested'}</span><small class="subtle">${dateTime(s.reviewed_at||s.created_at)}</small></div><h4>Review ${reviewed.length-i}</h4><p>${esc(s.teacher_feedback)}</p></article>`).join('')}</div>`:empty('No teacher feedback yet',attempts.some(s=>s.review_status==='submitted')?(courseSeenReady&&attempts.some(s=>s.review_status==='submitted'&&s.seen_at)?'Your teacher has seen your project. Feedback is still pending.':'Your project is with your teacher. Their response will appear here after review.'):'Submit a practical project to receive specific feedback on your build.')}
  </section>`;
}
function courseJourney(c){
  const enrollment=(cache.course_enrollments||[]).find(e=>e.course_id===c.id&&e.learner_id===session?.user.id);
  if(!enrollment)return `<div class="course-journey"><strong>${courseOpen(c)?'Join this workshop first':'This workshop has ended'}</strong>${courseOpen(c)?`<button class="button button-sm" data-action="enrollCourse" data-id="${esc(c.id)}">Join workshop</button>`:'<p>New enrollment is closed. Explore an active workshop instead.</p>'}</div>`;
  const attempts=courseAttempts(c.id),latest=attempts[0];
  const completion=(cache.course_completions||[]).find(x=>x.course_id===c.id&&x.learner_id===session.user.id);
  const finished=!!completion||latest?.review_status==='accepted';
  const status=finished?'Project accepted':latest?.review_status==='submitted'?(courseSeenReady&&latest.seen_at?'Seen by your teacher · feedback pending':'Waiting for teacher review'):latest?.review_status==='revision_requested'?'Changes requested':'Ready when you are';
  const message=finished?'Your practical project is complete. You can review your submission history below.':latest?.review_status==='submitted'?(courseSeenReady&&latest.seen_at?`Your teacher marked this project as seen on ${dateTime(latest.seen_at)}. Their feedback will appear in the Feedback tab.`:'Your teacher has received your work. Feedback will appear in the Feedback tab.'):latest?.review_status==='revision_requested'?'Read the teacher’s feedback, improve your build, then send another attempt.':'Describe what you built and tested. Attach a link or evidence file if you have one.';
  return `<section id="course-detail-panel" class="course-classroom-panel" aria-label="Project submission">
    <h3>Submit your project</h3>
    ${courseLifecycleReady&&!courseOpen(c)?'<p class="subtle">This workshop is closed to new students. Enrolled students can keep working, submit revisions and receive feedback.</p>':''}
    <div class="course-journey"><strong>${status}</strong><p>${message}</p>
      ${latest?.review_status==='revision_requested'?`<button class="text-button" data-action="courseDetailView" data-view="feedback">Read teacher feedback →</button>`:''}
      ${!finished&&latest?.review_status!=='submitted'?`<button class="button button-sm" data-action="submitCourseForm" data-id="${esc(c.id)}">${latest?'Submit improved work':'Send project for review'} →</button>`:''}
    </div>
    ${attempts.length?`<details class="course-submission-history"><summary>Submission history · ${attempts.length} ${attempts.length===1?'attempt':'attempts'}</summary><ol>${attempts.map(s=>`<li><div class="row"><strong>${s.review_status==='accepted'?'Accepted':s.review_status==='revision_requested'?'Changes requested':courseSeenReady&&s.seen_at?'Seen · feedback pending':'Awaiting review'}</strong><small class="subtle">${dateTime(s.created_at)}${courseSeenReady&&s.review_status==='submitted'&&s.seen_at?` · Seen ${dateTime(s.seen_at)}`:''}</small></div><p>${esc(s.details)}</p>${cleanUrl(s.evidence_url)?`<a class="link" href="${esc(cleanUrl(s.evidence_url))}" target="_blank" rel="noopener noreferrer">Open project link ↗</a>`:''}${s.evidence_path?`<button class="text-button" data-action="downloadCourseEvidence" data-id="${esc(s.id)}">Open ${esc(s.evidence_name||'evidence file')} ↗</button>`:''}${s.teacher_feedback?`<p class="course-feedback"><b>Teacher feedback</b> ${esc(s.teacher_feedback)}</p>`:''}</li>`).join('')}</ol></details>`:''}
  </section>`;
}
function validLearningTracks(value){return Array.isArray(value)?[...new Set(value.filter(x=>courseTracks.some(t=>t.name===x)))]:[];}
function learningSelectionRequired(){return clubAccess()&&me?.role==='member'&&learningChoicesReady&&!ownLearningTracks.length;}
async function loadOwnLearningPath(generation=authGeneration){
  const owner=session?.user.id;if(!owner)return;
  let result;
  try{result=await requestWithDeadline(()=>db.from('member_learning_paths').select('tracks').eq('user_id',owner).maybeSingle(),8000,'Course selections are temporarily unavailable.');}
  catch(error){result={data:null,error};}
  if(generation!==authGeneration||session?.user.id!==owner)return;
  const {data,error}=result;
  learningChoicesReady=!error;ownLearningTracks=error?[]:validLearningTracks(data?.tracks);
}
async function loadOwnOfficerAccess(generation=authGeneration){
 const owner=session?.user.id;if(!owner)return;
 let result;try{result=await requestWithDeadline(()=>db.from('officer_assignments').select('position').eq('user_id',owner).is('revoked_at',null),8000,'Officer access could not be checked.');}catch(error){result={error};}
 if(generation!==authGeneration||session?.user.id!==owner)return;
 const previous=ownOfficerRoles.join(',');officerAccessChecked=true;officerReady=!result.error;
 ownOfficerRoles=result.error?[]:[...new Set((result.data||[]).map(r=>r.position).filter(p=>officerPositions.some(x=>x[0]===p)))].sort();
 if(previous!==ownOfficerRoles.join(',')){for(const key of ['space_event_registrations','space_event_feedback','space_meeting_revisions','space_meeting_attendance','space_meeting_actions','space_finance_followups'])delete cache[key];close();delete cache.officer_work_items;delete cache.officer_work_events;financeReport=null;financeReportRows=[];}
}
async function loadFinanceMonthReport(generation=authGeneration){
 if(!financeReportAccess()||!officerReady)return;
 const owner=session.user.id,month=financeMonth,pageIndex=financeReportPage;
 try{
  const [report,entries]=await requestWithDeadline(()=>Promise.all([db.rpc('finance_month_report',{p_month:month+'-01'}),db.rpc('finance_report_entries',{p_month:month+'-01',p_offset:pageIndex*50,p_limit:50})]),12000,'The finance report took too long. Please retry.');
  if(generation!==authGeneration||session?.user.id!==owner||financeMonth!==month||financeReportPage!==pageIndex)return;
  if(report.error||entries.error)throw report.error||entries.error;
  financeReport=report.data;financeReportRows=entries.data||[];financeReportError='';
 }catch(error){if(generation!==authGeneration||session?.user.id!==owner||financeMonth!==month||financeReportPage!==pageIndex)return;financeReport=null;financeReportRows=[];financeReportError='The approved report could not be loaded. Please retry.';}
}
function officerRoleForm(id){
 if(!admin()||!officerReady)return;const person=(cache.profiles||[]).find(p=>p.id===id&&p.membership_status==='approved'&&p.role!=='investor');if(!person)return;
 const roles=(cache.officer_assignments||[]).filter(a=>a.user_id===id&&!a.revoked_at).map(a=>a.position);
 form('Assign club offices',esc(person.full_name)+' · These responsibilities are added to the existing '+esc(person.role)+' access.','officerRoles',`<input type="hidden" name="user_id" value="${esc(id)}"><fieldset class="learning-choice-fieldset"><legend>Officer responsibilities</legend><div class="officer-role-choices">${officerPositions.map(([key,label,detail])=>`<label><input type="checkbox" name="positions" value="${key}" ${roles.includes(key)?'checked':''}><span><strong>${label}</strong><small>${detail}</small></span></label>`).join('')}</div></fieldset>${area('Note to member / reason for this change','note')}`);
}
function officersPage(){
 if(!admin())return empty('Administrator access required','Only administrators assign club offices.');
 if(!officerReady)return head('ADMINISTRATION','Roles & offices','Assign responsibilities without replacing membership or teaching roles.')+'<div class="notice">Run upgrade_officer_workspaces_finance.sql to activate officer workspaces and the new finance permissions.</div>';
 const people=(cache.profiles||[]).filter(p=>p.membership_status==='approved'&&p.role!=='investor'&&String(p.full_name||'').toLowerCase().includes(officerSearch.toLowerCase())).sort((a,b)=>a.full_name.localeCompare(b.full_name));
 officerMemberPage=Math.min(officerMemberPage,Math.max(0,Math.ceil(people.length/24)-1));
 const active=(cache.officer_assignments||[]).filter(a=>!a.revoked_at),history=(cache.officer_assignments||[]).filter(a=>a.revoked_at).sort((a,b)=>new Date(b.revoked_at)-new Date(a.revoked_at));
 return head('ADMINISTRATION','Roles & offices','Choose a verified, approved member. Each office opens a working dashboard.',`<div class="profile-buttons"><a class="button button-outline" href="#role-updates">Role acknowledgements</a><a class="button button-outline" href="#applications">Member & teaching access</a></div>`)+`<div class="officer-position-grid">${officerPositions.map(([key,title,detail])=>`<article class="card"><span class="eyebrow">${active.filter(a=>a.position===key).length} ACTIVE</span><h3>${title}</h3><p>${detail}</p></article>`).join('')}</div><div class="section-heading"><h2>Assign a member</h2><a class="link" href="#office">Open office workspace →</a></div><form id="officerSearchForm" class="officer-toolbar"><label class="field">Find a member<input name="search" value="${esc(officerSearch)}" maxlength="120" placeholder="Search approved members"></label><button class="button button-outline" type="submit">Search</button></form><div class="officer-member-grid">${people.slice(officerMemberPage*24,(officerMemberPage+1)*24).map(p=>`<article class="card"><div class="row">${memberAvatar(p.id)}<div><strong>${esc(p.full_name)}</strong><small class="subtle">${esc(p.role)}</small></div></div><div class="officer-badges">${active.filter(a=>a.user_id===p.id).map(a=>`<span class="tag">${officerTitle(a.position)}</span>`).join('')||'<span class="subtle">No officer responsibilities assigned</span>'}</div><button class="button button-outline button-sm" data-action="officerRoleForm" data-id="${esc(p.id)}">Assign / remove offices</button></article>`).join('')||empty('No matching members','Try another name. Pending and investor accounts cannot be assigned club offices.')}</div><div class="records-pagination"><button class="text-button" data-action="officerMemberPage" data-page="${officerMemberPage-1}" ${officerMemberPage===0?'disabled':''}>Previous</button><span>${people.length} members · Page ${officerMemberPage+1}</span><button class="text-button" data-action="officerMemberPage" data-page="${officerMemberPage+1}" ${(officerMemberPage+1)*24>=people.length?'disabled':''}>Next</button></div><details class="card"><summary>Assignment history · ${history.length} past responsibilities${history.length>100?' · showing latest 100':''}</summary>${history.slice(0,100).map(a=>`<div class="list-item"><div><strong>${esc(memberName(a.user_id))} · ${officerTitle(a.position)}</strong><small>Removed ${dateTime(a.revoked_at)} · ${esc(a.note)}</small></div></div>`).join('')||'<p>No offices have been removed.</p>'}</details>`;
}
function officerWorkForm(id=''){
 if(!officerAccess()||!officerReady)return;const item=(cache.officer_work_items||[]).find(w=>w.id===id);
 if(item&&!admin()&&(item.assignee_id!==session.user.id||!ownOfficerRoles.includes(item.position)||item.status==='done'))return;
 const assignments=admin()?(cache.officer_assignments||[]).filter(a=>!a.revoked_at):ownOfficerRoles.map(position=>({user_id:session.user.id,position}));
 const options=assignments.filter((a,i,all)=>all.findIndex(x=>x.user_id===a.user_id&&x.position===a.position)===i),position=item?.position||options[0]?.position,kinds=['task',officerPositions.find(p=>p[0]===position)?.[3]||'project_plan'];
 if(!options.length){show('Assign an officer in Roles & offices before creating office work.');return;}
 form(item?'Update office work':'Create office work','Record the brief, meeting minutes or work plan. Submit it for administrator review.','officerWork',`<input type="hidden" name="item_id" value="${esc(id)}"><label class="field">Office / assigned member<select name="assignment" ${item?'disabled':''}>${options.map(a=>`<option value="${esc(a.user_id+'|'+a.position)}" ${item?.assignee_id===a.user_id&&item?.position===a.position?'selected':''}>${officerTitle(a.position)} · ${esc(memberName(a.user_id))}</option>`).join('')}</select></label>${item?`<input type="hidden" name="assignment" value="${esc(item.assignee_id+'|'+item.position)}">`:''}${field('Title','title','text',item?.title||'')}${select('Work type','kind',kinds,item?.kind||'task')}${area('Brief, notes or plan (at least 10 characters)','body',item?.body||'')}${field('Meeting date or deadline (optional)','due_at','date',item?.due_at||'',false)}${select('Progress','status',admin()?['todo','in_progress','submitted','done']:['todo','in_progress','submitted'],item?.status||'todo')}${admin()?`<label class="field">Administrator feedback (optional)<textarea name="feedback" maxlength="2000">${esc(item?.feedback||'')}</textarea></label>`:''}`);
}
function officeWorkHistory(id){const item=(cache.officer_work_items||[]).find(w=>w.id===id);if(!officerAccess()||!item)return;const history=(cache.officer_work_events||[]).filter(e=>e.item_id===id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));modal(`<span class="eyebrow">OFFICE RECORD</span><h2>${esc(item.title)}</h2><p class="profile-bio">${esc(item.body)}</p>${item.feedback?`<p class="course-feedback">${esc(item.feedback)}</p>`:''}<h3>Work history</h3>${history.map(e=>`<article class="officer-history"><strong>${esc(e.status)} · ${dateTime(e.created_at)}</strong><p class="profile-bio">${esc(e.body)}</p>${e.feedback?`<p>Review: ${esc(e.feedback)}</p>`:''}</article>`).join('')}`);}
function officePage(){
 if(!officerAccess())return empty('Office access required','An administrator can assign you an office and its workspace.');
 if(!officerReady)return empty('Officer workspaces need setup','Run the new officer and finance migration.');
 const roles=admin()?officerPositions.map(p=>p[0]):ownOfficerRoles,work=(cache.officer_work_items||[]).filter(w=>(admin()||w.assignee_id===session.user.id&&roles.includes(w.position))&&(officeFilter==='all'||w.position===officeFilter)).sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at));
 officeWorkPage=Math.min(officeWorkPage,Math.max(0,Math.ceil(work.length/24)-1));
 return head('YOUR OFFICE',admin()?'Office work & reviews':roles.length===1?officerTitle(roles[0])+' workspace':'My club offices','Plan your work, keep records and submit updates for review.',button('+ New office work','officerWorkForm'))+`<div class="officer-position-grid">${officerPositions.filter(p=>roles.includes(p[0])).map(([key,title,detail])=>`<article class="card"><span class="eyebrow">${title}</span><p>${detail}</p><strong>${work.filter(w=>w.position===key&&w.status!=='done').length} open records</strong>${key==='treasurer'&&financeReportAccess()?'<p><a class="link" href="#finance-reports">Approved finance reports →</a></p>':''}</article>`).join('')}</div><div class="records-tabs" role="group" aria-label="Office filter">${['all',...roles].map(role=>`<button class="${officeFilter===role?'active':''}" data-action="officeFilter" data-position="${role}">${role==='all'?'All my work':officerTitle(role)}</button>`).join('')}</div><div class="officer-work-grid">${work.slice(officeWorkPage*24,(officeWorkPage+1)*24).map(w=>`<article class="card"><div class="row"><span class="tag">${officerTitle(w.position)}</span><span class="tag ${w.status==='submitted'?'gold':''}">${esc(w.status.replaceAll('_',' '))}</span></div><h3>${esc(w.title)}</h3><p class="profile-bio">${esc(w.body.slice(0,320))}${w.body.length>320?'…':''}</p><small class="subtle">${esc(memberName(w.assignee_id))}${w.due_at?' · Due '+date(w.due_at):''}</small>${w.feedback?`<p class="course-feedback">${esc(w.feedback)}</p>`:''}<div class="profile-buttons">${w.status!=='done'||admin()?`<button class="button button-outline button-sm" data-action="officerWorkForm" data-id="${esc(w.id)}">${admin()&&w.status==='submitted'?'Review & complete':'Update work'}</button>`:''}<button class="text-button" data-action="officeWorkHistory" data-id="${esc(w.id)}">Read & history</button></div></article>`).join('')||empty('Ready for your next responsibility','Create a work record or wait for an administrator to assign a task.')}</div><div class="records-pagination"><button class="text-button" data-action="officeWorkPage" data-page="${officeWorkPage-1}" ${officeWorkPage===0?'disabled':''}>Previous</button><span>${work.length} records · Page ${officeWorkPage+1}</span><button class="text-button" data-action="officeWorkPage" data-page="${officeWorkPage+1}" ${(officeWorkPage+1)*24>=work.length?'disabled':''}>Next</button></div>`;
}
function learningTrackCheckboxes(selected=[],legend='Your courses',hint='Choose one or more. You can select all four.',name='learning_tracks'){
  return `<fieldset class="learning-choice-fieldset"><legend>${esc(legend)}</legend><p class="subtle">${esc(hint)}</p><div class="learning-choice-grid">${courseTracks.map((t,i)=>`<label class="learning-choice"><input type="checkbox" name="${esc(name)}" value="${esc(t.name)}" ${selected.includes(t.name)?'checked':''}><span><small>COURSE 0${i+1}</small><strong>${esc(t.name)}</strong><em>${esc(t.example)}</em></span></label>`).join('')}</div></fieldset>`;
}
function learningPathForm(required=false){
  return `<form id="learningPathForm" data-kind="learningPath" class="card learning-path-form"><span class="eyebrow">${required?'START YOUR LEARNING JOURNEY':'YOUR LEARNING PLAN'}</span><h2>${required?'What would you like to learn?':'Choose or update your courses'}</h2>${learningTrackCheckboxes(ownLearningTracks)}<p class="subtle">After approval, published classes in your selected courses join your plan automatically. Your teachers can share materials, assign practical work and give feedback. Changing your choices keeps your existing classes and completed work.</p><button class="button" type="submit">${required?'Save courses and open my dashboard':'Save my courses'}</button></form>`;
}
function allowedTeachingTracks(){
  if(!learningHubReady||admin())return courseTracks.map(t=>t.name);
  return validLearningTracks((cache.teaching_track_assignments||[]).filter(t=>t.teacher_id===session?.user.id).map(t=>t.track));
}
function roleDashboardIntro(){
  const role=admin()?'Administrator':founderOnly()?'Founder':teacher()?'Teacher':'Student';
  const href=admin()?'#applications':founderOnly()?'#founder-room':teacher()?'#teaching':'#courses';
  return `<section class="learning-role-banner"><div><span class="eyebrow">${esc(role.toUpperCase())} DASHBOARD</span><strong>${esc(role==='Student'?'Your courses. Your next build.':role==='Teacher'?'Your students. Their next breakthrough.':role==='Founder'?'Lead the club and support its teachers.':'Manage people, learning and club operations.')}</strong></div><a class="button button-outline button-sm" href="${href}">${role==='Administrator'?'Manage roles & approvals':role==='Founder'?'Founder workspace':role==='Teacher'?'Open teaching dashboard':'Open student dashboard'} →</a></section>`;
}
function classworkForStudent(courseId=null){
  const ids=new Set((cache.course_enrollments||[]).filter(e=>e.learner_id===session?.user.id).map(e=>e.course_id));
  return (cache.classroom_assignments||[]).filter(a=>ids.has(a.course_id)&&(!courseId||a.course_id===courseId)&&(!a.learner_id||a.learner_id===session?.user.id)).sort((a,b)=>new Date(a.due_at||'9999-12-31')-new Date(b.due_at||'9999-12-31')||new Date(b.created_at)-new Date(a.created_at));
}
function classworkAttempts(assignmentId,learnerId=session?.user.id){return (cache.classroom_assignment_submissions||[]).filter(s=>s.assignment_id===assignmentId&&s.learner_id===learnerId).sort((a,b)=>dmTime(b.created_at)-dmTime(a.created_at)||String(b.id).localeCompare(String(a.id)));}
function learningStudentDashboard(){
  const work=learningHubReady?classworkForStudent():[],latest=work.map(a=>classworkAttempts(a.id)[0]);
  const todo=work.filter((a,i)=>!latest[i]||latest[i].review_status==='revision_requested');
  const feedback=latest.filter(s=>s?.teacher_feedback);
  return `<section class="student-dashboard"><div class="learning-dashboard-heading"><div><span class="eyebrow">STUDENT DASHBOARD</span><h2>Your learning, in one place</h2><p class="subtle">${ownLearningTracks.length?ownLearningTracks.map(esc).join(' · '):'Choose your courses to connect with teachers and upcoming classes.'}</p></div><button class="button button-outline button-sm" data-action="learningPathForm">${ownLearningTracks.length?'Change my courses':'Choose my courses'}</button></div><div class="learning-dashboard-stats">${recordsStat('Courses selected',ownLearningTracks.length,'Choose any combination of the four courses')}${recordsStat('My classes',(cache.course_enrollments||[]).filter(e=>e.learner_id===session?.user.id).length,'Materials, practicals and final projects')}${recordsStat('Classwork to do',todo.length,'Assignments, practicals and projects')}${recordsStat('Teacher feedback',feedback.length,'Read feedback inside each class')}</div>${todo.length?`<div class="learning-next-list">${todo.slice(0,3).map(a=>`<button type="button" data-action="focusCourse" data-id="${esc(a.course_id)}" data-view="classwork"><span class="tag ${a.due_at&&new Date(a.due_at)<new Date()?'gold':'blue'}">${esc(a.kind)}</span><span><strong>${esc(a.title)}</strong><small>${esc((cache.courses||[]).find(c=>c.id===a.course_id)?.title||'Class')}${a.due_at?' · Due '+esc(dateTime(a.due_at)):''}</small></span><b>Open →</b></button>`).join('')}</div>`:''}</section>`;
}
function studentClassworkPanel(courseId){
  const assignments=classworkForStudent(courseId);
  return `<section id="course-detail-panel" class="course-classroom-panel" aria-label="Assigned classwork"><h3>Classwork & feedback</h3><p class="subtle">Work from your teacher appears here. Submit each task, then read its feedback. Deadlines help you plan; late work remains open.</p><div class="classwork-list">${assignments.map(a=>{
    const attempts=classworkAttempts(a.id),latest=attempts[0],status=latest?.review_status||'not_started';
    return `<article class="classwork-card"><div class="row"><span class="tag blue">${esc(a.kind)}</span><span class="tag ${status==='revision_requested'?'gold':'blue'}">${esc({not_started:'To do',submitted:'Awaiting feedback',revision_requested:'Improve & resubmit',accepted:'Accepted'}[status])}</span></div><h4>${esc(a.title)}</h4><p class="learning-preserve-lines">${esc(a.instructions)}</p>${a.due_at?`<p class="subtle">Due ${dateTime(a.due_at)}</p>`:''}${learningResourceLink(a.resource_url,'Open task resource ↗')}${attempts.map(s=>`<details class="classwork-attempt" ${s===latest?'open':''}><summary>My attempt · ${esc(dateTime(s.created_at))} · ${esc(s.review_status.replaceAll('_',' '))}</summary><p class="learning-preserve-lines">${esc(s.details)}</p>${cleanUrl(s.evidence_url)?`<a class="link" href="${esc(cleanUrl(s.evidence_url))}" target="_blank" rel="noopener noreferrer">Open my evidence ↗</a>`:''}${s.teacher_feedback?`<div class="classwork-feedback"><strong>Teacher feedback</strong><p>${esc(s.teacher_feedback)}</p></div>`:`<small class="subtle">${s.seen_at?'Seen by your teacher':'Your teacher has not marked this attempt as seen yet.'}</small>`}</details>`).join('')}${!latest||latest.review_status==='revision_requested'?`<button class="button button-sm" data-action="classworkSubmitForm" data-id="${esc(a.id)}">${latest?'Submit an improved attempt':'Submit this work'} →</button>`:''}</article>`;
  }).join('')||empty('No classwork assigned yet','Your teacher can add assignments, practicals and projects for this class.')}</div></section>`;
}
function managedClasswork(){const ids=new Set((cache.courses||[]).filter(c=>admin()||c.instructor_id===session?.user.id).map(c=>c.id));return (cache.classroom_assignments||[]).filter(a=>ids.has(a.course_id));}
function teachingStudentsPanel(){
  const managed=(cache.courses||[]).filter(c=>admin()||c.instructor_id===session?.user.id);
  const rows=[...(cache.learning_track_roster||[]),...(cache.course_roster||[]).filter(r=>managed.some(c=>c.id===r.course_id)).map(r=>({...r,track:courseTrackFor(managed.find(c=>c.id===r.course_id))}))],students=new Map();
  for(const row of rows){const current=students.get(row.learner_id)||{id:row.learner_id,name:row.full_name||'Student',tracks:[]};if(!current.tracks.includes(row.track))current.tracks.push(row.track);students.set(row.learner_id,current);}
  const matched=[...students.values()].filter(s=>(teachingStudentTrack==='all'||s.tracks.includes(teachingStudentTrack))&&s.name.toLowerCase().includes(teachingStudentSearch.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
  teachingStudentPage=Math.min(teachingStudentPage,Math.max(0,Math.ceil(matched.length/24)-1));const visible=matched.slice(teachingStudentPage*24,teachingStudentPage*24+24),tracks=allowedTeachingTracks();
  return `${cache.learning_track_roster_error?`<div class="notice">${esc(cache.learning_track_roster_error)} ${button('Try again','retryWorkspace','button-outline button-sm')}</div>`:''}<div class="learning-dashboard-heading"><div><span class="eyebrow">MY STUDENTS</span><h2>People learning with you</h2><p class="subtle">Approved learners in the courses you lead. Their private application answers and email addresses stay private.</p></div><strong>${students.size} student${students.size===1?'':'s'}</strong></div><div class="records-tabs" role="group" aria-label="Student course filter">${['all',...tracks].map(track=>`<button class="${teachingStudentTrack===track?'active':''}" data-action="teachingStudentTrack" data-track="${esc(track)}">${track==='all'?'All my courses':esc(track)}</button>`).join('')}</div><form id="teachingStudentSearchForm" class="learning-student-search"><label class="field">Find a student<input name="search" type="search" value="${esc(teachingStudentSearch)}" placeholder="Search by name"></label><button class="button button-outline button-sm" type="submit">Search</button></form><div class="learning-student-grid">${visible.map(s=>{
    const classes=(cache.courses||[]).filter(c=>(admin()||c.instructor_id===session.user.id)&&(cache.course_enrollments||[]).some(e=>e.course_id===c.id&&e.learner_id===s.id));
    return `<article class="card learning-student-card"><div>${memberAvatar(s.id)}<h3>${esc(s.name||'Student')}</h3></div><div class="pill-row">${s.tracks.map(track=>`<span class="tag blue">${esc(track)}</span>`).join('')}</div><small class="subtle">${classes.length} class${classes.length===1?'':'es'} with you</small>${classes.some(courseOpen)?`<button class="button button-outline button-sm" data-action="classworkForm" data-learner="${esc(s.id)}">Assign work →</button>`:'<p class="subtle">Publish a class in this course to start teaching this student.</p>'}</article>`;
  }).join('')||empty('No matching students yet',tracks.length?'Learners will appear after choosing your courses and receiving account approval.':'Ask an administrator to assign your teaching courses.')}</div>${matched.length>24?`<div class="records-toolbar"><small>${teachingStudentPage*24+1}–${Math.min((teachingStudentPage+1)*24,matched.length)} of ${matched.length}</small><div><button class="button button-outline button-sm" data-action="teachingStudentPage" data-page="${teachingStudentPage-1}" ${teachingStudentPage?'':'disabled'}>Previous</button><button class="button button-outline button-sm" data-action="teachingStudentPage" data-page="${teachingStudentPage+1}" ${(teachingStudentPage+1)*24>=matched.length?'disabled':''}>Next</button></div></div>`:''}`;
}
function teacherClassworkPanel(courseId=null){
  const work=managedClasswork().filter(a=>!courseId||a.course_id===courseId),ids=new Set(work.map(a=>a.id));
  const submissions=(cache.classroom_assignment_submissions||[]).filter(s=>ids.has(s.assignment_id)&&s.learner_id!==session?.user.id).sort((a,b)=>Number(a.review_status!=='submitted')-Number(b.review_status!=='submitted')||new Date(b.created_at)-new Date(a.created_at));
  if(courseId){classroomWorkPage=Math.min(classroomWorkPage,Math.max(0,Math.ceil(submissions.length/24)-1));classroomTaskPage=Math.min(classroomTaskPage,Math.max(0,Math.ceil(work.length/24)-1));}
  const shownSubmissions=courseId?submissions.slice(classroomWorkPage*24,(classroomWorkPage+1)*24):submissions,shownWork=courseId?work.slice(classroomTaskPage*24,(classroomTaskPage+1)*24):work;
  return `<div class="learning-dashboard-heading"><div><span class="eyebrow">TEACHING DASHBOARD</span><h2>Classwork & feedback</h2><p class="subtle">Assign a practical, project or exercise to the whole class or one enrolled student.</p></div><button class="button button-sm" data-action="classworkForm" ${courseId?`data-id="${esc(courseId)}"`:""}>+ Assign work</button></div><div class="learning-dashboard-stats">${recordsStat('Published tasks',work.length,'In your classes')}${recordsStat('Awaiting review',submissions.filter(s=>s.review_status==='submitted').length,'Read, mark as seen and give feedback')}${recordsStat('Accepted',submissions.filter(s=>s.review_status==='accepted').length,'Accepted attempts')}${recordsStat('Revisions',submissions.filter(s=>s.review_status==='revision_requested').length,'Learners can submit improved attempts')}</div><div class="grid grid-2">${shownSubmissions.map(s=>{
    const a=work.find(a=>a.id===s.assignment_id);return `<article class="card classwork-card"><div class="row"><span class="tag ${s.review_status==='submitted'?'gold':'blue'}">${esc(s.review_status.replaceAll('_',' '))}</span><small>${s.seen_at?'Seen':'New'}</small></div><h3>${esc(a.title)}</h3><strong>${esc(courseLearnerName(a.course_id,s.learner_id))}</strong><small class="subtle">${esc((cache.courses||[]).find(c=>c.id===a.course_id)?.title||'Class')} · ${dateTime(s.created_at)}</small><p class="learning-preserve-lines">${esc(s.details)}</p>${cleanUrl(s.evidence_url)?`<a class="link" href="${esc(cleanUrl(s.evidence_url))}" target="_blank" rel="noopener noreferrer">Open evidence ↗</a>`:''}${s.teacher_feedback?`<div class="classwork-feedback"><strong>Your feedback</strong><p>${esc(s.teacher_feedback)}</p></div>`:''}${s.review_status==='submitted'?`<div class="profile-buttons">${!s.seen_at?`<button class="button button-outline button-sm" data-action="classworkSeen" data-id="${esc(s.id)}">Mark as seen</button>`:''}<button class="button button-sm" data-action="classworkReviewForm" data-id="${esc(s.id)}">Give feedback →</button></div>`:''}</article>`;
  }).join('')||empty('No submissions yet','Assign work to a class. Student submissions will appear here.')}</div>${courseId?advancedPageButtons('classroomWorkPage',classroomWorkPage,submissions.length):''}<div class="section-heading"><h2>Published classwork</h2></div><div class="grid grid-2">${shownWork.map(a=>`<article class="card classwork-card"><span class="tag blue">${esc(a.kind)}</span><h3>${esc(a.title)}</h3><small class="subtle">${esc((cache.courses||[]).find(c=>c.id===a.course_id)?.title||'Class')} · ${a.learner_id?esc(courseLearnerName(a.course_id,a.learner_id)):'Whole class'}</small><p class="learning-preserve-lines">${esc(a.instructions)}</p><small>${a.due_at?'Due '+dateTime(a.due_at):'No deadline'}</small></article>`).join('')||empty('Create your first assignment','Add a clear build outcome, instructions, useful resource and deadline.')}</div>${courseId?advancedPageButtons('classroomTaskPage',classroomTaskPage,work.length):''}`;
}
function classworkForm(courseId='',learnerId=''){
  if(!teacher()||!learningHubReady)return;
  const courses=(cache.courses||[]).filter(c=>courseOpen(c)&&(admin()||c.instructor_id===session.user.id)&&(!learnerId||(cache.course_enrollments||[]).some(e=>e.course_id===c.id&&e.learner_id===learnerId)));
  if(!courses.length)return show('Publish an open class for this student before assigning work.');
  const chosen=courses.some(c=>c.id===courseId)?courseId:courses[0].id;
  modal(`<span class="eyebrow">TEACHING STUDIO</span><h2>Assign classwork</h2><p class="muted">${learnerId?'This task is for the selected student only.':'All enrolled students in the selected class will receive this task.'} Students can submit their work and receive your feedback.</p><form id="editor" data-kind="classwork" class="form-stack"><input type="hidden" name="learner_id" value="${esc(learnerId)}"><div class="field"><label for="classwork_course_id">Class</label><select id="classwork_course_id" name="course_id">${courses.map(c=>`<option value="${esc(c.id)}" ${chosen===c.id?'selected':''}>${esc(c.title)}</option>`).join('')}</select></div>${field('Title','title')}${select('Type of work','kind',['assignment','practical','project'])}${area('Instructions and expected result','instructions')}${field('Deadline (optional)','due_at','datetime-local','',false)}${field('Resource or document link (optional)','resource_url','url','',false)}<p class="hint">Slides and learning files remain available in the class Materials tab.</p><button class="button" type="submit">Publish classwork</button></form>`);
}
function accountRoleForm(id,preset=''){
  if(!admin()||!learningHubReady||id===session.user.id)return;
  const member=[...approvedAccountRows,...(cache.profiles||[])].find(p=>p.id===id&&p.membership_status==='approved');if(!member)return;
  const tracks=validLearningTracks((cache.teaching_track_assignments||[]).filter(t=>t.teacher_id===id).map(t=>t.track));
  modal(`<span class="eyebrow">ACCOUNT ACCESS</span><h2>Role for ${esc(member.full_name)}</h2><p class="muted">The selected role controls this person's sidebar, dashboard and database permissions. Reassign their classes before removing teaching access.</p><form id="editor" data-kind="accountRole" class="form-stack"><input type="hidden" name="user_id" value="${esc(id)}">${select('Account role','next_role',['member','teacher','founder','investor','admin'],preset||member.role)}${learningTrackCheckboxes(tracks,'Teaching courses','For a Teacher, select at least one. A Founder with no teaching courses keeps leadership access only. Other roles ignore these choices.','teaching_tracks')}${area('Note to member about this role','note')}<div class="notice">Member: student dashboard. Teacher: teaching studio and assigned courses. Founder: meetings and leadership, with optional teaching. Investor: investor portal. Administrator: full club administration, finance and role management.</div><button class="button" type="submit">Save role and teaching courses</button></form>`);
}
function courses() {
  if(learningSelectionRequired())return head('STUDENT DASHBOARD','Choose your courses','Select as many courses as you want. Your teachers and classes will follow these choices.')+learningPathForm(true);
  const list=cache.courses||[];
  const available=list.filter(courseOpen);
  const materials=learningReady?(cache.learning_materials||[]).filter(m=>!m.hidden_at):[];
  const enrolled=courseReady?(cache.course_enrollments||[]).filter(e=>e.learner_id===session?.user.id):[];
  const completed=enrolled.filter(e=>e.status==='completed');
  const myCourses=enrolled.map(e=>({enrollment:e,course:list.find(c=>c.id===e.course_id)})).filter(x=>x.course)
    .sort((a,b)=>Number(a.enrollment.status==='completed')-Number(b.enrollment.status==='completed')||(new Date(a.course.starts_at||'9999-12-31')-new Date(b.course.starts_at||'9999-12-31')));
  const chosen=myCourses.find(x=>x.course.id===activeCourseId)||myCourses[0];
  const selected=chosen?.course;
  const myTracks=new Set([...ownLearningTracks,...myCourses.map(x=>courseTrackFor(x.course))]);
  const trackMaterials=materials.filter(m=>m.learning_track&&myTracks.has(m.learning_track));
  const generalMaterials=materials.filter(m=>!m.course_id&&!m.learning_track);
  const tab=(key,label,count='')=>`<button type="button" class="course-view-button ${courseView===key?'selected':''}" data-action="courseView" data-view="${key}" aria-pressed="${courseView===key}" aria-controls="course-view-panel">${label}${count?` <span class="course-tab-count">${count}</span>`:''}</button>`;
  const myLearning=`<section id="course-view-panel" class="course-view-panel" aria-label="My learning">
    ${courseReady?`<div class="course-summary"><strong>${enrolled.length} workshop${enrolled.length===1?'':'s'} joined</strong><span>${completed.length} completed</span>${teacher()?'<a href="#teaching">Open teaching studio →</a>':''}</div>`:`<div class="notice">Course enrollment and project submissions need the course journey database setup. You can still explore published workshops.</div>`}
    <div class="section-heading"><div><span class="eyebrow">YOUR LEARNING PLAN</span><h2>My workshops</h2></div><p>Choose a classroom to see its brief, materials, submissions and feedback.</p></div>
    ${myCourses.length?`<div class="course-classroom-layout"><div class="course-class-list" role="group" aria-label="My enrolled workshops">${myCourses.map(({course:c,enrollment:e})=>`<button type="button" class="course-class-choice ${selected?.id===c.id?'selected':''}" data-action="courseSelect" data-id="${esc(c.id)}" aria-pressed="${selected?.id===c.id}"><small>${esc(courseTrackFor(c))}${courseLifecycleReady&&!courseOpen(c)?` · ${esc(courseStateLabel(c))}`:''}</small><strong>${esc(c.title)}</strong><span>${esc(courseProgress(e))} · ${courseDeadline(c)?`Due ${date(c.submission_due_at)}`:'Deadline to be announced'}</span></button>`).join('')}</div>${selected?`<article class="journey-classroom-entry"><span class="eyebrow">YOUR COURSE WORKSPACE</span><h2>${esc(selected.title)}</h2><p>Lessons, files, assignments, project reviews, sessions and certificates are together in your classroom.</p><a class="button" href="#classroom/${esc(selected.id)}/overview">Open classroom →</a></article>`:""}</div>`:`<div class="course-empty-state"><h3>No workshops joined yet</h3><p>Explore the four tracks, choose a practical build, and it will appear here with your materials and teacher feedback.</p><button class="button" data-action="courseView" data-view="explore">Explore workshops →</button></div>`}
    ${courseTracks.map(({name})=>{const rows=trackMaterials.filter(m=>m.learning_track===name);return rows.length?trackMaterialSection(name,rows):'';}).join('')}
    ${generalMaterials.length?`<section class="course-general-library"><div class="section-heading"><div><span class="eyebrow">FOR EVERY MEMBER</span><h2>Club learning library</h2></div><p>Helpful websites, notes and guides for any workshop.</p></div><div class="grid grid-2">${generalMaterials.map(m=>`<div class="card">${materialRow(m)}</div>`).join('')}</div></section>`:''}
  </section>`;
  const visible=courseTrack==='all'?available:available.filter(c=>courseTrackFor(c)===courseTrack);
  const explore=`<section id="course-view-panel" class="course-view-panel" aria-label="Explore workshops"><div class="course-steps"><div><b>1</b><strong>Choose a workshop</strong><small>Pick one or more tracks.</small></div><div><b>2</b><strong>Learn by doing</strong><small>Follow your teacher’s brief and materials.</small></div><div><b>3</b><strong>Share your build</strong><small>Send test notes and evidence.</small></div><div><b>4</b><strong>Improve with feedback</strong><small>Revise or record completion.</small></div></div>
    <div class="section-heading"><div><span class="eyebrow">FOUR PRACTICAL TRACKS</span><h2>Find a project to build</h2></div><p>You can join several workshops across different tracks.</p></div>
    <div class="course-tracks" data-bento="tracks"><button class="course-track course-track-all ${courseTrack==='all'?'selected':''}" data-action="courseTrack" data-track="all" aria-pressed="${courseTrack==='all'}"><strong>All tracks</strong><small>See workshops open to new students.</small><em>${available.length} workshop${available.length===1?'':'s'} ↗</em></button>${courseTracks.map((t,i)=>{const count=available.filter(c=>courseTrackFor(c)===t.name).length;return `<button class="course-track ${courseTrack===t.name?'selected':''}" data-action="courseTrack" data-track="${esc(t.name)}" aria-pressed="${courseTrack===t.name}"><span>0${i+1} / PRACTICAL TRACK</span><strong>${esc(t.name)}</strong><small>${esc(t.example)}</small><em>${count} workshop${count===1?'':'s'} ↗</em></button>`}).join('')}</div>
    <div class="section-heading"><div><span class="eyebrow">PUBLISHED WORKSHOPS</span><h2>${courseTrack==='all'?'All workshops':esc(courseTrack)}</h2></div></div>
    <div class="grid grid-3" data-bento="courses">${visible.length?visible.map(c=>{const joined=enrolled.some(e=>e.course_id===c.id);return `<article class="card course-card" id="course-${esc(c.id)}"><span class="tag blue">${esc(c.level||'Practical')}</span><h3 tabindex="-1">${esc(c.title)}</h3><p>${esc(courseBrief(c).goal||'A practical project brief is coming soon.')}</p><div class="pill-row"><span class="subtle">${esc(courseTrackFor(c))}</span><span class="subtle">${c.instructor_id?`Teacher: ${esc(memberName(c.instructor_id))}`:'Teacher to be assigned'}</span></div>${courseTimeline(c,false)}<div class="course-catalog-action">${joined?`<button class="button button-outline button-sm" data-action="focusCourse" data-id="${esc(c.id)}">Open my classroom →</button>`:courseReady?`<button class="button button-sm" data-action="enrollCourse" data-id="${esc(c.id)}">Join workshop →</button>`:`<small class="subtle">Enrollment opens after course setup.</small>`}</div></article>`}).join(''):proposedWorkshops.filter(w=>courseTrack==='all'||w.track===courseTrack).map(w=>`<article class="card course-card course-proposal"><span class="tag gold">Proposed workshop</span><h3>${esc(w.title)}</h3><small>${esc(w.track)}</small><p>${esc(w.detail)}</p><div class="card-footer"><span>Planning draft · Date and teacher to be confirmed</span></div></article>`).join('')||empty('No open workshops in this track','Approved teachers can publish the next practical workshop.')}</div>
  </section>`;
  return `${head('LEARNING & PROJECTS','My learning','Open a workshop, find your training tools, and keep track of your work and feedback.',teacher()?'<a class="button button-outline" href="#teaching">Teaching studio →</a>':'')}
    <div class="course-view-switch" role="group" aria-label="Course views">${tab('mine','My learning',myCourses.length)}${tab('explore','Browse workshops',available.length)}${tab('tools','Software &amp; tools')}</div>
    ${learningChoicesReady&&courseView!=='tools'?learningStudentDashboard():''}${courseView==='tools'?trainingToolLibrary():courseView==='explore'?explore:myLearning}`;
}
function canManageLearningMaterial(m){
  return !!m&&learningReady&&teacher()&&(admin()||m.uploaded_by===session?.user.id
    &&(!m.hidden_at||m.teacher_can_restore===true)
    &&(m.learning_track?shareableLearningTracks().includes(m.learning_track)
      :!m.course_id||(cache.courses||[]).some(c=>c.id===m.course_id&&courseManager(c))));
}
function learningMaterialControl(m){
  if(!canManageLearningMaterial(m))return '';
  return `<button type="button" class="text-button ${m.hidden_at?'':'course-remove-button'}" data-action="learningRemovalForm" data-id="${esc(m.id)}">${m.hidden_at?'Restore':'Delete from SPACE'}</button>`;
}
const trainingToolGroups=[
  {id:'electronics',title:'Electronics & robotics',goal:'Simulate a circuit, write a sketch, and test your design.'},
  {id:'software',title:'Software & data',goal:'Track your code, analyze test results, and build apps that store data.'},
  {id:'ai',title:'AI & learning support',goal:'Use AI to ask better questions and check your understanding.'},
  {id:'automation',title:'Controls & PLC automation',goal:'Draw control circuits, program a PLC, and test a simulated production line.'}
];
const suggestedLearningWebsites=[
  {group:'electronics',title:'Learn Arduino: RGB LED lesson',name:'Learn Arduino',url:'https://learn-arduino-red.vercel.app/#rgb',hosts:['learn-arduino-red.vercel.app'],logo:'learn-arduino.png',use:'Follow a short RGB LED exercise.'},
  {group:'electronics',title:'Cirkit Designer',url:'https://app.cirkitdesigner.com/',hosts:['app.cirkitdesigner.com','cirkitdesigner.com','www.cirkitdesigner.com','docs.cirkitdesigner.com'],logo:'cirkit-designer.png',use:'Plan and document wiring for your project.'},
  {group:'electronics',title:'BenchTwin',url:'https://benchtwin.com/',hosts:['benchtwin.com'],logo:'benchtwin.png',use:'Try microcontroller and sensor projects in a virtual lab.'},
  {group:'electronics',title:'Arduino IDE',url:'https://www.arduino.cc/en/software/',hosts:['www.arduino.cc','arduino.cc'],paths:['/en/software','/software'],logo:'arduino.webp',mark:'IDE',use:'Write Arduino sketches, upload them, and read the Serial Monitor.'},
  {group:'electronics',title:'Proteus',url:'https://www.labcenter.com/simulation/',hosts:['www.labcenter.com','labcenter.com'],logo:'proteus.webp',mark:'P',use:'Simulate electronic circuits and microcontroller firmware.'},
  {group:'electronics',title:'Tinkercad Circuits',url:'https://www.tinkercad.com/circuits',hosts:['www.tinkercad.com','tinkercad.com'],logo:'tinkercad.webp',mark:'TC',use:'Prototype beginner circuits and try Arduino code in your browser.'},
  {group:'software',title:'GitHub',url:'https://github.com/skills',hosts:['github.com','skills.github.com','learn.github.com'],logo:'github.webp',mark:'GH',use:'Track changes, collaborate on code, and document your project.'},
  {group:'software',title:'Microsoft Excel',url:'https://www.microsoft.com/en/microsoft-365/excel/',hosts:['www.microsoft.com','microsoft.com'],paths:['/en/microsoft-365/excel','/en-us/microsoft-365/excel'],logo:'excel.svg',mark:'X',use:'Record test results, calculate values, and make charts.'},
  {group:'software',title:'Firebase',url:'https://firebase.google.com/docs',hosts:['firebase.google.com','console.firebase.google.com'],logo:'firebase.webp',mark:'FB',use:'Build apps with user sign-in and cloud data.'},
  {group:'software',title:'Supabase',url:'https://supabase.com/docs',hosts:['supabase.com','www.supabase.com'],logo:'supabase.webp',mark:'SB',use:'Practice SQL, build APIs, and work with a Postgres database.'},
  {group:'ai',title:'ChatGPT & apps',url:'https://chatgpt.com/apps/',hosts:['chatgpt.com','www.chatgpt.com'],logo:'chatgpt.webp',mark:'AI',use:'Ask for explanations, debug code, and try apps or plugins available to your account. Verify answers against your tests.'},
  {group:'automation',title:'Siemens TIA Portal',url:'https://www.siemens.com/en-us/products/tia-portal/',hosts:['www.siemens.com','siemens.com'],paths:['/en-us/products/tia-portal'],logo:'tia-portal.svg',mark:'TIA',use:'Learn Siemens PLC programming and device configuration.'},
  {group:'automation',title:'OpenPLC',url:'https://autonomylogic.com/',hosts:['autonomylogic.com','www.autonomylogic.com','openplcproject.gitlab.io'],logo:'openplc.webp',mark:'PLC',use:'Practice ladder logic with the OpenPLC Editor and Runtime.'},
  {group:'automation',title:'CADe_SIMU',url:'https://masam.cuautitlan.unam.mx/dycme/ce/cade-simu/',hosts:['masam.cuautitlan.unam.mx'],paths:['/dycme/ce/cade-simu'],mark:'CADe',use:'Follow a university guide to get started with electrical control circuit simulation.'},
  {group:'automation',title:'Arduino PLC IDE',url:'https://www.arduino.cc/pro/software-plc-ide/',hosts:['www.arduino.cc','arduino.cc'],paths:['/pro/software-plc-ide'],logo:'arduino.webp',mark:'PLC',use:'Practice PLC programming on supported Arduino industrial boards.'},
  {group:'automation',title:'Factory I/O',url:'https://docs.factoryio.com/',hosts:['docs.factoryio.com','factoryio.com','www.factoryio.com'],logo:'factory-io.webp',mark:'FIO',use:'Test PLC logic against sensors and actuators in a 3D factory.'}
];
const learningMaterialSourceKinds={upload:'learningMaterial',drive:'driveLearningMaterial',website:'webLearningMaterial'};
function learningWebsite(value){
  const raw=String(value||'').trim();
  if(raw.length>2000||!/^https:\/\/[^/]/i.test(raw)||/[\s\\\u0000-\u001f\u007f]/u.test(raw))return null;
  try{
    const url=new URL(raw);
    if(url.protocol!=='https:'||url.username||url.password||url.href.length>2000
      ||!(/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.?$/i.test(url.hostname)||/^\[[0-9a-f:.]+\]$/i.test(url.hostname)))return null;
    const tool=url.port?null:suggestedLearningWebsites.find(item=>item.hosts.includes(url.hostname)
      &&(!item.paths||item.paths.some(path=>url.pathname===path||path!=='/'&&url.pathname.startsWith(path+'/'))));
    return {href:url.href,host:url.host,tool};
  }catch{return null;}
}
function learningToolCardContent(tool,href,showUse=false){
  const url=new URL(href);
  const shortUrl=url.host+(url.pathname==='/'&&!url.hash?'':url.pathname)+url.hash;
  const mark=tool.logo?`<img class="learning-tool-logo" src="assets/learning-tools/${esc(tool.logo)}" width="72" height="72" loading="lazy" decoding="async" alt="">`:`<span class="learning-tool-mark" aria-hidden="true">${esc(tool.mark)}</span>`;
  return `<span class="learning-tool-frame">${mark}</span><span class="learning-tool-name">${esc(tool.name||tool.title)}</span><span class="learning-tool-url">${esc(shortUrl)} <span aria-hidden="true">↗</span></span>${showUse?`<span class="learning-tool-use">${esc(tool.use)}</span>`:''}`;
}
function learningToolCardLink(website,title,showUse=false){
  const {tool,href}=website;
  const name=tool.name||tool.title;
  const topic=title&&title!==name?title+' — '+name:name;
  return `<a class="learning-tool-card" href="${esc(href)}" target="_blank" rel="noopener noreferrer"${showUse?'':` aria-label="${esc('Open '+topic+' in a new tab')}"`}>${learningToolCardContent(tool,href,showUse)}${showUse?'<span class="sr-only"> (opens in a new tab)</span>':''}</a>`;
}
function trainingToolLibrary(){
  return `<section id="course-view-panel" class="course-view-panel training-tool-library" aria-label="Software and tools">
    <div class="section-heading"><div><span class="eyebrow">LEARNING TOOLKIT</span><h2>Software &amp; tools</h2></div><p>Start with the tool your teacher names for the workshop. You don’t need to install everything here.</p></div>
    ${trainingToolGroups.map(group=>`<section class="training-tool-group"><h3>${esc(group.title)}</h3><p>${esc(group.goal)}</p><div class="learning-tool-suggestions">${suggestedLearningWebsites.filter(item=>item.group===group.id).map(tool=>learningToolCardLink({tool,href:tool.url},tool.title,true)).join('')}</div></section>`).join('')}
  </section>`;
}
function trainingToolSuggestions(){
  return `<details class="training-tool-picker"><summary>Suggested software &amp; tools</summary><p class="hint">Pick a tool to fill in the title and website. Then choose who can see it.</p>
    ${trainingToolGroups.map(group=>`<details class="training-tool-group"><summary>${esc(group.title)}</summary><div class="learning-tool-suggestions">${suggestedLearningWebsites.map((item,i)=>item.group===group.id?`<button type="button" class="learning-tool-card" data-action="learningWebsiteSuggestion" data-index="${i}" aria-label="${esc('Use link for '+item.title)}">${learningToolCardContent(item,item.url)}</button>`:'').join('')}</div></details>`).join('')}</details>`;
}
function learningResourceLink(value,label){
  const href=cleanUrl(value);
  if(!href)return '';
  const website=learningWebsite(href);
  return website?.tool?learningToolCardLink(website):`<a class="link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
}
function materialRow(m,allowManage=false){
  const drive=googleDriveMaterial(m.drive_url);
  const website=learningWebsite(m.external_url);
  if(website?.tool&&!m.hidden_at){
    const toolName=website.tool.name||website.tool.title;
    return `<div class="learning-row learning-row-tool">${learningToolCardLink(website,m.title)}<div><span class="tag blue">Website</span>${m.title===toolName?'':`<strong>${esc(m.title)}</strong>`}<small>${date(m.created_at)}</small>${m.description?`<p>${esc(m.description)}</p>`:''}</div>${allowManage===true?learningMaterialControl(m):''}</div>`;
  }
  const label=m.external_url?(website?esc(website.host):'Link unavailable')
    :drive?(drive.preview?'Google Drive':'Google Drive folder'):m.drive_url?'Link unavailable':esc(m.file_name)+' · '+fileSize(m.file_size);
  const action=m.hidden_at?'<span class="tag gold">Hidden</span>':m.external_url
    ?(website?`<div class="drive-material-actions learning-drive-links"><a class="link" href="${esc(website.href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc('Open '+m.title+' in a new tab')}">Open website ↗</a></div>`:'')
    :m.drive_url
    ?(drive?`<div class="drive-material-actions learning-drive-links"><a class="link" href="${esc(drive.open)}" target="_blank" rel="noopener noreferrer">Open in Google Drive</a>${drive.preview?`<button type="button" class="text-button" data-action="viewDriveMaterial" data-id="${esc(m.id)}">Preview in SPACE</button>`:''}</div>`:'')
    :`<button class="text-button" data-action="downloadLearning" data-id="${esc(m.id)}">Download ↓</button>`;
  return `<div class="learning-row"><span class="tag blue">${m.external_url?'Website':esc(m.kind)}</span><div><strong>${esc(m.title)}</strong><small>${label} · ${date(m.created_at)}</small>${m.description?`<p>${esc(m.description)}</p>`:''}</div>${action}${allowManage===true?learningMaterialControl(m):''}</div>`;
}
function learningRemovalForm(id){
  const material=(cache.learning_materials||[]).find(m=>m.id===id);
  if(!canManageLearningMaterial(material))return;
  const remove=!material.hidden_at;
  const detail=remove
    ? (material.external_url?'The link will disappear from SPACE. You can restore it later from Teaching studio.'
      :material.drive_url?'The link will disappear from SPACE. Your original file or folder and its sharing settings stay in Google Drive.':'Students will no longer see this material or be able to get a new download link. You can restore it later from Teaching studio.')
    : 'The material will be available again to the same learners it was originally shared with.';
  modal(`<span class="eyebrow">LEARNING MATERIALS</span><h2>${remove?'Delete from SPACE?':'Restore material?'}</h2><p><strong>${esc(material.title)}</strong></p><p class="muted">${detail}</p><form id="editor" data-kind="learningRemoval" class="form-stack"><input type="hidden" name="material_id" value="${esc(id)}"><input type="hidden" name="removed" value="${remove}"><div class="profile-buttons"><button type="button" class="button button-outline" data-action="close">Cancel</button><button class="button ${remove?'button-danger':''}" type="submit">${remove?'Delete from SPACE':'Restore material'}</button></div></form>`);
}
function learningMaterialButtons(courseId='',uploadLabel='+ Upload file'){
  const course=courseId?` data-course="${esc(courseId)}"`:'';
  return `<div class="drive-material-actions"><button class="button button-sm" data-action="learningForm"${course}>${esc(uploadLabel)}</button><button class="button button-outline button-sm" data-action="driveLearningForm"${course}>+ Google Drive link</button><button class="button button-outline button-sm" data-action="webLearningForm"${course}>+ Website link</button></div>`;
}
function shareableLearningTracks(){
  return admin()?courseTracks.map(t=>t.name):validLearningTracks((cache.teaching_track_assignments||[])
    .filter(t=>t.teacher_id===session?.user.id).map(t=>t.track));
}
function resolveLearningMaterialTarget(value,drive){
  const [scope,destination]=String(value||'').split(':');
  if(scope==='track'&&shareableLearningTracks().includes(destination))return {course_id:null,learning_track:destination};
  if(scope==='workshop'&&(cache.courses||[]).some(c=>c.id===destination&&courseManager(c)))return {course_id:destination};
  if(scope==='library'&&!drive)return {course_id:null};
  throw Error('Choose a learning track or one of your workshops.');
}
function trackMaterialSection(track,materials,manage=false){
  return `<section class="card journey-course-files learning-track-materials"><div class="section-heading"><div><span class="eyebrow">TRACK MATERIALS</span><h2>${esc(track)}</h2></div><p>Shared across this learning track.</p></div>${materials.map(m=>materialRow(m,manage)).join('')}</section>`;
}
function learningMaterialEditor(courseId='',source='upload'){
  if(!teacher()||!learningReady)return show('Teacher access and the learning materials migration are required.');
  const courses=(cache.courses||[]).filter(courseManager);
  const selected=courses.some(c=>c.id===courseId)?courseId:'';
  const tracks=shareableLearningTracks();
  const drive=source==='drive';
  const website=source==='website',upload=source==='upload';
  const options=`<option value="" ${!selected?'selected':''}>${drive?'Choose a track or workshop':'Choose who can see this material'}</option>`
    +(tracks.length?`<optgroup label="Learning tracks">${tracks.map(track=>`<option value="track:${esc(track)}">${esc(track)}</option>`).join('')}</optgroup>`:'')
    +(courses.length?`<optgroup label="Individual workshops">${courses.map(c=>`<option value="workshop:${esc(c.id)}" ${c.id===selected?'selected':''}>${esc(c.title)}</option>`).join('')}</optgroup>`:'')
    +`<option value="library" ${drive?'hidden disabled':''}>General learning library (all members)</option>`;
  const toggle=(id,label)=>`<button type="button" class="button button-outline button-sm" data-action="learningMaterialSource" data-source="${id}" aria-pressed="${source===id}">${label}</button>`;
  return modal(`<span class="eyebrow">TEACHING STUDIO</span><h2>Add learning material</h2>
    <form id="editor" data-kind="${learningMaterialSourceKinds[source]}" data-learning-material class="form-stack">
      <div class="drive-material-actions drive-source-switch" role="group" aria-label="Material source">${toggle('upload','Upload a file')}${toggle('drive','Google Drive link')}${toggle('website','Website link')}</div>
      <div class="field" data-learning-source-panel="upload"${upload?'':' hidden'}>
        <label for="learning_file">Choose a file</label><input id="learning_file" name="learning_file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx" ${upload?'required':'disabled'}>
        <p class="hint">PDF, PPT, PPTX, DOC or DOCX, up to 20 MB.</p>
      </div>
      <div class="field" data-learning-source-panel="drive"${drive?'':' hidden'}>
        <label for="drive_url">Google Drive share link</label><input id="drive_url" name="drive_url" type="url" maxlength="1000" placeholder="https://drive.google.com/…" aria-describedby="driveLinkHint" ${drive?'required':'disabled'}>
        <p class="hint" id="driveLinkHint">In Google Drive, choose Share → Copy link on a file or folder. Students can open the link directly. Access follows the sharing settings in Drive.</p>
        ${courses.length||tracks.length?'':'<p class="hint">Ask an admin to assign a learning track or workshop before sharing a Drive link.</p>'}
      </div>
      <div class="field" data-learning-source-panel="website"${website?'':' hidden'}>
        <label for="external_url">Website URL</label><input id="external_url" name="external_url" type="url" maxlength="2000" placeholder="https://example.com/lesson" aria-describedby="websiteLinkHint" ${website?'required':'disabled'}>
        <p class="hint" id="websiteLinkHint">Paste an HTTPS link. Students will open the website in a new tab.</p>
        ${trainingToolSuggestions()}
      </div>
      ${field('Title','title')}
      <div class="field"><label for="kind">Type</label><select id="kind" name="kind"><option value="slides">Slides</option><option value="notes">Notes</option><option value="worksheet">Worksheet</option><option value="guide" ${website?'selected':''}>Guide</option><option value="video" ${upload?'disabled hidden':''}>Video</option></select></div>
      <div class="field"><label for="material_destination">Share with</label><select id="material_destination" name="material_destination" aria-describedby="learningAudienceHint" required>${options}</select><p class="hint" id="learningAudienceHint">Choose a learning track to reach its students across workshops, or choose one workshop for that class only.</p></div>
      <div class="field"><label for="description">Description (optional)</label><textarea id="description" name="description" maxlength="1500"></textarea></div>
      <button class="button" type="submit">${website?'Publish website link':drive?'Share material':'Publish material'}</button>
    </form>`);
}
function selectLearningMaterialSource(editor,source){
  if(!editor||!Object.hasOwn(learningMaterialSourceKinds,source))return;
  const submitButton=editor.querySelector('[type=submit]');
  if(submitButton.disabled)return;
  const drive=source==='drive',upload=source==='upload';
  editor.dataset.kind=learningMaterialSourceKinds[source];
  for(const choice of editor.querySelectorAll('[data-source]'))choice.setAttribute('aria-pressed',String(choice.dataset.source===source));
  for(const panel of editor.querySelectorAll('[data-learning-source-panel]')){
    const active=panel.dataset.learningSourcePanel===source,input=panel.querySelector('input');
    panel.hidden=!active;input.disabled=!active;input.required=active;
  }
  const destination=editor.elements.material_destination,kind=editor.elements.kind,video=kind.querySelector('[value=video]');
  const library=destination.querySelector('[value=library]');
  if(drive&&destination.value==='library')destination.value='';
  library.hidden=drive;library.disabled=drive;
  destination.options[0].text=drive?'Choose a track or workshop':'Choose who can see this material';
  if(upload&&kind.value==='video')kind.value='slides';
  video.hidden=upload;video.disabled=upload;
  submitButton.textContent=source==='website'?'Publish website link':drive?'Share material':'Publish material';
}
function fillLearningWebsiteSuggestion(editor,index){
  if(!/^[0-9]+$/.test(index))return;
  const suggestion=suggestedLearningWebsites[Number(index)];
  if(!editor||editor.dataset.kind!=='webLearningMaterial'||!suggestion||editor.querySelector('[type=submit]').disabled)return;
  const {external_url,title}=editor.elements;
  const previous=suggestedLearningWebsites.find(item=>item.url===external_url.value);
  if(!title.value.trim()||title.value===previous?.title)title.value=suggestion.title;
  external_url.value=suggestion.url;
  external_url.focus();
}
let teachingTab = 'overview';
function teachingWorkshopCard(c,enrollments,pending){
  const active=courseOpen(c);
  const students=enrollments.filter(e=>e.course_id===c.id).sort((a,b)=>Number(a.status==='completed')-Number(b.status==='completed')||new Date(b.created_at)-new Date(a.created_at));
  const waiting=pending.filter(s=>s.course_id===c.id).length;
  const savedWork=students.length||(cache.course_submissions||[]).some(s=>s.course_id===c.id)||(cache.course_completions||[]).some(x=>x.course_id===c.id)||(cache.learning_materials||[]).some(m=>m.course_id===c.id)||(cache.classroom_assignments||[]).some(a=>a.course_id===c.id);
  return `<article class="teaching-workshop-card ${active?'':'is-past'}" id="teaching-workshop-${esc(c.id)}">
    <div class="row"><span class="tag blue">${esc(courseTrackFor(c))}</span>${courseLifecycleReady?`<span class="tag ${active?'blue':'gold'}">${esc(courseStateLabel(c))}</span>`:''}<small>${esc(c.level||'Practical')}</small></div>
    <h3>${esc(c.title)}</h3>${admin()?`<p class="subtle">Lead: ${esc(c.instructor_id?memberName(c.instructor_id):'Not assigned')}</p>`:''}
    <p>${esc(c.description||'Add a practical build goal so learners know what they will make.')}</p>${courseTimeline(c,active)}
    <div class="course-summary"><strong>${students.length} student${students.length===1?'':'s'}</strong><span>${waiting} awaiting feedback</span><span>${students.filter(e=>e.status==='completed').length} completed</span></div>
    <div class="teacher-roster-list">${students.length?students.slice(0,3).map(e=>`<div class="teacher-roster-row">${memberAvatar(e.learner_id)}<div><strong>${esc(courseLearnerName(c.id,e.learner_id))}</strong><small>${esc(courseProgress(e))}</small></div></div>`).join(''):empty('No students yet',active?'Members can enroll themselves, or you can add an approved member by email.':'This workshop had no enrolled students.')}</div>
    ${!active?'<p class="subtle">Closed to new students. Enrolled students can still submit work and receive feedback.</p>':''}
    <div class="teacher-workshop-actions"><a class="button" href="#classroom/${esc(c.id)}/overview">Open classroom →</a>
      ${coursePlanningReady&&active?`<button class="button button-sm" data-action="assignLearnerForm" data-id="${esc(c.id)}">+ Add student</button>`:''}
      ${coursePlanningReady?`<button class="button button-outline button-sm" data-action="courseRoster" data-id="${esc(c.id)}">View all ${students.length} students</button>`:''}
      ${coursePlanningReady&&active?`<button class="button button-outline button-sm" data-action="editCourseScheduleForm" data-id="${esc(c.id)}">Set dates</button>`:''}
      ${active?`<button class="button button-outline button-sm" data-action="editCourseContentForm" data-id="${esc(c.id)}">Edit workshop plan</button>`:''}
      ${learningHubReady&&active?`<button class="button button-sm" data-action="classworkForm" data-id="${esc(c.id)}">+ Assign work</button>`:''}
      ${learningReady?`<button class="button button-outline button-sm" data-action="learningForm" data-course="${esc(c.id)}">+ Add slides or notes</button>`:''}
      ${waiting?`<button class="button button-outline button-sm" data-action="teachingTab" data-tab="reviews">Review ${waiting} project${waiting===1?'':'s'}</button>`:''}
      ${active?`<button class="text-button" data-action="focusCourse" data-id="${esc(c.id)}">View course listing →</button>`:''}
      ${courseLifecycleReady&&active?`<button class="text-button" data-action="endCourseForm" data-id="${esc(c.id)}">End enrollment</button>`:''}
      ${courseLifecycleReady&&c.status!=='archived'?`<button class="text-button course-remove-button" data-action="deleteCourseForm" data-id="${esc(c.id)}">${savedWork?'Archive workshop':'Delete if unused'}</button>`:''}
    </div>
  </article>`;
}
function teaching(){
  if(!teacher())return '';
  const ownId=session.user.id;
  const workshops=(cache.courses||[]).filter(c=>admin()||c.instructor_id===ownId);
  const currentWorkshops=workshops.filter(courseOpen),pastWorkshops=workshops.filter(c=>!courseOpen(c));
  const courseIds=new Set(workshops.map(c=>c.id));
  const enrollments=courseReady?(cache.course_enrollments||[]).filter(e=>courseIds.has(e.course_id)):[];
  const submissions=courseReady?(cache.course_submissions||[]).filter(s=>courseIds.has(s.course_id)):[];
  const pending=submissions.filter(s=>s.review_status==='submitted'&&s.learner_id!==ownId).sort((a,b)=>Number(!!a.seen_at)-Number(!!b.seen_at)||new Date(a.created_at)-new Date(b.created_at));
  const unseen=courseSeenReady?pending.filter(s=>!s.seen_at).length:0;
  const reviewed=submissions.filter(s=>s.review_status!=='submitted').sort((a,b)=>new Date(b.reviewed_at||b.created_at)-new Date(a.reviewed_at||a.created_at));
  const completions=courseReady?(cache.course_completions||[]).filter(x=>courseIds.has(x.course_id)):[];
  const tracks=new Set(shareableLearningTracks());
  const materials=learningReady?(cache.learning_materials||[]).filter(m=>admin()||m.uploaded_by===ownId||courseIds.has(m.course_id)||tracks.has(m.learning_track)):[];
  const activeMaterials=materials.filter(m=>!m.hidden_at);
  const removedMaterials=materials.filter(m=>m.hidden_at&&canManageLearningMaterial(m));
  const uniqueLearners=new Set(enrollments.map(e=>e.learner_id)).size;
  const now=Date.now();
  const agenda=currentWorkshops.flatMap(c=>{
    const starts=c.starts_at?new Date(c.starts_at).getTime():NaN;
    const due=coursePlanningReady?courseDeadline(c)?.getTime():null;
    return [Number.isFinite(starts)&&starts>=now?{course:c,label:'Workshop starts',at:starts}:null,
      Number.isFinite(due)&&due>=now?{course:c,label:'Project deadline',at:due}:null].filter(Boolean);
  }).sort((a,b)=>a.at-b.at).slice(0,5);
  const profile=admin()?'':teacherProfileReady?`<section class="card teacher-onboarding"><div class="row"><div><span class="eyebrow">YOUR TEACHING PROFILE</span><h2>${teacherProfile?'Update your teaching details':'Complete your teaching details'}</h2><p class="subtle">Describe the practical work you can lead. These details are visible only to you and administrators.</p></div><span class="tag ${teacherProfile?'blue':'gold'}">${teacherProfile?'Saved':'To complete'}</span></div><form id="teacherProfileForm" data-kind="teacherProfile" class="form-stack">${select('Primary learning track','track',courseTracks.map(t=>t.name),teacherProfile?.track||courseTracks[0].name)}<div class="field"><label for="teacher_experience">Relevant experience or skills</label><textarea id="teacher_experience" name="experience" minlength="20" maxlength="2000" required placeholder="Describe the tools, projects and topics you can teach.">${esc(teacherProfile?.experience||'')}</textarea></div><div class="field"><label for="teacher_practical_focus">Practical teaching plan</label><textarea id="teacher_practical_focus" name="practical_focus" minlength="20" maxlength="2000" required placeholder="What will members build or test with you?">${esc(teacherProfile?.practical_focus||'')}</textarea></div><div class="field"><label for="teacher_availability">Availability</label><textarea id="teacher_availability" name="availability" minlength="5" maxlength="500" required placeholder="For example, Saturdays or two sessions each month.">${esc(teacherProfile?.availability||'')}</textarea></div><button class="button" type="submit">${teacherProfile?'Save changes':'Save teaching profile'}</button></form></section>`:'<div class="notice">Run the teacher promotions migration to enable your teaching profile.</div>';
  const tabs=[['overview','Overview'],...(learningHubReady?[['students','My students'],['classwork','Classwork & feedback']]:[]),['workshops',`Open workshops (${currentWorkshops.length})`],...(courseLifecycleReady?[['past',`Past workshops (${pastWorkshops.length})`]]:[]),['reviews',`To review (${pending.length})`],['materials',`Materials (${activeMaterials.length})`],...(!admin()?[['profile','Teaching profile']]:[])];
  if(!tabs.some(([key])=>key===teachingTab))teachingTab='overview';
  const panel=(key,content)=>`<section id="teaching-panel-${key}" role="tabpanel" aria-labelledby="teaching-tab-${key}" ${teachingTab===key?'':'hidden'}>${content}</section>`;
  const overview=courseReady?`<div class="teaching-overview" data-bento="teaching"><section class="teaching-agenda"><span class="eyebrow">WHAT TO DO NEXT</span><h2>Your teaching checklist</h2>
    <div class="teaching-agenda-row"><div><strong>${pending.length?`${pending.length} project${pending.length===1?'':'s'} need feedback`:'Project reviews are clear'}</strong><small class="subtle">Read each build, give practical feedback, then accept it or request a revision.</small></div><button class="text-button" data-action="teachingTab" data-tab="reviews">Review student submissions →</button></div>
    <div class="teaching-agenda-row"><div><strong>${currentWorkshops.length?`${currentWorkshops.length} open workshop${currentWorkshops.length===1?'':'s'}`:'Publish your next workshop'}</strong><small class="subtle">Set the project goal, dates and students for each workshop. End enrollment when the next intake should use a new workshop.</small></div><button class="text-button" data-action="teachingTab" data-tab="workshops">Open workshops →</button></div>
    <div class="teaching-agenda-row"><div><strong>${activeMaterials.length} published material${activeMaterials.length===1?'':'s'}</strong><small class="subtle">Attach slides or notes to the workshop students will use them in.</small></div><button class="text-button" data-action="teachingTab" data-tab="materials">Open materials →</button></div>
    ${!admin()&&!teacherProfile?'<div class="teaching-agenda-row"><div><strong>Complete your teaching profile</strong><small class="subtle">Add your experience, practical focus and availability.</small></div><button class="text-button" data-action="teachingTab" data-tab="profile">Open profile →</button></div>':''}</section>
    <section class="teaching-agenda"><span class="eyebrow">COMING UP</span><h2>Dates and deadlines</h2>${agenda.length?agenda.map(x=>`<div class="teaching-agenda-row"><span class="tag ${x.label==='Project deadline'?'gold':'blue'}">${esc(x.label)}</span><div><strong>${esc(x.course.title)}</strong><small class="subtle">${dateTime(x.at)}</small></div></div>`).join(''):empty('Nothing scheduled yet','Set a workshop start and project deadline to help students plan.')}</section></div>
    <div class="notice">Teach in this order: publish a practical workshop, add students, share materials, review their project submissions, and give feedback. End enrollment when the next intake needs a new workshop; current students can still finish their projects.</div>`:`<div class="notice">Run the course journey migration to enable enrollment, project reviews and completion records.</div>${!admin()&&!teacherProfile?'<button class="button button-sm" data-action="teachingTab" data-tab="profile">Complete teaching profile</button>':''}`;
  const workshopContent=courseReady?`<div class="section-heading"><div><span class="eyebrow">OPEN FOR ENROLLMENT</span><h2>${admin()?'Club workshops':'Workshops assigned to me'}</h2></div><p>Manage students, practical plans, deadlines and materials for each workshop.</p></div>
    ${!coursePlanningReady?'<div class="notice">Run the course planning migration to enable student assignment, complete rosters and workshop deadlines.</div>':''}
    ${courseReady&&!courseLifecycleReady?'<div class="notice">Run the workshop lifecycle migration to close enrollment, mark submissions seen and manage past workshops.</div>':''}
    <div class="teaching-workshops">${currentWorkshops.length?currentWorkshops.map(c=>teachingWorkshopCard(c,enrollments,pending)).join(''):empty('No open workshops',admin()?'Publish the club’s next practical workshop.':'Publish a new workshop or ask an administrator to assign one to you.')}</div>
    <div class="teacher-workshop-actions"><button class="button button-sm" data-action="courseForm">+ Publish next workshop</button><span class="subtle">After publishing, add enrolled members by sign-in email from its workshop card.</span></div>
    ${admin()?`<div class="section-heading"><h2>Workshop teachers</h2><p>Assign an approved teacher to older or reassigned workshops.</p></div><div class="grid grid-2">${(cache.courses||[]).filter(c=>c.status!=='archived').map(c=>`<div class="card course-assignment"><strong>${esc(c.title)}</strong><small>${esc(c.instructor_id?memberName(c.instructor_id):'Not assigned')}</small><button class="text-button" data-action="assignCourseForm" data-id="${esc(c.id)}">Assign teacher →</button></div>`).join('')||empty('No workshops','Publish a practical workshop first.')}</div>`:''}`:'<div class="notice">Run the course journey migration to manage workshop students and dates.</div>';
  const pastContent=courseReady&&courseLifecycleReady?`<div class="section-heading"><div><span class="eyebrow">TEACHING HISTORY</span><h2>Past workshops</h2></div><button class="button button-sm" data-action="courseForm">+ Publish next workshop</button></div><p class="subtle">These workshops are closed to new students. Existing students can still submit their work, receive feedback and keep their completion records.</p><div class="teaching-workshops">${pastWorkshops.length?pastWorkshops.map(c=>teachingWorkshopCard(c,enrollments,pending)).join(''):empty('No past workshops yet','End enrollment when a workshop is ready for the next intake.')}</div>`:'';
  const reviewContent=courseReady?`<div class="section-heading"><div><span class="eyebrow">PROJECT FEEDBACK</span><h2>${pending.length} project${pending.length===1?'':'s'} to review</h2></div><p>${courseSeenReady?`${unseen} new · Mark as seen when you read the build, then `:'Read the build and evidence, then '}accept the project or request a specific improvement. Past workshops stay in your review queue.</p></div><div class="grid grid-2">${pending.length?pending.map(s=>courseSubmissionCard(s,true)).join(''):empty('All caught up','New projects from students in your workshops will appear here.')}</div>
    <div class="section-heading"><div><span class="eyebrow">FEEDBACK HISTORY</span><h2>Reviewed projects</h2></div><p>Accepted work has a completion record. Revision requests let students submit an updated build.</p></div><div class="grid grid-2">${reviewed.length?reviewed.map(s=>courseSubmissionCard(s,false)).join(''):empty('No completed reviews yet','Your decisions and feedback will appear here.')}</div>`:'<div class="notice">Run the course journey migration to review project submissions.</div>';
  const teachingMaterial=m=>`<div class="card teaching-card">${materialRow(m)}<div class="card-footer"><span>${esc(m.learning_track||(m.course_id?(cache.courses||[]).find(c=>c.id===m.course_id)?.title||'Workshop':'General learning library'))} · ${esc(memberName(m.uploaded_by))}</span>${learningMaterialControl(m)}</div></div>`;
  const materialContent=learningReady?`<div class="section-heading"><div><span class="eyebrow">LEARNING MATERIALS</span><h2>${admin()?'Club materials':'Materials for my courses'}</h2></div>${learningMaterialButtons()}</div>
    <p class="subtle">Share slides, notes or Drive links with a learning track or an individual workshop. Uploads: PDF, PPT, PPTX, DOC or DOCX, up to 20 MB.</p>
    <div class="grid grid-2">${activeMaterials.length?activeMaterials.map(teachingMaterial).join(''):empty('No materials yet','Upload a presentation, worksheet or guide for your students.')}</div>
    ${removedMaterials.length?`<details class="card removed-learning-materials"><summary>Deleted materials (${removedMaterials.length})</summary><p class="subtle">These materials are hidden from students. Restore only the ones you want to make available again.</p><div class="grid grid-2">${removedMaterials.map(teachingMaterial).join('')}</div></details>`:''}`:'<div class="notice">Run the teacher materials migration to enable slides and learning files.</div>';
  return `${head('TEACHING','Teaching studio','Plan practical workshops, support enrolled students and review their project work.',`<div class="profile-buttons"><button class="button button-outline" data-action="certificateSettings">Certificate signature</button><button class="button button-outline" data-action="certificateComplete">Confirm course completion</button>${advancedReady?'<a class="button button-outline" href="#classroom">Lessons, attendance & gradebook →</a>':''}${button('+ Publish workshop','courseForm')}${learningReady?button('+ Upload material','learningForm','button-outline'):''}</div>`)}
    ${learningHubReady?`<section class="learning-role-banner"><div><span class="eyebrow">${admin()?'ALL TEACHING COURSES':'YOUR ASSIGNED TEACHING COURSES'}</span><div class="pill-row">${allowedTeachingTracks().map(track=>`<span class="tag blue">${esc(track)}</span>`).join('')||'<span>Ask an administrator to assign your teaching courses.</span>'}</div><p class="subtle">My students shows your learners. Classwork & feedback handles tasks and reviews. Open workshops holds your class plans, materials and final projects.</p></div></section>`:admin()?'<div class="notice">Activate connected course choices, teacher rosters and role management with <code>supabase/upgrade_learning_dashboards.sql</code>.</div>':''}
    ${courseReady?`<div class="course-summary"><strong>${currentWorkshops.length} open workshop${currentWorkshops.length===1?'':'s'}</strong>${courseLifecycleReady?`<span>${pastWorkshops.length} past</span>`:''}<span>${uniqueLearners} student${uniqueLearners===1?'':'s'}</span><span>${pending.length} awaiting feedback${courseSeenReady?` · ${unseen} new`:''}</span><span>${completions.length} completed project${completions.length===1?'':'s'}</span></div>`:''}
    <div class="records-tabs teaching-tabs" role="tablist" aria-label="Teaching studio sections">${tabs.map(([key,label])=>`<button type="button" role="tab" id="teaching-tab-${key}" aria-controls="teaching-panel-${key}" aria-selected="${teachingTab===key}" tabindex="${teachingTab===key?'0':'-1'}" data-action="teachingTab" data-tab="${key}" class="${teachingTab===key?'active':''}">${esc(label)}</button>`).join('')}</div>
    <div class="teaching-panels">${panel('overview',overview)}${learningHubReady?panel('students',teachingStudentsPanel())+panel('classwork',teacherClassworkPanel()):''}${panel('workshops',workshopContent)}${courseLifecycleReady?panel('past',pastContent):''}${panel('reviews',reviewContent)}${panel('materials',materialContent)}${!admin()?panel('profile',profile):''}</div>`;
}
function courseSubmissionCard(s,waiting){
  const course=(cache.courses||[]).find(c=>c.id===s.course_id);
  const seen=courseSeenReady&&!!s.seen_at;
  return `<div class="card course-review ${waiting&&!seen&&courseSeenReady?'is-new':''}"><div class="row"><span class="tag ${waiting&&!seen?'gold':'blue'}">${waiting?(courseSeenReady?(seen?'✓ Seen · needs feedback':'New · needs feedback'):'Awaiting review'):s.review_status==='accepted'?'Accepted':'Revision requested'}</span><small>${dateTime(s.created_at)}</small></div><h3>${esc(course?.title||'Workshop')}</h3><small>Submitted by ${esc(courseLearnerName(s.course_id,s.learner_id))}${courseLifecycleReady&&course&&!courseOpen(course)?` · ${esc(courseStateLabel(course))} workshop`:''}</small><p>${esc(s.details)}</p>${s.evidence_url?`<a class="link" href="${esc(cleanUrl(s.evidence_url))}" target="_blank" rel="noopener noreferrer">Open project link ↗</a>`:''}${s.evidence_path?`<button class="text-button" data-action="downloadCourseEvidence" data-id="${esc(s.id)}">Open ${esc(s.evidence_name||'evidence')} ↗</button>`:''}${s.teacher_feedback?`<p class="course-feedback"><b>Teacher feedback</b> ${esc(s.teacher_feedback)}</p>`:''}${waiting&&s.learner_id!==session.user.id?`<div class="course-review-actions">${courseSeenReady&&!seen?`<button class="button button-outline button-sm" data-action="markCourseSeen" data-id="${esc(s.id)}">✓ Mark as seen</button>`:seen?`<small class="course-seen-at">Seen ${dateTime(s.seen_at)}</small>`:''}<button class="button button-sm" data-action="reviewCourseForm" data-status="accepted" data-id="${esc(s.id)}">Accept project + feedback</button><button class="button button-outline button-sm" data-action="reviewCourseForm" data-status="revision_requested" data-id="${esc(s.id)}">Request revision + feedback</button></div>`:''}</div>`;
}
const recordMoney = cents => new Intl.NumberFormat('en-GH',{style:'currency',currency:'GHS'}).format(cents/100);
const recordDate = value => value ? date(`${value}T12:00:00`) : '—';
const recordsStat = (label,value,detail,extra='') => `<div class="records-stat"><small>${esc(label)}</small><strong class="${extra}">${esc(value)}</strong><span>${esc(detail)}</span></div>`;
const recordsPager = (name,current,total) => total<=50?'':`<div class="records-toolbar"><small class="subtle">Showing ${current*50+1}–${Math.min(total,(current+1)*50)} of ${total}</small><div class="records-actions"><button class="button button-outline button-sm" data-action="${name}Prev" ${current===0?'disabled':''}>← Previous</button><button class="button button-outline button-sm" data-action="${name}Next" ${(current+1)*50>=total?'disabled':''}>Next →</button></div></div>`;
function movementMemberOptions(itemId,kind){
  const outstanding=new Map();
  for(const m of cache.inventory_movements||[])if(m.item_id===itemId&&m.member_id&&['check_out','return'].includes(m.kind))outstanding.set(m.member_id,(outstanding.get(m.member_id)||0)+(m.kind==='check_out'?Number(m.quantity):-Number(m.quantity)));
  const eligible=(cache.profiles||[]).filter(p=>kind==='return'?outstanding.get(p.id)>0:p.membership_status==='approved'&&['member','teacher','founder','admin'].includes(p.role));
  return '<option value="">Choose a member</option>'+eligible.map(p=>`<option value="${esc(p.id)}">${esc(p.full_name||'Member')}${kind==='return'?` · ${outstanding.get(p.id)} outstanding`:''}</option>`).join('');
}
const itemLow = x => x.condition==='good'&&Number(x.quantity_available)<=Number(x.reorder_level||0);
const financeReviewFor = entry => (cache.finance_reviews||[]).find(r=>r.entry_id===entry.id);
const financeStatus = entry => financeReviewFor(entry)?.decision||'pending';
const financeEffective = entry => financeStatus(entry)==='approved';
function applyInventorySearch(){
  const term=inventorySearchTerm.trim().toLowerCase();
  document.querySelectorAll('[data-inventory-card]').forEach(card=>{card.style.display=card.textContent.toLowerCase().includes(term)?'':'none';});
}
function inventory(){
  if(!clubAccess())return '';
  if(!inventoryReady)return `${head('CLUB RECORDS','Inventory','Track shared equipment and supplies.')}<div class="notice">To activate inventory, run <code>supabase/upgrade_inventory_finance.sql</code> in your Supabase SQL Editor, then refresh this page.</div>`;
  if(!inventoryCatalogReady)return `${head('CLUB RECORDS','Inventory','Track components, tools and supplies.')}<div class="notice">Run <code>supabase/upgrade_inventory_finance_approvals.sql</code> after the first inventory migration to activate item types, units and stock alerts.</div>`;
  const items=cache.inventory_items||[],movements=founder()?cache.inventory_movements||[]:[];
  const visible=items.filter(x=>inventoryFilter==='all'||x.item_type===inventoryFilter||(inventoryFilter==='low_stock'&&itemLow(x))||(inventoryFilter==='checked_out'&&x.quantity_total>x.quantity_available)||(inventoryFilter==='needs_repair'&&x.condition==='needs_repair')||(inventoryFilter==='retired'&&x.condition==='retired'));
  const tabs=[['all','All'],['component','Components'],['tool','Tools'],['equipment','Equipment'],['consumable','Supplies'],['other','Other'],['low_stock','Low stock'],['checked_out','Checked out'],['needs_repair','Needs repair'],['retired','Retired']];
  const pageMoves=movements.slice(inventoryLogPage*50,(inventoryLogPage+1)*50);
  return `${head('CLUB RECORDS','Inventory','A practical register for components, tools, equipment and supplies.',admin()?button('+ Add stock item','inventoryAddForm'):'')}
    <div class="records-stats">${recordsStat('Stock records',items.length,'Types of items tracked')}${recordsStat('Ready to use',items.filter(x=>x.condition==='good'&&x.quantity_available>0).length,'Items with usable stock')}${recordsStat('Low stock',items.filter(itemLow).length,'At or below reorder level')}${recordsStat('Checked out',items.filter(x=>x.quantity_total>x.quantity_available).length,'Item types held by members')}</div>
    <div class="notice">Use <strong>Check out</strong> for returnable tools and equipment. Use <strong>Issue / consume</strong> when components or supplies are used up; this records the recipient and reduces the stock total.</div>
    <div class="records-toolbar"><div><h2>Club stock</h2><p class="subtle">${items.length} item types, each counted in its own unit.</p></div><div class="records-actions"><input class="records-filter" id="inventorySearch" type="search" value="${esc(inventorySearchTerm)}" placeholder="Search items or locations" aria-label="Search inventory">${founder()?`<button class="button button-outline button-sm" data-action="exportCsv" data-table="inventory_items">Inventory CSV ↓</button><button class="button button-outline button-sm" data-action="exportCsv" data-table="inventory_movements">History CSV ↓</button>`:''}</div></div>
    <div class="records-tabs" role="group" aria-label="Filter inventory">${tabs.map(([key,label])=>`<button data-action="inventoryFilter" data-filter="${key}" class="${inventoryFilter===key?'active':''}" aria-pressed="${inventoryFilter===key}">${label}</button>`).join('')}</div>
    ${visible.length?`<div class="inventory-grid">${visible.map(x=>`<article class="inventory-card ${itemLow(x)?'stock-low':''}" data-inventory-card><div class="inventory-card-head"><div><h3>${esc(x.name)}</h3><p>${esc(x.category)}${x.serial_number?` · ${esc(x.serial_number)}`:''}</p></div><span class="inventory-kind ${esc(x.item_type)}">${esc(x.item_type)}</span></div><div class="inventory-stock ${itemLow(x)?'stock-low':''}"><strong>${esc(x.quantity_available)} ${esc(x.unit)}</strong><small>in stock<br>of ${esc(x.quantity_total)} ${esc(x.unit)}</small></div><div class="inventory-card-meta"><span>Reorder at <strong>${esc(x.reorder_level)} ${esc(x.unit)}</strong></span><span>${itemLow(x)?'<span class="record-pill stock-low">Low stock</span>':esc(x.condition.replaceAll('_',' '))}</span></div><div class="inventory-card-meta"><span>Location: <strong>${esc(x.location||'Not set')}</strong></span>${x.quantity_total>x.quantity_available?`<span>${esc(x.quantity_total-x.quantity_available)} checked out</span>`:''}</div>${admin()?`<div class="inventory-card-actions"><button class="text-button" data-action="inventoryQuantityForm" data-id="${esc(x.id)}">Update quantity</button><button class="text-button" data-action="inventoryUnitForm" data-id="${esc(x.id)}">Change unit</button><button class="text-button" data-action="inventoryMoveForm" data-id="${esc(x.id)}">Record movement →</button><button class="text-button" data-action="inventoryEditForm" data-id="${esc(x.id)}">Edit details</button></div>`:''}</article>`).join('')}</div>`:`<div class="records-empty"><strong>${items.length?'No matching items':'No items registered yet'}</strong>${items.length?'Choose another filter.':'An administrator can add the first stock item.'}</div>`}
    ${founder()?`<div class="records-toolbar"><div><h2>Stock history</h2><p class="subtle">Permanent checkout, issue, return, adjustment and item change records · founders and administrators.</p></div></div><div class="records-panel">${movements.length?`<div class="records-table-wrap"><table class="records-table"><thead><tr><th>Recorded</th><th>Item</th><th>Movement</th><th>Member</th><th>Handled by</th><th>Reason / change</th></tr></thead><tbody>${pageMoves.map(m=>`<tr><td>${esc(dateTime(m.created_at))}</td><td>${esc(items.find(x=>x.id===m.item_id)?.name||m.old_details?.name||'Unknown item')}</td><td><span class="record-pill">${esc(m.kind.replaceAll('_',' '))}${m.kind==='update_details'?'':` · ${esc(m.quantity)} ${esc(m.unit_at_movement||items.find(x=>x.id===m.item_id)?.unit||'units')}`}</span></td><td>${m.member_id?esc(memberName(m.member_id)):'—'}</td><td>${esc(memberName(m.handled_by))}</td><td>${esc(m.note||'—')}${m.old_details&&m.new_details?`<small>${esc(['name','category','item_type','unit','quantity_total','quantity_available','reorder_level','condition','location','serial_number'].filter(k=>m.old_details[k]!==m.new_details[k]).map(k=>`${k.replaceAll('_',' ')}: ${m.old_details[k]??'—'} → ${m.new_details[k]??'—'}`).join(' · '))}</small>`:''}</td></tr>`).join('')}</tbody></table></div>`:`<div class="records-empty"><strong>No movements yet</strong>Checkouts, issues, returns and item changes will appear here.</div>`}${recordsPager('inventoryLog',inventoryLogPage,movements.length)}</div>`:''}`;
}
const financeVoucherCode=entry=>'SPACE-FIN-'+String(entry.voucher_number||entry.id).padStart(6,'0');
const financeReceipts=entryId=>(cache.finance_receipts||[]).filter(r=>r.entry_id===entryId);
function financeMonthPanel(){
 if(!financeReportAccess())return '';
 const r=financeReport,review=r?.review;
 const closed=r?.last_closed_month?String(r.last_closed_month).slice(0,7):'';
 const mayClose=admin()&&financeAdminReady&&r&&!review&&financeMonth<new Date().toISOString().slice(0,7)&&!Number(r.pending_count)&&!Number(r.missing_receipts);
 return `<section class="card finance-month-panel"><div class="section-heading"><div><span class="eyebrow">MONTHLY ACCOUNTABILITY</span><h2>${review?'Reviewed month':'Monthly report & review'}</h2></div><span class="tag ${review?'':'gold'}">${review?'Closed · '+date(review.created_at):'Review pending'}</span></div><form id="financeMonthForm" class="officer-toolbar"><label class="field">Report month<input name="month" type="month" value="${esc(financeMonth)}" required></label><button class="button button-outline button-sm" type="submit">Open month</button><button class="text-button" type="button" data-action="financeReportCsv" ${r?'':'disabled'}>Approved report CSV ↓</button></form>${financeReportError?`<div class="notice">${esc(financeReportError)} <button class="text-button" data-action="financeReportReload">Retry</button></div>`:!r?'<p role="status">Open a month to load its approved financial report.</p>':`<div class="records-stats">${recordsStat('Opening balance',recordMoney(Math.round(Number(r.opening_balance)*100)),'Approved earlier transactions')}${recordsStat('Income',recordMoney(Math.round(Number(r.income)*100)),'Approved this month')}${recordsStat('Expenses',recordMoney(Math.round(Number(r.expense)*100)),'Approved this month')}${recordsStat('Closing balance',recordMoney(Math.round(Number(r.closing_balance)*100)),r.approved_count+' approved entries')}</div>${admin()?`<p class="subtle">${Number(r.pending_count)||0} transactions await decisions and ${Number(r.missing_receipts)||0} approved transactions need receipts through this month.${closed?' Latest closed month: '+esc(closed)+'.':''}</p>`:''}${review?`<div class="notice"><strong>Actual closing balance: ${recordMoney(Math.round(Number(review.actual_balance)*100))} · Difference: ${recordMoney(Math.round(Number(review.difference)*100))}</strong><p>${esc(review.note)}</p><small>Reviewed ${dateTime(review.created_at)}. Closed entries are preserved; corrections belong in an open month.</small></div>`:admin()?`<button class="button button-sm" data-action="closeFinanceMonthForm" ${mayClose?'':'disabled'}>Review & close this month</button><p class="hint">Close a completed calendar month after deciding pending entries and attaching all approved receipts. After the first close, review the next month in order.</p>`:'<p class="subtle">The administrator completes the monthly review. You have read-only access to approved reports.</p>'}<div class="records-table-wrap"><table class="records-table"><thead><tr><th>Type</th><th>Category</th><th>Approved total (GHS)</th></tr></thead><tbody>${(r.categories||[]).map(c=>`<tr><td>${esc(c.entry_type)}</td><td>${esc(c.category)}</td><td>${recordMoney(Math.round(Number(c.amount)*100))}</td></tr>`).join('')||'<tr><td colspan="3">No approved activity in this month.</td></tr>'}</tbody></table></div>`}</section>${r?`<section class="records-panel"><div class="section-heading"><h2>Approved transactions</h2><span>${r.approved_count} records</span></div><div class="records-table-wrap"><table class="records-table"><thead><tr><th>Voucher / date</th><th>Type / amount</th><th>Category / purpose</th><th>Reference</th></tr></thead><tbody>${financeReportRows.map(e=>`<tr><td>${esc(financeVoucherCode(e))}<small>${recordDate(e.occurred_on)}</small></td><td>${esc(e.entry_type)}<strong>${recordMoney(Math.round(Number(e.amount)*100))}</strong></td><td>${esc(e.category)}<small>${esc(e.description)}</small></td><td>${esc(e.reference||'—')}</td></tr>`).join('')||'<tr><td colspan="4">No approved transactions.</td></tr>'}</tbody></table></div><div class="records-pagination"><button class="text-button" data-action="financeReportPage" data-page="${financeReportPage-1}" ${financeReportPage===0?'disabled':''}>Previous</button><span>Page ${financeReportPage+1}</span><button class="text-button" data-action="financeReportPage" data-page="${financeReportPage+1}" ${(financeReportPage+1)*50>=Number(r.approved_count)?'disabled':''}>Next</button></div></section>`:''}`;
}
function financeReportsPage(){if(!financeReportAccess())return empty('Finance report access required','An administrator can assign the treasurer office.');return head('CLUB RECORDS','Approved finance reports','Read-only monthly income, expenses and closing balances.')+(officerReady?financeMonthPanel()+(metrics?.financeReportView()||''):'<div class="notice">Run the officer and finance migration to enable approved reports.</div>');}
function finance(){
 if(!admin())return empty('Administrator access required','Only administrators control the finance ledger.');
 const entries=cache.finance_entries||[],approvedEntries=entries.filter(financeEffective),income=approvedEntries.filter(e=>e.entry_type==='income').reduce((a,e)=>a+Math.round(Number(e.amount)*100),0),expense=approvedEntries.filter(e=>e.entry_type==='expense').reduce((a,e)=>a+Math.round(Number(e.amount)*100),0);
 const visible=entries.filter(e=>financeFilter==='all'||e.entry_type===financeFilter||financeStatus(e)===financeFilter).sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on)||b.created_at.localeCompare(a.created_at));
 financePage=Math.min(financePage,Math.max(0,Math.ceil(visible.length/50)-1));
 return head('ADMINISTRATION','Finance & accountability','Record transactions, attach receipts, make decisions and review each month.',financeAdminReady?button('+ Record transaction','financeEntryForm'):'')+(!financeAdminReady?'<div class="notice">Run upgrade_officer_workspaces_finance.sql to activate administrator approvals, receipts and monthly reviews. Earlier records remain below.</div>':'')+`<div class="records-stats">${recordsStat('Approved balance',recordMoney(income-expense),'Approved income minus expenses')}${recordsStat('Total income',recordMoney(income),'Approved entries')}${recordsStat('Total expenses',recordMoney(expense),'Approved entries')}${recordsStat('Awaiting decision',entries.filter(e=>financeStatus(e)==='pending').length,'Administrator review')}</div>${financeAdminReady?financeMonthPanel():''}${advancedFinanceFollowupPanel()}<div class="records-toolbar"><div><h2>Transaction ledger</h2><p class="subtle">Entries, receipts and decisions remain in history. Approved reports are read-only for assigned treasurers.</p></div><button class="button button-outline button-sm" data-action="exportCsv" data-table="finance_entries">Ledger CSV ↓</button></div><div class="records-tabs">${['all','pending','approved','rejected','income','expense'].map(value=>`<button class="${financeFilter===value?'active':''}" data-action="financeFilter" data-filter="${value}">${value[0].toUpperCase()+value.slice(1)}</button>`).join('')}</div><div class="records-panel"><div class="records-table-wrap"><table class="records-table"><thead><tr><th>Voucher / date</th><th>Type / amount</th><th>Category / purpose</th><th>Counterparty / reference</th><th>Status</th><th>Recorded by</th><th>Receipt & decision</th></tr></thead><tbody>${visible.slice(financePage*50,(financePage+1)*50).map(financeEntryRow).join('')||'<tr><td colspan="7">No transactions match this view.</td></tr>'}</tbody></table></div>${recordsPager('finance',financePage,visible.length)}</div>`;
}
function financeEntryRow(e){
 const review=financeReviewFor(e),status=financeStatus(e),receipts=financeReceipts(e.id);
 return `<tr><td>${esc(financeVoucherCode(e))}<small>${recordDate(e.occurred_on)}</small></td><td>${esc(e.entry_type)}<strong class="finance-${esc(e.entry_type)}">${recordMoney(Math.round(Number(e.amount)*100))}</strong></td><td>${esc(e.category)}<small>${esc(e.description)}</small></td><td>${esc(e.counterparty||'—')}<small>${esc(e.reference||'No reference')}</small></td><td><span class="finance-status ${status}">${status}</span></td><td>${esc(memberName(e.created_by))}</td><td>${review?`<small>${esc(memberName(review.reviewer_id))} · ${dateTime(review.created_at)}${review.note?' · '+esc(review.note):''}</small>`:''}${financeAdminReady?`<button class="text-button" data-action="financeReceiptForm" data-id="${esc(e.id)}">${receipts.length?receipts.length+' receipt(s) · view / add':'Attach receipt'}</button> · <button class="text-button" data-action="financeVoucher" data-id="${esc(e.id)}">Voucher</button>${status==='pending'?`<div class="profile-buttons"><button class="button button-outline button-sm" data-action="reviewFinance" data-id="${esc(e.id)}" data-decision="approved" ${receipts.length?'':'disabled'}>Approve</button><button class="text-button" data-action="reviewFinance" data-id="${esc(e.id)}" data-decision="rejected">Reject</button></div>`:''}`:''}</td></tr>`;
}
function financeReview(){return admin()?finance():empty('Administrator access required','Finance approvals are managed by administrators.');}
function financeReceiptForm(id){
 if(!admin()||!financeAdminReady)return;const entry=(cache.finance_entries||[]).find(e=>e.id===id);if(!entry)return;
 modal(`<span class="eyebrow">PRIVATE TRANSACTION EVIDENCE</span><h2>${esc(financeVoucherCode(entry))}</h2><p>${esc(entry.description)}</p><div class="list">${financeReceipts(id).map(r=>`<div class="list-item"><div><strong>${esc(r.file_name)}</strong><small>${fileSize(r.file_size)} · ${dateTime(r.created_at)}</small></div><button class="text-button" data-action="downloadFinanceReceipt" data-id="${esc(r.id)}">Open receipt ↗</button></div>`).join('')||'<p>No receipt attached. A receipt is required before approval.</p>'}</div><form id="editor" data-kind="financeReceipt" class="form-stack"><input type="hidden" name="entry_id" value="${esc(id)}"><label class="field">Add receipt (PDF, JPG, PNG or WebP · up to 10 MB)<input name="receipt" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required></label><p class="hint">Receipt history is retained. Only administrators can access these files. Closed months cannot accept new evidence.</p><button class="button" type="submit">Attach receipt</button></form>`);
}
async function uploadFinanceReceipt(entryId,file){
 if(!admin()||!financeAdminReady)throw Error('Administrator access required');
 const ext={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file?.type];if(!ext||file.size<1||file.size>10485760)throw Error('Choose a PDF, JPG, PNG or WebP receipt up to 10 MB.');
 const path=session.user.id+'/'+entryId+'/'+crypto.randomUUID()+'.'+ext;
 const {error}=await monitoredUpload('club-finance-receipts',path,file,{upsert:false,contentType:file.type});if(error)throw error;
 try{const result=await db.rpc('register_finance_receipt',{p_entry:entryId,p_path:path,p_name:file.name.slice(0,160),p_size:file.size,p_mime:file.type});if(result.error)throw result.error;return result.data;}
 catch(error){await db.storage.from('club-finance-receipts').remove([path]);throw error;}
}
async function downloadFinanceReceipt(id){if(!admin())return;const receipt=(cache.finance_receipts||[]).find(r=>r.id===id);if(!receipt)return;try{const {data,error}=await db.storage.from('club-finance-receipts').createSignedUrl(receipt.storage_path,120);if(error)throw error;const a=document.createElement('a');a.href=data.signedUrl;a.target='_blank';a.rel='noopener noreferrer';a.click();}catch(error){fail(error);}}
function financeVoucher(id){if(!admin())return;const e=(cache.finance_entries||[]).find(x=>x.id===id);if(!e)return;const review=financeReviewFor(e);modal(`<article class="finance-voucher"><span class="eyebrow">TURK INNOVATION CLUB</span><h2>Transaction voucher</h2><strong>${esc(financeVoucherCode(e))} · ${esc(financeStatus(e).toUpperCase())}</strong><dl><dt>Date</dt><dd>${recordDate(e.occurred_on)}</dd><dt>Type / amount</dt><dd>${esc(e.entry_type)} · ${recordMoney(Math.round(Number(e.amount)*100))}</dd><dt>Purpose</dt><dd>${esc(e.category)} · ${esc(e.description)}</dd><dt>Counterparty / reference</dt><dd>${esc(e.counterparty||'—')} · ${esc(e.reference||'—')}</dd><dt>Recorded by</dt><dd>${esc(memberName(e.created_by))}</dd><dt>Decision</dt><dd>${review?esc(review.decision)+' · '+esc(memberName(review.reviewer_id))+' · '+dateTime(review.created_at):'Pending administrator review'}</dd></dl>${review?.note?`<p>${esc(review.note)}</p>`:''}<h3>Supporting receipts</h3><ul>${financeReceipts(id).map(r=>`<li>${esc(r.file_name)} · ${dateTime(r.created_at)}</li>`).join('')||'<li>No supporting receipt recorded.</li>'}</ul><p class="hint">This voucher records the ledger entry and its status. Supporting receipts are retained separately.</p><button class="button no-print" data-action="printFinanceVoucher">Print / save PDF</button></article>`);}
async function exportFinanceReport(){
 if(!financeReportAccess()||!officerReady)return;const generation=authGeneration,owner=session.user.id,month=financeMonth;
 try{const first=await db.rpc('finance_month_report',{p_month:month+'-01'});if(first.error)throw first.error;const rows=[];
  for(let offset=0;;offset+=250){if(generation!==authGeneration||session?.user.id!==owner||!financeReportAccess())throw Error('Your access changed. Start the export again.');const result=await db.rpc('finance_report_entries',{p_month:month+'-01',p_offset:offset,p_limit:250});if(result.error)throw result.error;rows.push(...(result.data||[]));if((result.data||[]).length<250)break;}
  const last=await db.rpc('finance_month_report',{p_month:month+'-01'});if(last.error)throw last.error;if(rows.length!==Number(first.data.approved_count)||rows.length!==Number(last.data.approved_count)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('The report changed during export. Please retry.');
  if(generation!==authGeneration||session?.user.id!==owner||!financeReportAccess())return;
  const cols=['voucher_number','occurred_on','entry_type','category','amount','description','reference'],cell=value=>'"'+String(value??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const url=URL.createObjectURL(new Blob(['\ufeff'+cols.join(',')+'\r\n'+rows.map(r=>cols.map(c=>cell(r[c])).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='space-approved-finance-'+month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);show('Approved monthly report downloaded.');
 }catch(error){fail(error);}
}

function eventRow(e) {return `<div class="list-item"><div class="event-date"><b>${new Date(e.starts_at).getDate()}</b><small>${new Date(e.starts_at).toLocaleString(undefined,{month:'short'})}</small></div><div><strong>${esc(e.title)}</strong><small>${dateTime(e.starts_at)} · ${esc(e.location||'Online')}</small></div></div>`;}
function rsvpControls(kind,id) {
  if(advancedReady&&kind==='event'){const registration=(cache.space_event_registrations||[]).find(r=>r.event_id===id&&r.user_id===session?.user.id),active=['confirmed','waitlisted'].includes(registration?.status),event=(cache.events||[]).find(e=>e.id===id);if(event&&new Date(event.ends_at)<=new Date())return `<span class="tag">${esc(registration?.status||'Registration ended')}</span>`;return `<div class="rsvp-controls"><span class="subtle">${esc(registration?.status||'Not registered')}</span><button class="button button-outline button-sm" data-action="spaceRegisterEvent" data-id="${esc(id)}" data-cancel="${active}">${active?'Cancel my place':'Reserve / join waiting list'}</button></div>`;}
  if(!enhancedReady)return '';
  const list=kind==='meeting'?cache.founder_meeting_rsvps:cache.event_rsvps;
  const key=kind==='meeting'?'meeting_id':'event_id';
  const responses=(list||[]).filter(r=>r[key]===id);
  const mine=responses.find(r=>r.user_id===session?.user.id)?.response;
  return `<div class="rsvp-controls"><span class="subtle">${responses.filter(r=>r.response==='going').length} going</span>${[['going','Going'],['maybe','Maybe'],['not_going','Can’t go']].map(([value,label])=>`<button class="rsvp-button ${mine===value?'selected':''}" data-action="rsvp" data-kind="${kind}" data-response="${value}" data-id="${esc(id)}">${label}</button>`).join('')}</div>`;
}
function events() {
  if(advancedReady)return advancedEvents();
  const list=(cache.events||[]).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
  return `${head('CLUB ACTIVITIES','Events','Browse scheduled workshops, meetings and demo days.',admin()?button('+ Schedule event','eventForm'):'')}
  <div class="grid grid-2">${list.length?list.map(e=>`<div class="card"><div class="row"><span class="tag ${new Date(e.starts_at)<new Date()?'gold':''}">${new Date(e.starts_at)<new Date()?'Past event':'Upcoming'}</span><span class="subtle">${dateTime(e.starts_at)}</span></div><h3 style="margin-top:18px">${esc(e.title)}</h3><p>${esc(e.description||'')}</p><div class="meta"><span>◷ ${dateTime(e.starts_at)}</span><span>⌁ ${esc(e.location||'Online')}</span></div>${rsvpControls("event",e.id)}<div class="card-footer"><div>${e.meet_url?`<a class="link" href="${esc(cleanUrl(e.meet_url))}" target="_blank" rel="noopener noreferrer">Join Google Meet ↗</a>`:''}</div><div>${admin()&&!e.meet_url?`<button class="text-button" data-action="createMeet" data-kind="event" data-id="${esc(e.id)}">Create Meet</button> · `:''}<button class="text-button" data-action="calendar" data-id="${esc(e.id)}">Add to calendar</button> · <button class="text-button" data-action="ics" data-id="${esc(e.id)}">ICS</button></div></div></div>`).join(''):empty('No events yet','Events will appear here when the team sets the schedule.')}</div>`;
}
const calendarDayKey=value=>{const d=new Date(value);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const calendarViews=['month','week','day','agenda','year'];
const calendarKinds={event:'Club events',course:'Workshops',course_due:'Course deadlines',task:'Project tasks',meeting:'Founder meetings'};
const calendarKey=item=>`${item.kind}:${item.id}`;
function calendarParseDay(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return null;
  const [year,month,day]=value.split('-').map(Number),d=new Date(year,month-1,day,12);
  return year>=1900&&year<=2100&&calendarDayKey(d)===value?d:null;
}
function calendarStartDay(value){const d=new Date(value);d.setHours(0,0,0,0);return d;}
function calendarAddDays(value,days){const d=new Date(value);d.setDate(d.getDate()+days);return d;}
function calendarShiftMonth(value,amount){
  const d=new Date(value),target=new Date(d.getFullYear(),d.getMonth()+amount,1,12);
  target.setDate(Math.min(d.getDate(),new Date(target.getFullYear(),target.getMonth()+1,0).getDate()));return target;
}
function calendarKnownEnd(item){
  const start=new Date(item.starts_at),end=item.ends_at?new Date(item.ends_at):null;
  return end&&Number.isFinite(end.getTime())&&end>start?end:null;
}
function calendarDisplayEnd(item){return calendarKnownEnd(item)||new Date(new Date(item.starts_at).getTime()+60000);}
function calendarEnd(item){return calendarKnownEnd(item)||new Date(new Date(item.starts_at).getTime()+(['task','course_due'].includes(item.kind)?60000:3600000));}
function calendarRange(){
  const date=calendarStartDay(calendarSelected),year=date.getFullYear(),month=date.getMonth();
  if(calendarView==='year')return {start:new Date(year,0,1),end:new Date(year+1,0,1)};
  if(calendarView==='month')return {start:new Date(year,month,1),end:new Date(year,month+1,1)};
  if(calendarView==='week'){const start=calendarAddDays(date,-((date.getDay()-calendarPreferences.weekStart+7)%7));return {start,end:calendarAddDays(start,7)};}
  return {start:date,end:calendarAddDays(date,calendarView==='agenda'?30:1)};
}
function calendarBetween(items,start,end){return items.filter(item=>new Date(item.starts_at)<end&&calendarDisplayEnd(item)>start);}
function calendarResponse(item){
  if(item.space_session||item.space_meeting)return 'unanswered';
  if(advancedReady&&item.kind==='event'){const status=(cache.space_event_registrations||[]).find(r=>r.event_id===item.id&&r.user_id===session?.user.id)?.status;return status==='confirmed'?'going':status==='cancelled'?'not_going':'unanswered';}
  if(!['event','meeting'].includes(item.kind))return '';
  const key=item.kind==='meeting'?'meeting_id':'event_id',rows=cache[item.kind==='meeting'?'founder_meeting_rsvps':'event_rsvps']||[];
  return rows.find(row=>row[key]===item.id&&row.user_id===session?.user.id)?.response||'unanswered';
}
function calendarPersonal(item){
  if(item.space_session)return courseManager((cache.courses||[]).find(c=>c.id===item.course_id))||(cache.course_enrollments||[]).some(e=>e.course_id===item.course_id&&e.learner_id===session?.user.id);
  if(item.space_meeting)return advancedSecretary()||(cache.space_meeting_actions||[]).some(a=>a.meeting_id===item.id&&a.assignee_id===session?.user.id);
  const userId=session?.user.id;
  if(item.kind==='task')return item.assignee_id===userId;
  if(['course','course_due'].includes(item.kind))return item.instructor_id===userId&&teacher()||(cache.course_enrollments||[]).some(e=>e.course_id===(item.course_id||item.id)&&e.learner_id===userId);
  if(item.kind==='meeting')return founder()&&calendarResponse(item)!=='not_going';
  return ['going','maybe'].includes(calendarResponse(item));
}
function calendarEntries(){
  if(!clubAccess())return [];
  const items=(cache.events||[]).map(e=>({...e,kind:'event'}));
  if(advancedReady){items.push(...(cache.space_class_sessions||[]).map(s=>({...s,kind:'course',space_session:true,description:'Scheduled class session',category:(cache.courses||[]).find(c=>c.id===s.course_id)?.category})));items.push(...(cache.space_meetings||[]).map(m=>({...m,kind:'meeting',space_meeting:true,description:m.agenda,ends_at:new Date(new Date(m.starts_at).getTime()+3600000).toISOString()})));}
  if(founder())items.push(...(cache.founder_meetings||[]).map(m=>({...m,description:m.agenda,location:'Founder meeting',kind:'meeting'})));
  items.push(...(cache.project_tasks||[]).filter(t=>t.due_at&&t.status!=='done').map(t=>({...t,kind:'task',starts_at:t.due_at,description:t.description||'Open the project plan for this task.'})));
  const joined=new Set((cache.course_enrollments||[]).filter(e=>e.learner_id===session?.user.id).map(e=>e.course_id));
  for(const course of cache.courses||[]){
    if(!admin()&&!(teacher()&&course.instructor_id===session?.user.id)&&!joined.has(course.id))continue;
    if(course.starts_at)items.push({...course,kind:'course'});
    const complete=(cache.course_enrollments||[]).some(e=>e.course_id===course.id&&e.learner_id===session?.user.id&&e.status==='completed')||(cache.course_completions||[]).some(record=>record.course_id===course.id&&record.learner_id===session?.user.id);
    if(coursePlanningReady&&course.submission_due_at&&(!complete||admin()||teacher()&&course.instructor_id===session?.user.id))items.push({...course,kind:'course_due',starts_at:course.submission_due_at,ends_at:null});
  }
  if(learningHubReady){
    const visible=new Set([...classworkForStudent(),...(teacher()?managedClasswork():[])].map(a=>a.id));
    for(const a of cache.classroom_assignments||[]){
      const course=(cache.courses||[]).find(c=>c.id===a.course_id);if(!course||!a.due_at||!visible.has(a.id))continue;
      if(!admin()&&course.instructor_id!==session?.user.id&&classworkAttempts(a.id)[0]?.review_status==='accepted')continue;
      items.push({...course,id:a.id,assignment_id:a.id,course_id:course.id,title:a.title,description:a.instructions,kind:'course_due',starts_at:a.due_at,ends_at:null});
    }
  }
  return items.filter(item=>item.starts_at&&Number.isFinite(new Date(item.starts_at).getTime())).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at)||calendarKey(a).localeCompare(calendarKey(b)));
}
function calendarFilteredEntries(){
  const term=calendarSearch.trim().toLocaleLowerCase(),prefs=calendarPreferences;
  return calendarEntries().filter(item=>prefs.kinds.includes(item.kind)
    &&(!prefs.mine||calendarPersonal(item))
    &&(!prefs.online||!!item.meet_url||/online|virtual/i.test(item.location||''))
    &&(!prefs.hidePast||calendarDisplayEnd(item)>new Date())
    &&(prefs.track==='all'||['course','course_due'].includes(item.kind)&&courseTrackFor(item)===prefs.track)
    &&(prefs.response==='all'||calendarResponse(item)===prefs.response)
    &&(!term||[item.title,item.description,item.location,courseTrackFor(item)].filter(Boolean).join(' ').toLocaleLowerCase().includes(term)));
}
function calendarConflicts(items){
  const conflicts=new Set(),active=[];
  for(const item of items.filter(i=>calendarPersonal(i)&&calendarKnownEnd(i)&&!['task','course_due'].includes(i.kind)).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at))){
    const start=new Date(item.starts_at);for(let i=active.length-1;i>=0;i--)if(calendarKnownEnd(active[i])<=start)active.splice(i,1);
    for(const other of active){conflicts.add(calendarKey(item));conflicts.add(calendarKey(other));}active.push(item);
  }
  return conflicts;
}
function calendarLabel(item){return item.space_session?'Class session':item.space_meeting?'Club meeting':item.assignment_id?'Classwork deadline':{event:'Club event',course:'Workshop',course_due:'Course deadline',task:'Task deadline',meeting:'Founder meeting'}[item.kind]||'Calendar item';}
function calendarItemTime(item){
  const start=new Date(item.starts_at),end=calendarKnownEnd(item),time=d=>d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
  if(['task','course_due'].includes(item.kind))return `Due ${time(start)}`;
  if(!end)return `Starts ${time(start)} · duration not set`;
  return calendarDayKey(start)===calendarDayKey(end)?`${time(start)}–${time(end)}`:`${start.toLocaleDateString(undefined,{month:'short',day:'numeric'})}, ${time(start)} – ${end.toLocaleDateString(undefined,{month:'short',day:'numeric'})}, ${time(end)}`;
}
function loadCalendarPreferences(){
  calendarSearch='';calendarAgendaPage=0;calendarView='month';
  calendarPreferences={weekStart:1,compact:false,kinds:Object.keys(calendarKinds),mine:false,track:'all',response:'all',online:false,hidePast:false};
  try{
    const saved=JSON.parse(localStorage.getItem(`space.calendar.${session?.user.id||'guest'}`)||'null');if(!saved)return;
    if(calendarViews.includes(saved.view))calendarView=saved.view;
    if([0,1].includes(saved.weekStart))calendarPreferences.weekStart=saved.weekStart;
    for(const key of ['compact','mine','online','hidePast'])if(typeof saved[key]==='boolean')calendarPreferences[key]=saved[key];
    if(Array.isArray(saved.kinds))calendarPreferences.kinds=saved.kinds.filter(kind=>Object.hasOwn(calendarKinds,kind));
    if(saved.track==='all'||courseTracks.some(t=>t.name===saved.track))calendarPreferences.track=saved.track;
    if(['all','going','maybe','not_going','unanswered'].includes(saved.response))calendarPreferences.response=saved.response;
  }catch{}
}
function saveCalendarPreferences(){try{localStorage.setItem(`space.calendar.${session?.user.id||'guest'}`,JSON.stringify({...calendarPreferences,view:calendarView}));}catch{}}
function calendarNavigate(date,view=calendarView){
  const valid=calendarParseDay(calendarDayKey(date));if(!valid)return;
  calendarSelected=valid;calendarMonth=new Date(valid.getFullYear(),valid.getMonth(),1);if(calendarViews.includes(view))calendarView=view;calendarAgendaPage=0;
  if(page==='calendar')history.replaceState(null,'',`#calendar/${calendarDayKey(valid)}/${calendarView}`);
  saveCalendarPreferences();render();
}
function calendarMove(amount){
  if(['month','year'].includes(calendarView))return calendarNavigate(calendarShiftMonth(calendarSelected,amount*(calendarView==='year'?12:1)));
  calendarNavigate(calendarAddDays(calendarSelected,amount*(calendarView==='week'?7:calendarView==='agenda'?30:1)));
}
function calendarChange(control){
  if(!clubAccess())return;
  if(control.id==='calendarJump'){const date=calendarParseDay(control.value);if(date)calendarNavigate(date);return;}
  if(control.id==='calendarMonthJump'){const date=calendarParseDay(control.value+'-01');if(date)calendarNavigate(date,'month');return;}
  if(control.id==='calendarYearJump'){const year=Number(control.value);if(Number.isInteger(year)&&year>=1900&&year<=2100)calendarNavigate(calendarShiftMonth(calendarSelected,(year-calendarSelected.getFullYear())*12));return;}
  const key=control.dataset.calendarSetting;
  if(key==='kinds'){
    if(!Object.hasOwn(calendarKinds,control.value)||control.value==='meeting'&&!founder())return;
    calendarPreferences.kinds=control.checked?[...new Set([...calendarPreferences.kinds,control.value])]:calendarPreferences.kinds.filter(kind=>kind!==control.value);
  }else if(['mine','online','hidePast','compact'].includes(key))calendarPreferences[key]=!!control.checked;
  else if(key==='weekStart'&&['0','1'].includes(control.value))calendarPreferences.weekStart=Number(control.value);
  else if(key==='track'&&(control.value==='all'||courseTracks.some(t=>t.name===control.value)))calendarPreferences.track=control.value;
  else if(key==='response'&&['all','going','maybe','not_going','unanswered'].includes(control.value))calendarPreferences.response=control.value;
  else return;
  calendarAgendaPage=0;saveCalendarPreferences();render();
  const replacement=control.id?document.getElementById(control.id):null;replacement?.closest('details')?.setAttribute('open','');replacement?.focus({preventScroll:true});
}
function calendarKeyboard(event){
  if(page!=='calendar'||!clubAccess()||event.ctrlKey||event.metaKey||event.altKey||event.target.closest?.('input,textarea,select,[contenteditable=true]')||$('#modal').open)return false;
  const date=event.target.closest?.('.cal-date[data-date]');
  if(date&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)){
    const current=calendarParseDay(date.dataset.date);if(!current)return false;
    const offset=(current.getDay()-calendarPreferences.weekStart+7)%7;
    const amount={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-offset,End:6-offset}[event.key];
    event.preventDefault();calendarNavigate(calendarAddDays(current,amount));document.querySelector(`.cal-date[data-date="${calendarDayKey(calendarSelected)}"]`)?.focus();return true;
  }
  const key=event.key.toLowerCase(),view={m:'month',w:'week',d:'day',a:'agenda',y:'year'}[key];
  if(!view&&!['t','[',']','/'].includes(key))return false;
  event.preventDefault();if(view)calendarNavigate(calendarSelected,view);else if(key==='t')calendarNavigate(new Date());else if(key==='/')$('#calendarSearch')?.focus();else calendarMove(key==='['?-1:1);return true;
}
function calendarEntryCard(item,conflicts=new Set()){
  const response=calendarResponse(item),isPast=calendarDisplayEnd(item)<new Date(),pastLabel=['task','course_due'].includes(item.kind)?'Past deadline':'Past';
  return `<button class="cal-agenda-item cal-entry ${isPast?'is-past':''}" data-action="calendarItem" data-kind="${item.kind}" data-id="${esc(item.id)}"><span class="cal-dot ${item.kind}" aria-hidden="true"></span><span><strong>${esc(item.title)}</strong><small>${esc(calendarLabel(item))} · ${esc(calendarItemTime(item))}</small><span class="cal-entry-meta">${item.meet_url?'Online · ':''}${esc(item.location||'')}${response&&response!=='unanswered'?` · ${esc({going:'Going',maybe:'Maybe',not_going:'Can’t go'}[response]||response)}`:''}${isPast?' · '+pastLabel:''}${conflicts.has(calendarKey(item))?' · Overlaps another item':''}</span></span><span aria-hidden="true">↗</span></button>`;
}
function calendarMonthMarkup(entries,conflicts){
  const year=calendarSelected.getFullYear(),month=calendarSelected.getMonth(),first=new Date(year,month,1),offset=(first.getDay()-calendarPreferences.weekStart+7)%7,gridStart=calendarAddDays(first,-offset),selected=calendarDayKey(calendarSelected),today=calendarDayKey(new Date());
  const cells=Array.from({length:42},(_,index)=>{
    const date=calendarAddDays(gridStart,index),key=calendarDayKey(date),items=calendarBetween(entries,calendarStartDay(date),calendarAddDays(calendarStartDay(date),1)),outside=date.getMonth()!==month;
    return `<div class="cal-cell ${outside?'outside':''} ${key===today?'today':''} ${key===selected?'selected':''}"><div class="cal-cell-top"><button class="cal-date" data-action="calendarDay" data-date="${key}" aria-label="${esc(date.toLocaleDateString(undefined,{dateStyle:'full'}))}, ${items.length} items" aria-pressed="${key===selected}" ${key===today?'aria-current="date"':''}>${date.getDate()}</button>${items.length?`<span class="cal-day-count" aria-hidden="true">${items.length}</span>`:''}</div><div class="cal-items">${items.slice(0,calendarPreferences.compact?2:3).map(item=>`<button class="cal-chip ${item.kind} ${conflicts.has(calendarKey(item))?'has-conflict':''}" data-action="calendarItem" data-kind="${item.kind}" data-id="${esc(item.id)}" title="${esc(calendarLabel(item)+': '+item.title+' · '+calendarItemTime(item))}" aria-label="${esc(calendarLabel(item)+': '+item.title+' · '+calendarItemTime(item))}">${esc(item.title)}</button>`).join('')}${items.length>(calendarPreferences.compact?2:3)?`<button class="cal-more" data-action="calendarDay" data-date="${key}">+${items.length-(calendarPreferences.compact?2:3)} more</button>`:''}</div></div>`;
  }).join('');
  return `<div class="cal-board"><div class="cal-weekdays">${Array.from({length:7},(_,i)=>new Date(2026,0,4+(i+calendarPreferences.weekStart)%7).toLocaleDateString(undefined,{weekday:'short'})).map(day=>`<span>${esc(day)}</span>`).join('')}</div><div class="cal-grid">${cells}</div></div>`;
}
function calendarListMarkup(items,conflicts,start){
  const size=30,pages=Math.max(1,Math.ceil(items.length/size));calendarAgendaPage=Math.min(calendarAgendaPage,pages-1);
  const visible=items.slice(calendarAgendaPage*size,(calendarAgendaPage+1)*size),groups=new Map();
  for(const item of visible){const key=calendarDayKey(new Date(item.starts_at)<start?start:item.starts_at);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
  return `<div class="cal-list-board">${visible.length?[...groups].map(([key,rows])=>`<section class="cal-list-day"><h3>${esc(calendarParseDay(key).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}))}</h3>${rows.map(item=>calendarEntryCard(item,conflicts)).join('')}</section>`).join(''):empty('No matching items in this period','Try another date or clear a filter.')}<div class="cal-list-pager"><small>${items.length} matching ${items.length===1?'item':'items'}</small>${pages>1?`<div><button class="button button-outline button-sm" data-action="calendarPage" data-offset="-1" ${calendarAgendaPage===0?'disabled':''}>Previous</button><span>${calendarAgendaPage+1} / ${pages}</span><button class="button button-outline button-sm" data-action="calendarPage" data-offset="1" ${calendarAgendaPage===pages-1?'disabled':''}>Next</button></div>`:''}</div></div>`;
}
function calendarBoardMarkup(entries,visible,conflicts,range){
  if(calendarView==='month')return calendarMonthMarkup(entries,conflicts);
  if(calendarView==='week')return `<div class="cal-week-board">${Array.from({length:7},(_,i)=>{const day=calendarAddDays(range.start,i),key=calendarDayKey(day),rows=calendarBetween(entries,day,calendarAddDays(day,1));return `<section class="cal-week-day ${key===calendarDayKey(new Date())?'is-today':''}"><button class="cal-week-heading" data-action="calendarDay" data-date="${key}" data-view="day"><span>${esc(day.toLocaleDateString(undefined,{weekday:'short'}))}</span><strong>${day.getDate()}</strong><small>${rows.length} items</small></button>${rows.slice(0,6).map(item=>calendarEntryCard(item,conflicts)).join('')}${rows.length>6?`<button class="text-button" data-action="calendarDay" data-date="${key}" data-view="day">View all ${rows.length} →</button>`:!rows.length?'<p class="cal-quiet">No plans</p>':''}</section>`;}).join('')}</div>`;
  if(calendarView==='year')return `<div class="cal-year-board">${Array.from({length:12},(_,month)=>{const start=new Date(calendarSelected.getFullYear(),month,1),end=new Date(calendarSelected.getFullYear(),month+1,1),rows=calendarBetween(entries,start,end);return `<button class="cal-year-month ${month===new Date().getMonth()&&start.getFullYear()===new Date().getFullYear()?'is-today':''}" data-action="calendarDay" data-date="${calendarDayKey(start)}" data-view="month"><span>${esc(start.toLocaleDateString(undefined,{month:'long'}))}</span><strong>${rows.length}</strong><small>${rows.length===1?'scheduled item':'scheduled items'}</small><p>${esc(rows[0]?.title||'Room for your next plan')}${rows.length>1?` +${rows.length-1} more`:''}</p></button>`;}).join('')}</div>`;
  return calendarListMarkup(visible,conflicts,range.start);
}
function calendarPage(){
  const entries=calendarFilteredEntries(),range=calendarRange(),visible=calendarBetween(entries,range.start,range.end),conflicts=calendarConflicts(visible),dayStart=calendarStartDay(calendarSelected),selectedItems=calendarBetween(entries,dayStart,calendarAddDays(dayStart,1)),upcoming=entries.filter(item=>calendarDisplayEnd(item)>=new Date()).slice(0,4),prefs=calendarPreferences;
  const availableKinds=Object.entries(calendarKinds).filter(([kind])=>kind!=='meeting'||founder()),kindOptions=availableKinds.map(([value,label])=>`<label class="cal-check"><input id="calendarKind-${value}" type="checkbox" data-calendar-setting="kinds" value="${value}" ${prefs.kinds.includes(value)?'checked':''}><span><i class="cal-dot ${value}" aria-hidden="true"></i>${label}</span></label>`).join('');
  const toggle=(key,label)=>`<label class="cal-check"><input id="calendarSetting-${key}" type="checkbox" data-calendar-setting="${key}" ${prefs[key]?'checked':''}><span>${label}</span></label>`;
  const selectSetting=(key,label,options)=>`<label class="cal-select"><span>${label}</span><select id="calendarSetting-${key}" data-calendar-setting="${key}">${options.map(([value,text])=>`<option value="${esc(value)}" ${String(prefs[key])===String(value)?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
  const activeFilters=availableKinds.filter(([kind])=>!prefs.kinds.includes(kind)).length+[prefs.mine,prefs.online,prefs.hidePast,prefs.track!=='all',prefs.response!=='all',!!calendarSearch.trim()].filter(Boolean).length;
  const title=calendarView==='year'?String(calendarSelected.getFullYear()):calendarView==='month'?calendarSelected.toLocaleDateString(undefined,{month:'long',year:'numeric'}):calendarView==='day'?calendarSelected.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}):`${range.start.toLocaleDateString(undefined,{month:'short',day:'numeric'})} – ${calendarAddDays(range.end,-1).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}`;
  const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Your local time';
  return `${head('YOUR WORKSPACE','Calendar','Move through your dates, see your commitments and keep practical work on track.',admin()?'<button class="button" data-action="calendarCreate">+ Schedule event</button>':'')}
  <section class="calendar-workspace ${prefs.compact?'is-compact':''}" aria-label="SPACE calendar">
  <div class="cal-toolbar"><div><h2 id="calendarPeriodTitle" aria-live="polite">${esc(title)}</h2><p class="subtle">${visible.length} matching ${visible.length===1?'item':'items'} · ${esc(timezone)}</p></div><div class="cal-nav"><button class="button button-outline button-sm" data-action="calendarToday">Today</button><button class="cal-arrow" data-action="calendarPrev" aria-label="Previous ${calendarView==='agenda'?'30 days':calendarView}">‹</button><button class="cal-arrow" data-action="calendarNext" aria-label="Next ${calendarView==='agenda'?'30 days':calendarView}">›</button><label class="cal-date-jump"><span class="sr-only">Go to date</span><input id="calendarJump" type="date" min="1900-01-01" max="2100-12-31" value="${calendarDayKey(calendarSelected)}" title="Go to date"></label></div></div>
  <div class="cal-control-row"><div class="cal-view-switch" role="group" aria-label="Calendar view">${calendarViews.map(view=>`<button class="${view===calendarView?'selected':''}" data-action="calendarView" data-view="${view}" aria-pressed="${view===calendarView}">${view[0].toUpperCase()+view.slice(1)}</button>`).join('')}</div><form id="calendarSearchForm" class="cal-search" role="search"><label class="sr-only" for="calendarSearch">Search calendar titles, details and locations</label><input id="calendarSearch" name="search" type="search" placeholder="Search plans…" value="${esc(calendarSearch)}"><button class="button button-outline button-sm" type="submit">Search</button></form></div>
  <div class="cal-utilities"><details class="cal-filter-panel"><summary>Filters${activeFilters?` <span>${activeFilters} active</span>`:''}</summary><div class="cal-filter-body"><fieldset><legend>Show on the calendar</legend>${kindOptions}</fieldset><fieldset><legend>Your commitments</legend>${toggle('mine','My schedule only')}${toggle('online','Online sessions only')}${toggle('hidePast','Upcoming & ongoing only')}${selectSetting('track','Learning track',[['all','All tracks'],...courseTracks.map(t=>[t.name,t.name])])}${selectSetting('response','Attendance',[['all','All responses'],['going','Going'],['maybe','Maybe'],['not_going','Can’t go'],['unanswered','Not answered']])}</fieldset><fieldset><legend>Display</legend>${selectSetting('weekStart','Week starts on',[[1,'Monday'],[0,'Sunday']])}${toggle('compact','Compact month layout')}<small>Your choices are saved on this device.</small></fieldset><button class="text-button" data-action="calendarReset">Clear search & filters</button></div></details>
  <details class="cal-tool-panel"><summary>Date & export tools</summary><div class="cal-tools-body"><label class="cal-select"><span>Jump to month</span><input id="calendarMonthJump" type="month" min="1900-01" max="2100-12" value="${calendarDayKey(calendarSelected).slice(0,7)}"></label><label class="cal-select"><span>Jump to year</span><input id="calendarYearJump" type="number" min="1900" max="2100" step="1" value="${calendarSelected.getFullYear()}"></label><button class="button button-outline button-sm" data-action="calendarNextItem">Next scheduled item</button><button class="button button-outline button-sm" data-action="calendarExport" ${visible.length?'':'disabled'}>Export this view (.ics)</button><button class="button button-outline button-sm" data-action="calendarPrint">Print this view</button><button class="button button-outline button-sm" data-action="calendarCopyDate">Copy date link</button></div></details>
  <details class="cal-help-panel"><summary>Keyboard shortcuts</summary><p><kbd>T</kbd> Today · <kbd>[</kbd> Previous period · <kbd>]</kbd> Next period · <kbd>M</kbd> Month · <kbd>W</kbd> Week · <kbd>D</kbd> Day · <kbd>A</kbd> Agenda · <kbd>Y</kbd> Year · <kbd>/</kbd> Search. On a date, use arrow keys to move and Home / End to reach either end of the week.</p></details></div>
  ${activeFilters?`<div class="cal-filter-status" role="status">${visible.length} results in this period with ${activeFilters} active ${activeFilters===1?'filter':'filters'}. <button class="text-button" data-action="calendarReset">Clear filters</button></div>`:''}
  ${conflicts.size?`<div class="cal-conflict-notice" role="status">${conflicts.size} of your sessions overlap in this period. Open their details to check the times.</div>`:''}
  <div class="cal-layout">${calendarBoardMarkup(entries,visible,conflicts,range)}<aside class="cal-agenda"><div class="cal-agenda-header"><span class="eyebrow">SELECTED DATE</span><h3>${esc(calendarSelected.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}))}</h3>${admin()?'<button class="text-button" data-action="calendarCreate">+ Add event on this date</button>':''}</div>${selectedItems.length?selectedItems.slice(0,12).map(item=>calendarEntryCard(item,conflicts)).join(''):empty('Nothing scheduled','Choose another date or clear a filter.')}${selectedItems.length>12?`<button class="text-button" data-action="calendarView" data-view="day">View all ${selectedItems.length} items →</button>`:''}<h3 class="cal-upcoming-title">Next on your calendar</h3>${upcoming.length?upcoming.map(item=>`<div class="cal-upcoming-row"><small>${esc(date(item.starts_at))}</small>${calendarEntryCard(item,conflicts)}</div>`).join(''):empty('No upcoming matches','New plans will appear here when scheduled.')}<div class="cal-page-links"><a class="link" href="#events">Club events →</a><a class="link" href="#courses">My learning →</a>${teacher()?'<a class="link" href="#teaching">Teaching studio →</a>':''}</div></aside></div>
  <div class="cal-print-list" id="calendarPrintList"></div><div class="cal-legend">${availableKinds.map(([kind,label])=>`<span><i class="cal-dot ${kind}"></i>${label}</span>`).join('')}<span>Completed task and learner course deadlines are removed automatically.</span></div></section>`;
}
function prepareCalendarPrint(){
  const list=$('#calendarPrintList');if(!list||page!=='calendar'||!clubAccess())return;
  const range=calendarRange(),items=calendarBetween(calendarFilteredEntries(),range.start,range.end);
  list.innerHTML=`<h3>Items in this view</h3>${items.map(item=>`<article><strong>${esc(item.title)}</strong><small>${esc(calendarLabel(item))} · ${esc(dateTime(item.starts_at))} · ${esc(calendarItemTime(item))}</small><small>${esc(item.location||'')}${item.meet_url?' · '+esc(item.meet_url):''}</small></article>`).join('')}`;
}
function calendarDetailTools(item){return `<div class="cal-detail-actions"><button class="button button-outline button-sm" data-action="calendarGoogleItem" data-kind="${item.kind}" data-id="${esc(item.id)}">Add to Google Calendar</button><button class="button button-outline button-sm" data-action="calendarIcsItem" data-kind="${item.kind}" data-id="${esc(item.id)}">Download ICS</button></div>`;}
function calendarItem(kind,id){
  const item=calendarEntries().find(row=>row.kind===kind&&row.id===id);if(!item)return;
  const timing=`<p class="cal-detail-time">${esc(dateTime(item.starts_at))} · ${esc(calendarItemTime(item))}</p>`;
  if(item.assignment_id)return modal(`<span class="eyebrow">CLASSWORK DEADLINE</span><h2>${esc(item.title)}</h2>${timing}<p class="learning-preserve-lines">${esc(item.description)}</p><button class="button" data-action="focusCourse" data-id="${esc(item.course_id)}" data-view="classwork">Open classwork →</button>${teacher()?'<a class="button button-outline" href="#teaching">Teaching studio →</a>':''}${calendarDetailTools(item)}`);
  if(['course','course_due'].includes(kind)){
    const enrolled=(cache.course_enrollments||[]).some(e=>e.course_id===id&&e.learner_id===session?.user.id);
    return modal(`<span class="eyebrow">${kind==='course_due'?'COURSE DEADLINE':'PRACTICAL WORKSHOP'}</span><h2>${esc(item.title)}</h2>${timing}<p>${esc(item.description||'Build and test a practical project with your teacher.')}</p><div class="meta"><span>${esc(courseTrackFor(item))}</span>${item.instructor_id?`<span>Teacher: ${esc(memberName(item.instructor_id))}</span>`:''}</div>${courseTimeline((cache.courses||[]).find(course=>course.id===id),enrolled)}${kind==='course_due'?'<p class="subtle">Project submissions remain open after the deadline.</p>':''}<div class="cal-detail-actions"><button class="button" data-action="focusCourse" data-id="${esc(id)}">${enrolled?'Open my classroom':'View workshop'} →</button>${item.instructor_id===session?.user.id&&teacher()?'<a class="button button-outline" href="#teaching" data-action="calendarTeaching">Teaching studio →</a>':''}${item.meet_url?`<a class="button" href="${esc(cleanUrl(item.meet_url))}" target="_blank" rel="noopener noreferrer">Join session ↗</a>`:''}</div>${calendarDetailTools(item)}`);
  }
  if(kind==='task')return modal(`<span class="eyebrow">PROJECT TASK DEADLINE</span><h2>${esc(item.title)}</h2>${timing}<p>${esc(item.description||'Check the project plan for more details.')}</p><button class="button" data-action="calendarProject" data-id="${esc(item.project_id)}">View project →</button>${calendarDetailTools(item)}`);
  modal(`<span class="eyebrow">${kind==='meeting'?'FOUNDER MEETING':'CLUB EVENT'}</span><h2>${esc(item.title)}</h2>${timing}<p>${esc(item.description||'Details to follow.')}</p><div class="meta"><span>${esc(item.location||'Location to follow')}</span></div>${rsvpControls(kind==='meeting'?'meeting':'event',id)}<div class="cal-detail-actions">${item.meet_url?`<a class="button" href="${esc(cleanUrl(item.meet_url))}" target="_blank" rel="noopener noreferrer">Join Google Meet ↗</a>`:''}</div>${calendarDetailTools(item)}`);
}
function calendarIcs(items){
  const encode=value=>String(value||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const utc=value=>new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const fold=line=>{let result='',current='',bytes=0;for(const char of line){const point=char.codePointAt(0),length=point<128?1:point<2048?2:point<65536?3:4;if(bytes+length>75){result+=current+'\r\n';current=' ';bytes=1;}current+=char;bytes+=length;}return result+current;};
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SPACE//Club Calendar//EN','CALSCALE:GREGORIAN'];
  for(const item of items){
    if(!item.starts_at||!Number.isFinite(new Date(item.starts_at).getTime()))continue;
    lines.push('BEGIN:VEVENT',`UID:${encode(calendarKey(item))}@space.club`,`DTSTAMP:${utc(new Date())}`,`DTSTART:${utc(item.starts_at)}`,`DTEND:${utc(calendarEnd(item))}`,`SUMMARY:${encode(item.title)}`,`DESCRIPTION:${encode([item.description,item.meet_url].filter(Boolean).join('\n'))}`,`LOCATION:${encode(item.location||item.meet_url)}`,'END:VEVENT');
  }
  lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
}
function calendarDownload(items,filename='space-calendar.ics'){
  if(!items.length)return show('There are no matching items to export.');
  const url=URL.createObjectURL(new Blob([calendarIcs(items)],{type:'text/calendar;charset=utf-8'})),anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function announcements() {
  const list=cache.announcements||[];
  return `${head('CLUB ACTIVITIES','Announcements','Read important club updates, deadlines and opportunities.',admin()?button('+ Post announcement','announcementForm'):'')}
  <div class="grid">${list.length?list.map(a=>`<div class="card"><div class="row"><span class="tag ${a.priority==='urgent'?'gold':''}">${esc(a.priority)}</span><span class="subtle">${date(a.created_at)}</span></div><h3 style="margin-top:15px">${esc(a.title)}</h3><p class="detail">${esc(a.body)}</p>${admin()?`<div class="card-footer"><span>Published club alert</span><button class="text-button alert-delete" type="button" data-action="deleteAnnouncement" data-id="${esc(a.id)}">Delete alert</button></div>`:''}</div>`).join(''):empty('No alerts yet','Official updates will appear here.')}</div>`;
}

let privacyRequestLoading=false;
async function loadPrivacyRequests(){
  if(!db||!session||privacyRequestLoading)return;
  privacyRequestLoading=true;
  const userId=session.user.id;
  try{
    const data=await readRecords('privacy_requests');
    if(session?.user.id!==userId)return;
    cache.privacy_requests=data||[];privacyReady=true;
    if(page==='privacy')render();
  }catch(error){console.error('Privacy requests',error);}
  finally{privacyRequestLoading=false;}
}
const privacyRequestLabel=type=>type==='account_removal'?'Account and data removal':'Specific content removal';
function privacyRequestCard(request,adminView=false){
  const status=request.status.replace('_',' '),open=request.status==='open',reviewing=request.status==='in_review';
  const owner=(cache.profiles||[]).find(p=>p.id===request.requester_id);
  return `<article class="card privacy-request"><div class="row"><span class="tag ${open||reviewing?'gold':'blue'}">${esc(status)}</span><small class="subtle">${dateTime(request.created_at)}</small></div>
    <h3>${esc(privacyRequestLabel(request.request_type))}</h3>
    ${adminView?`<p class="subtle">From ${esc(owner?.full_name|| (request.requester_id?'Member':'Account removed'))} · Auth user ID ${esc(request.requester_auth_id||'Removed')} · Request ${esc(request.id)}</p>`:''}
    ${request.details?`<p class="profile-bio">${esc(request.details)}</p>`:''}
    ${request.review_note?`<p class="privacy-review-note"><strong>Administrator response:</strong> ${esc(request.review_note)}</p>`:''}
    ${adminView&&(open||reviewing)?`<div class="profile-buttons">${open?`<button class="button button-outline button-sm" data-action="reviewPrivacy" data-status="in_review" data-id="${esc(request.id)}">Start review</button>`:request.request_type==='account_removal'&&request.requester_id?'<span class="hint">Complete after account removal.</span>':`<button class="button button-sm" data-action="reviewPrivacy" data-status="completed" data-id="${esc(request.id)}">Mark completed</button>`}<button class="button button-outline button-sm" data-action="reviewPrivacy" data-status="declined" data-id="${esc(request.id)}">Decline with reason</button></div>`:''}</article>`;
}
function privacy() {
  if(session&&!approved()&&!privacyReady&&!privacyRequestLoading)void loadPrivacyRequests();
  const requests=(cache.privacy_requests||[]),myRequests=requests.filter(r=>r.requester_id===session?.user.id);
  const adminRequests=admin()?requests.filter(r=>r.status==='open'||r.status==='in_review'):[];
  return `${head('CLUB TRUST','Privacy & conduct','Decide how your profile appears and ask an administrator to handle your data.')}
  <div class="grid grid-2"><div class="card"><h3>Who can see your information?</h3><p>Listed profiles show approved club members your name, headline, bio, background, skills and approximate online status. Set your profile to private to remove it from other members’ directory and profile search. Administrators can still see it. A teacher assigned to a workshop you join can see your name in that workshop’s student roster, even if your profile is private. Existing direct messages remain available to their participants. Posts, replies and files you already shared remain visible where you shared them. Published founder bios are separate public content.</p></div>
  <div class="card"><h3>Location and avatars</h3><p>SPACE Map starts with your location hidden. You choose selected approved club members, an approximate area or precise position, and a 15-minute, one-hour or two-hour expiry. Updates run only while the map is open; the last position stays shared until you stop it or it expires. Administrators have no special access to members’ positions. Avatars are optional and your original photo remains available.</p>${clubAccess()?'<a href="#space-map">Manage location sharing →</a>':''}</div><div class="card"><h3>What can you share?</h3><p>Share work you have permission to distribute. Do not upload passwords, private member records, personal contact lists or copyrighted files without permission. Shared club files are available to approved members.</p></div>
  <div class="card"><h3>Community conduct</h3><p>Keep feedback constructive and relevant to engineering work. Credit sources and collaborators. Use the Report button when a message, article or document needs administrator review.</p></div>
  <div class="card"><h3>Accounts and decisions</h3><p>New members apply after verifying their email. Administrators review applications. An account or content removal request starts a manual review; submitting one does not instantly delete anything. An administrator must also handle uploaded files and connected records.</p></div></div>
  ${session?`<div class="section-heading"><h2>My privacy controls</h2></div>
    ${'profile_visibility' in (me||{})?`<form class="card privacy-settings form-stack privacy-editor" data-kind="profileVisibility"><h3>Profile visibility</h3><p>Private hides your member profile from other members. You, administrators and teachers of workshops you join can see your name in their student roster.</p><div class="field"><label for="profile_visibility">Show my profile to</label><select id="profile_visibility" name="profile_visibility"><option value="club" ${me.profile_visibility==='club'?'selected':''}>Approved club members</option><option value="private" ${me.profile_visibility==='private'?'selected':''}>Private (course teachers see my name)</option></select></div><button class="button" type="submit">Save visibility</button></form>`:communityNotice()}
    ${privacyReady?`<div class="grid grid-2 privacy-request-layout"><form class="card form-stack privacy-editor" data-kind="privacyRequest"><h3>Request account or content removal</h3><p>Tell an administrator what you want removed. They will review the request and record a response here.</p><div class="field"><label for="request_type">Request type</label><select name="request_type" id="request_type"><option value="account_removal">Remove my account and associated data</option><option value="content_removal">Remove specific content I shared</option></select></div><div class="field"><label for="request_details">Details (optional for account removal)</label><textarea id="request_details" name="details" maxlength="2000" placeholder="For content removal, describe the posts or files you mean."></textarea></div><button class="button" type="submit">Send request</button></form><div class="card"><h3>What happens next?</h3><p>Your request appears in the administrator’s private queue. The administrator reviews it, removes the applicable information using Supabase administration tools, and records the outcome. Content posted by others and records that must be retained may need separate review.</p><p class="hint">Only you and administrators can see your request and its response.</p></div></div><div class="section-heading"><h2>My requests</h2></div><div class="grid grid-2">${myRequests.length?myRequests.map(r=>privacyRequestCard(r)).join(''):empty('No privacy requests yet','Requests you send will appear here.')}</div>`:communityNotice()}
    ${admin()&&privacyReady?`<div class="section-heading" id="privacy-admin-queue"><h2>Administrator queue</h2><p>${adminRequests.length} awaiting action</p></div><div class="grid grid-2">${adminRequests.length?adminRequests.map(r=>privacyRequestCard(r,true)).join(''):empty('No open requests','Member privacy requests will appear here.')}</div>`:''}`:'<div class="notice" style="margin-top:22px">Sign in to manage your profile or send a request to an administrator.</div>'}`;
}
function feed() {
  if(!feedReady)return head('COMMUNITY','Member feed','Member projects, questions and progress.')+communityNotice();
  const posts=(cache.activity_posts||[]).slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  const updates=[...(cache.announcements||[]).map(a=>({title:a.title,at:a.created_at,kind:'Alert',page:'announcements'})),...posts.map(p=>({title:p.title||memberName(p.author_id)+' shared an update',at:p.created_at,kind:'Post',id:p.id}))].sort((a,b)=>new Date(b.at)-new Date(a.at)).slice(0,6);
  const recentNews=(cache.news_posts||[]).filter(n=>n.status==='published').slice(0,5);
  const people=(cache.profiles||[]).filter(p=>p.membership_status==='approved'&&p.role!=='investor'&&p.last_seen_at).sort((a,b)=>new Date(b.last_seen_at)-new Date(a.last_seen_at)).slice(0,10);
  return `${head('COMMUNITY','Member feed','Share a build update, ask for feedback and reply to member posts.')}
  <div class="feed-layout">
    <aside class="feed-rail"><section class="card feed-side"><div class="row"><h2>Recent stories</h2><a class="link" href="#news">See all</a></div>${recentNews.length?recentNews.map(n=>`<a class="feed-story" href="${esc(cleanUrl(n.url))}" target="_blank" rel="noopener noreferrer"><span class="feed-story-icon">◈</span><span><strong>${esc(n.title)}</strong><small>${esc(n.category)}</small></span></a>`).join(''):empty('No stories yet','Share a technology article for review.')}</section><section class="card feed-side"><h2>Explore together</h2><p>Find the right space for a deeper discussion.</p><a class="feed-shortcut" href="#projects">▥ &nbsp; Project plans →</a><a class="feed-shortcut" href="#channels">▣ &nbsp; Member channels →</a><a class="feed-shortcut" href="#events">▦ &nbsp; Club events →</a></section></aside>
    <section class="feed-main" aria-label="Member posts"><div class="card feed-composer">${memberAvatar(session.user.id)}<button class="feed-composer-prompt" data-action="feedPostForm">What are you building, ${esc(me?.full_name?.split(' ')[0]||'member')}?</button>${button('Share update','feedPostForm','button-sm')}</div>${feedError?`<div class="notice">${esc(feedError)} <button class="text-button" data-action="reloadFeed">Retry</button></div>`:''}<div class="feed-posts">${posts.length?posts.map(feedPostCard).join(''):feedLoading?empty('Loading posts','Fetching this page of club activity…'):empty('Start the conversation','Share a project milestone, question or useful resource with the club.')}</div>${feedTotal>30?`<div class="records-toolbar"><small class="subtle">Posts ${feedPage*30+1}–${Math.min(feedTotal,feedPage*30+30)} of ${feedTotal}</small><div class="records-actions"><button class="button button-outline button-sm" data-action="feedPrev" ${feedPage===0||feedLoading?'disabled':''}>← Newer</button><button class="button button-outline button-sm" data-action="feedNext" ${(feedPage+1)*30>=feedTotal||feedLoading?'disabled':''}>Older →</button></div></div>`:''}</section>
    <aside class="feed-rail"><section class="card feed-side"><h2>Latest updates</h2>${updates.length?updates.map(u=>`<div class="feed-update"><span class="feed-update-mark">${u.kind==='Alert'?'◈':'▧'}</span><div>${u.id?`<button class="text-button" data-action="jumpPost" data-id="${esc(u.id)}">${esc(u.title)}</button>`:`<a class="link" href="#${esc(u.page)}">${esc(u.title)}</a>`}<small>${dateTime(u.at)} · ${esc(u.kind)}</small></div></div>`).join(''):empty('No updates yet','New activity appears here.')}</section><section class="card feed-side"><h2>Recently active members</h2><div class="feed-people">${people.length?people.map(p=>`<div class="feed-person" title="${esc(p.full_name)}">${memberAvatar(p.id)}<span>${esc(p.full_name)}</span>${Date.now()-new Date(p.last_seen_at)<65000?'<i class="online-dot"></i>':''}</div>`).join(''):empty('No recent activity','Members appear here after signing in.')}</div><a class="link" href="#members">View directory →</a></section></aside>
  </div>`;
}
function feedPostCard(p) {
  const comments=(cache.activity_comments||[]).filter(c=>c.post_id===p.id).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  const roots=comments.filter(c=>!c.parent_id);
  const likes=(cache.activity_likes||[]).filter(l=>l.post_id===p.id);
  const liked=likes.some(l=>l.user_id===session?.user.id);
  const doc=(cache.documents||[]).find(d=>d.id===p.document_id);
  let domain='';try{domain=p.link_url?new URL(p.link_url).hostname.replace(/^www\./,''):'';}catch{}
  const photo=mediaUrl(p.image_path);
  return `<article class="card feed-post" id="post-${esc(p.id)}"><div class="feed-post-head">${memberAvatar(p.author_id)}<div><strong>${esc(memberName(p.author_id))} ${roleBadge((cache.profiles||[]).find(x=>x.id===p.author_id))}</strong><small>${dateTime(p.created_at)}${p.edited_at?' · edited':''}</small></div>${p.author_id===session?.user.id||admin()?`<div class="feed-post-menu">${p.author_id===session?.user.id?`<button class="text-button" data-action="editFeedPost" data-id="${esc(p.id)}">Edit</button>`:''}<button class="text-button" data-action="removeFeedPost" data-id="${esc(p.id)}">Remove</button></div>`:''}</div>${mediaReady?`<span class="tag blue feed-category">${esc(p.category||'Project update')}</span>`:''}${p.title?`<h2 class="feed-post-title">${esc(p.title)}</h2>`:''}<p class="feed-body">${esc(p.body)}</p>
    ${photo?`<a href="${esc(photo)}" data-action="viewImage" data-media-path="${esc(p.image_path)}" data-caption="Image shared by ${esc(memberName(p.author_id))}" target="_blank" rel="noopener noreferrer" aria-label="View shared image full screen"><img class="feed-photo" src="${esc(photo)}" loading="lazy" alt="Image shared by ${esc(memberName(p.author_id))}"></a>`:''}
    ${p.link_url?`<a class="feed-link" href="${esc(cleanUrl(p.link_url))}" target="_blank" rel="noopener noreferrer"><span class="feed-link-art">↗</span><span><small>${esc(domain)}</small><strong>${esc(p.link_url)}</strong></span></a>`:''}
    ${doc?`<button class="feed-file" data-action="downloadDoc" data-id="${esc(doc.id)}">▤ &nbsp; ${esc(doc.title)} <small>Open document ↗</small></button>`:''}
    <div class="feed-post-actions"><button class="feed-action ${liked?'selected':''}" data-action="likeFeedPost" data-id="${esc(p.id)}" aria-label="${liked?'Unlike':'Like'} post">${liked?'♥':'♡'} ${likes.length} Likes</button><span>◌ ${comments.length} Comments</span><button class="feed-action" data-action="report" data-type="post" data-id="${esc(p.id)}">Report</button></div>
    <div class="feed-comments">${roots.slice(-2).map(c=>feedCommentRow(c,comments)).join('')}${roots.length>2?`<button class="text-button" data-action="allFeedComments" data-id="${esc(p.id)}">View all ${comments.length} comments and replies</button>`:''}</div>
    <form class="feed-comment-form" data-post="${esc(p.id)}">${memberAvatar(session.user.id)}<label class="sr-only" for="comment-${esc(p.id)}">Comment on post</label><input id="comment-${esc(p.id)}" name="body" maxlength="1000" placeholder="Add a helpful comment…" required><button class="button button-sm" type="submit">Reply</button></form></article>`;
}
function feedCommentRow(c,all){
  const replies=all.filter(x=>x.parent_id===c.id);
  const one=x=>`<div class="feed-comment ${x.parent_id?'nested':''}">${memberAvatar(x.author_id)}<div><strong>${esc(memberName(x.author_id))}</strong><span>${esc(x.body)}</span><small>${dateTime(x.created_at)}${!x.parent_id?` · <button class="text-button" data-action="replyFeedComment" data-id="${esc(x.id)}">Reply</button>`:''}</small></div></div>`;
  return `<div class="feed-thread">${one(c)}${replies.map(one).join('')}</div>`;
}
function application() {
  if(!session)return head('JOIN SPACE','Membership application','Sign in to apply.')+button('Member sign in','login');
  if(!('membership_status' in me))return head('JOIN SPACE','Membership application','The approval upgrade has not yet been activated.')+communityNotice();
  const status=me.membership_status;
  return `${head('JOIN SPACE','Account application','Tell the club how you want to contribute.')}
  <div class="notice">Applying as: <strong>${esc(me.application_type||'member')}</strong> · Status: <strong>${esc(status.toUpperCase())}</strong>. ${status==='approved'?'Your access is open.':status==='rejected'?'An administrator did not approve this application. You may update your details and contact the team for clarification.':status==='suspended'?'Your membership has been paused. Please contact a club administrator.':'An administrator will review your application.'}</div>
  ${status==='approved'?`<p style="margin-top:20px"><a href="${investor()?'#investor-portal':'#home'}" class="button">Open ${investor()?'investor portal':'workspace'} →</a></p>`:status==='suspended'?'<p class="subtle">Contact a club administrator to review your access.</p>':`<form id="editor" data-kind="application" class="form-stack card application-form" style="margin-top:20px">${roleReady?select('I am applying as','application_type',['member','teacher','founder','investor'],me.application_type||pendingType):''}${field('Full name','full_name','text',me.full_name||'')}${field('Background / organization','programme','text',me.programme||'')}${field('Skills or interests','skills','text',me.skills||'',false)}${area('Why do you want to join or partner with SPACE? (optional)','application_reason',me.application_reason||'',false)}${learningChoicesReady?learningTrackCheckboxes(ownLearningTracks,'Choose the courses you want to learn','Select one or more. You may choose all four. Investor applications can skip this step.'):''}<button class="button" type="submit">${status==='pending'?'Submit or update application':'Update application'}</button></form>`}`;
}
function applications() {
  if(!admin())return '';
  if(!enhancedReady)return head('ADMINISTRATION','Membership approvals','Review club membership.')+communityNotice();
  const applicants=applicationsOwner===session.user.id?applicationRows:[];
  const accounts=applicationsOwner===session.user.id?approvedAccountRows:[];
  return `${head('ADMINISTRATION','Membership approvals','Review verified applications, approve accounts and manage member roles.')}
    ${applicationsError?`<div class="notice">${esc(applicationsError)} <button class="text-button" data-action="reloadApplications">Retry</button></div>`:''}
    ${applicationVerificationError?`<div class="notice">${esc(applicationVerificationError)}</div>`:''}
    <div class="section-heading"><h2>Applications (${applicationTotal})</h2><p>All pending, rejected and suspended accounts, newest first.</p></div>
    <div class="grid grid-2">${applicants.length?applicants.map(p=>{const eligibility=applicationVerification.get(p.id),verified=eligibility?.verified,hasReason=!!p.application_reason?.trim();return `<div class="card"><div class="row"><span class="tag ${p.membership_status==='pending'?'gold':''}">${esc(p.membership_status)}</span><span class="tag blue">${esc(p.application_type||'member')}</span><small class="subtle">${date(p.created_at)}</small></div><h3 style="margin-top:14px">${esc(p.full_name)}</h3><div class="row"><span class="tag ${verified===true?'blue':'gold'}">${verified===true?'Email verified':verified===false?'Verify email first':'Email status unknown'}</span><span class="tag ${hasReason?'blue':'gray'}">${hasReason?'Reason provided':'Reason optional'}</span></div><p>${esc(p.programme||'Background not provided')}</p><p class="detail">${esc(p.application_reason||'No reason provided.')}</p><div class="card-footer"><span>${esc(p.skills||'')}</span><div class="application-actions"><button class="text-button" data-action="reviewMember" data-status="approved" data-id="${esc(p.id)}" ${verified!==true?'disabled':''}>Approve</button>${p.application_type==='member'&&['pending','rejected'].includes(p.membership_status)?`<button class="text-button" data-action="approveApplicantTeacher" data-id="${esc(p.id)}" ${verified!==true?'disabled':''}>Approve as teacher</button>`:''}<button class="text-button" data-action="reviewMember" data-status="rejected" data-id="${esc(p.id)}">Reject</button></div></div></div>`}).join(''):applicationsLoading?empty('Loading applications','Fetching this page of accounts…'):applicationTotal?empty('Page unavailable','Use Previous or retry loading.'):empty('No applications waiting','New accounts will appear here.')}</div>
    ${recordsPager('applications',applicationsPage,applicationTotal)}
    <div class="section-heading"><h2>Approved accounts (${approvedAccountTotal})</h2><p>Manage teacher and founder access or pause an account.</p></div><div class="profile-grid">${accounts.map(p=>`<div class="card person">${avatar(p.full_name,false,p.avatar_path)}<div><strong>${esc(p.full_name)}</strong>${roleBadge(p)}<small class="subtle">${esc(p.role)} · ${esc(p.handle||'')}</small>${p.role==='founder'&&'founder_teaching_enabled' in p?`<small class="subtle">Teaching ${p.founder_teaching_enabled?'enabled':'paused'}</small>`:''}</div><div class="person-actions">${learningHubReady?`<button class="button button-outline button-sm" data-action="accountRoleForm" data-id="${esc(p.id)}">Change role / teaching courses</button>`:''}${!learningHubReady&&p.role==='member'?`<button class="text-button" data-action="promoteTeacher" data-id="${esc(p.id)}">Make teacher</button>`:''}${!learningHubReady&&p.role==='teacher'&&'founder_teaching_enabled' in p?`<button class="text-button" data-action="assignFounderRole" data-id="${esc(p.id)}">Make founder</button>`:''}${p.role==='teacher'||p.role==='founder'&&p.founder_teaching_enabled?`<button class="text-button" data-action="viewTeacherProfile" data-id="${esc(p.id)}">Teaching details</button>`:''}${!learningHubReady&&p.role==='founder'&&'founder_teaching_enabled' in p?`<button class="text-button" data-action="toggleFounderTeaching" data-id="${esc(p.id)}">${p.founder_teaching_enabled?'Pause teaching':'Assign teaching'}</button><button class="text-button" data-action="removeFounderRole" data-id="${esc(p.id)}">Remove founder role</button>`:''}<button class="text-button" data-action="reviewMember" data-status="suspended" data-id="${esc(p.id)}">Suspend</button></div></div>`).join('')||empty('No approved accounts','Approved accounts will appear here.')}</div>${recordsPager('approvedAccounts',approvedAccountsPage,approvedAccountTotal)}`;
}
function adminDashboard(){
  if(!admin())return '';
  const profiles=cache.profiles||[],pending=profiles.filter(p=>p.membership_status==='pending');
  const reports=(cache.reports||[]).filter(r=>r.status==='open');
  const privacyQueue=(cache.privacy_requests||[]).filter(r=>['open','in_review'].includes(r.status));
  const inquiries=(cache.investor_inquiries||[]).filter(q=>q.status==='new');
  const posts=cache.activity_posts||[],projects=cache.projects||[];
  const exports=[['profiles','Applications & members'],['projects','Projects'],['events','Events'],['activity_posts','Activity posts'],['reports','Reports'],['investor_inquiries','Investor inquiries'],['audit_events','Audit log']];
  return `${head('ADMINISTRATION','Admin overview','Start with membership approvals, then check reports, club records and recent actions.', '<a class="button button-outline" href="#data-center">Open Data Center →</a>')}
  ${!roleReady?'<div class="notice">Run the roles and investors migration to enable applicant types and the investor portal.</div>':''}
  <div class="grid grid-4" data-bento="summary"><a class="stat dashboard-stat" href="#applications"><small>Pending applications</small><b>${adminPendingCount}</b><span>Review requests →</span></a><a class="stat dashboard-stat" href="#moderation"><small>Open reports</small><b>${reports.length}</b><span>Moderate content →</span></a><a class="stat dashboard-stat" href="#feed"><small>Recent activity posts</small><b>${posts.length}</b><span>View feed →</span></a><a class="stat dashboard-stat" href="#projects"><small>Projects</small><b>${projects.length}</b><span>View plans →</span></a></div>
  ${privacyQueue.length?`<div class="notice privacy-admin-notice"><strong>${privacyQueue.length} privacy ${privacyQueue.length===1?'request needs':'requests need'} review.</strong> <a href="#privacy">Open the administrator queue →</a></div>`:''}
  <div class="grid grid-2 admin-overview"><div class="card attention-panel ${adminPendingCount||reports.length||inquiries.length?'is-priority':''}"><h2>Needs attention</h2>${pending.slice(0,5).map(p=>`<div class="list-item"><span class="tag gold">${esc(p.application_type||'member')}</span><div><strong>${esc(p.full_name)}</strong><small>Applied ${date(p.created_at)}</small></div></div>`).join('')||`<p class="muted">${adminPendingCount?`${adminPendingCount} pending applications. Open Applications to review every page.`:'No pending applications.'}</p>`}${reports.length?`<p class="subtle">${reports.length} open ${reports.length===1?'report':'reports'} await review.</p>`:''}${inquiries.length?`<p class="subtle">${inquiries.length} new investor ${inquiries.length===1?'inquiry':'inquiries'} await review.</p>`:''}<div class="profile-buttons"><a class="button button-sm" href="#applications">Review applications</a><a class="button button-outline button-sm" href="#investor-portal">Investor portal</a></div></div>
  <div class="card"><h2>Club activity</h2><div class="admin-quick"><a href="#founder-room">Founder meetings <strong>${(cache.founder_meetings||[]).length} →</strong></a><a href="#events">Events <strong>${(cache.events||[]).length} →</strong></a><a href="#channels">Channels <strong>${(cache.channels||[]).length} →</strong></a><a href="#news">Technology stories <strong>${(cache.news_posts||[]).length} →</strong></a><a href="#library">Shared documents <strong>${(cache.documents||[]).length} →</strong></a></div><p class="hint">Private direct messages remain visible only to their participants.</p></div></div>
  <div class="section-heading"><h2>Download CSV</h2><p>Each CSV fetches all records you are authorized to see, in batches, when you click Download.</p></div><div class="card"><div class="export-actions">${exports.map(([key,label])=>`<button class="button button-outline button-sm" data-action="exportCsv" data-table="${key}">${esc(label)} CSV ↓</button>`).join('')}</div><p class="hint">CSV files exclude authentication records, direct messages and uploaded file contents. Preserve Storage files separately; use database backups for recovery.</p><div class="profile-buttons"><a class="link" href="https://github.com/Turkson225/Turk-Innovation-CLUB/blob/main/docs/backup_restore.md" target="_blank" rel="noopener noreferrer">Backup &amp; recovery guide ↗</a><a class="link" href="https://github.com/Turkson225/Turk-Innovation-CLUB/blob/main/docs/capacity_and_loading.md" target="_blank" rel="noopener noreferrer">Capacity &amp; connection guide ↗</a></div></div>
  <div class="section-heading"><h2>Recent administrator actions</h2></div><div class="card">${(cache.audit_events||[]).slice(0,8).map(a=>`<div class="list-item"><div><strong>${esc(a.action.replaceAll('_',' '))}</strong><small>${dateTime(a.created_at)} · ${esc(memberName(a.actor_id))}</small></div></div>`).join('')||'<p class="muted">No actions recorded yet.</p>'}</div>`;
}
function pushSettingsCard(){
  if(separateAccountTab)return '<div class="notice"><strong>Separate account tab</strong><p>Messages and updates appear in this account’s notification inbox. Device and lock-screen alerts continue to use your main SPACE account.</p></div>';
  const state=window.InnovateXPush?.state();
  const needsAttention=state?.supported&&!state.subscribed&&state.permission!=='denied'&&!!state.reason;
  const status=pushBusy?'Updating…':!state?.supported?state?.installed?'Unavailable on this browser':'Install the web app first':state.permission==='denied'?'Blocked in device settings':state.subscribed?'On for this device':needsAttention?'Needs attention':'Off for this device';
  const detail=!state?.supported?state?.installed?'This browser cannot receive web push. You can still open Notifications while the app is open.':'On iPhone, add SPACE to your Home Screen and open it from the app icon before enabling alerts. Other devices may support alerts directly in the browser.':state.permission==='denied'?'Allow SPACE notifications in your device or browser settings, then return here.':state.subscribed?'New club messages and updates can appear even while this app is closed. Your device controls lock-screen visibility.':needsAttention?state.reason:'Turn on device alerts for direct messages, mentions, replies and club updates. Message text will not appear in lock-screen previews.';
  const control=state?.supported&&state.permission!=='denied'?`<button class="button ${state.subscribed?'button-outline':''} button-sm" type="button" data-action="togglePush" ${pushBusy?'disabled':''}>${state.subscribed?'Turn off device alerts':'Enable device alerts'}</button>`:'';
  const guide=admin()&&needsAttention?'<a class="link" href="https://github.com/Turkson225/Turk-Innovation-CLUB/blob/main/supabase/PUSH_NOTIFICATIONS_SETUP.md" target="_blank" rel="noopener noreferrer">Notification setup guide ↗</a>':'';
  return `<div class="card push-settings"><span class="push-settings-icon" aria-hidden="true">${iconSvg('notifications')}</span><div><span class="eyebrow">PHONE &amp; DESKTOP</span><h2>Alerts on this device</h2><p>${esc(detail)}</p><strong class="push-status">${esc(status)}</strong>${guide}</div>${control}</div>`;
}
async function togglePushNotifications(){
  if(separateAccountTab||!clubAccess()||pushBusy||!window.InnovateXPush)return;
  const owner=session.user.id,client=window.InnovateXPush;
  pushBusy=true;
  // Calling subscribe here preserves the button's user gesture for the browser permission request.
  const operation=client.state().subscribed?client.unsubscribe(owner,db):client.subscribe(owner,db);
  if(page==='notifications')render();
  try{
    const next=await operation;
    if(session?.user.id!==owner)return;
    show(next.subscribed?'Device alerts enabled.':'Device alerts turned off.');
  }catch(error){
    if(session?.user.id===owner){const state=client.state();if(state.supported&&state.permission!=='denied')void guidance?.report('notifications',error,owner);fail(error);}
  }finally{pushBusy=false;if(session?.user.id===owner&&page==='notifications')render();}
}
function notifications() {
  return advancedNotifications();
  if(!enhancedReady)return head('CLUB INBOX','Notifications','Mentions and updates.')+communityNotice();
  const list=cache.notifications||[];
  const soon=(cache.events||[]).filter(e=>new Date(e.starts_at)>new Date()&&new Date(e.starts_at)-Date.now()<172800000);
  const founderSoon=founder()?(cache.founder_meetings||[]).filter(e=>new Date(e.starts_at)>new Date()&&new Date(e.starts_at)-Date.now()<172800000):[];
  const tasksSoon=(cache.project_tasks||[]).filter(t=>t.assignee_id===session?.user.id&&t.status!=='done'&&t.due_at&&new Date(t.due_at)>new Date()&&new Date(t.due_at)-Date.now()<172800000);
  return `${head('CLUB INBOX','Notifications','Mentions, replies, assignments and upcoming meetings.')}
    ${pushSettingsCard()}
    ${(soon.length||founderSoon.length||tasksSoon.length)?`<div class="notice"><strong>Coming up in the next 48 hours:</strong> ${[...soon,...founderSoon].map(e=>esc(e.title)+' · '+dateTime(e.starts_at)).concat(tasksSoon.map(t=>esc(t.title)+' · due '+dateTime(t.due_at))).join(' / ')}</div>`:''}
    <div class="grid notification-list">${list.length?list.map(n=>`<div class="card notification-item ${n.read_at?'':'unread'}"><div class="notification-copy"><div class="notification-meta"><span class="tag">${esc(n.kind)}</span><time datetime="${esc(n.created_at)}">${dateTime(n.created_at)}</time></div><h3>${esc(notificationTitle(n))}</h3>${commerce?.notificationExtra(n)||''}</div><div class="notification-actions"><button class="text-button" data-action="openNotification" data-id="${esc(n.id)}">Open →</button>${!n.read_at?`<button class="text-button" data-action="readNotification" data-id="${esc(n.id)}">Mark read</button>`:''}</div></div>`).join(''):empty('All caught up','Messages, club alerts and your updates will show here.')}</div>`;
}
function moderation() {
  if(!admin())return '';
  if(!enhancedReady)return head('ADMINISTRATION','Moderation','Community reports.')+communityNotice();
  const reports=(cache.reports||[]).filter(r=>r.status==='open');
  return `${head('ADMINISTRATION','Moderation','Review reports and keep discussions useful.',button('Download current view JSON','exportData','button-outline'))}
    <div class="grid">${reports.length?reports.map(r=>`<div class="card"><div class="row"><span class="tag gold">${esc(r.target_type)}</span><span class="subtle">${dateTime(r.created_at)}</span></div><h3 style="margin-top:12px">Report from ${esc(memberName(r.reporter_id))}</h3><p>${esc(r.reason)}</p><div class="card-footer"><span>Content ID: ${esc(r.target_id)}</span><div><button class="text-button" data-action="moderateContent" data-id="${esc(r.id)}">Remove content</button> · <button class="text-button" data-action="resolveReport" data-id="${esc(r.id)}">Resolve</button></div></div></div>`).join(''):empty('No open reports','Member reports will appear here.')}</div>
    <div class="section-heading"><h2>Recent administrator actions</h2></div><div class="card">${(cache.audit_events||[]).slice(0,15).map(a=>`<div class="list-item"><div><strong>${esc(a.action.replaceAll('_',' '))}</strong><small>${dateTime(a.created_at)} · ${esc(memberName(a.actor_id))}</small></div></div>`).join('')||'<p class="muted">No actions recorded yet.</p>'}</div>`;
}
const communityNotice = () => `<div class="notice">This feature needs the Supabase migration to be run by an administrator.</div>`;
const memberName = id => (cache.profiles||[]).find(p=>p.id===id)?.full_name || 'Member';
const fileSize = bytes => bytes >= 1048576 ? `${(bytes/1048576).toFixed(1)} MB` : `${Math.ceil(bytes/1024)} KB`;
function channels() {
  if(!communityReady) return head('COMMUNITY','Team chat','Talk and build together.')+communityNotice();
  const list=(cache.channels||[]).slice().sort((a,b)=>a.name.localeCompare(b.name));
  if(!list.some(c=>c.id===activeChannelId)) activeChannelId=list[0]?.id||null;
  const selected=list.find(c=>c.id===activeChannelId);
  return `${head('COMMUNITY','Team chat','Choose a channel, share a message or file, and reply in its thread.',admin()?button('+ Create channel','channelForm'):'')}
    ${!unreadCountsReady?'<div class="notice">Unread counts may be incomplete while the club finishes setup. Contact an administrator if a conversation seems missing.</div>':''}
    <div class="chat-layout"><div class="channel-list"><div class="channel-label">YOUR CHANNELS</div>${list.map(c=>{const seen=(cache.channel_reads||[]).find(r=>r.channel_id===c.id)?.last_read_at;const unread=unreadCountsReady?Number(unreadCounts.channels[c.id]||0):enhancedReady?(cache.channel_messages||[]).filter(m=>m.channel_id===c.id&&!m.deleted_at&&m.author_id!==session.user.id&&(!seen||new Date(m.created_at)>new Date(seen))).length:0;return `<button class="channel-button ${c.id===activeChannelId?'selected':''}" data-action="selectChannel" data-id="${esc(c.id)}"><strong># ${esc(c.name)} ${unread?`<i class="unread-badge">${unread}</i>`:''}</strong><small>${esc(c.description)}</small></button>`}).join('')}</div>
    <div class="chat-panel">${selected?`<div class="chat-head"><div><h2># ${esc(selected.name)}</h2><p>${esc(selected.description)}</p></div><div class="chat-tools">${window.SpaceChatWaves?.control()||''}${button('Search','searchChat','button-outline button-sm')}${button('Share file','shareDoc','button-outline button-sm')}</div></div>${channelHistoryError?`<div class="notice">${esc(channelHistoryError)} <button class="text-button" data-action="reloadChannelHistory">Retry</button></div>`:''}${channelTotal>50?`<div class="records-toolbar"><small class="subtle">Messages ${channelPage*50+1}–${Math.min(channelTotal,channelPage*50+50)} of ${channelTotal}</small><div class="records-actions"><button class="button button-outline button-sm" data-action="channelOlder" ${(channelPage+1)*50>=channelTotal||channelHistoryLoading?'disabled':''}>← Older</button><button class="button button-outline button-sm" data-action="channelNewer" ${channelPage===0||channelHistoryLoading?'disabled':''}>Newer →</button></div></div>`:''}<div class="chat-wave-surface" data-chat-waves><div id="messageStream" class="message-stream" aria-live="polite">${messageList()}</div></div><form id="chatComposer" class="chat-composer">${mediaReady?`<label class="gallery-picker" title="Choose an image from your gallery">▧<span class="sr-only">Choose image</span><input name="chat_image" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>`:''}<label class="sr-only" for="chatBody">Message</label><input id="chatBody" name="body" maxlength="3000" placeholder="Message #${esc(selected.name)} · mention @handle" ${mediaReady?'':'required'} autocomplete="off"><button class="button" type="submit">Send ↗</button>${mediaReady?`<span id="chatImageName" class="chat-image-name" hidden></span>`:''}</form>`:empty('No channels yet','An administrator can add the first channel.')}</div></div>`;
}
function messageList() {
  const all=channelHistoryId===activeChannelId?channelHistoryRows:cache.channel_messages||[];
  const list=all.filter(m=>m.channel_id===activeChannelId&&!m.parent_id).slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).slice(-100);
  return list.length?list.map(m=>messageRow(m,true)).join(''):channelHistoryLoading?empty('Loading messages','Fetching this page of the channel…'):empty('No messages yet','Be the first to start the conversation.');
}
function messageRow(m,showThread=false) {
  const doc=m.deleted_at?null:(cache.documents||[]).find(d=>d.id===m.document_id);
  const selected=channelHistoryId===activeChannelId&&channelHistoryRows.some(x=>x.id===m.id);
  const replies=(selected?channelHistoryRows:cache.channel_messages||[]).filter(x=>x.parent_id===m.id).length;
  const reactions=(selected?channelHistoryReactions:cache.message_reactions||[]).filter(x=>x.message_id===m.id);
  const photo=m.deleted_at?'':mediaUrl(m.image_path);
  return `<div class="chat-message">${memberAvatar(m.author_id)}<div><div class="message-meta"><strong>${esc(memberName(m.author_id))}</strong><time>${dateTime(m.created_at)}${m.edited_at?' · edited':''}</time></div><p>${esc(m.body)}</p>${photo?`<a href="${esc(photo)}" data-action="viewImage" data-media-path="${esc(m.image_path)}" data-caption="Image shared by ${esc(memberName(m.author_id))}" target="_blank" rel="noopener noreferrer" aria-label="View shared image full screen"><img class="chat-photo" src="${esc(photo)}" loading="lazy" alt="Image shared by ${esc(memberName(m.author_id))}"></a>`:''}${doc?`<button class="attachment" data-action="downloadDoc" data-id="${esc(doc.id)}">▤ ${esc(doc.title)} <small>${fileSize(doc.file_size)}</small></button>`:''}
  ${enhancedReady&&!m.deleted_at?`<div class="message-actions">${['👍','💡','🔥','🎯'].map(emoji=>`<button class="reaction ${reactions.some(r=>r.emoji===emoji&&r.user_id===session.user.id)?'selected':''}" data-action="react" data-id="${esc(m.id)}" data-emoji="${emoji}" aria-label="React ${emoji}">${emoji}${reactions.filter(r=>r.emoji===emoji).length||''}</button>`).join('')}${showThread?`<button class="text-button" data-action="thread" data-id="${esc(m.id)}">Reply${replies?` (${replies})`:''}</button>`:''}${m.author_id===session.user.id?`<button class="text-button" data-action="editMessage" data-id="${esc(m.id)}">Edit</button>`:''}${m.author_id===session.user.id||admin()?`<button class="text-button" data-action="removeMessage" data-id="${esc(m.id)}">Remove</button>`:''}<button class="text-button" data-action="report" data-type="message" data-id="${esc(m.id)}">Report</button></div>`:''}</div></div>`;
}
function threadDialog(id) {
  const all=channelHistoryId===activeChannelId?channelHistoryRows:cache.channel_messages||[];
  const root=all.find(m=>m.id===id);if(!root)return;
  activeThreadId=id;
  const replies=all.filter(m=>m.parent_id===id).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  modal(`<span class="eyebrow">CHANNEL THREAD</span><h2>Replies</h2><div class="thread-scroll">${messageRow(root)}${replies.map(m=>messageRow(m)).join('')}</div><form id="editor" data-kind="threadReply" class="form-stack">${area('Your reply','body')}<button class="button" type="submit">Post reply</button></form>`);
}
function renderChatMessages() {
  const stream=$('#messageStream'); if(!stream) return;
  const atBottom=stream.scrollHeight-stream.scrollTop-stream.clientHeight<100;
  stream.innerHTML=messageList();
  if(atBottom) stream.scrollTop=stream.scrollHeight;
}
function library() {
  return advancedLibrary();
  if(!communityReady) return head('LEARNING & PROJECTS','Shared files','Files for the club.')+communityNotice();
  const docs=cache.documents||[];
  return `${head('LEARNING & PROJECTS','Shared files','Find and share project notes, designs, documents and research with the club.',button('+ Share document','shareDoc'))}
  <div class="notice">Files are available to approved members. Maximum size: 10 MB. Share only files you have permission to distribute.</div>
  <div class="grid grid-3" style="margin-top:22px">${docs.length?docs.map(d=>`<div class="card document-card"><span class="feature-icon">▤</span><h3>${esc(d.title)}</h3><p>Shared by ${esc(memberName(d.author_id))} · ${date(d.created_at)}</p><div class="meta">${d.channel_id?`<span># ${esc((cache.channels||[]).find(c=>c.id===d.channel_id)?.name||'Channel')}</span>`:''}<span>${fileSize(d.file_size)}</span></div><div class="card-footer"><span>${esc(d.file_type||'Document')}</span><div class="doc-actions"><button class="text-button" data-action="downloadDoc" data-id="${esc(d.id)}">Open ↗</button>${enhancedReady?`<button class="text-button" data-action="documentVersions" data-id="${esc(d.id)}">Versions</button>${d.author_id===session.user.id?`<button class="text-button" data-action="uploadRevision" data-id="${esc(d.id)}">Revise</button>`:''}<button class="text-button" data-action="report" data-type="document" data-id="${esc(d.id)}">Report</button>`:''}</div></div></div>`).join(''):empty('No files shared yet','Upload the first project note or useful resource.')}</div>`;
}
function news() {
  if(!communityReady) return head('DISCOVER','Technology news','Curated engineering stories.')+communityNotice();
  const items=cache.news_posts||[];
  const published=items.filter(n=>n.status==='published');
  const review=items.filter(n=>n.status==='pending'&&(admin()||n.submitted_by===session?.user.id));
  return `${head('DISCOVER','Technology news','Member-curated articles on engineering, robotics, energy and emerging technology.',button('+ Share an article','newsForm'))}
  <div class="notice">Members recommend articles from external sources. A club administrator reviews each submission before it appears in the feed.</div>
  ${review.length?`<div class="section-heading"><h2>${admin()?'Awaiting review':'Your submissions'}</h2></div><div class="grid grid-2">${review.map(n=>newsCard(n,true)).join('')}</div>`:''}
  <div class="section-heading"><h2>Latest from the community</h2><p>Open the source to read the full story.</p></div><div class="grid grid-3">${published.length?published.map(n=>newsCard(n)).join(''):empty('No articles yet','Share an important technology story to start this feed.')}</div>`;
}
function newsCard(n,pending=false) {return `<div class="card news-card"><div class="row"><span class="tag ${pending?'gold':'blue'}">${pending?'Pending review':esc(n.category)}</span><span class="subtle">${date(n.created_at)}</span></div><h3>${esc(n.title)}</h3><p>${esc(n.summary)}</p><div class="card-footer"><span>By ${esc(memberName(n.submitted_by))}</span>${pending&&admin()?`<div><button class="text-button" data-action="reviewNews" data-status="published" data-id="${esc(n.id)}">Publish</button> · <button class="text-button" data-action="reviewNews" data-status="rejected" data-id="${esc(n.id)}">Reject</button></div>`:pending?'<span>Awaiting approval</span>':`<div class="doc-actions"><a class="link" href="${esc(cleanUrl(n.url))}" target="_blank" rel="noopener noreferrer">Read source ↗</a>${enhancedReady?`<button class="text-button" data-action="report" data-type="news" data-id="${esc(n.id)}">Report</button>`:''}</div>`}</div></div>`;}
function founderRoom() {
  if(!founder()) return head('LEADERSHIP & PARTNERS','Founder meetings','For accepted founders.')+empty('Founder access required','Accept an invitation to enter this room.');
  if(!communityReady) return head('LEADERSHIP & PARTNERS','Founder meetings','Private planning and meetings.')+communityNotice();
  const meetings=(cache.founder_meetings||[]).slice().sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
  const invites=cache.founder_invites||[];
  return `${head('LEADERSHIP & PARTNERS','Founder meetings','Schedule leadership meetings, share the agenda and keep planning together.',button('+ Schedule meeting','founderMeetingForm'))}
  <div class="founder-invite-banner"><div><span class="eyebrow">PRIVATE SPACE</span><h3>Keep the founding team aligned.</h3><p>Schedule a Google Meet, share an agenda and add meetings to your calendar. Only accepted founders and administrators can view this space.</p></div><span class="founder-mark">S✦</span></div>
  ${admin()?`<div class="section-heading"><h2>Founder invitations</h2>${button('+ Invite founder','inviteFounder','button-outline button-sm')}</div><div class="card"><div class="invite-list">${invites.length?invites.map(i=>`<div class="list-item"><div><strong>${esc(i.email)}</strong><small>${i.accepted_at?'Accepted '+date(i.accepted_at):'Waiting for founder to sign in and accept'}</small></div><span class="tag ${i.accepted_at?'':'gold'}">${i.accepted_at?'Accepted':'Pending'}</span></div>`).join(''):empty('No invitations yet','Invite founders using the email they will sign in with.')}</div></div>`:''}
  <div class="section-heading"><h2>Meetings</h2><p>Private meeting links are shown only in this room.</p></div><div class="grid grid-2">${meetings.length?meetings.map(m=>`<div class="card"><div class="row"><span class="tag ${new Date(m.starts_at)<new Date()?'gold':''}">${new Date(m.starts_at)<new Date()?'Past meeting':'Upcoming'}</span><span class="subtle">${dateTime(m.starts_at)}</span></div><h3 style="margin-top:17px">${esc(m.title)}</h3><p>${esc(m.agenda||'Agenda to follow.')}</p><div class="meta"><span>◷ ${dateTime(m.starts_at)}</span><span>Hosted by ${esc(memberName(m.host_id))}</span></div>${rsvpControls("meeting",m.id)}<div class="card-footer"><div>${m.meet_url?`<a class="link" href="${esc(cleanUrl(m.meet_url))}" target="_blank" rel="noopener noreferrer">Join Google Meet ↗</a>`:'Meet link to follow'}</div><div>${!m.meet_url&&(admin()||m.host_id===session?.user.id)?`<button class="text-button" data-action="createMeet" data-kind="meeting" data-id="${esc(m.id)}">Create Meet</button> · `:''}<button class="text-button" data-action="founderCalendar" data-id="${esc(m.id)}">Calendar</button> · <button class="text-button" data-action="founderIcs" data-id="${esc(m.id)}">ICS</button></div></div></div>`).join(''):empty('No founder meetings yet','Schedule a planning call for the founding team.')}</div>`;
}

function field(label,name,type='text',value='',required=true) {return `<div class="field"><label for="${name}">${esc(label)}</label><input id="${name}" name="${name}" type="${type}" value="${esc(value)}" ${required?'required':''}></div>`;}
function area(label,name,value='',required=true) {return `<div class="field"><label for="${name}">${esc(label)}</label><textarea id="${name}" name="${name}"${required?' required':''}>${esc(value)}</textarea></div>`;}
function select(label,name,options,current='') {return `<div class="field"><label for="${name}">${esc(label)}</label><select id="${name}" name="${name}">${options.map(x=>`<option value="${esc(x)}" ${x===current?'selected':''}>${esc(x)}</option>`).join('')}</select></div>`;}
function form(title,description,kind,fields) {modal(`<span class="eyebrow">SPACE WORKSPACE</span><h2>${title}</h2><p class="muted">${description}</p><form id="editor" data-kind="${kind}" class="form-stack">${fields}<button class="button" type="submit">Save ${title.toLowerCase()}</button></form>`);}
function checkAuthAttempt(epoch){
  if(epoch===authFormEpoch)return;
  clearSavedAuthTokens();void db.auth.signOut({scope:'local'}).catch(console.error);
  throw Error('Sign-in was cancelled by sign-out. Please sign in again.');
}
function authFeedback(formEl,message){
  const output=formEl?.querySelector('[data-auth-feedback]');
  if(output){output.textContent=message;output.hidden=!message;}else if(message)show(message);
}
function passwordField(label,name,creating=false){
  return `<div class="field"><label for="${name}">${label}</label><div class="auth-password"><input id="${name}" name="${name}" type="password" autocomplete="${creating?'new-password':'current-password'}" ${creating?'minlength="8"':''} required><button type="button" class="text-button" data-action="togglePassword" data-input="${name}" aria-label="Show ${label.toLowerCase()}" aria-pressed="false">Show</button></div></div>`;
}
function rememberSignup(email,type){
  pendingEmail=email;pendingAuthMode='signup';pendingType=['member','teacher','founder','investor'].includes(type)?type:'member';
  authTabStorage.setItem('innovatex.pendingEmail',email);authTabStorage.setItem('innovatex.pendingAuthMode','signup');
  if(['member','teacher','founder','investor'].includes(type))authTabStorage.setItem('innovatex.pendingType',pendingType);else authTabStorage.removeItem('innovatex.pendingType');
}
function clearPendingAuth(){
  pendingEmail='';pendingType='member';
  for(const key of ['pendingEmail','pendingType','pendingAuthMode'])authTabStorage.removeItem('innovatex.'+key);
}
function accountTabUrl(separate=false){
  const target=new URL(location.origin+location.pathname);if(separate)target.searchParams.set('account','separate');target.hash='home';return target.href;
}
function accountsDialog(){
  const email=session?.user.email||me?.email||'',name=me?.full_name||'SPACE account';
  modal(`<span class="eyebrow">ACCOUNTS</span><h2>Choose how to sign in</h2><div class="account-current"><strong>${esc(name)}</strong>${email?`<span>${esc(email)}</span>`:''}${me?roleBadge(me):''}<small>${separateAccountTab?'This account stays in this tab. Refreshing keeps you signed in.':'Your main account is remembered on this browser.'}</small></div><div class="account-choices">${approved()?button('My member ID','memberId','button-outline'):''}${clubAccess()?'<a class="button button-outline" href="#avatar-studio">Avatar studio</a><a class="button button-outline" href="#space-map">SPACE Map</a>':''}<a class="button" href="${esc(accountTabUrl(true))}" target="_blank" rel="noopener noreferrer">Open another account in a new tab ↗</a><button class="button button-outline" type="button" data-action="separateAccountHere">Sign in to another account here</button>${separateAccountTab?`<button class="text-button" type="button" data-action="mainAccountHere">Return to my main account</button>`:''}</div><p class="hint">Keep your admin, teacher and member accounts open side by side. Each separate tab has its own sign-in and sign-out. Separate account sessions end when their tab is closed.</p>`);
}
function changeAccountTab(separate=true){
  if(accountNavigationPending)return;
  analytics?.reset();metrics?.reset();spaceMap?.reset();avatarStudio?.reset();sharedGlow?.reset();memberId?.reset();accountNavigationPending=true;authStateRequest++;authFormEpoch++;authGeneration++;sessionEnding=true;
  void db?.auth.stopAutoRefresh().catch(console.error);
  // Detach this tab without revoking the account in another window.
  for(const suffix of ['', '-code-verifier','-user','-space-signed-out'])authTabStorage.removeItem(separateSessionKey+suffix);
  if(separate)authTabStorage.setItem(separateAccountMarker,'1');else authTabStorage.removeItem(separateAccountMarker);
  clearPendingAuth();location.assign(accountTabUrl(separate));
}
function signInDialog(mode='signin') {
  if(!configured)return show('Add your Supabase URL and publishable key to config.js first.');
  if(mode==='signup'&&pendingEmail&&pendingAuthMode==='signup')return codeDialog();
  pendingAuthMode=mode==='signup'?'signup':'signin';
  const signup=pendingAuthMode==='signup',destination=pendingProtectedPage?pendingProtectedPage.replace(/-/g,' '):'';
  modal(`<span class="eyebrow">SPACE</span><h2>${signup?'Create your account':'Welcome back'}</h2>${destination?`<div class="auth-access-note"><strong>${esc(destination[0].toUpperCase()+destination.slice(1))} is in the club workspace.</strong><span>Sign in to continue, or create an account for administrator approval.</span></div>`:''}<div class="auth-switch"><button type="button" class="${signup?'':'selected'}" data-action="signin">I have an account</button><button type="button" class="${signup?'selected':''}" data-action="signup">Create an account</button></div><p class="muted">${signup?'Choose your account type and a password. Verify your email once, then submit your application for administrator approval.':'Sign in with your email address and password.'}</p><form id="editor" data-kind="login" data-auth-mode="${pendingAuthMode}" class="form-stack">${signup?select('I am applying as','application_type',['member','teacher','founder','investor'],pendingType):''}<div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>${passwordField('Password','password',signup)}${signup?passwordField('Confirm password','password_confirm',true):''}<p class="hint">${signup?'Use at least 8 characters. A longer, unique password is best.':'Previously used email codes? Choose “Set password” below using your existing email.'}</p><p class="auth-feedback" data-auth-feedback role="alert" hidden></p><button class="button" type="submit">${signup?'Create account':'Sign in'}</button></form>${signup?'':`<div class="otp-actions"><button type="button" class="text-button" data-action="forgotPassword">Forgot password / Set password</button></div>`}<p class="hint">${separateAccountTab?"This tab has its own account. Refreshing keeps you signed in; closing the tab ends this separate session.":"You stay signed in on this browser until you sign out. Use Accounts to open a different account in a separate tab."}</p>`);
}
function codeDialog() {
  modal(`<span class="eyebrow">SPACE</span><h2>Verify your email</h2><p class="muted">Enter the one-time code sent to <strong>${esc(pendingEmail)}</strong>. After this, sign in with your email and password.</p><form id="editor" data-kind="verify" class="form-stack"><div class="field"><label for="code">Verification code</label><input id="code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" placeholder="Your code" required></div><p class="auth-feedback" data-auth-feedback role="alert" hidden></p><button class="button" type="submit">Verify account</button></form><div class="otp-actions"><button type="button" class="text-button" data-action="resendCode">Resend code</button><button type="button" class="text-button" data-action="changeEmail">Use another email</button><button type="button" class="text-button" data-action="signin">Back to sign in</button></div><p class="hint">Only the latest code will work. Check your spam folder if you don't see the email. You can also follow the verification link if your email includes one.</p>`);
  $('#code')?.focus();
}
async function requestCode(email){
  if(sessionSignOutPromise)await sessionSignOutPromise;
  if(!email)throw Error('Enter your email address first.');
  const {error}=await db.auth.resend({type:'signup',email,options:{emailRedirectTo:location.origin+location.pathname}});
  if(error)throw error;
  rememberSignup(email,authTabStorage.getItem('innovatex.pendingType'));codeDialog();authFeedback($('#editor'),'A new verification code has been sent.');
}
function passwordResetDialog(){
  const email=$('#email')?.value||pendingEmail||'';
  modal(`<span class="eyebrow">SPACE</span><h2>Set or reset your password</h2><p class="muted">Use the email on your existing account. Your profile, roles, courses and orders stay with that account.</p><form id="editor" data-kind="passwordResetRequest" class="form-stack"><div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" value="${esc(email)}" required></div><p class="auth-feedback" data-auth-feedback role="alert" hidden></p><button class="button" type="submit">Email password reset</button></form><div class="otp-actions"><a class="text-button" href="./reset-password.html">I already have a reset code</a><button class="text-button" data-action="signin">Back to sign in</button></div>`);
}
function projectDetail(id) {
  const p=(cache.projects||[]).find(x=>x.id===id);if(!p)return;
  activeProject=id;
  const tasks=(cache.project_tasks||[]).filter(t=>t.project_id===id);
  const team=(cache.project_members||[]).filter(m=>m.project_id===id);
  const milestones=(cache.project_milestones||[]).filter(m=>m.project_id===id);
  const threads=(cache.topics||[]).filter(t=>t.project_id===id);
  const can=admin()||p.owner_id===session?.user.id;
  modal(`<span class="tag">${esc(p.status)}</span><h2 style="margin-top:15px">${esc(p.title)}</h2><p>${esc(p.summary||'')}</p><p class="subtle">${esc(p.description||'')}</p><div class="progress"><span style="width:${Math.max(0,Math.min(100,Number(p.progress)||0))}%"></span></div>
    ${enhancedReady?`<div class="row"><h3>Project team</h3>${can?button('+ Add member','projectMemberForm','button-sm'):''}</div><div class="pill-row">${team.length?team.map(m=>`<span class="tag">${esc(memberName(m.user_id))}${m.user_id===p.owner_id?' · owner':''}</span>`).join(''):'<span class="subtle">Add collaborators to assign tasks.</span>'}</div>
    <div class="row" style="margin-top:18px"><h3>Milestones</h3>${can?button('+ Milestone','milestoneForm','button-sm'):''}</div><div class="list">${milestones.map(m=>`<div class="list-item"><span class="tag ${m.status==='done'?'':'gold'}">${esc(m.status)}</span><div><strong>${esc(m.title)}</strong><small>${m.due_at?'Due '+date(m.due_at):'No due date'}</small></div>${can&&m.status!=='done'?`<button class="text-button" data-action="milestoneDone" data-id="${esc(m.id)}">Done</button>`:''}</div>`).join('')||'<p class="subtle">Add key delivery dates for this project.</p>'}</div>`:''}
    <div class="row" style="margin-top:20px"><h3>Project plan</h3>${can?button('+ Add task','taskForm','button-sm'):''}</div><div class="list">${tasks.length?tasks.map(t=>`<div class="list-item"><span class="tag ${t.status==='done'?'':'gold'}">${esc(t.status)}</span><div><strong>${esc(t.title)}</strong><small>${t.due_at?'Due '+date(t.due_at):'No due date'}${t.assignee_id?' · '+esc(memberName(t.assignee_id)):''}</small></div>${can&&enhancedReady?`<button class="text-button" data-action="assignTask" data-id="${esc(t.id)}">Assign</button>`:''}${(can||t.assignee_id===session?.user.id)&&t.status!=='done'?`<button class="text-button" data-action="taskDone" data-id="${esc(t.id)}">Done</button>`:''}</div>`).join(''):empty('No tasks yet','Break this project into small, testable steps.')}</div>
    <div class="row" style="margin-top:22px"><h3>Project discussions</h3><button class="text-button" data-action="projectTopic" data-id="${esc(id)}">Start discussion +</button></div>${threads.length?threads.map(t=>`<div class="list-item"><div><strong>${esc(t.title)}</strong><small>${date(t.created_at)}</small></div><button class="text-button" data-action="topicDetail" data-id="${esc(t.id)}">Open →</button></div>`).join(''):'<p class="muted">No project discussions yet.</p>'}${advancedReady?`<div class="profile-action"><button class="button button-outline button-sm" data-action="spaceOpenProject" data-id="${esc(id)}">Task board & build updates →</button></div>`:''}${can?`<div class="profile-action">${button('Update project','projectEdit','button-outline button-sm')}</div>`:''}`);
}
function topicDetail(id) {const t=(cache.topics||[]).find(x=>x.id===id);if(!t)return;const list=(cache.replies||[]).filter(x=>x.topic_id===id).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));modal(`<span class="tag">${esc(t.category)}</span><h2 style="margin-top:15px">${esc(t.title)}</h2><p>${esc(t.body)}</p><h3>Replies (${list.length})</h3><div style="max-height:300px;overflow:auto">${list.map(r=>`<div class="reply"><strong>${esc((cache.profiles||[]).find(p=>p.id===r.author_id)?.full_name||'Member')}</strong><span class="subtle"> · ${dateTime(r.created_at)}</span><p>${esc(r.body)}</p></div>`).join('')||'<p class="muted">Be the first to reply.</p>'}</div><form id="editor" data-kind="reply" class="form-stack">${area('Your reply','body')}<button class="button" type="submit">Post reply</button></form>`);}
async function signOut(){if(!session)return;const owner=session.user.id;authStateRequest++;loginWelcomePendingOwner=null;dismissLoginWelcome();if(!separateAccountTab&&window.InnovateXPush)void window.InnovateXPush.unsubscribe(owner,db).catch(console.error);expireSession('',false);if(sessionSignOutPromise)await sessionSignOutPromise;show('Signed out. See you soon.');}

async function deleteAnnouncement(id){
  if(!admin())return;
  const entry=(cache.announcements||[]).find(a=>a.id===id);if(!entry)return;
  if(!confirm(`Delete the club alert “${entry.title}”? Members will no longer see it.`))return;
  const userId=session.user.id;
  try{
    const {data,error}=await db.from('announcements').delete().eq('id',id).select('id');
    if(error)throw error;
    if(!data?.length)throw Error('This alert was already removed. Refresh the page.');
    if(session?.user.id!==userId||!admin())return;
    await refresh();show('Club alert deleted.');
  }catch(error){fail(error);}
}

function actions(e) {
  if(session&&checkSessionExpiry()){e.preventDefault();return;}
  const homeTab=e.target.closest?.('[data-home-tab]');
  if(homeTab?.dataset.homeTab&&page==='home'&&approved()){activateSpaceHomeSection(homeTab.dataset.homeTab);return;}
  const el=e.target.closest('[data-action]'); if(!el)return; const action=el.dataset.action,id=el.dataset.id;
  if(['onboardingDismiss','onboardingShow','onboardingReload','healthReload','healthReview'].includes(action)){void guidance?.action(action,el);return;}
  if(action==='onboardingTeachingProfile'&&teacher()){teachingTab='profile';location.hash='#teaching';render();return;}
  if(['classroomPeoplePage','classroomProjectPage','classroomWorkPage','classroomTaskPage'].includes(action)&&page==='classroom'&&courseManager((cache.courses||[]).find(c=>c.id===activeCourseId))){if(action==='classroomPeoplePage')classroomPeoplePage=Math.max(0,Number(el.dataset.page)||0);else if(action==='classroomProjectPage')classroomProjectPage=Math.max(0,Number(el.dataset.page)||0);else if(action==='classroomWorkPage')classroomWorkPage=Math.max(0,Number(el.dataset.page)||0);else classroomTaskPage=Math.max(0,Number(el.dataset.page)||0);render();return;}
  if(action==='memberId'){if(approved()){if(memberId)return memberId.open();show('Reload SPACE to open your member ID.');}return;}
  if(action==='accounts')return accountsDialog();
  if(action==='separateAccountHere')return changeAccountTab(true);
  if(action==='mainAccountHere')return changeAccountTab(false);
  if(chapters?.action(action,id,el)||chapterOps?.action(action,id,el))return;
  if(commerce?.action(action,id,el))return;
  if(certification?.action(action,id,el))return;
  if(advancedActions(action,id,el))return;
  if(action==='officerRoleForm')return officerRoleForm(id);
  if(action==='officerWorkForm')return officerWorkForm(id);
  if(action==='officeWorkHistory')return officeWorkHistory(id);
  if(action==='officeFilter'&&officerAccess()){officeFilter=el.dataset.position;officeWorkPage=0;render();return;}
  if(action==='officeWorkPage'&&officerAccess()){officeWorkPage=Math.max(0,Number(el.dataset.page)||0);render();return;}
  if(action==='officerMemberPage'&&admin()){officerMemberPage=Math.max(0,Number(el.dataset.page)||0);render();return;}
  if(action==='financeReceiptForm')return financeReceiptForm(id);
  if(action==='downloadFinanceReceipt')return void downloadFinanceReceipt(id);
  if(action==='financeVoucher')return financeVoucher(id);
  if(action==='printFinanceVoucher'&&admin()){document.body.classList.add('finance-printing');window.print();document.body.classList.remove('finance-printing');return;}
  if(action==='financeReportCsv')return void exportFinanceReport();
  if(action==='financeReportReload'&&financeReportAccess())return void loadFinanceMonthReport().then(render);
  if(action==='financeReportPage'&&financeReportAccess()){financeReportPage=Math.max(0,Math.min(Math.max(0,Math.ceil(Number(financeReport?.approved_count||0)/50)-1),Number(el.dataset.page)||0));return void loadFinanceMonthReport().then(render);}
  if(action==='closeFinanceMonthForm'&&admin()&&financeAdminReady&&financeReport&&!financeReport.review){return form('Review & close month','Confirm the actual bank and cash balance. The review preserves totals and prevents changes to closed periods.','financeMonthClose',`<input type="hidden" name="month" value="${esc(financeMonth)}"><label class="field">Actual closing balance (GHS)<input name="actual_balance" type="number" step="0.01" min="-9999999999.99" max="9999999999.99" value="${Number(financeReport.closing_balance).toFixed(2)}" required></label>${area('Monthly review notes, checks and any difference','note')}`);}
  if(action==='retryPage'){if(session&&authReady)return refreshVisiblePage({force:true});return signInDialog('signin');}
  if(sessionEnding&&!session&&!['login','signup','signin','resendCode','changeEmail','forgotPassword','togglePassword'].includes(action)){e.preventDefault();signInDialog('signin');return;}
  if(action==='learningPathForm'&&clubAccess()&&learningChoicesReady)return modal(learningPathForm());
  if(action==='accountRoleForm')return accountRoleForm(id);
  if(action==='teachingStudentTrack'&&teacher()&&learningHubReady){if(el.dataset.track==='all'||allowedTeachingTracks().includes(el.dataset.track)){teachingStudentTrack=el.dataset.track;teachingStudentPage=0;render();}return;}
  if(action==='teachingStudentPage'&&teacher()&&learningHubReady){teachingStudentPage=Math.max(0,Number(el.dataset.page)||0);render();return;}
  if(action==='classworkForm')return classworkForm(id,el.dataset.learner||'');
  if(action==='classworkSubmitForm'&&clubAccess()&&learningHubReady){
    const assignment=classworkForStudent().find(a=>a.id===id);if(!assignment)return;
    const latest=classworkAttempts(id)[0];if(latest&&latest.review_status!=='revision_requested')return;
    return modal(`<span class="eyebrow">MY CLASSWORK</span><h2>${esc(assignment.title)}</h2><p class="muted">Describe what you built or learned, your tests and results. You can link a document, shared folder, image or video as evidence.</p><form id="editor" data-kind="classworkSubmission" class="form-stack"><input type="hidden" name="assignment_id" value="${esc(id)}">${area('My work and results','details')}${field('Evidence link (optional)','evidence_url','url','',false)}<button class="button" type="submit">Send to my teacher</button></form>`);
  }
  if(['classworkSeen','classworkReviewForm'].includes(action)&&teacher()&&learningHubReady){
    const submission=(cache.classroom_assignment_submissions||[]).find(s=>s.id===id&&s.review_status==='submitted'&&s.learner_id!==session.user.id);
    const assignment=managedClasswork().find(a=>a.id===submission?.assignment_id);if(!submission||!assignment)return;
    if(action==='classworkSeen'){void (async()=>{try{const {error}=await db.rpc('review_classroom_assignment',{p_submission:id,p_decision:'seen',p_feedback:''});if(error)throw error;await refresh();show('Submission marked as seen.');}catch(error){fail(error);}})();return;}
    return modal(`<span class="eyebrow">TEACHER FEEDBACK</span><h2>${esc(assignment.title)}</h2><p class="muted">Give the learner a useful next step. Requesting a revision opens another attempt and keeps this attempt in their history.</p><form id="editor" data-kind="classworkReview" class="form-stack"><input type="hidden" name="submission_id" value="${esc(id)}">${select('Decision','decision',['accepted','revision_requested'])}${area('Feedback for the student','feedback')}<button class="button" type="submit">Save review and notify student</button></form>`);
  }

  if(action==='workspaceSearch')return openWorkspaceSearch();
  if(action==='workspaceResult'){
    const result=workspaceSearchItems().find(r=>r.key===el.dataset.key);if(!result)return;
    close();
    if(result.action==='focusCourse')return openWorkspaceCourse(result.id);
    if(result.action==='projectDetail'){location.hash='#projects';return projectDetail(result.id);}
    if(result.action==='memberProfile')return memberProfile(result.id);
    if(result.action==='event')return calendarItem('event',result.id);
    if(result.action==='document')return downloadDocument(result.id);
    location.hash='#'+result.page;return;
  }
  if(action==='setDmListView'){dmListView=el.dataset.view==='people'?'people':'chats';render();return;}
  if(action==='loadDmInboxMore'){if(clubAccess()&&dmInboxReady&&!dmInboxLoading)void loadDmInbox(false).then(()=>{if(page==='messages')render();});return;}
  if(action==='loadDmEarlier'){if(clubAccess()&&dmHasMore&&!dmThreadLoading)void loadDmThread(true,true);return;}
  if(action==='toggleDmSearch'){dmSearchOpen=!dmSearchOpen;if(!dmSearchOpen){dmSearchRequest++;dmSearchBusy=false;}render();if(dmSearchOpen)$('#dmSearchInput')?.focus({preventScroll:true});return;}
  if(action==='toggleDmEmoji'){dmEmojiOpen=!dmEmojiOpen;render();$('#dmBody')?.focus({preventScroll:true});return;}
  if(action==='insertDmEmoji'){
    const input=$('#dmBody');if(!input||!dmEmojis.includes(el.dataset.emoji)||!activePeerId)return;
    const start=input.selectionStart??input.value.length,end=input.selectionEnd??start,emoji=el.dataset.emoji;
    if(input.value.length-(end-start)+emoji.length>3000)return;
    input.value=input.value.slice(0,start)+emoji+input.value.slice(end);dmDraftFor(activePeerId).text=input.value;
    input.focus({preventScroll:true});input.setSelectionRange(start+emoji.length,start+emoji.length);resizeDmTextarea(input);return;
  }
  if(action==='dmReply'){
    if(!clubAccess()||!dmRepliesReady||!activePeerId)return;
    const message=dmFindMessage(id);if(!message)return;
    dmReplyRows.set(message.id,message);dmDraftFor(activePeerId).reply=message;dmDraftFor(activePeerId).token=null;spaceSaveDmDraft(activePeerId,dmDraftFor(activePeerId));dmSearchOpen=false;render();$('#dmBody')?.focus({preventScroll:true});return;
  }
  if(action==='dmCancelReply'){if(!activePeerId)return;dmDraftFor(activePeerId).reply=null;dmDraftFor(activePeerId).token=null;spaceSaveDmDraft(activePeerId,dmDraftFor(activePeerId));render();$('#dmBody')?.focus({preventScroll:true});return;}
  if(action==='dmCopy'){
    const message=dmFindMessage(id);if(!clubAccess()||!message)return;
    if(navigator.clipboard?.writeText)void navigator.clipboard.writeText(dmPreviewText(message)).then(()=>show('Message copied.')).catch(()=>show('Copy is unavailable. Select the message text to copy it.'));
    else show('Select the message text to copy it.');return;
  }
  if(action==='dmReactMenu'){if(!dmReactionsReady)return;dmReactionTarget=dmReactionTarget===id?null:id;dmShowThreadUpdate();return;}
  if(action==='dmReact')return void setDmReaction(id,el.dataset.emoji);
  if(action==='viewProfilePhoto'){
    e.preventDefault();
    const profile=directoryPeople().find(p=>p.id===id);
    if(profile?.avatar_path&&clubAccess())void openImageViewer(profile.avatar_path,`${profile.full_name} profile photo`,el);
    return;
  }
  if(action==='viewImage'){
    e.preventDefault();
    if(clubAccess()&&el.dataset.mediaPath)void openImageViewer(el.dataset.mediaPath,el.dataset.caption||'Shared photo',el);
    return;
  }
  if(action==='dismissAdminAlert'){dismissAdminAlert();return;}
  if(action==='dismissMemberAlert'){dismissMemberAlert();return;}
  if(action==='openMemberAlert'){
    const notificationId=memberAlertNotificationId;dismissMemberAlert();
    if(notificationId)void openNotification(notificationId);else location.hash='#notifications';
    return;
  }
  if(action==='openMemberInbox'){dismissMemberAlert();location.hash='#notifications';return;}
  if(action==='togglePush'){void togglePushNotifications();return;}
  if(action==='deleteAnnouncement'){void deleteAnnouncement(id);return;}
  if(action==='openAdminApplications'){
    if(!admin())return;
    dismissAdminAlert();location.hash='#applications';void refresh();return;
  }
  if(action==='toggleAdminSound'){
    if(!admin())return;
    adminSoundEnabled=!adminSoundEnabled;
    try{localStorage.setItem('innovatex.adminSound',adminSoundEnabled?'on':'off');}catch{}
    updateAdminAlertControls();
    if(adminSoundEnabled){void playAdminAlertSound();show('Application alert sounds enabled in this browser.');}
    else show('Application alert sounds off.');
    return;
  }
  if(action==='reviewPrivacy'){
    if(!admin()||!privacyReady)return;
    const request=(cache.privacy_requests||[]).find(r=>r.id===id),status=el.dataset.status;
    if(!request||!['in_review','completed','declined'].includes(status))return;
    const message=status==='completed'&&request.request_type==='account_removal'
      ?'Complete this only after you have handled the Auth account, related records and uploaded files in Supabase.'
      :status==='completed'?'Complete this only after the requested content has been handled.':'Write a clear response; the requester can see it.';
    return modal(`<span class="eyebrow">PRIVACY REVIEW</span><h2>${esc(privacyRequestLabel(request.request_type))}</h2><p>${esc(message)}</p><p class="hint">Request ID: ${esc(request.id)} · Auth user ID: ${esc(request.requester_auth_id||'Removed')}</p><form id="editor" data-kind="privacyReview" class="form-stack"><input type="hidden" name="request_id" value="${esc(id)}"><input type="hidden" name="decision" value="${esc(status)}"><div class="field"><label for="privacy_review_note">Response to the requester ${status==='in_review'?'(optional)':''}</label><textarea id="privacy_review_note" name="note" maxlength="2000" ${status==='in_review'?'':'required'}></textarea></div><button class="button" type="submit">${status==='in_review'?'Begin review':status==='completed'?'Mark completed':'Decline request'}</button></form>`);
  }
  if(action==='reloadApplications'&&admin())return loadAdminApplicationPages();
  if(['applicationsPrev','applicationsNext','approvedAccountsPrev','approvedAccountsNext'].includes(action)){
    if(!admin()||applicationsLoading)return;
    const applicantPage=action.startsWith('applications');
    const current=applicantPage?applicationsPage:approvedAccountsPage;
    const total=applicantPage?applicationTotal:approvedAccountTotal;
    const next=current+(action.endsWith('Next')?1:-1);
    if(next<0||next*50>=total)return;
    if(applicantPage)applicationsPage=next;else approvedAccountsPage=next;
    return loadAdminApplicationPages();
  }
  if(action==='reloadFeed'&&clubAccess())return loadFeedPage();
  if(action==='feedPrev'||action==='feedNext'){
    if(!clubAccess()||feedLoading)return;
    const next=feedPage+(action==='feedNext'?1:-1);
    if(next<0||next*30>=feedTotal)return;
    feedPage=next;
    return loadFeedPage();
  }
  if(action==='inventoryFilter'){if(!clubAccess())return;inventoryFilter=el.dataset.filter;render();return;}
  if(action==='financeFilter'){if(!admin())return;financeFilter=el.dataset.filter;financePage=0;render();return;}
  if(action==='inventoryLogPrev'||action==='inventoryLogNext'){if(!founder())return;inventoryLogPage=Math.max(0,inventoryLogPage+(action==='inventoryLogNext'?1:-1));render();return;}
  if(action==='financePrev'||action==='financeNext'){if(!admin())return;financePage=Math.max(0,financePage+(action==='financeNext'?1:-1));render();return;}
  if(action==='financeReviewPrev'||action==='financeReviewNext'){if(!admin())return;financeReviewPage=Math.max(0,financeReviewPage+(action==='financeReviewNext'?1:-1));render();return;}
  if(action==='reviewFinance'&&admin()&&financeAdminReady){
    const entry=(cache.finance_entries||[]).find(x=>x.id===id),decision=el.dataset.decision;
    if(!entry||financeStatus(entry)!=='pending'||!['approved','rejected'].includes(decision))return;
    return modal(`<span class="eyebrow">ADMINISTRATOR DECISION</span><h2>${decision==='approved'?'Approve':'Reject'} transaction</h2><p class="muted">${esc(entry.entry_type)} · ${esc(recordMoney(Math.round(Number(entry.amount)*100)))} · ${esc(entry.category)} · ${esc(recordDate(entry.occurred_on))}</p><p>${esc(entry.description)}</p><p class="subtle">Reference: ${esc(entry.reference||'Not supplied')} · Entered by ${esc(memberName(entry.created_by))}</p><form id="editor" data-kind="financeReview" class="form-stack"><input type="hidden" name="entry_id" value="${esc(id)}"><input type="hidden" name="decision" value="${decision}"><div class="field"><label for="review_note">${decision==='rejected'?'Reason for rejection':'Review note (optional)'}</label><textarea id="review_note" name="note" maxlength="2000" ${decision==='rejected'?'required':''}></textarea></div><button class="button" type="submit">Confirm ${decision==='approved'?'approval':'rejection'}</button></form>`);
  }
  if(action==='inventoryAddForm'&&admin()&&inventoryCatalogReady)return form('Add stock item','Record a component, tool, supply or other club asset. Quantities are whole numbers; use cm for wire or g for small weights.','inventoryItem',field('Item name','name')+select('Item type','item_type',['component','tool','equipment','consumable','other'])+field('Category (e.g. Sensors, Hand tools)','category')+field('Unit (pcs, cm, g, rolls, sets)','unit','text','pcs')+`<div class="field"><label for="quantity_total">Starting quantity</label><input id="quantity_total" name="quantity_total" type="number" min="0" max="2147483647" step="1" value="1" required></div><div class="field"><label for="reorder_level">Low-stock level</label><input id="reorder_level" name="reorder_level" type="number" min="0" max="2147483647" step="1" value="0" required></div>`+select('Condition','condition',['good','needs_repair','retired'])+field('Storage location','location','text','',false)+field('Serial or asset number (optional)','serial_number','text','',false));
  if(action==='inventoryQuantityForm'&&admin()&&inventoryCatalogReady){
    const item=(cache.inventory_items||[]).find(x=>x.id===id);if(!item)return;
    const checkedOut=Number(item.quantity_total)-Number(item.quantity_available);
    return form('Update quantity',`${esc(item.name)} · ${item.quantity_available} ${esc(item.unit)} in stock, ${checkedOut} checked out. Set the new amount in stock; the total changes by the same amount and existing loans stay recorded.`,'inventoryQuantity',`<input type="hidden" name="item_id" value="${esc(item.id)}"><input type="hidden" name="expected_total" value="${esc(item.quantity_total)}"><input type="hidden" name="expected_available" value="${esc(item.quantity_available)}"><div class="field"><label for="target_available">New quantity in stock (${esc(item.unit)})</label><input id="target_available" name="target_available" type="number" min="0" max="${2147483647-checkedOut}" step="1" value="${esc(item.quantity_available)}" required></div><div class="field"><label for="quantity_note">Reason for correction</label><textarea id="quantity_note" name="note" maxlength="2000" required placeholder="e.g. Counted five additional sensors after a workshop"></textarea></div>`);
  }
  if(action==='inventoryUnitForm'&&admin()&&inventoryCatalogReady){
    const item=(cache.inventory_items||[]).find(x=>x.id===id);if(!item)return;
    const checkedOut=Number(item.quantity_total)-Number(item.quantity_available);
    if(checkedOut>0)return modal(`<span class="eyebrow">INVENTORY</span><h2>Change measurement unit</h2><p>${esc(item.name)} has ${checkedOut} ${esc(item.unit)} checked out. Record their return before changing how this item is counted.</p><button class="button" type="button" data-action="inventoryMoveForm" data-movement="return" data-id="${esc(item.id)}">Record return →</button>`);
    return form('Change measurement unit',`${esc(item.name)} is currently counted as ${item.quantity_available} ${esc(item.unit)}. Enter the count and low-stock level in the new unit. Older movements keep their original unit in history.`,'inventoryUnit',`<input type="hidden" name="item_id" value="${esc(item.id)}"><input type="hidden" name="expected_unit" value="${esc(item.unit)}"><input type="hidden" name="expected_total" value="${esc(item.quantity_total)}"><input type="hidden" name="expected_available" value="${esc(item.quantity_available)}"><input type="hidden" name="expected_reorder_level" value="${esc(item.reorder_level)}"><div class="field"><label for="new_unit">New measurement unit</label><input id="new_unit" name="new_unit" maxlength="30" value="${esc(item.unit)}" placeholder="e.g. pcs, cm, g, rolls or sets" required></div><div class="field"><label for="new_quantity">New count in the new unit</label><input id="new_quantity" name="new_quantity" type="number" min="0" max="2147483647" step="1" value="${esc(item.quantity_available)}" required><small class="hint">Keep this number for a label correction; recount when converting to a different sized unit.</small></div><div class="field"><label for="new_reorder_level">Low-stock level in the new unit</label><input id="new_reorder_level" name="new_reorder_level" type="number" min="0" max="2147483647" step="1" value="${esc(item.reorder_level)}" required></div><div class="field"><label for="unit_note">Reason for change</label><textarea id="unit_note" name="note" maxlength="2000" required placeholder="e.g. Changed from metres to centimetres and recounted stock"></textarea></div>`);
  }
  if(action==='inventoryEditForm'&&admin()&&inventoryCatalogReady){
    const item=(cache.inventory_items||[]).find(x=>x.id===id);if(!item)return;
    return form('Edit item details','Update descriptions here. The reason and before/after values stay in stock history.','inventoryDetails',`<input type="hidden" name="item_id" value="${esc(item.id)}"><div class="notice">Need to change stock or units? <button type="button" class="text-button" data-action="inventoryQuantityForm" data-id="${esc(item.id)}">Update quantity →</button> · <button type="button" class="text-button" data-action="inventoryUnitForm" data-id="${esc(item.id)}">Change unit →</button></div>`+field('Item name','name','text',item.name)+select('Item type','item_type',['component','tool','equipment','consumable','other'],item.item_type)+field('Category','category','text',item.category)+`<div class="field"><span class="field-label">Measurement unit</span><strong>${esc(item.unit)}</strong><input type="hidden" name="unit" value="${esc(item.unit)}"><small class="hint">Use Change unit to recount stock and preserve older units in history.</small></div>`+`<div class="field"><label for="reorder_level">Low-stock level</label><input id="reorder_level" name="reorder_level" type="number" min="0" max="2147483647" step="1" value="${esc(item.reorder_level)}" required></div>`+select('Condition','condition',['good','needs_repair','retired'],item.condition)+field('Storage location','location','text',item.location||'',false)+field('Serial or asset number (optional)','serial_number','text',item.serial_number||'',false)+`<div class="field"><label for="change_note">Reason for change</label><textarea id="change_note" name="note" maxlength="2000" required></textarea></div>`);
  }
  if(action==='inventoryMoveForm'&&admin()&&inventoryCatalogReady){
    const item=(cache.inventory_items||[]).find(x=>x.id===id);if(!item)return;
    const first=el.dataset.movement==='return'?'return':['component','consumable'].includes(item.item_type)?'issue_stock':'check_out';
    const kinds=first==='return'?['return','check_out','add_stock','remove_stock','issue_stock']:first==='issue_stock'?['issue_stock','add_stock','remove_stock','check_out','return']:['check_out','return','add_stock','remove_stock','issue_stock'];
    return form('Record movement',`${esc(item.name)} · ${item.quantity_available} of ${item.quantity_total} ${esc(item.unit)} in stock.`,'inventoryMovement',`<input type="hidden" name="item_id" value="${esc(item.id)}">`+select('Movement','movement_kind',kinds)+`<div class="field"><label for="movement_quantity">Quantity (${esc(item.unit)})</label><input id="movement_quantity" name="quantity" type="number" min="1" max="2147483647" step="1" value="1" required></div><div class="field" id="movementMember"><label for="member_id">Member receiving or returning it</label><select id="member_id" name="member_id" required>${movementMemberOptions(item.id,first)}</select></div><div class="field"><label for="movement_note">Purpose / project / reason</label><textarea id="movement_note" name="note" maxlength="2000" required></textarea></div>`);
  }
  if(action==='financeEntryForm'&&admin()&&financeAdminReady)return form('Record transaction','Enter income or spending in GHS and attach the supporting receipt. Only an administrator can approve it.','financeEntry',select('Type','entry_type',['income','expense'])+select('Category','category',['Opening balance','Membership dues','Donation','Sponsorship','Event','Equipment','Transport','Training','Operations','Other'])+`<div class="field"><label for="amount">Amount (GHS)</label><input id="amount" name="amount" type="number" min="0.01" max="9999999999.99" step="0.01" required></div>`+field('Transaction date','occurred_on','date',new Date().toISOString().slice(0,10))+area('Purpose / explanation','description')+field('From / paid to (optional)','counterparty','text','',false)+field('Receipt or transfer reference (optional)','reference','text','',false)+'<label class="field">Supporting receipt (up to 10 MB)<input name="receipt" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required></label>');
  if(action==='retryWorkspace'){if(session)return signedIn(session);return signInDialog('signin');}
  if(action.startsWith('calendar')&&['calendarPrev','calendarNext','calendarToday','calendarDay','calendarView','calendarPage','calendarReset','calendarNextItem','calendarExport','calendarPrint','calendarCopyDate','calendarCreate','calendarGoogleItem','calendarIcsItem','calendarTeaching','calendarProject'].includes(action)){
    if(!clubAccess())return;
    if(action==='calendarPrev'||action==='calendarNext')return calendarMove(action==='calendarNext'?1:-1);
    if(action==='calendarToday')return calendarNavigate(new Date());
    if(action==='calendarDay'){const date=calendarParseDay(el.dataset.date);if(date)return calendarNavigate(date,calendarViews.includes(el.dataset.view)?el.dataset.view:calendarView);return;}
    if(action==='calendarView'){if(calendarViews.includes(el.dataset.view))calendarNavigate(calendarSelected,el.dataset.view);return;}
    if(action==='calendarPage'){const offset=Number(el.dataset.offset);if(![-1,1].includes(offset))return;const range=calendarRange(),count=calendarBetween(calendarFilteredEntries(),range.start,range.end).length;calendarAgendaPage=Math.max(0,Math.min(Math.max(0,Math.ceil(count/30)-1),calendarAgendaPage+offset));render();return;}
    if(action==='calendarReset'){calendarSearch='';Object.assign(calendarPreferences,{kinds:Object.keys(calendarKinds),mine:false,track:'all',response:'all',online:false,hidePast:false});calendarAgendaPage=0;saveCalendarPreferences();render();return;}
    if(action==='calendarNextItem'){const next=calendarFilteredEntries().find(item=>calendarDisplayEnd(item)>new Date());if(next)return calendarNavigate(new Date(next.starts_at),'day');return show('No upcoming items match your filters.');}
    if(action==='calendarExport'){const range=calendarRange();return calendarDownload(calendarBetween(calendarFilteredEntries(),range.start,range.end),`space-${calendarView}-${calendarDayKey(range.start)}.ics`);}
    if(action==='calendarPrint'){prepareCalendarPrint();return window.print();}
    if(action==='calendarCopyDate'){
      const url=new URL(location.href);url.hash=`calendar/${calendarDayKey(calendarSelected)}/${calendarView}`;
      if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(url.href).then(()=>show('Date link copied. Others see only the items their account permits.')).catch(()=>modal(`<h2>Copy this date link</h2><p>Each person sees only their permitted calendar items.</p><input class="workspace-search-input" aria-label="Calendar date link" readonly value="${esc(url.href)}">`));
      return modal(`<h2>Copy this date link</h2><input class="workspace-search-input" aria-label="Calendar date link" readonly value="${esc(url.href)}">`);
    }
    if(action==='calendarCreate')return admin()?calendarEventForm(calendarSelected):undefined;
    if(action==='calendarGoogleItem'||action==='calendarIcsItem'){const item=calendarEntries().find(item=>item.kind===el.dataset.kind&&item.id===id);if(item)return calendar(item,action==='calendarIcsItem');return;}
    if(action==='calendarTeaching'){e.preventDefault();if(!teacher())return;close();location.hash='#teaching';return;}
    if(action==='calendarProject'){if(!(cache.projects||[]).some(project=>project.id===id))return;close();location.hash='#projects';projectDetail(id);return;}
  }
  if(action==='calendarItem'&&advancedReady){const item=calendarEntries().find(i=>i.kind===el.dataset.kind&&i.id===id);if(item?.space_session){activeCourseId=item.course_id;advancedTab='sessions';location.hash='#classroom/'+item.course_id;return;}if(item?.space_meeting){activeMeetingId=id;location.hash='#meeting-room/'+id;return;}}
  if(action==='calendarItem')return calendarItem(el.dataset.kind,id);
  if(action==='teachingTab'){
    if(!teacher())return;
    const target=el.dataset.tab;
    if(!['overview','students','classwork','workshops',...(courseLifecycleReady?['past']:[]),'reviews','materials',...(!admin()?['profile']:[])].includes(target))return;
    teachingTab=target;render();
    if(el.getAttribute('role')==='tab')requestAnimationFrame(()=>document.getElementById(`teaching-tab-${target}`)?.focus());
    else document.getElementById(`teaching-tab-${target}`)?.scrollIntoView({behavior:'smooth',block:'start'});
    return;
  }
  if(action==='courseView'&&clubAccess()){
    const view=el.dataset.view;if(!['mine','explore','tools'].includes(view))return;
    courseView=view;render();
    document.querySelector(`.course-view-button[data-view="${view}"]`)?.focus();
    return;
  }
  if(action==='courseSelect'&&clubAccess()&&courseReady){
    if(!(cache.course_enrollments||[]).some(e=>e.course_id===id&&e.learner_id===session.user.id))return;
    activeCourseId=id;courseDetailView='overview';courseView='mine';navigateClassroom(id,'overview');return;
  }
  if(action==='courseDetailView'&&clubAccess()&&courseReady){
    const view=el.dataset.view;if(!['overview','materials','classwork','submit','feedback'].includes(view))return;
    courseDetailView=view;if(page==='classroom'){navigateClassroom(activeCourseId,classroomTabAliases[view]||'overview');return;}render();
    document.querySelector(`.course-detail-button[data-view="${view}"]`)?.focus();
    return;
  }
  if(action==='browseLearningTrack'){if(clubAccess()&&courseTracks.some(t=>t.name===el.dataset.track)){courseView='explore';courseTrack=el.dataset.track;}return;}
  if(action==='courseTrack'){const track=el.dataset.track;if(track==='all'||courseTracks.some(t=>t.name===track)){courseTrack=track;render();}return;}
  if(action==='focusCourse'){e.preventDefault();return openWorkspaceCourse(id,el.dataset.view);}
  if(action==='courseRoster'&&teacher()&&courseReady&&coursePlanningReady){
    const course=(cache.courses||[]).find(c=>c.id===id);
    if(!course||!admin()&&course.instructor_id!==session.user.id)return;
    const learners=(cache.course_enrollments||[]).filter(e=>e.course_id===id);
    return modal(`<span class="eyebrow">TEACHING STUDIO</span><h2>${esc(course.title)} · students</h2><p class="muted">${learners.length} enrolled member${learners.length===1?'':'s'}. Private profiles show their name here only because they are in this workshop.</p><div class="teacher-roster-list">${learners.map(e=>`<div class="teacher-roster-row"><span><strong>${esc(courseLearnerName(id,e.learner_id))}</strong><small>${esc(courseProgress(e))}</small></span>${courseOpen(course)&&e.status==='enrolled'&&!(cache.course_submissions||[]).some(s=>s.course_id===id&&s.learner_id===e.learner_id)?`<button type="button" class="text-button" data-action="unassignCourseForm" data-id="${esc(id)}" data-learner="${esc(e.learner_id)}">Remove</button>`:''}</div>`).join('')||empty('No learners yet','Members can add this workshop to their learning plans, or you can assign one by email.')}</div>`);
  }
  if(action==='assignLearnerForm'&&teacher()&&courseReady&&coursePlanningReady){
    const course=(cache.courses||[]).find(c=>c.id===id);
    if(!course||!courseOpen(course)||!admin()&&course.instructor_id!==session.user.id)return;
    return form('Assign a member',`Add an approved club member to ${esc(course.title)} using the email they use to sign in. They will receive an in-app notification. They can still join other workshops.`,'courseLearner',`<input type="hidden" name="course_id" value="${esc(id)}">${field('Member sign-in email','email','email')}`);
  }
  if(action==='editCourseScheduleForm'&&teacher()&&courseReady&&coursePlanningReady){
    const course=(cache.courses||[]).find(c=>c.id===id);
    if(!course||!admin()&&course.instructor_id!==session.user.id)return;
    return form('Workshop schedule',`Update the start time and project deadline for ${esc(course.title)}. Enrolled students will receive an in-app notification. Work can still be submitted after the deadline.`,'courseSchedule',`<input type="hidden" name="course_id" value="${esc(id)}">${field('Start date and time','starts_at','datetime-local',courseDateInput(course.starts_at),false)}${field('Project deadline (optional)','submission_due_at','datetime-local',courseDateInput(course.submission_due_at),false)}`);
  }
  if(action==='editCourseContentForm'&&teacher()&&courseReady){
    const course=(cache.courses||[]).find(c=>c.id===id);
    if(!course||!admin()&&course.instructor_id!==session.user.id)return;
    const original=String(course.description||'').replace(/\r\n?/g,'\n');
    const parts=original.match(/^Build:\s*([\s\S]*?)\n\nPractice:\s*([\s\S]*?)\n\nTools:\s*([\s\S]*)$/);
    const build=parts?parts[1]:original,practice=parts?parts[2]:'',tools=parts?parts[3]:'';
    return form('Edit workshop plan','Describe the build, hands-on activities and tools learners need. Older freeform descriptions appear in the build goal for you to revise.','courseContent',`<input type="hidden" name="course_id" value="${esc(id)}">${field('Workshop title','title','text',course.title)}${select('Learning track','category',allowedTeachingTracks(),courseTrackFor(course))}${select('Level','level',['Beginner','Intermediate','Advanced'],course.level)}${area('What will students build?','build_goal',build)}${area('Hands-on activities and tests','practice_steps',practice)}${field('Tools and materials','tools','text',tools)}${field('Resource URL (optional)','resource_url','url',course.resource_url||'',false)}`);
  }
  if(action==='endCourseForm'&&teacher()&&courseReady&&courseLifecycleReady){
    const course=(cache.courses||[]).find(c=>c.id===id);
    if(!course||!courseOpen(course)||!admin()&&course.instructor_id!==session.user.id)return;
    return modal(`<span class="eyebrow">NEXT WORKSHOP INTAKE</span><h2>End enrollment for ${esc(course.title)}?</h2><p>New students will not be able to join this workshop. Students already enrolled can finish their projects, submit revisions and receive your feedback. Their materials, submissions and completion records remain available.</p><p class="subtle">Publish a new workshop afterward and add your next group of students by email.</p><form id="editor" data-kind="courseEnd" class="form-stack"><input type="hidden" name="course_id" value="${esc(id)}"><button class="button" type="submit">End enrollment</button></form>`);
  }
  if(action==='deleteCourseForm'&&teacher()&&courseReady&&courseLifecycleReady){
    const course=(cache.courses||[]).find(c=>c.id===id);
    if(!course||course.status==='archived'||!admin()&&course.instructor_id!==session.user.id)return;
    const hasRecords=(cache.course_enrollments||[]).some(e=>e.course_id===id)||(cache.course_submissions||[]).some(s=>s.course_id===id)||(cache.course_completions||[]).some(x=>x.course_id===id)||(cache.learning_materials||[]).some(m=>m.course_id===id)||(cache.classroom_assignments||[]).some(a=>a.course_id===id);
    return modal(`<span class="eyebrow">WORKSHOP RECORDS</span><h2>${hasRecords?'Archive':'Delete if unused'}: ${esc(course.title)}?</h2><p>${hasRecords?'This removes the workshop from the public catalog and closes new enrollment. Enrolled students keep their classroom, materials, project submissions and completion records. You can still review and give feedback from Teaching studio.':'There are no visible student or material records for this workshop. An unused workshop will be deleted. If the database finds any linked students, materials or uploaded evidence, it will archive the workshop instead and preserve their work.'}</p><form id="editor" data-kind="courseDelete" class="form-stack"><input type="hidden" name="course_id" value="${esc(id)}"><button class="button ${hasRecords?'':'button-danger'}" type="submit">${hasRecords?'Archive workshop':'Delete if unused'}</button></form>`);
  }
  if(action==='markCourseSeen'&&teacher()&&courseSeenReady){void markCourseSeen(id,el);return;}
  if(action==='unassignCourseForm'&&teacher()&&courseReady&&coursePlanningReady){
    const course=(cache.courses||[]).find(c=>c.id===id),learnerId=el.dataset.learner;
    const enrollment=(cache.course_enrollments||[]).find(e=>e.course_id===id&&e.learner_id===learnerId);
    if(!course||!courseOpen(course)||!enrollment||!admin()&&course.instructor_id!==session.user.id)return;
    if(enrollment.status!=='enrolled'||(cache.course_submissions||[]).some(s=>s.course_id===id&&s.learner_id===learnerId))return show('A student with submitted work or a completion record cannot be removed.');
    return modal(`<span class="eyebrow">TEACHING STUDIO</span><h2>Remove student</h2><p>Remove ${esc(courseLearnerName(id,learnerId))} from ${esc(course.title)}? They will receive an in-app notification. They can rejoin later. Submitted work cannot be removed.</p><form id="editor" data-kind="courseUnassign" class="form-stack"><input type="hidden" name="course_id" value="${esc(id)}"><input type="hidden" name="learner_id" value="${esc(learnerId)}"><button class="button" type="submit">Remove student</button></form>`);
  }
  if(action==='enrollCourse'&&clubAccess()&&courseReady){
    if(!(cache.courses||[]).some(c=>c.id===id&&courseOpen(c)))return show('This workshop is closed to new students. Explore an active workshop.');
    return enrollAndOpenCourse(id);
  }
  if(action==='submitCourseForm'&&clubAccess()&&courseReady){
    const course=(cache.courses||[]).find(c=>c.id===id);
    const enrollment=(cache.course_enrollments||[]).find(e=>e.course_id===id&&e.learner_id===session.user.id&&e.status==='enrolled');
    if(!course||!enrollment|| (cache.course_submissions||[]).some(s=>s.course_id===id&&s.learner_id===session.user.id&&s.review_status==='submitted'))return;
    return modal(`<span class="eyebrow">PRACTICAL WORKSHOP</span><h2>Submit your project</h2><p class="muted">${esc(course.title)} · Explain what you built, how you tested it, and what you learned. You may attach a PDF or image up to 10 MB.</p><form id="editor" data-kind="courseSubmission" class="form-stack"><input type="hidden" name="course_id" value="${esc(id)}">${area('Build notes and test results','details')}${field('Project or demo URL (optional)','evidence_url','url','',false)}<div class="field"><label for="course_file">Evidence file (optional)</label><input id="course_file" name="course_file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp"></div><button class="button" type="submit">Send project for review</button></form>`);
  }
  if(action==='downloadCourseEvidence'&&clubAccess()&&courseReady)return downloadCourseEvidence(id);
  if(action==='reviewCourseForm'&&teacher()&&courseReady){
    const attempt=(cache.course_submissions||[]).find(s=>s.id===id&&s.review_status==='submitted'),course=(cache.courses||[]).find(c=>c.id===attempt?.course_id);
    const decision=el.dataset.status;if(!attempt||!course||attempt.learner_id===session.user.id||(!admin()&&course.instructor_id!==session.user.id)||!['accepted','revision_requested'].includes(decision))return;
    return modal(`<span class="eyebrow">TEACHER FEEDBACK</span><h2>${decision==='accepted'?'Accept and complete project':'Ask for a revision'}</h2><p class="muted">${esc(course.title)} · ${esc(courseLearnerName(course.id,attempt.learner_id))}</p><p class="subtle">Build and test notes</p><p class="course-feedback">${esc(attempt.details)}</p>${attempt.evidence_url?`<a class="link" href="${esc(cleanUrl(attempt.evidence_url))}" target="_blank" rel="noopener noreferrer">Open project link ↗</a>`:''}${attempt.evidence_path?`<button type="button" class="text-button" data-action="downloadCourseEvidence" data-id="${esc(attempt.id)}">Open submitted evidence ↗</button>`:''}<p class="subtle">${decision==='accepted'?'Explain what worked and one useful next step. Acceptance records the student’s completion.':'Explain what to improve and how the student can test the revised build.'}</p><form id="editor" data-kind="courseReview" class="form-stack"><input type="hidden" name="submission_id" value="${esc(id)}"><input type="hidden" name="decision" value="${esc(decision)}"><div class="field"><label for="feedback">Feedback for the student</label><textarea id="feedback" name="feedback" minlength="5" maxlength="3000" required placeholder="Mention a specific result, then give one actionable suggestion."></textarea></div>${decision==='accepted'?'<label><input type="checkbox" name="completion_ack" required> I confirm this member completed the course requirements. Issue the certificate using my saved name and signature.</label><p class="hint">Set up your signature from Teaching studio → Certificate signature before accepting.</p>':''}<p class="auth-feedback" data-certificate-feedback role="status" hidden></p><button class="button" type="submit">${decision==='accepted'?'Accept and issue certificate':'Send revision request'}</button></form>`);
  }
  if(action==='assignCourseForm'&&admin()&&courseReady){
    const course=(cache.courses||[]).find(c=>c.id===id);if(!course)return;
    const teachers=(cache.profiles||[]).filter(p=>p.membership_status==='approved'&&(['teacher','admin'].includes(p.role)||p.role==='founder'&&p.founder_teaching_enabled===true)&&(!learningHubReady||p.role==='admin'||(cache.teaching_track_assignments||[]).some(t=>t.teacher_id===p.id&&t.track===courseTrackFor(course))));
    return modal(`<span class="eyebrow">TEACHING STUDIO</span><h2>Assign workshop teacher</h2><p class="muted">${esc(course.title)}</p><form id="editor" data-kind="courseInstructor" class="form-stack"><input type="hidden" name="course_id" value="${esc(id)}"><div class="field"><label for="teacher_id">Approved teacher</label><select id="teacher_id" name="teacher_id" required>${teachers.map(p=>`<option value="${esc(p.id)}" ${p.id===course.instructor_id?'selected':''}>${esc(p.full_name)} · ${esc(p.role)}</option>`).join('')}</select></div><button class="button" type="submit">Assign teacher</button></form>`);
  }
  if(action==='login'||action==='signup')return signInDialog('signup');
  if(action==='signin')return signInDialog('signin');
  if(action==='forgotPassword')return passwordResetDialog();
  if(action==='togglePassword'){const input=document.getElementById(el.dataset.input);if(input&&['password','text'].includes(input.type)){const reveal=input.type==='password';input.type=reveal?'text':'password';el.textContent=reveal?'Hide':'Show';el.setAttribute('aria-pressed',String(reveal));el.setAttribute('aria-label',(reveal?'Hide':'Show')+' password');}return;}
  if(action==='memberProfile')return memberProfile(id);
  if(memberDirectoryAction(action,el,id))return;
  if(action==='openDm'){
    if(!clubAccess()||!dmReady||!id||id===session.user.id)return;
    if(activePeerId!==id){dmSearchRequest++;dmSearchOpen=false;dmSearchTerm='';dmSearchRows=[];dmSearchBusy=false;dmReactionTarget=null;dmEmojiOpen=false;}

    activePeerId=id;
    if($('#modal').open)close();
    const hash='#messages/'+id;
    if(location.hash!==hash){location.hash=hash;return;}
    render();void loadDmThread();return;
  }
  if(action==='closeDm'){
    if(page!=='messages')return;
    activePeerId=null;dmRequest++;dmSearchRequest++;dmSearchBusy=false;dmThreadLoading=false;dmEarlierLoading=false;
    if(location.hash!=='#messages')location.hash='#messages';else render();return;
  }
  if(action==='removeDmImage'){
    const draft=dmDraftFor(activePeerId);
    clearDmDraftFile(draft);draft.token=null;spaceSaveDmDraft(activePeerId,draft);
    const picker=$('#dmComposer [name=dm_image]');
    if(picker)picker.value='';
    $('#dmComposer .dm-image-preview')?.remove();
    $('#dmBody')?.focus({preventScroll:true});
    return;
  }
  if(action==='feedPostForm'){
    if(!feedReady)return show('Activate the Supabase activity feed migration first.');
    const options='<option value="">No document attached</option>'+(cache.documents||[]).map(d=>`<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('');
    return form('Share an update','Tell members about a build, question or technology worth discussing.','feedPost',(mediaReady?field('Headline (optional)','title','text','',false)+select('Topic','category',['Project update','Technology','Build log','Question','Opportunity']):'')+area('Your update','body')+(mediaReady?`<div class="field"><label for="post_image">Gallery image (optional, max 5 MB)</label><input id="post_image" name="post_image" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></div>`:'')+field('Link to a resource (optional)','link_url','url','',false)+`<div class="field"><label for="document_id">Club document (optional)</label><select id="document_id" name="document_id">${options}</select></div>`);
  }
  if(action==='editFeedPost'){const p=(cache.activity_posts||[]).find(x=>x.id===id);if(p?.author_id===session?.user.id)return form('Edit update','Revise your post.','feedEdit',(mediaReady?field('Headline','title','text',p.title||'',false)+select('Topic','category',['Project update','Technology','Build log','Question','Opportunity'],p.category||'Project update'):'')+area('Your update','body',p.body)+`<input type="hidden" name="post_id" value="${esc(id)}">`);return;}
  if(action==='replyFeedComment'){
    const c=(cache.activity_comments||[]).find(x=>x.id===id);if(!c||c.parent_id)return;
    return form('Reply to comment',`Reply to ${esc(memberName(c.author_id))}.`,'feedReply',area('Your reply','body')+`<input type="hidden" name="post_id" value="${esc(c.post_id)}"><input type="hidden" name="parent_id" value="${esc(c.id)}">`);
  }
  if(action==='removeFeedPost')return removeFeedPost(id);
  if(action==='likeFeedPost')return toggleFeedLike(id);
  if(action==='jumpPost')return document.getElementById(`post-${id}`)?.scrollIntoView({behavior:'smooth',block:'center'});
  if(action==='allFeedComments')return allFeedComments(id);
  if(action==='selectChannel'){activeChannelId=id;render();void loadChannelHistory();markChannelRead(id);return;}
  if(action==='reloadChannelHistory'&&clubAccess())return loadChannelHistory();
  if(action==='channelOlder'||action==='channelNewer'){
    if(!clubAccess()||channelHistoryLoading)return;
    const next=channelPage+(action==='channelOlder'?1:-1);
    if(next<0||next*50>=channelTotal)return;
    channelPage=next;return loadChannelHistory();
  }
  if(action==='reloadDmThread'&&clubAccess())return loadDmThread();
  if(['memberDirectoryPrev','memberDirectoryNext','projectListPrev','projectListNext'].includes(action)){
    if(!clubAccess())return;
    const memberList=action.startsWith('memberDirectory');
    const current=memberList?memberDirectoryPage:projectListPage;
    const total=memberList?directoryResults().length:(cache.projects||[]).length;
    const next=current+(action.endsWith('Next')?1:-1);
    if(next<0||next*(memberList?memberPageSize:50)>=total)return;
    if(memberList)memberDirectoryPage=next;else projectListPage=next;
    render();
    if(memberList){
      const paths=[...document.querySelectorAll('.person-photo-trigger[data-id]')].map(photo=>(cache.profiles||[]).find(p=>p.id===photo.dataset.id)?.avatar_path).filter(Boolean);
      void hydrateMedia(paths).then(changed=>{if(changed&&page==='members'&&memberDirectoryPage===next)render();}).catch(console.error);
    }
    return;
  }
  if(action==='thread')return threadDialog(id);
  if(action==='react')return toggleReaction(id,el.dataset.emoji);
  if(action==='editMessage'){const m=(channelHistoryRows||[]).find(x=>x.id===id)||(cache.channel_messages||[]).find(x=>x.id===id);if(m)return form('Edit message','Update your message in this channel.','editMessage',area('Message','body',m.body)+`<input type="hidden" name="message_id" value="${esc(id)}">`);return;}
  if(action==='removeMessage')return removeMessage(id);
  if(action==='searchChat')return form('Search messages','Find a conversation across club channels.','searchChat',field('Search term','term'));
  if(action==='openChannel'){close();activeChannelId=id;location.hash='#channels';render();void loadChannelHistory();markChannelRead(id);return;}
  if(action==='report'){activeReportTarget={type:el.dataset.type,id};return form('Report content','Tell administrators what needs attention.','report',area('Reason for report','reason'));}
  if(action==='reviewMember')return reviewMember(id,el.dataset.status);
  if(action==='approveApplicantTeacher'&&admin()){
    const applicant=applicationRows.find(p=>p.id===id&&p.application_type==='member'&&['pending','rejected'].includes(p.membership_status));
    const eligibility=applicationVerification.get(id);
    if(!applicant||eligibility?.verified!==true)return;
    return modal(`<span class="eyebrow">APPLICATION REVIEW</span><h2>Approve ${esc(applicant.full_name)} as a teacher?</h2><p class="muted">They applied as a member. This grants teacher access, sends the normal approval notification and queues the first approval email if the email worker is running. They can complete their teaching details in Teaching studio.</p><form id="editor" data-kind="approveApplicantTeacher" class="form-stack"><input type="hidden" name="user_id" value="${esc(id)}"><button class="button" type="submit">Approve as teacher</button></form>`);
  }
  if(action==='promoteTeacher'&&admin()){
    const member=approvedAccountRows.find(p=>p.id===id&&p.role==='member'&&p.membership_status==='approved');
    if(!member)return;
    return modal(`<span class="eyebrow">TEACHER ACCESS</span><h2>Make ${esc(member.full_name)} a teacher?</h2><p class="muted">They will gain access to Teaching studio, course publishing, learning materials and assigned project reviews. They can complete their teaching details after signing in.</p><form id="editor" data-kind="promoteTeacher" class="form-stack"><input type="hidden" name="user_id" value="${esc(id)}"><button class="button" type="submit">Confirm teacher access</button></form>`);
  }
  if(action==='assignFounderRole'&&admin()){
    const account=approvedAccountRows.find(p=>p.id===id&&p.role==='teacher'&&p.membership_status==='approved'&&'founder_teaching_enabled' in p);
    if(!account)return;
    return modal(`<span class="eyebrow">FOUNDER LEADERSHIP</span><h2>Make ${esc(account.full_name)} a founder?</h2><p class="muted">They keep their teaching profile and assigned workshops and gain the private Founder room and finance review access. This takes effect immediately and sends an in-app notification.</p><form id="editor" data-kind="assignFounderRole" class="form-stack"><input type="hidden" name="user_id" value="${esc(id)}"><button class="button" type="submit">Make founder</button></form>`);
  }
  if(action==='viewTeacherProfile'&&admin())return void viewTeacherProfile(id);
  if(action==='toggleFounderTeaching'&&admin()){
    const account=approvedAccountRows.find(p=>p.id===id&&p.role==='founder'&&p.membership_status==='approved'&&'founder_teaching_enabled' in p);
    if(!account)return;
    const enable=!account.founder_teaching_enabled;
    return modal(`<span class="eyebrow">FOUNDER TEACHING</span><h2>${enable?'Assign teaching to':'Pause teaching for'} ${esc(account.full_name)}?</h2><p class="muted">${enable?'Their founder access stays active. They can use Teaching studio, complete a teaching profile and lead workshops.':'Their founder meetings and finance review stay available. Reassign their workshops before pausing teaching access.'}</p><form id="editor" data-kind="founderTeaching" class="form-stack"><input type="hidden" name="user_id" value="${esc(id)}"><input type="hidden" name="enabled" value="${enable}"><button class="button" type="submit">${enable?'Assign teaching':'Pause teaching'}</button></form>`);
  }
  if(action==='removeFounderRole'&&admin()){
    const account=approvedAccountRows.find(p=>p.id===id&&p.role==='founder'&&p.membership_status==='approved');
    if(!account)return;
    return modal(`<span class="eyebrow">FOUNDER ROLE</span><h2>Remove ${esc(account.full_name)} from founder leadership?</h2><p class="muted">Founder room access will end. Choose Teacher to give or retain teaching access and keep current workshop assignments, or Member to end teaching access. Reassign all their workshops before choosing Member. Their public founder profile, if published, is removed separately on the Founders page.</p><form id="editor" data-kind="removeFounderRole" class="form-stack"><input type="hidden" name="user_id" value="${esc(id)}">${select('Keep account as','next_role',['teacher','member'],account.founder_teaching_enabled?'teacher':'member')}<button class="button" type="submit">Remove founder role</button></form>`);
  }
  if(action==='removeFounderCard'&&admin()){
    const card=(cache.founders||[]).find(f=>f.id===id);if(!card)return;
    return modal(`<span class="eyebrow">PUBLIC PROFILE</span><h2>Remove ${esc(card.name)} from the Founders page?</h2><p class="muted">This removes the published card. It does not change anyone's account access or delete their posts and records.</p><form id="editor" data-kind="removeFounderCard" class="form-stack"><input type="hidden" name="card_id" value="${esc(id)}"><button class="button" type="submit">Remove public profile</button></form>`);
  }
  if(action==='readNotification')return markNotification(id);
  if(action==='openNotification')return openNotification(id,el);
  if(action==='resolveReport')return resolveReport(id);
  if(action==='moderateContent')return moderateReportedContent(id);
  if(action==='exportData')return exportClubContent();
  if(action==='exportCsv')return exportCsv(el.dataset.table);
  if(action==='investorUpdateForm'&&admin())return form('Investor update','Publish a reviewed club milestone for approved investors.','investorUpdate',field('Title','title')+select('Category','category',['Project milestone','Demonstration','Partnership','Club progress'])+area('Update','summary'));
  if(action==='investorInquiryForm'&&investor())return form('Investor inquiry','Send a private question or partnership idea to club administrators.','investorInquiry',field('Subject','subject')+area('Your message','message'));
  if(action==='reviewInquiry'&&admin())return mutate(()=>db.from('investor_inquiries').update({status:'reviewed'}).eq('id',id));
  if(action==='toggleInvestorUpdate'&&admin()){
    const update=(cache.investor_updates||[]).find(x=>x.id===id);if(update)return mutate(()=>db.from('investor_updates').update({published:!update.published}).eq('id',id));return;
  }
  if(action==='rsvp')return saveRsvp(el.dataset.kind,id,el.dataset.response);
  if(action==='createMeet')return createMeetFor(el.dataset.kind,id);
  if(action==='projectMemberForm'){
    const current=new Set((cache.project_members||[]).filter(m=>m.project_id===activeProject).map(m=>m.user_id));
    const options=(cache.profiles||[]).filter(p=>p.membership_status==='approved'&&p.role!=='investor'&&!current.has(p.id)).map(p=>`<option value="${esc(p.id)}">${esc(p.full_name)} (@${esc(p.handle)})</option>`).join('');
    return modal(`<span class="eyebrow">PROJECT TEAM</span><h2>Add collaborator</h2><form id="editor" data-kind="projectMember" class="form-stack"><div class="field"><label for="user_id">Approved member</label><select id="user_id" name="user_id" required>${options}</select></div><button class="button" type="submit" ${options?'':'disabled'}>Add to project</button></form>`);
  }
  if(action==='milestoneForm')return form('Milestone','Set a delivery goal for the project.','milestone',field('Title','title')+field('Due date','due_at','date','',false));
  if(action==='milestoneDone')return mutate(()=>db.from('project_milestones').update({status:'done'}).eq('id',id));
  if(action==='assignTask'){
    const t=(cache.project_tasks||[]).find(x=>x.id===id);if(!t)return;
    const memberOptions='<option value="">Unassigned</option>'+(cache.project_members||[]).filter(m=>m.project_id===t.project_id).map(m=>`<option value="${esc(m.user_id)}" ${m.user_id===t.assignee_id?'selected':''}>${esc(memberName(m.user_id))}</option>`).join('');
    const milestoneOptions='<option value="">No milestone</option>'+(cache.project_milestones||[]).filter(m=>m.project_id===t.project_id).map(m=>`<option value="${esc(m.id)}" ${m.id===t.milestone_id?'selected':''}>${esc(m.title)}</option>`).join('');
    return modal(`<span class="eyebrow">PROJECT TASK</span><h2>Assign task</h2><p>${esc(t.title)}</p><form id="editor" data-kind="assignTask" class="form-stack"><input type="hidden" name="task_id" value="${esc(t.id)}"><div class="field"><label for="assignee_id">Team member</label><select id="assignee_id" name="assignee_id">${memberOptions}</select></div><div class="field"><label for="milestone_id">Milestone</label><select id="milestone_id" name="milestone_id">${milestoneOptions}</select></div><button class="button" type="submit">Save assignment</button></form>`);
  }
  if(action==='shareDoc'){
    if(!communityReady)return show('Run the Supabase community upgrade first.');
    const options='<option value="">Library only</option>'+(cache.channels||[]).map(c=>`<option value="${esc(c.id)}" ${c.id===activeChannelId&&page==='channels'?'selected':''}># ${esc(c.name)}</option>`).join('');
    return modal(`<span class="eyebrow">CLUB LIBRARY</span><h2>Share a document</h2><p class="muted">Files are private to signed-in club members. Maximum size: 10 MB.</p><form id="editor" data-kind="document" class="form-stack"><div class="field"><label for="upload">Choose a file</label><input id="upload" name="upload" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip,.png,.jpg,.jpeg,.stl" required></div><div class="field"><label for="channel_id">Share in channel</label><select id="channel_id" name="channel_id">${options}</select></div><button class="button" type="submit">Upload document</button></form>`);
  }
  if(action==='learningForm'||action==='driveLearningForm'||action==='webLearningForm')return learningMaterialEditor(el.dataset.course,
    action==='webLearningForm'?'website':action==='driveLearningForm'?'drive':'upload');
  if(action==='learningMaterialSource'&&teacher()&&learningReady)return selectLearningMaterialSource(el.closest('form[data-learning-material]'),el.dataset.source);
  if(action==='learningWebsiteSuggestion'&&teacher()&&learningReady)return fillLearningWebsiteSuggestion(el.closest('form[data-learning-material]'),el.dataset.index);
  if(action==='downloadLearning')return downloadLearning(id);
  if(action==='viewDriveMaterial')return viewDriveMaterial(id);
  if(action==='learningRemovalForm')return learningRemovalForm(id);
  if(action==='downloadDoc')return downloadDocument(id);
  if(action==='documentVersions')return documentVersions(id);
  if(action==='downloadVersion')return downloadVersion(id);
  if(action==='uploadRevision')return uploadRevisionDialog(id);
  if(action==='channelForm')return form('Channel','Create a focused place for members to collaborate.','channel',field('Channel name','name')+field('Short description','description'));
  if(action==='newsForm')return form('Technology article','Share the source and explain why it matters to the club. Administrators review submissions.','news',field('Headline','title')+field('Article link','url','url')+select('Topic','category',['Technology','Robotics','AI','Energy','Electronics','Software','Research'])+area('Why it matters','summary'));
  if(action==='reviewNews')return reviewNews(id,el.dataset.status);
  if(action==='inviteFounder')return form('Founder invitation','Use the email address this founder will use to sign in.','founderInvite',field('Founder email','email','email'));
  if(action==='acceptFounder')return acceptFounder();
  if(action==='founderMeetingForm')return form('Founder meeting','Add the Google Meet link and an agenda for accepted founders.','founderMeeting',field('Meeting title','title')+area('Agenda','agenda')+field('Start','starts_at','datetime-local')+field('End','ends_at','datetime-local')+field('Google Meet URL','meet_url','url','',false));
  if(action==='founderCalendar'||action==='founderIcs'){const m=(cache.founder_meetings||[]).find(x=>x.id===id);if(m)calendar({...m,description:m.agenda,location:'Online'},action==='founderIcs');return;}
  if(action==='changeEmail'){pendingEmail='';sessionStorage.removeItem('innovatex.pendingEmail');sessionStorage.removeItem('innovatex.pendingType');sessionStorage.removeItem('innovatex.pendingAuthMode');return signInDialog(pendingAuthMode);}
  if(action==='resendCode'){if(el.disabled)return;el.disabled=true;return requestCode(pendingEmail).catch(error=>authFeedback($('#editor'),error.message||'Could not send a code. Try again.')).finally(()=>{el.disabled=false;});}
  if(action==='avatarForm'){
    if(!avatarReady)return show('Run the Supabase profile photo migration first.');
    modal(`<span class="eyebrow">MY PROFILE</span><h2>Change profile photo</h2><div class="avatar-preview">${memberAvatar(session.user.id,true)}<p>Choose a clear image. Approved club members can see your photo in conversations and the directory.</p></div><form id="editor" data-kind="avatar" class="form-stack"><div class="field"><label for="avatar_image">Photo (JPG, PNG, WebP or GIF, up to 5 MB)</label><input id="avatar_image" name="avatar_image" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required></div><button class="button" type="submit">Save photo</button></form>${me?.avatar_path?`<button class="text-button remove-avatar" data-action="removeAvatar">Remove current photo</button>`:''}`);
    return;
  }
  if(action==='removeAvatar')return removeAvatar();
  if(action==='profileForm'){
    const basic=field('Full name','full_name','text',me?.full_name||'')+(enhancedReady?field('Unique handle (for mentions)','handle','text',me?.handle||''):'')+field('Background / organization','programme','text',me?.programme||'',false)+field('Skills / interests','skills','text',me?.skills||'',false);
    const extra=(dmReady?field('Headline / role','headline','text',me?.headline||'',false)+`<div class="field"><label for="bio">About me</label><textarea id="bio" name="bio" maxlength="1200">${esc(me?.bio||'')}</textarea></div>`+select('Availability','availability',['available','busy','away'],me?.availability||'available'):'')+('profile_visibility' in (me||{})?`<div class="field"><label for="profile_visibility">Profile visibility</label><select id="profile_visibility" name="profile_visibility"><option value="club" ${me.profile_visibility==='club'?'selected':''}>Approved club members</option><option value="private" ${me.profile_visibility==='private'?'selected':''}>Only me and administrators</option></select></div>`:'');
    return form('My profile','Help other members recognize your work.','profile',basic+extra);
  }
  if(action==='projectForm')return form('New project','Start with a clear problem and the first test.','project',field('Project title','title')+field('One-line summary','summary')+area('Description and goal','description'));
  if(action==='projectDetail')return projectDetail(id);
  if(action==='projectEdit'){const p=(cache.projects||[]).find(x=>x.id===activeProject);return form('Update project','Keep the plan current.','projectEdit',field('Title','title','text',p.title)+field('Summary','summary','text',p.summary)+area('Description','description',p.description)+select('Status','status',['planning','building','testing','complete'],p.status)+field('Progress 0–100','progress','number',p.progress));}
  if(action==='taskForm'){
    const memberOptions='<option value="">Unassigned</option>'+(cache.project_members||[]).filter(m=>m.project_id===activeProject).map(m=>`<option value="${esc(m.user_id)}">${esc(memberName(m.user_id))}</option>`).join('');
    const milestoneOptions='<option value="">No milestone</option>'+(cache.project_milestones||[]).filter(m=>m.project_id===activeProject).map(m=>`<option value="${esc(m.id)}">${esc(m.title)}</option>`).join('');
    return form('Project task','Make the next step specific.','task',field('Task title','title')+field('Due date','due_at','date','',false)+(enhancedReady?`<div class="field"><label for="assignee_id">Assign to</label><select id="assignee_id" name="assignee_id">${memberOptions}</select></div><div class="field"><label for="milestone_id">Milestone</label><select id="milestone_id" name="milestone_id">${milestoneOptions}</select></div>`:''));
  }
  if(action==='taskDone')return mutate(async()=>db.from('project_tasks').update({status:'done'}).eq('id',id).select().single());
  if(action==='topicForm'||action==='projectTopic'){
    const options=['<option value="">Club-wide discussion</option>',...(cache.projects||[]).map(p=>`<option value="${esc(p.id)}" ${p.id===id?'selected':''}>${esc(p.title)}</option>`)].join('');
    return form('New discussion','Ask a focused question or share a decision.','topic',field('Title','title')+`<div class="field"><label for="project_id">Project</label><select id="project_id" name="project_id">${options}</select></div>`+select('Category','category',['General','Project idea','Technical help','Competition','Workshop'])+area('Your message','body'));
  }
  if(action==='topicDetail'){activeProject=id;return topicDetail(id);}
  if(action==='courseForm'&&teacher()){if(learningHubReady&&!allowedTeachingTracks().length)return show('Ask an administrator to assign your teaching courses first.');return form('Practical workshop','Choose one of the four tracks and describe the project learners will complete.','course',field('Workshop title','title')+select('Learning track','category',allowedTeachingTracks())+select('Level','level',['Beginner','Intermediate','Advanced'])+area('What will learners build?','build_goal')+area('Hands-on activities and tests','practice_steps')+field('Tools and materials','tools')+field('Start date and time','starts_at',coursePlanningReady?'datetime-local':'date','',false)+(coursePlanningReady?field('Project deadline (optional)','submission_due_at','datetime-local','',false):'')+field('Resource URL (optional)','resource_url','url','',false));}
  if(action==='eventForm'&&admin())return calendarEventForm();
  if(action==='announcementForm')return form('Alert','Important updates appear on the home page.','announcement',field('Title','title')+select('Priority','priority',['normal','urgent'])+area('Message','body'));
  if(action==='founderForm'&&admin())return form('Founder','Publish only details and photos this person has agreed to share.','founder',field('Name','name')+field('Role','role')+area('Bio','bio')+field('Profile URL','link_url','url','',false)+field('Order','sort_order','number','1')+(founderPortraitReady?'<div class="field"><label for="portrait_file">Public portrait (optional, JPG, PNG or WebP, max 5 MB)</label><input id="portrait_file" name="portrait_file" type="file" accept="image/jpeg,image/png,image/webp"><p class="hint">This photograph is visible to everyone on the Founders page.</p></div>':'<p class="hint">Portrait upload will be available after the founder portrait setup.</p>'));
  if(action==='editFounderForm'&&admin()&&founderPortraitReady){
    const card=(cache.founders||[]).find(f=>f.id===id);if(!card)return;
    return form('Founder profile','Update the public card with the founder’s consent.','founderEdit',`<input type="hidden" name="card_id" value="${esc(card.id)}">`+field('Name','name','text',card.name)+field('Role','role','text',card.role)+area('Bio','bio',card.bio||'')+field('Profile URL','link_url','url',card.link_url||'',false)+field('Order','sort_order','number',card.sort_order||1)+`<div class="field"><label for="portrait_file">${card.portrait_path?'Replace public portrait':'Add public portrait'} (optional, max 5 MB)</label><input id="portrait_file" name="portrait_file" type="file" accept="image/jpeg,image/png,image/webp"></div>${card.portrait_path?'<label class="hint"><input type="checkbox" name="remove_portrait" value="yes"> Remove current portrait</label>':''}`);
  }
  if(action==='calendar'||action==='ics'){const item=(cache.events||[]).find(x=>x.id===id);if(item)calendar(item,action==='ics');}
}
async function mutate(fn) {try{const {error}=await fn();if(error)throw error;close();await refresh();show('Saved successfully.');}catch(e){fail(e);}}
async function reviewMember(id,status) {
  if(!admin()||!['approved','rejected','suspended'].includes(status))return;
  try {const {error}=await db.rpc('review_membership',{p_user:id,p_status:status});if(error)throw error;await refresh();show(`Membership ${status}.`);}catch(e){fail(e);}
}
async function approveApplicantTeacher(id) {
  if(!admin()||!applicationRows.some(p=>p.id===id&&p.application_type==='member'&&['pending','rejected'].includes(p.membership_status)))return;
  try {
    const {error}=await db.rpc('approve_member_applicant_as_teacher',{p_user:id});
    if(error)throw error;
    close();await refresh();await loadAdminApplicationPages();show('Applicant approved as a teacher.');
  }catch(error){fail(error);}
}
async function promoteTeacher(id) {
  if(!admin()||!approvedAccountRows.some(p=>p.id===id&&p.role==='member'&&p.membership_status==='approved'))return;
  try {
    const {error}=await db.rpc('promote_member_to_teacher',{p_user:id});
    if(error)throw error;
    close();await refresh();await loadAdminApplicationPages();show('Member promoted to teacher. Their Teaching studio is ready.');
  }catch(error){fail(error);}
}
async function assignFounderRole(id) {
  if(!admin()||!approvedAccountRows.some(p=>p.id===id&&p.role==='teacher'&&p.membership_status==='approved'))return;
  try {
    const {error}=await db.rpc('assign_teacher_as_founder',{p_user:id});
    if(error)throw error;
    close();await refresh();await loadAdminApplicationPages();show('Teacher assigned as founder. Their teaching access remains active.');
  }catch(error){fail(error);}
}
async function viewTeacherProfile(id) {
  const account=approvedAccountRows.find(p=>p.id===id&&['teacher','founder'].includes(p.role)&&p.membership_status==='approved');
  if(!admin()||!account)return;
  try {
    const {data,error}=await db.from('teacher_profiles').select('*').eq('teacher_id',id).maybeSingle();
    if(error)throw error;
    modal(`<span class="eyebrow">PRIVATE TEACHING DETAILS</span><h2>${esc(account.full_name)}</h2>${data?`<div class="teacher-profile-review"><small>${esc(data.track)} · Updated ${dateTime(data.updated_at)}</small><h3>Experience or skills</h3><p>${esc(data.experience)}</p><h3>Practical teaching plan</h3><p>${esc(data.practical_focus)}</p><h3>Availability</h3><p>${esc(data.availability)}</p></div>`:'<p class="muted">This teacher has not completed their teaching profile yet.</p>'}`);
  }catch(error){fail(error);}
}
async function setFounderTeaching(id,enabled) {
  if(!admin()||!approvedAccountRows.some(p=>p.id===id&&p.role==='founder'&&p.membership_status==='approved'))return;
  try {
    const {error}=await db.rpc('set_founder_teaching',{p_user:id,p_enabled:enabled});
    if(error)throw error;
    close();await refresh();await loadAdminApplicationPages();show(enabled?'Founder teaching access enabled.':'Founder teaching access paused.');
  }catch(error){fail(error);}
}
async function removeFounderRole(id,nextRole) {
  if(!admin()||!['member','teacher'].includes(nextRole)||!approvedAccountRows.some(p=>p.id===id&&p.role==='founder'&&p.membership_status==='approved'))return;
  try {
    const {error}=await db.rpc('remove_founder_role',{p_user:id,p_next_role:nextRole});
    if(error)throw error;
    close();await refresh();await loadAdminApplicationPages();show(`Founder role removed. Account remains ${nextRole}.`);
  }catch(error){fail(error);}
}
async function removeFounderCard(id) {
  const card=(cache.founders||[]).find(f=>f.id===id);
  if(!admin()||!card)return;
  try {
    const {error}=await db.from('founders').delete().eq('id',id);
    if(error)throw error;
    let cleanupFailed=false;
    if(card.portrait_path){const removed=await db.storage.from('club-founder-portraits').remove([card.portrait_path]);if(removed.error){console.error('Founder portrait cleanup',removed.error);cleanupFailed=true;}}
    close();await refresh();show(cleanupFailed?'Profile removed. Delete its orphaned portrait from Storage manually.':'Public founder profile removed.');
  }catch(error){fail(error);}
}
async function markNotification(id) {
  const owner=session?.user.id,generation=authGeneration;if(!owner)return;
  const notice=(cache.notifications||[]).find(n=>n.id===id),previous=notice?.read_at,at=new Date().toISOString();
  if(notice)notice.read_at=at;updateInboxIndicators();
  try{const {error}=await requestWithDeadline(()=>db.from('notifications').update({read_at:at}).eq('id',id).eq('user_id',owner),8000,'The read status could not save.');if(error)throw error;
    if(owner===session?.user.id&&generation===authGeneration)void refreshInboxUnreadCount();
  }catch(error){if(owner===session?.user.id&&generation===authGeneration){if(notice)notice.read_at=previous;updateInboxIndicators();console.error('Notification read status',error);}}
}

async function openWorkspaceDestination(target){
  if(!session||!authReady||!approved())return false;
  const generation=authGeneration;
  location.hash='#'+target;route();await refreshVisiblePage({force:true});
  return generation===authGeneration&&!!session&&page===target&&workspacePageLoads.get(target)?.status==='ready';
}
async function openNotification(id,button) {
  if(button?.disabled)return;const text=button?.textContent;
  if(button){button.disabled=true;button.textContent='Opening…';button.setAttribute('aria-busy','true');}
  try{
  const n=(cache.notifications||[]).find(x=>x.id===id);if(!n)return;
  if(!n.read_at)void markNotification(id);
  setSidebarOpen(false);
  if(n.target_type==='certificate'){if(!certification)throw Error('Reload SPACE to open your certificate.');await certification.open(n.target_id);return;}
  if(n.target_type==='role_change'){if(!commerce)throw Error('Reload SPACE to open role updates.');await commerce.openRole(n.target_id);return;}
  if(n.target_type==='shop_product'){close();location.hash='#shop/'+n.target_id;route();return;}
  if(n.target_type==='shop_print'){commerce?.clearPrintingRoute?.();close();location.hash='#'+(admin()?'shop-admin':'shop')+'/3d-printing/'+n.target_id;route();return;}
  if(n.target_type==='learning_material'){await openLearningMaterialAlert(n.target_id);return;}
  if(n.target_type==='shop_order'){commerce?.clearOrderRoute?.();close();location.hash='#'+(admin()?'order-desk':'orders')+'/'+n.target_id;route();return;}
  if(n.kind==='membership'&&/^Your account role is now /i.test(n.title||'')){await refreshCurrentAccess();location.hash='#'+(commerce?.roleDestination()||'home');route();return;}
  if(n.target_type==='channel'){activeChannelId=n.target_id;location.hash='#channels';}
  else if(n.target_type==='project'){if(await openWorkspaceDestination('projects'))projectDetail(n.target_id);}
  else if(n.target_type==='course'){
    if(advancedReady&&['course_grade','course_session'].includes(n.kind)){activeCourseId=n.target_id;advancedTab=n.kind==='course_grade'?'grades':'sessions';location.hash='#classroom/'+n.target_id;return;}
    if(!await openWorkspaceDestination('courses'))return;
    const joined=(cache.course_enrollments||[]).some(e=>e.course_id===n.target_id&&e.learner_id===session?.user.id);
    courseView=joined?'mine':'explore';activeCourseId=joined?n.target_id:null;
    courseDetailView=joined&&/^(New classwork|Classwork feedback):/i.test(n.title||'')?'classwork':joined&&/^(Project accepted|Revision requested):/i.test(n.title||'')?'feedback':'overview';
    courseTrack='all';render();
    setTimeout(()=>{const target=document.getElementById(`course-${n.target_id}`);target?.querySelector('h2,h3')?.focus({preventScroll:true});target?.scrollIntoView({behavior:'smooth',block:'center'});},80);
  }
  else if(n.target_type==='chapter_office'){close();location.hash='#chapter-offices';route();return;}
  else if(n.target_type==='office_meeting')location.hash='#meeting-room/'+n.target_id;
  else if(n.target_type==='meeting')location.hash='#founder-room';
  else if(n.target_type==='founder')location.hash='#founder-room';
  else if(n.target_type==='event')location.hash='#events';
  else if(n.target_type==='announcement')location.hash='#announcements';
  else if(n.target_type==='application')location.hash=admin()?'#applications':'#application';
  else if(n.target_type==='officer'){await refreshCurrentAccess();location.hash=officerAccess()?'#office':'#role-updates';route();}
  else if(n.target_type==='teacher'){
    const isClasswork=n.kind==='course'&&/^Classwork ready for review:/i.test(n.title||'');
    const isReview=n.kind==='course'&&/^Project ready for review:/i.test(n.title||'');
    const isEnrollment=n.kind==='course'&&/^New learner enrolled in:/i.test(n.title||'');
    teachingTab=isClasswork?'classwork':isReview?'reviews':isEnrollment?'workshops':'profile';
    if(!await openWorkspaceDestination('teaching'))return;
    render();
    if(isEnrollment&&n.target_id)setTimeout(()=>document.getElementById(`teaching-workshop-${n.target_id}`)?.scrollIntoView({behavior:'smooth',block:'center'}),120);
  }
  else if(n.target_type==='privacy_request'){location.hash='#privacy';if(admin())setTimeout(()=>document.getElementById('privacy-admin-queue')?.scrollIntoView({behavior:'smooth',block:'start'}),80);}
  else if(n.target_type==='post'){location.hash='#feed';setTimeout(()=>document.getElementById(`post-${n.target_id}`)?.scrollIntoView({behavior:'smooth',block:'center'}),80);}
  else if(n.target_type==='direct_message'){
    activePeerId=n.target_id;
    const hash='#messages/'+n.target_id;
    if(location.hash===hash){render();void loadDmThread();}
    else location.hash=hash;
  }
  else modal(`<span class="eyebrow">NOTIFICATION</span><h2>${esc(notificationTitle(n))}</h2><p>${dateTime(n.created_at)}</p><a class="button button-outline" href="#notifications" data-action="close">All notifications</a>`);
  }catch(error){fail(error);}finally{if(button?.isConnected){button.disabled=false;button.textContent=text;button.removeAttribute('aria-busy');}}
}
async function resolveReport(id) {
  if(!admin())return;
  try {const {error}=await db.from('reports').update({status:'resolved'}).eq('id',id);if(error)throw error;await refresh();show('Report resolved.');}catch(e){fail(e);}
}
async function moderateReportedContent(id) {
  if(!admin())return;const report=(cache.reports||[]).find(x=>x.id===id);if(!report)return;
  if(!confirm('Remove the reported content from the club workspace?'))return;
  try {const {error}=await db.rpc('moderate_content',{p_type:report.target_type,p_id:report.target_id});if(error)throw error;await resolveReport(id);show('Content removed and report resolved.');}catch(e){fail(e);}
}
function exportClubContent() {
  if(!admin())return;
  const names=['profiles','projects','project_tasks','project_members','project_milestones','topics','replies','channels','channel_messages','documents','document_versions','news_posts','events','event_rsvps','founder_meetings','founder_meeting_rsvps','announcements','courses','reports','audit_events','activity_posts','activity_comments','activity_likes'];
  const data=Object.fromEntries(names.map(n=>[n,cache[n]||[]]));
  const blob=new Blob([JSON.stringify({exported_at:new Date().toISOString(),note:'Current browser view only: not all database rows, authentication records or uploaded file bytes. This is not a backup.',data},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`space-content-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function exportCsv(table){
  if(!session||!admin()&&!(founderOnly()&&['inventory_items','inventory_movements'].includes(table)))return;
  const columns={
    profiles:['id','full_name','application_type','role','membership_status','programme','skills','application_reason','created_at'],
    projects:['id','title','summary','status','progress','owner_id','created_at'],
    events:['id','title','starts_at','ends_at','location','created_at'],
    activity_posts:['id','author_id','title','category','body','created_at'],
    reports:['id','reporter_id','target_type','target_id','reason','status','created_at'],
    investor_inquiries:['id','investor_id','subject','message','status','created_at'],
    audit_events:['id','actor_id','action','target_type','target_id','created_at'],
    inventory_items:['id','name','category','item_type','unit','reorder_level','quantity_total','quantity_available','condition','location','serial_number','created_by','created_at','updated_at'],
    inventory_movements:['id','item_id','kind','quantity','unit_at_movement','member_id','note','old_details','new_details','handled_by','created_at'],
    finance_entries:['id','entry_type','category','amount','occurred_on','description','counterparty','reference','created_by','created_at','approval_status','reviewed_by','reviewed_at','review_note']
  };
  if(!Object.hasOwn(columns,table))return;
  const safe=value=>{
    let cell=typeof value==='object'&&value!==null?JSON.stringify(value):String(value??'');
    // A quoted formula is still evaluated by spreadsheet apps. Prefix any
    // formula-like cell with an apostrophe, including leading whitespace.
    if(/^[\s]*[=+@-]/.test(cell))cell="'"+cell;
    return `"${cell.replaceAll('"','""')}"`;
  };
  if(table==='finance_entries'&&financeAdminReady)columns[table].splice(1,0,'voucher_number');
  const headers=columns[table];
  const dataColumns=headers.filter(key=>!['approval_status','reviewed_by','reviewed_at','review_note'].includes(key)&&!(table==='profiles'&&applicationAnswersReady&&key==='application_reason'));
  const userId=session.user.id;
  const parts=['\ufeff',headers.join(','),'\r\n'];
  const pageSize=500;
  let offset=0,total=null;
  show('Preparing CSV export…');
  try{
    do{
      if(session?.user.id!==userId||!admin()&&!(founderOnly()&&['inventory_items','inventory_movements'].includes(table)))throw Error('Your session changed. Please start the export again.');
      const {data,error,count}=await db.from(table).select(dataColumns.join(','),{count:'exact'}).order('created_at',{ascending:true}).order('id',{ascending:true}).range(offset,offset+pageSize-1);
      if(error)throw error;
      if(total===null)total=count;
      if(total===null)throw Error('Could not determine export size. Please retry.');
      if(count!==total)throw Error('The records changed during export. Please retry to download a complete CSV.');
      if(!data?.length&&offset<total)throw Error('The export stopped before all rows were downloaded. Please retry.');
      let reviews=new Map();
      let answers=new Map();
      if(table==='profiles'&&applicationAnswersReady&&data?.length){
        // Read each export batch through the admin-only table after the privacy migration.
        const ids=data.map(row=>row.id);
        for(let i=0;i<ids.length;i+=100){
          const subset=ids.slice(i,i+100);
          const result=await db.from('application_answers').select('user_id,reason').in('user_id',subset);
          if(result.error)throw result.error;
          for(const answer of result.data||[])answers.set(answer.user_id,answer.reason);
        }
      }
      if(table==='finance_entries'&&data?.length){
        // Review rows are fetched for this batch, rather than relying on the
        // browser's first page of cached finance approvals.
        const ids=data.map(row=>row.id);
        for(let i=0;i<ids.length;i+=100){
          const subset=ids.slice(i,i+100);
          let reviewOffset=0,reviewTotal=null;
          do{
            const result=await db.from('finance_reviews').select('entry_id,decision,reviewer_id,created_at,note',{count:'exact'}).in('entry_id',subset).order('entry_id',{ascending:true}).range(reviewOffset,reviewOffset+99);
            if(result.error)throw result.error;
            if(reviewTotal===null)reviewTotal=result.count;
            if(reviewTotal===null||!result.data?.length&&reviewOffset<reviewTotal)throw Error('Could not load all finance approvals. Please retry.');
            for(const review of result.data||[])reviews.set(review.entry_id,review);
            reviewOffset+=(result.data||[]).length;
          }while(reviewOffset<reviewTotal);
        }
      }
      for(const row of data||[]){
        const review=reviews.get(row.id);
        const record=table==='finance_entries'?{...row,approval_status:review?.decision||'pending',reviewed_by:review?.reviewer_id,reviewed_at:review?.created_at,review_note:review?.note}:table==='profiles'&&applicationAnswersReady?{...row,application_reason:answers.get(row.id)||''}:row;
        parts.push(headers.map(key=>safe(record[key])).join(','),'\r\n');
      }
      offset+=(data||[]).length;
    }while(offset<total);
    const url=URL.createObjectURL(new Blob(parts,{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=`space-${table}-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    show(`Downloaded ${offset} ${table.replaceAll('_',' ')} records.`);
  }catch(error){fail(error);}
}
async function markChannelRead(id) {
  if(!enhancedReady||!session)return;
  const stamp=new Date().toISOString();
  try {const {error}=await db.from('channel_reads').upsert({channel_id:id,user_id:session.user.id,last_read_at:stamp},{onConflict:'channel_id,user_id'});if(error)throw error;
    cache.channel_reads=(cache.channel_reads||[]).filter(r=>r.channel_id!==id).concat({channel_id:id,user_id:session.user.id,last_read_at:stamp});
    await refreshUnreadCounts();
  }catch(e){console.error(e);}
}
async function toggleReaction(id,emoji) {
  if(!enhancedReady||!['👍','💡','🔥','🎯'].includes(emoji))return;
  const selected=channelHistoryRows.some(m=>m.id===id);
  const old=(selected?channelHistoryReactions:cache.message_reactions||[]).some(r=>r.message_id===id&&r.user_id===session.user.id&&r.emoji===emoji);
  try {const q=db.from('message_reactions');const {error}=old?await q.delete().eq('message_id',id).eq('user_id',session.user.id).eq('emoji',emoji):await q.insert({message_id:id,user_id:session.user.id,emoji});if(error)throw error;
    if(selected)await loadChannelHistory(false);else cache.message_reactions=await read('message_reactions');
    if(page==='channels')renderChatMessages();
    if(activeThreadId&&$('#modal').open)threadDialog(activeThreadId);
  }catch(e){fail(e);}
}
async function toggleFeedLike(id) {
  if(!feedReady||!(cache.activity_posts||[]).some(p=>p.id===id))return;
  const liked=(cache.activity_likes||[]).some(l=>l.post_id===id&&l.user_id===session.user.id);
  try{const q=db.from('activity_likes');const {error}=liked?await q.delete().eq('post_id',id).eq('user_id',session.user.id):await q.insert({post_id:id,user_id:session.user.id});if(error)throw error;await refresh();}catch(e){fail(e);}
}
async function removeFeedPost(id) {
  if(!confirm('Remove this update and its comments from the feed?'))return;
  try{const {error}=await db.rpc('remove_activity_post',{p_id:id});if(error)throw error;await refresh();show('Update removed.');}catch(e){fail(e);}
}
function allFeedComments(id) {
  const post=(cache.activity_posts||[]).find(p=>p.id===id);if(!post)return;
  const comments=(cache.activity_comments||[]).filter(c=>c.post_id===id).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  modal(`<span class="eyebrow">CLUB DISCUSSION</span><h2>${esc(post.title||'Comments')}</h2><p>${esc(post.body)}</p><div class="thread-scroll">${comments.filter(c=>!c.parent_id).map(c=>feedCommentRow(c,comments)).join('')}</div>`);
}
async function removeMessage(id) {
  if(!confirm('Remove this message?'))return;
  try {const {error}=await db.rpc('remove_channel_message',{p_id:id});if(error)throw error;await refreshChat();if(activeThreadId&&$('#modal').open)threadDialog(activeThreadId);show('Message removed.');}catch(e){fail(e);}
}
async function saveRsvp(kind,id,response) {
  if(advancedReady&&kind==='event')return advancedMutation('space_register_event',{p_event:id,p_cancel:response==='not_going'});
  if(!enhancedReady||!['going','maybe','not_going'].includes(response))return;
  const meeting=kind==='meeting',table=meeting?'founder_meeting_rsvps':'event_rsvps',key=meeting?'meeting_id':'event_id';
  if(meeting&&!founder())return;
  try {const {error}=await db.from(table).upsert({[key]:id,user_id:session.user.id,response,updated_at:new Date().toISOString()},{onConflict:`${key},user_id`});if(error)throw error;await refresh();show('Response saved.');}catch(e){fail(e);}
}
async function reviewNews(id,status) {
  if(!admin()||!['published','rejected'].includes(status))return;
  try {const {error}=await db.from('news_posts').update({status}).eq('id',id);if(error)throw error;await refresh();show(status==='published'?'Article published.':'Article rejected.');}catch(e){fail(e);}
}
async function acceptFounder() {
  try {const {error}=await db.rpc('accept_founder_invitation');if(error)throw error;await signedIn(session);location.hash='#founder-room';show('Founder invitation accepted.');}catch(e){fail(e);}
}
async function downloadDocument(id) {
  const doc=(cache.documents||[]).find(d=>d.id===id);if(!doc)return;
  try {const {data,error}=await db.storage.from('club-documents').createSignedUrl(doc.storage_path,120);if(error)throw error;const a=document.createElement('a');a.href=data.signedUrl;a.target='_blank';a.rel='noopener noreferrer';document.body.appendChild(a);a.click();a.remove();}catch(e){fail(e);}
}
async function readVisibleLearningMaterial(id){
  if(!clubAccess()||!session||!memberProfileId(id))return null;
  const owner=session.user.id,generation=authGeneration;
  const {data,error}=await requestWithDeadline(()=>db.from('learning_materials').select('*')
    .eq('id',id).is('hidden_at',null).maybeSingle(),8000,'Could not load the material. Try again.');
  if(owner!==session?.user.id||generation!==authGeneration||!clubAccess())return null;
  if(error)throw error;
  return data;
}
async function openLearningMaterialAlert(id){
  const owner=session?.user.id,generation=authGeneration;
  const material=await readVisibleLearningMaterial(id);
  if(owner!==session?.user.id||generation!==authGeneration||!clubAccess())return;
  if(!material)return show('This learning material is no longer available to your account.');
  const scope=material.learning_track||(cache.courses||[]).find(c=>c.id===material.course_id)?.title||(material.course_id?'Workshop materials':'Club learning library');
  const destination=material.course_id?`#classroom/${esc(material.course_id)}/learn`:'#courses';
  modal(`<span class="eyebrow">LEARNING MATERIALS</span><h2>${esc(scope)}</h2>${materialRow(material)}
    <a class="button button-outline button-sm" href="${destination}" data-action="close">See course materials</a>`);
}
async function viewDriveMaterial(id){
  if(!clubAccess())return;
  try{
    const material=(cache.learning_materials||[]).find(m=>m.id===id&&!m.hidden_at)||await readVisibleLearningMaterial(id);
    const drive=googleDriveMaterial(material?.drive_url);
    if(!drive?.preview)return;
    modal(`<section class="drive-material-viewer"><span class="eyebrow">GOOGLE DRIVE</span><h2>${esc(material.title)}</h2><iframe src="${esc(drive.preview)}" title="${esc(material.title)}: Google Drive preview" sandbox="allow-scripts allow-same-origin allow-presentation" allow="fullscreen" referrerpolicy="no-referrer"></iframe><p class="subtle">If the preview is unavailable, open the file in Google Drive and sign in to the Google account your teacher shared it with.</p><div><a class="button button-outline button-sm" href="${esc(drive.open)}" target="_blank" rel="noopener noreferrer">Open in Google Drive ↗</a></div></section>`);
  }catch(error){fail(error);}
}
async function downloadLearning(id){
  if(!clubAccess())return;
  const owner=session?.user.id,generation=authGeneration;
  try{
    const m=(cache.learning_materials||[]).find(x=>x.id===id&&!x.hidden_at)||await readVisibleLearningMaterial(id);
    if(!m?.storage_path||m.drive_url||m.external_url)return;
    const {data,error}=await db.storage.from('club-learning').createSignedUrl(m.storage_path,120);
    if(owner!==session?.user.id||generation!==authGeneration||!clubAccess())return;
    if(error)throw error;
    const a=document.createElement('a');a.href=data.signedUrl;a.target='_blank';a.rel='noopener noreferrer';document.body.appendChild(a);a.click();a.remove();
  }catch(e){fail(e);}
}
async function downloadCourseEvidence(id){
  const attempt=(cache.course_submissions||[]).find(s=>s.id===id&&s.evidence_path);if(!attempt)return;
  try{const {data,error}=await db.storage.from('club-course-evidence').createSignedUrl(attempt.evidence_path,120);
    if(error)throw error;const a=document.createElement('a');a.href=data.signedUrl;a.target='_blank';a.rel='noopener noreferrer';document.body.appendChild(a);a.click();a.remove();
  }catch(error){fail(error);}
}
function documentVersions(id) {
  const doc=(cache.documents||[]).find(d=>d.id===id);if(!doc)return;
  const versions=(cache.document_versions||[]).filter(v=>v.document_id===id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  modal(`<span class="eyebrow">DOCUMENT HISTORY</span><h2>${esc(doc.title)}</h2><p class="muted">Earlier versions remain available to approved members.</p><div class="list">${versions.map((v,i)=>`<div class="list-item"><span class="tag">v${versions.length-i}</span><div><strong>${dateTime(v.created_at)}</strong><small>${fileSize(v.file_size)} · ${esc(memberName(v.uploaded_by))}</small></div><button class="text-button" data-action="downloadVersion" data-id="${esc(v.id)}">Open ↗</button></div>`).join('')||empty('No versions','The original file is available from the library.')}</div>`);
}
async function downloadVersion(id) {
  const v=(cache.document_versions||[]).find(x=>x.id===id);if(!v)return;
  try {const {data,error}=await db.storage.from('club-documents').createSignedUrl(v.storage_path,120);if(error)throw error;const a=document.createElement('a');a.href=data.signedUrl;a.target='_blank';a.rel='noopener noreferrer';a.click();}catch(e){fail(e);}
}
function uploadRevisionDialog(id) {
  const doc=(cache.documents||[]).find(d=>d.id===id);if(!doc||doc.author_id!==session.user.id)return;
  modal(`<span class="eyebrow">DOCUMENT HISTORY</span><h2>Upload a revision</h2><p class="muted">The current file stays in the version history.</p><form id="editor" data-kind="revision" class="form-stack"><input type="hidden" name="document_id" value="${esc(id)}"><div class="field"><label for="revision_file">New file (max 10 MB)</label><input id="revision_file" name="revision_file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip,.png,.jpg,.jpeg,.stl" required></div><button class="button" type="submit">Upload revision</button></form>`);
}
async function submit(e) {
  if(session&&checkSessionExpiry()){e.preventDefault();return;}
  if(sessionEnding&&!session&&!['login','verify','passwordResetRequest'].includes(e.target.dataset.kind)){e.preventDefault();signInDialog('signin');return;}
  if(chapters?.submit(e)||chapterOps?.submit(e))return;
  if(commerce?.handleSubmit(e))return;
  if(certification?.handleSubmit(e))return;
  if(e.target.id==='dmComposer'&&advancedReady&&dmReady||['spaceCoursePicker','spaceProjectPicker','spaceLibrarySearch','spaceNotificationPreferences','spaceEventSearch'].includes(e.target.id)||e.target.id==='editor'&&e.target.dataset.kind?.startsWith('space')){await advancedSubmit(e);return;}
  if(e.target.id==='officerSearchForm'){e.preventDefault();if(!admin())return;officerSearch=String(e.target.elements.search.value||'').slice(0,120).trim();officerMemberPage=0;render();return;}
  if(e.target.id==='financeMonthForm'){e.preventDefault();if(!financeReportAccess())return;const month=String(e.target.elements.month.value||'');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return show('Choose a valid report month.');financeMonth=month;financeReportPage=0;financeReport=null;financeReportRows=[];await loadFinanceMonthReport();render();return;}
  if(e.target.id==='teachingStudentSearchForm'){e.preventDefault();if(!teacher()||!learningHubReady)return;teachingStudentSearch=String(e.target.elements.search.value||'').slice(0,100).trim();teachingStudentPage=0;render();return;}
  if(e.target.id==='dmSearchForm'){e.preventDefault();return searchDmConversation(e.target);}
  if(e.target.id==='calendarSearchForm'){e.preventDefault();if(!clubAccess())return;calendarSearch=String(e.target.elements.search.value||'').slice(0,200);calendarAgendaPage=0;render();$('#calendarSearch')?.focus();return;}
  if(e.target.id==='dmComposer'){
    e.preventDefault();
    const form=e.target,peer=form.dataset.peer,input=form.elements.body,body=input.value.trim(),draft=dmDraftFor(peer);
    const file=draft.file||form.querySelector('[name=dm_image]')?.files?.[0],send=form.querySelector('[type=submit]');
    if(!clubAccess()||!dmReady||!peer||peer!==activePeerId||(!body&&!file)||dmSendingPeers.has(peer))return;
    draft.text=input.value;
    const sentText=draft.text,reply=dmRepliesReady?draft.reply:null;
    dmSendingPeers.add(peer);send.disabled=true;send.textContent='…';
    const owner=session.user.id;
    let path=null,inserted=false;
    try{
      if(file)path=await uploadClubImage(file);
      if(session?.user.id!==owner)return;
      const record={sender_id:owner,recipient_id:peer,body:body||'Shared an image'};
      if(mediaReady)record.image_path=path;
      if(reply)record.reply_to_id=reply.id;
      const {data,error}=await db.from('direct_messages').insert(record).select('*').single();
      if(error)throw error;
      inserted=true;
      if(session?.user.id!==owner)return;
      if(draft.file===file){
        clearDmDraftFile(draft);
        if(page==='messages'&&activePeerId===peer){const current=$('#dmComposer');current?.querySelector('.dm-image-preview')?.remove();const picker=current?.querySelector('[name=dm_image]');if(picker)picker.value='';}
      }
      if(draft.text===sentText){draft.text='';if(input.value===sentText)input.value='';if(page==='messages'&&activePeerId===peer&&$('#dmBody')?.value===sentText)$('#dmBody').value='';}
      if(draft.reply===reply){draft.reply=null;if(page==='messages'&&activePeerId===peer)$('#dmComposer .dm-reply-preview')?.remove();}
      if(form.isConnected){
        const picker=form.querySelector('[name=dm_image]');if(picker)picker.value='';
        form.querySelector('.dm-image-preview')?.remove();
      }
      if(reply&&activePeerId===peer)dmReplyRows.set(reply.id,reply);
      dmLatestMessages.set(peer,data);
      cache.direct_messages=[data,...(cache.direct_messages||[]).filter(m=>m.id!==data.id)].slice(0,120);
      if(page==='messages'&&activePeerId===peer){
        dmRequest++;dmThreadLoading=false;dmThreadError='';
        const wasOnOlderPage=dmPage>0,sameThread=dmThreadPeer===peer;
        const older=sameThread&&!wasOnOlderPage?dmThreadRows:(cache.direct_messages||[]).filter(m=>m.id!==data.id&&((m.sender_id===owner&&m.recipient_id===peer)||(m.sender_id===peer&&m.recipient_id===owner)));
        const alreadyCounted=sameThread&&dmThreadRows.some(m=>m.id===data.id);
        dmThreadPeer=peer;dmPage=0;dmTotal=Math.max((sameThread?dmTotal:older.length)+(alreadyCounted?0:1),older.filter(m=>m.id!==data.id).length+1);
        dmThreadRows=[data,...older.filter(m=>m.id!==data.id)].sort((a,b)=>dmTime(b.created_at)-dmTime(a.created_at)||String(b.id).localeCompare(String(a.id)));
        if(path)await hydrateMedia([path]);
        dmShowThreadUpdate(true);
        if(wasOnOlderPage||!sameThread)void loadDmThread();
        resizeDmTextarea($('#dmBody'));
        $('#dmBody')?.focus({preventScroll:true});
      }else if(page==='messages')dmPeerPreview(peer,data);
    }catch(error){
      if(path&&!inserted)await db.storage.from('club-media').remove([path]);
      if(inserted){
        console.error('Message sent but conversation did not refresh',error);
        if(session?.user.id===owner)show('Message sent. Reopen this conversation if it does not appear yet.');
        if(page==='messages'&&activePeerId===peer)void loadDmThread();
      }else if(session?.user.id===owner)fail(error);
    }finally{
      dmSendingPeers.delete(peer);
      if(send.isConnected){send.disabled=false;send.innerHTML=dmIcon('send');}
      if(session?.user.id===owner&&activePeerId===peer){const current=$('#dmComposer [type=submit]');if(current){current.disabled=false;current.innerHTML=dmIcon('send');}}
    }
    return;
  }
  if(e.target.classList.contains('feed-comment-form')){
    e.preventDefault();const formEl=e.target,body=formEl.elements.body.value.trim(),post_id=formEl.dataset.post,send=formEl.querySelector('[type=submit]');
    if(!feedReady||!body||!post_id)return;send.disabled=true;
    try{const {error}=await db.from('activity_comments').insert({post_id,author_id:session.user.id,body});if(error)throw error;formEl.reset();await refresh();}
    catch(error){fail(error);}finally{send.disabled=false;}return;
  }
  if(e.target.id==='chatComposer'){
    e.preventDefault(); if(!session||!activeChannelId)return;
    const input=e.target.querySelector('[name=body]'),body=input.value.trim(),file=e.target.querySelector('[name=chat_image]')?.files?.[0],send=e.target.querySelector('[type=submit]');
    if(!body&&!file)return;send.disabled=true;let path=null;
    try {if(file)path=await uploadClubImage(file);const record={channel_id:activeChannelId,author_id:session.user.id,body:body||'Shared an image'};if(mediaReady)record.image_path=path;const {error}=await db.from('channel_messages').insert(record);if(error)throw error;input.value='';if(file)e.target.querySelector('[name=chat_image]').value='';const label=$('#chatImageName');if(label)label.hidden=true;channelPage=0;await refreshChat();if(page==='channels')render();}
    catch(error){if(path)await db.storage.from('club-media').remove([path]);fail(error);}finally{send.disabled=false;}return;
  }
  if(e.target.id!=='editor'&&!e.target.matches('.privacy-editor')&&e.target.id!=='teacherProfileForm'&&e.target.id!=='learningPathForm')return; e.preventDefault(); if(!db)return;
  const formEl=e.target,kind=formEl.dataset.kind,values=Object.fromEntries(new FormData(formEl)),authAttempt=authFormEpoch;
  const submitBtn=formEl.querySelector('[type=submit]');if(submitBtn.disabled)return;submitBtn.disabled=true;
  if(['login','verify','passwordResetRequest'].includes(kind))authFeedback(formEl,'');
  try {
    if(kind==='login'){
      if(sessionSignOutPromise)await sessionSignOutPromise;
      const email=String(values.email||'').trim().toLowerCase(),password=String(values.password||''),signup=formEl.dataset.authMode==='signup';
      if(!email||!password)throw Error('Enter your email address and password.');
      if(signup){
        if(password.length<8)throw Error('Use a password with at least 8 characters.');
        if(password!==String(values.password_confirm||''))throw Error('Your passwords do not match.');
        const type=['member','teacher','founder','investor'].includes(values.application_type)?values.application_type:'member';
        const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname,data:{application_type:type}}});
        if(error)throw error;checkAuthAttempt(authAttempt);
        rememberSignup(email,type);
        if(data.session){close();await signedIn(data.session,true);show('Account created. Complete your application to continue.');}
        else{codeDialog();authFeedback($('#editor'),'Check your inbox for your verification code. If this email already has a verified account, sign in or use Set password.');}
      }else{
        const unverifiedType=pendingEmail===email?authTabStorage.getItem('innovatex.pendingType'):null;
        clearPendingAuth();
        const {data,error}=await db.auth.signInWithPassword({email,password});
        if(error){
          if(error.code==='email_not_confirmed'){rememberSignup(email,unverifiedType);codeDialog();authFeedback($('#editor'),'Verify your email before signing in. Enter your verification code or choose Resend code.');return;}
          throw error;
        }
        checkAuthAttempt(authAttempt);
        if(!data.session)throw Error('Sign-in did not return a session. Please try again.');
        close();await signedIn(data.session,true);show('Welcome to SPACE!');
      }
      return;
    }
    if(kind==='passwordResetRequest'){
      if(sessionSignOutPromise)await sessionSignOutPromise;
      const email=String(values.email||'').trim().toLowerCase();if(!email)throw Error('Enter your email address.');
      const redirectTo=new URL('reset-password.html',location.origin+location.pathname).href;
      const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo});if(error)throw error;
      const target=new URL('reset-password.html',location.origin+location.pathname);
      modal(`<span class="eyebrow">SPACE</span><h2>Check your email</h2><p>If an account can receive password recovery at <strong>${esc(email)}</strong>, a reset email is on its way. Check your spam folder too.</p><p class="muted">Follow the link in the email, or enter its reset code on the password page.</p><div class="otp-actions"><a class="button" href="${esc(target.href)}">Enter a reset code</a><button class="text-button" data-action="signin">Back to sign in</button></div>`);return;
    }
    if(kind==='verify'){
      if(sessionSignOutPromise)await sessionSignOutPromise;
      const token=String(values.code).trim();
      if(!/^[0-9]{6,10}$/.test(token))throw Error('Enter the numeric code from your email.');
      const {data,error}=await db.auth.verifyOtp({email:pendingEmail,token,type:'email'});
      if(error)throw error;
      checkAuthAttempt(authAttempt);
      if(!data.session)throw Error('Verification succeeded, but no session was returned. Please try signing in again.');
      close();await signedIn(data.session,true);show('Email verified. Welcome to SPACE!');return;
    }
    if(kind==='officerRoles'){
      if(!admin()||!officerReady)throw Error('Administrator access required');
      const roles=[...new FormData(formEl)].filter(([key])=>key==='positions').map(([,value])=>String(value));
      const {error}=await db.rpc('space_set_officer_roles',{p_user:String(values.user_id),p_roles:roles,p_note:String(values.note||'').trim()});if(error)throw error;close();await refresh();show('Club offices updated. The member’s workspace follows the new responsibilities.');return;
    }
    if(kind==='officerWork'){
      if(!officerAccess()||!officerReady)throw Error('Officer access required');
      const [assignee,position]=String(values.assignment||'').split('|');
      const {error}=await db.rpc('save_officer_work',{p_item:String(values.item_id||'')||null,p_assignee:assignee,p_position:position,p_kind:String(values.kind),p_title:String(values.title||'').trim(),p_body:String(values.body||'').trim(),p_status:String(values.status),p_due:String(values.due_at||'')||null,p_feedback:admin()?String(values.feedback||'').trim():''});if(error)throw error;close();await refresh();show('Office work saved with its history.');return;
    }
    if(kind==='financeReceipt'){
      if(!admin()||!financeAdminReady)throw Error('Administrator access required');await uploadFinanceReceipt(String(values.entry_id),formEl.elements.receipt.files?.[0]);close();await refresh();show('Receipt attached.');return;
    }
    if(kind==='financeMonthClose'){
      if(!admin()||!financeAdminReady)throw Error('Administrator access required');const actual=Number(values.actual_balance);if(!Number.isFinite(actual)||Math.abs(actual)>9999999999.99)throw Error('Enter a valid closing balance.');
      const {error}=await db.rpc('close_finance_month',{p_month:String(values.month)+'-01',p_actual:actual.toFixed(2),p_note:String(values.note||'').trim()});if(error)throw error;close();await refresh();show('Monthly review recorded and the period closed.');return;
    }
    if(kind==='learningPath'){
      if(!clubAccess()||!learningChoicesReady)throw Error('Course selections are not available yet.');
      const tracks=[...new FormData(formEl)].filter(([name])=>name==='learning_tracks').map(([,value])=>String(value));
      if(!tracks.length||validLearningTracks(tracks).length!==tracks.length)throw Error('Choose at least one of the four courses.');
      const {error}=await db.rpc('set_my_learning_tracks',{p_tracks:tracks});if(error)throw error;
      ownLearningTracks=tracks;close();courseView='mine';await refresh();route();show('Your courses are saved. Matching classes are in My learning.');return;
    }
    if(kind==='accountRole'){
      if(!admin()||!learningHubReady)throw Error('Administrator access required.');
      const id=String(values.user_id||''),next=String(values.next_role||'');
      if(id===session.user.id||!['member','teacher','founder','investor','admin'].includes(next))throw Error('Choose another approved account and a valid role.');
      const tracks=['teacher','founder'].includes(next)?[...new FormData(formEl)].filter(([name])=>name==='teaching_tracks').map(([,value])=>String(value)):[];
      if(next==='teacher'&&!tracks.length)throw Error('Select at least one teaching course.');
      if(validLearningTracks(tracks).length!==tracks.length)throw Error('Select valid teaching courses.');
      if(String(values.note||'').trim().length<3||String(values.note||'').trim().length>1000)throw Error('Write an assignment note of 3 to 1000 characters.');
      const {error}=await db.rpc('space_assign_account_role',{p_user:id,p_role:next,p_tracks:tracks,p_note:String(values.note||'').trim()});if(error)throw error;
      close();await refresh();await loadAdminApplicationPages();show('Role and teaching courses updated. They will receive your note and an acknowledgement request.');return;
    }
    if(kind==='classwork'){
      if(!teacher()||!learningHubReady)throw Error('Teaching access required.');
      const course=(cache.courses||[]).find(c=>c.id===values.course_id&&courseOpen(c)&&(admin()||c.instructor_id===session.user.id));
      const learner=String(values.learner_id||'');
      if(!course||learner&&!(cache.course_enrollments||[]).some(e=>e.course_id===course.id&&e.learner_id===learner))throw Error('Choose your own open class and an enrolled student.');
      const title=String(values.title||'').trim(),instructions=String(values.instructions||'').trim();
      if(title.length<3||title.length>160||instructions.length<20||instructions.length>5000||!['assignment','practical','project'].includes(values.kind))throw Error('Add a clear title, work type and instructions of at least 20 characters.');
      const resource=String(values.resource_url||'').trim();if(resource&&!cleanUrl(resource))throw Error('Use an HTTPS resource link.');
      const due=values.due_at?new Date(values.due_at):null;if(due&&!Number.isFinite(due.getTime()))throw Error('Choose a valid deadline.');
      const {error}=await db.rpc('publish_classroom_assignment',{p_course:course.id,p_title:title,p_kind:values.kind,p_instructions:instructions,p_due_at:due?.toISOString()||null,p_resource_url:resource||null,p_learner:learner||null});if(error)throw error;
      close();teachingTab='classwork';await refresh();show('Classwork published and students notified.');return;
    }
    if(kind==='classworkSubmission'){
      const assignment=classworkForStudent().find(a=>a.id===values.assignment_id);
      if(!clubAccess()||!learningHubReady||!assignment)throw Error('Enrollment is required before submitting.');
      const details=String(values.details||'').trim(),evidence=String(values.evidence_url||'').trim();
      if(details.length<20||details.length>5000)throw Error('Describe your work in 20 to 5,000 characters.');
      if(evidence&&!cleanUrl(evidence))throw Error('Use an HTTPS evidence link.');
      const {error}=await db.rpc('submit_classroom_assignment',{p_assignment:assignment.id,p_details:details,p_evidence_url:evidence||null});if(error)throw error;
      close();courseDetailView='classwork';await refresh();show('Work submitted to your teacher.');return;
    }
    if(kind==='classworkReview'){
      if(!teacher()||!learningHubReady)throw Error('Teaching access required.');
      const submission=(cache.classroom_assignment_submissions||[]).find(s=>s.id===values.submission_id&&s.learner_id!==session.user.id&&s.review_status==='submitted');
      if(!submission||!managedClasswork().some(a=>a.id===submission.assignment_id))throw Error('This submission is not assigned to you.');
      const feedback=String(values.feedback||'').trim();if(feedback.length<3||feedback.length>3000||!['accepted','revision_requested'].includes(values.decision))throw Error('Choose a decision and provide useful feedback.');
      const {error}=await db.rpc('review_classroom_assignment',{p_submission:submission.id,p_decision:values.decision,p_feedback:feedback});if(error)throw error;
      close();await refresh();show('Feedback saved and student notified.');return;
    }
    const payload={...values};
    for(const key of ['starts_at','ends_at','due_at']) if(key in payload) payload[key]=payload[key]?new Date(payload[key]).toISOString():null;
    for(const key of ['link_url','resource_url','meet_url']) if(key in payload) payload[key]=payload[key]?cleanUrl(payload[key]):null;
    if(kind==='promoteTeacher'){
      await promoteTeacher(String(payload.user_id||''));return;
    }
    if(kind==='approveApplicantTeacher'){
      await approveApplicantTeacher(String(payload.user_id||''));return;
    }
    if(kind==='founderTeaching'){
      if(!admin()||!['true','false'].includes(payload.enabled))throw Error('Administrator access and a valid teaching decision are required.');
      await setFounderTeaching(String(payload.user_id||''),payload.enabled==='true');return;
    }
    if(kind==='assignFounderRole'){
      await assignFounderRole(String(payload.user_id||''));return;
    }
    if(kind==='removeFounderRole'){
      await removeFounderRole(String(payload.user_id||''),String(payload.next_role||''));return;
    }
    if(kind==='removeFounderCard'){
      await removeFounderCard(String(payload.card_id||''));return;
    }
    if(kind==='teacherProfile'){
      if(!teacher()||admin()||!teacherProfileReady)throw Error('Approved teaching access and the teacher promotions migration are required.');
      const record={track:String(payload.track||''),experience:String(payload.experience||'').trim(),practical_focus:String(payload.practical_focus||'').trim(),availability:String(payload.availability||'').trim()};
      if(!courseTracks.some(t=>t.name===record.track)||record.experience.length<20||record.experience.length>2000||record.practical_focus.length<20||record.practical_focus.length>2000||record.availability.length<5||record.availability.length>500)throw Error('Choose a track and complete your experience, practical plan and availability.');
      const query=teacherProfile?db.from('teacher_profiles').update(record).eq('teacher_id',session.user.id):db.from('teacher_profiles').insert({teacher_id:session.user.id,...record});
      const {error}=await query;if(error)throw error;
      document.activeElement?.blur();await refresh();show('Teaching profile saved.');return;
    }
    if(kind==='profileVisibility'){
      if(!session||!me||!('profile_visibility' in me)||!['club','private'].includes(payload.profile_visibility))throw Error('Select a profile visibility option.');
      const {error}=await db.from('profiles').update({profile_visibility:payload.profile_visibility}).eq('id',session.user.id);
      if(error)throw error;
      me.profile_visibility=payload.profile_visibility;await refresh();show('Profile visibility saved.');return;
    }
    if(kind==='privacyRequest'){
      if(!session||!privacyReady)throw Error('Privacy request form is not ready.');
      const details=String(payload.details||'').trim();
      if(!['account_removal','content_removal'].includes(payload.request_type)||details.length>2000||payload.request_type==='content_removal'&&details.length<10)throw Error('Describe the content to remove in at least 10 characters.');
      if((cache.privacy_requests||[]).some(r=>r.requester_id===session.user.id&&r.request_type===payload.request_type&&['open','in_review'].includes(r.status)))throw Error('You already have an open request of this type. Follow its status below.');
      const {error}=await db.from('privacy_requests').insert({requester_id:session.user.id,request_type:payload.request_type,details});
      if(error)throw error;
      await refresh();if(!approved())await loadPrivacyRequests();show('Privacy request sent to administrators.');return;
    }
    if(kind==='privacyReview'){
      if(!admin()||!privacyReady)throw Error('Administrator access required.');
      const note=String(payload.note||'').trim();
      if(!['in_review','completed','declined'].includes(payload.decision)||note.length>2000||payload.decision!=='in_review'&&!note)throw Error('Explain the request outcome.');
      const {error}=await db.rpc('review_privacy_request',{p_request:payload.request_id,p_status:payload.decision,p_note:note});
      if(error)throw error;
      close();await refresh();show('Privacy request updated.');return;
    }
    if(kind==='courseContent'){
      if(!teacher()||!courseReady)throw Error('Teacher access and workshop data are required.');
      const course=(cache.courses||[]).find(c=>c.id===payload.course_id);
      if(!course||!admin()&&course.instructor_id!==session.user.id)throw Error('Only the assigned teacher may edit this workshop.');
      const title=String(payload.title||'').trim(),category=String(payload.category||''),level=String(payload.level||'');
      const build=String(payload.build_goal||'').trim(),practice=String(payload.practice_steps||'').trim(),tools=String(payload.tools||'').trim();
      const description=`Build: ${build}\n\nPractice: ${practice}\n\nTools: ${tools}`;
      const rawUrl=String(values.resource_url||'').trim();
      if(title.length<3||title.length>160||!build||!practice||!tools||description.length>5000||!courseTracks.some(t=>t.name===category)||!['Beginner','Intermediate','Advanced'].includes(level))throw Error('Enter a title, one of the four tracks, a level, the build goal, hands-on activities and required tools.');
      if(rawUrl&&(!payload.resource_url||payload.resource_url.length>1000))throw Error('Enter an HTTPS resource URL up to 1,000 characters.');
      const {error}=await db.rpc('update_course_content',{p_course:course.id,p_title:title,p_category:category,p_level:level,p_description:description,p_resource_url:payload.resource_url});
      if(error){if(['42883','PGRST202'].includes(error.code))throw Error('Run upgrade_course_classroom_access.sql to enable workshop editing.');throw error;}
      close();await refresh();show('Workshop plan updated.');return;
    }
    if(kind==='courseSchedule'){
      if(!teacher()||!courseReady||!coursePlanningReady)throw Error('Teacher access and the course planning migration are required.');
      const course=(cache.courses||[]).find(c=>c.id===payload.course_id);
      if(!course||!admin()&&course.instructor_id!==session.user.id)throw Error('Only the assigned teacher may update this workshop.');
      const start=payload.starts_at?new Date(payload.starts_at):null,due=payload.submission_due_at?new Date(payload.submission_due_at):null;
      if(start&&!Number.isFinite(start.getTime())||due&&!Number.isFinite(due.getTime())||due&&!start)throw Error('Choose a valid start date and project deadline.');
      if(start&&due&&due<=start)throw Error('Set the project deadline after the workshop start.');
      const {error}=await db.rpc('update_course_schedule',{p_course:course.id,p_starts_at:start?.toISOString()||null,p_due_at:due?.toISOString()||null});
      if(error)throw error;
      close();await refresh();show('Schedule saved. Enrolled students have been notified.');return;
    }
    if(kind==='courseEnd'||kind==='courseDelete'){
      if(!teacher()||!courseReady||!courseLifecycleReady)throw Error('Teacher access and the workshop lifecycle migration are required.');
      const course=(cache.courses||[]).find(c=>c.id===payload.course_id);
      if(!course||!admin()&&course.instructor_id!==session.user.id)throw Error('Only the assigned teacher may manage this workshop.');
      if(kind==='courseEnd'&&!courseOpen(course)||kind==='courseDelete'&&course.status==='archived')throw Error('The workshop status has changed. Refresh and try again.');
      const {data,error}=await db.rpc(kind==='courseEnd'?'end_course':'delete_course',{p_course:course.id});
      if(error)throw error;
      close();teachingTab='past';await refresh();
      show(kind==='courseEnd'?'Enrollment ended. Existing students can still finish their work. Publish a new workshop for the next group.':data==='deleted'?'Empty workshop deleted.':'Workshop archived. Student work and feedback remain available.');return;
    }
    if(kind==='courseLearner'){
      if(!teacher()||!courseReady||!coursePlanningReady)throw Error('Teacher access and the course planning migration are required.');
      const course=(cache.courses||[]).find(c=>c.id===payload.course_id);
      if(!course||!courseOpen(course)||!admin()&&course.instructor_id!==session.user.id)throw Error('Only the assigned teacher may enroll a member in an open workshop.');
      const email=String(payload.email||'').trim().toLowerCase();
      if(!email||email.length>320||!email.includes('@'))throw Error('Enter the member’s sign-in email.');
      const {error}=await db.rpc('assign_course_learner',{p_course:course.id,p_email:email});
      if(error)throw error;
      close();await refresh();show('Member added to the workshop and notified.');return;
    }
    if(kind==='courseUnassign'){
      if(!teacher()||!courseReady||!coursePlanningReady)throw Error('Teacher access and the course planning migration are required.');
      const course=(cache.courses||[]).find(c=>c.id===payload.course_id);
      if(!course||!courseOpen(course)||!admin()&&course.instructor_id!==session.user.id)throw Error('A student can be removed only from an open workshop by the assigned teacher.');
      const {error}=await db.rpc('unassign_course_learner',{p_course:course.id,p_learner:String(payload.learner_id||'')});
      if(error)throw error;
      close();await refresh();show('Student removed from the workshop and notified.');return;
    }
    if(kind==='courseSubmission'){
      if(!clubAccess()||!courseReady)throw Error('Course enrollment is required before submitting.');
      const courseId=String(payload.course_id||''),enrollment=(cache.course_enrollments||[]).find(e=>e.course_id===courseId&&e.learner_id===session.user.id&&e.status==='enrolled');
      if(!enrollment)throw Error('You must be enrolled in this workshop.');
      const details=String(payload.details||'').trim(),evidenceUrl=String(payload.evidence_url||'').trim();
      if(details.length<20||details.length>5000)throw Error('Write at least 20 characters about your build and tests.');
      const url=evidenceUrl?cleanUrl(evidenceUrl):null;
      if(evidenceUrl&&!url)throw Error('Enter an HTTPS project URL.');
      const file=formEl.querySelector('[name=course_file]')?.files?.[0];
      const ext={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file?.type];
      if(file?.size&&(!ext||file.size>10485760))throw Error('Choose a PDF, JPG, PNG or WebP evidence file up to 10 MB.');
      const path=file?.size?`${session.user.id}/${courseId}/${crypto.randomUUID()}.${ext}`:null;
      try{
        if(path){const {error}=await monitoredUpload('club-course-evidence',path,file,{upsert:false,contentType:file.type});if(error)throw error;}
        const {error}=await db.from('course_submissions').insert({course_id:courseId,learner_id:session.user.id,details,evidence_url:url,evidence_path:path,evidence_name:path?file.name.slice(0,240):null});
        if(error)throw error;
      }catch(error){if(path){const removed=await db.storage.from('club-course-evidence').remove([path]);if(removed.error)console.error(removed.error);}throw error;}
      close();await refresh();show('Project sent to your teacher for review.');return;
    }
    if(kind==='courseReview'){
      if(!teacher()||!courseReady)throw Error('Teacher access is required.');
      const submissionId=String(payload.submission_id||''),decision=String(payload.decision||''),feedback=String(payload.feedback||'').trim();
      if(!['accepted','revision_requested'].includes(decision)||feedback.length<5||feedback.length>3000)throw Error('Choose a decision and write useful feedback.');
      if(decision==='accepted'&&certification){if(values.completion_ack!=='on')throw Error('Acknowledge that the course requirements are complete.');await certification.requireSigner();}
      const {error}=await db.rpc('review_course_submission',{p_submission:submissionId,p_decision:decision,p_feedback:feedback});if(error)throw error;
      close();await refresh();show(decision==='accepted'?'Project accepted. Completion recorded and the member’s certificate issued.':'Revision request sent to the learner.');return;
    }
    if(kind==='courseInstructor'){
      if(!admin()||!courseReady)throw Error('Administrator access is required.');
      const {error}=await db.rpc('assign_course_instructor',{p_course:String(payload.course_id||''),p_teacher:String(payload.teacher_id||'')});if(error)throw error;
      close();await refresh();show('Workshop teacher assigned.');return;
    }
    if(kind==='inventoryQuantity'){
      if(!admin()||!inventoryCatalogReady)throw Error('Administrator access and the stock catalog migration are required.');
      const item=(cache.inventory_items||[]).find(x=>x.id===payload.item_id);
      if(!item)throw Error('Choose an inventory item.');
      const quantity=Number(payload.target_available),expectedTotal=Number(payload.expected_total),expectedAvailable=Number(payload.expected_available),checkedOut=expectedTotal-expectedAvailable;
      const note=String(payload.note||'').trim();
      if(!Number.isInteger(expectedTotal)||!Number.isInteger(expectedAvailable)||expectedAvailable<0||checkedOut<0)throw Error('Refresh inventory and try again.');
      if(!Number.isInteger(quantity)||quantity<0||quantity+checkedOut>2147483647)throw Error('Enter a valid whole-number quantity in stock.');
      if(quantity===expectedAvailable)throw Error('Enter a different in-stock quantity.');
      if(!note||note.length>2000)throw Error('Explain this quantity change.');
      const {error}=await db.rpc('set_inventory_available_quantity',{p_item:item.id,p_target_available:quantity,p_expected_total:expectedTotal,p_expected_available:expectedAvailable,p_note:note});
      if(error)throw error;
      close();await refresh();show('Quantity updated and recorded in stock history.');return;
    }
    if(kind==='inventoryUnit'){
      if(!admin()||!inventoryCatalogReady)throw Error('Administrator access and the stock catalog migration are required.');
      const item=(cache.inventory_items||[]).find(x=>x.id===payload.item_id);
      if(!item)throw Error('Choose an inventory item.');
      const unit=String(payload.new_unit||'').trim(),expectedUnit=String(payload.expected_unit||'');
      const quantity=Number(payload.new_quantity),reorder=Number(payload.new_reorder_level);
      const expectedTotal=Number(payload.expected_total),expectedAvailable=Number(payload.expected_available),expectedReorder=Number(payload.expected_reorder_level);
      const note=String(payload.note||'').trim();
      if(!unit||unit.length>30||unit===expectedUnit)throw Error('Enter a different measurement unit, up to 30 characters.');
      if(![quantity,reorder,expectedTotal,expectedAvailable,expectedReorder].every(n=>Number.isInteger(n)&&n>=0&&n<=2147483647))throw Error('Enter valid whole-number stock and reorder amounts.');
      if(expectedTotal!==expectedAvailable)throw Error('Return checked-out items before changing the unit.');
      if(!note||note.length>2000)throw Error('Explain the unit change and stock recount.');
      const {error}=await db.rpc('change_inventory_unit',{p_item:item.id,p_new_unit:unit,p_new_quantity:quantity,p_new_reorder_level:reorder,p_expected_unit:expectedUnit,p_expected_total:expectedTotal,p_expected_available:expectedAvailable,p_expected_reorder_level:expectedReorder,p_note:note});
      if(error?.code==='PGRST202')throw Error('The unit change is not available in Supabase yet. Check that its migration ran successfully, then refresh and retry.');
      if(error)throw error;
      close();await refresh();show('Measurement unit and stock count updated in history.');return;
    }
    if(kind==='inventoryItem'){
      if(!admin()||!inventoryCatalogReady)throw Error('Administrator access and the stock catalog migration are required.');
      const count=Number(payload.quantity_total),reorder=Number(payload.reorder_level);
      if(!Number.isInteger(count)||count<0||count>2147483647||!Number.isInteger(reorder)||reorder<0||reorder>2147483647)throw Error('Enter valid stock and low-stock quantities.');
      const name=String(payload.name||'').trim(),category=String(payload.category||'').trim(),unit=String(payload.unit||'').trim();
      if(name.length<2||name.length>160||category.length<2||category.length>80)throw Error('Enter an item name and category.');
      if(unit.length<1||unit.length>30)throw Error('Enter a unit such as pcs, metres or rolls.');
      if(!['component','tool','equipment','consumable','other'].includes(payload.item_type))throw Error('Choose an item type.');
      if(!['good','needs_repair','retired'].includes(payload.condition))throw Error('Choose a valid item condition.');
      return await mutate(()=>db.from('inventory_items').insert({name,category,item_type:payload.item_type,unit,reorder_level:reorder,quantity_total:count,quantity_available:count,condition:payload.condition,location:String(payload.location||'').trim(),serial_number:String(payload.serial_number||'').trim()||null}));
    }
    if(kind==='inventoryMovement'){
      if(!admin()||!inventoryCatalogReady)throw Error('Administrator access and the stock catalog migration are required.');
      if(!(cache.inventory_items||[]).some(x=>x.id===payload.item_id))throw Error('Choose an inventory item.');
      const quantity=Number(payload.quantity),movement=payload.movement_kind;
      if(!Number.isInteger(quantity)||quantity<1||quantity>2147483647)throw Error('Enter a positive whole number of units.');
      if(!['check_out','return','add_stock','remove_stock','issue_stock'].includes(movement))throw Error('Choose a valid movement.');
      const member=['check_out','return','issue_stock'].includes(movement)?payload.member_id||null:null;
      if(['check_out','return','issue_stock'].includes(movement)&&!member)throw Error('Choose the member receiving or returning this item.');
      const note=String(payload.note||'').trim();if(!note||note.length>2000)throw Error('Explain the movement in the reason field.');
      return await mutate(()=>db.rpc('record_inventory_movement',{p_item:payload.item_id,p_kind:movement,p_quantity:quantity,p_member:member,p_note:note}));
    }
    if(kind==='inventoryDetails'){
      if(!admin()||!inventoryCatalogReady)throw Error('Administrator access and the stock catalog migration are required.');
      if(!(cache.inventory_items||[]).some(x=>x.id===payload.item_id))throw Error('Choose an inventory item.');
      const name=String(payload.name||'').trim(),category=String(payload.category||'').trim(),unit=String(payload.unit||'').trim(),note=String(payload.note||'').trim(),reorder=Number(payload.reorder_level);
      if(name.length<2||name.length>160||category.length<2||category.length>80||!note||note.length>2000)throw Error('Enter an item name, category and reason for the change.');
      if(!['component','tool','equipment','consumable','other'].includes(payload.item_type)||unit.length<1||unit.length>30||!Number.isInteger(reorder)||reorder<0||reorder>2147483647)throw Error('Choose a valid type, unit and low-stock level.');
      if(!['good','needs_repair','retired'].includes(payload.condition))throw Error('Choose a valid item condition.');
      return await mutate(()=>db.rpc('update_inventory_item_catalog',{p_item:payload.item_id,p_name:name,p_category:category,p_item_type:payload.item_type,p_unit:unit,p_reorder_level:reorder,p_condition:payload.condition,p_location:String(payload.location||'').trim(),p_serial_number:String(payload.serial_number||'').trim()||null,p_note:note}));
    }
    if(kind==='financeReview'){
      if(!admin()||!financeAdminReady)throw Error('Administrator access and the new finance migration are required.');
      const entry=(cache.finance_entries||[]).find(x=>x.id===payload.entry_id),note=String(payload.note||'').trim();
      if(!entry||financeStatus(entry)!=='pending'||!['approved','rejected'].includes(payload.decision))throw Error('This transaction is no longer pending review.');
      if(payload.decision==='rejected'&&!note)throw Error('Explain why this transaction is rejected.');
      const {error}=await db.rpc('review_finance_entry',{p_entry:entry.id,p_decision:payload.decision,p_note:note});
      if(error)throw error;
      close();await refresh();show(`Transaction ${payload.decision}.`);return;
    }
    if(kind==='financeEntry'){
      if(!admin()||!financeAdminReady)throw Error('Administrator access and the new finance migration are required.');
      if(!['income','expense'].includes(payload.entry_type))throw Error('Choose income or expense.');
      const amount=Number(payload.amount),description=String(payload.description||'').trim();
      if(!Number.isFinite(amount)||amount<=0||amount>9999999999.99||Math.abs(amount*100-Math.round(amount*100))>0.000001)throw Error('Enter a positive amount with no more than two decimal places.');
      if(!description||description.length>2000)throw Error('Explain this transaction.');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(payload.occurred_on)||Number.isNaN(Date.parse(`${payload.occurred_on}T12:00:00Z`)))throw Error('Choose a valid transaction date.');
      const record={entry_type:payload.entry_type,category:String(payload.category||'').trim(),amount:amount.toFixed(2),occurred_on:payload.occurred_on,description,counterparty:String(payload.counterparty||'').trim(),reference:String(payload.reference||'').trim()};
      const file=formEl.elements.receipt?.files?.[0];if(!file)throw Error('Attach a supporting receipt.');
      const {data:entry,error}=await db.from('finance_entries').insert(record).select('*').single();if(error)throw error;
      close();let receiptError=null;try{await uploadFinanceReceipt(entry.id,file);}catch(error){receiptError=error;}await refresh();show(receiptError?'Transaction recorded. Receipt upload failed; attach it from the ledger before approval.':'Transaction and receipt recorded. An administrator can now review it.');return;
    }
    if(kind==='application'){
      const selected=[...new FormData(formEl)].filter(([name])=>name==='learning_tracks').map(([,value])=>String(value));
      delete payload.learning_tracks;
      if(learningChoicesReady&&(payload.application_type||me.application_type)!=='investor'){
        if(!selected.length||validLearningTracks(selected).length!==selected.length)throw Error('Choose at least one course for your learning plan.');
        const choices=await db.rpc('set_my_learning_tracks',{p_tracks:selected});if(choices.error)throw choices.error;ownLearningTracks=selected;
      }
      if('application_type' in payload){
        if(!['member','teacher','founder','investor'].includes(payload.application_type))throw Error('Choose a valid account type.');
        const {error:typeError}=await db.rpc('set_application_type',{p_type:payload.application_type});if(typeError)throw typeError;
        me.application_type=payload.application_type;delete payload.application_type;
      }
      const reason=String(payload.application_reason||'').trim();
      if(applicationAnswersReady)delete payload.application_reason;
      const {error}=await db.from('profiles').update(payload).eq('id',session.user.id);if(error)throw error;
      if(applicationAnswersReady&&reason){
        const answer=await db.from('application_answers').upsert({user_id:session.user.id,reason},{onConflict:'user_id'});
        if(answer.error)throw answer.error;
      }else if(applicationAnswersReady&&me.application_reason){
        const answer=await db.from('application_answers').delete().eq('user_id',session.user.id);
        if(answer.error)throw answer.error;
      }
      me={...me,...payload,application_reason:reason};close();render();show('Application saved for review.');return;
    }
    if(kind==='investorUpdate'){
      if(!admin())throw Error('Administrator access required.');
      return await mutate(()=>db.from('investor_updates').insert({title:String(payload.title).trim(),category:payload.category,summary:String(payload.summary).trim(),published:true}));
    }
    if(kind==='investorInquiry'){
      if(!investor())throw Error('Investor approval required.');
      return await mutate(()=>db.from('investor_inquiries').insert({investor_id:session.user.id,subject:String(payload.subject).trim(),message:String(payload.message).trim()}));
    }
    if(kind==='profile'){
      if('handle' in payload){payload.handle=String(payload.handle).trim().toLowerCase();if(!/^[a-z0-9_]{3,30}$/.test(payload.handle))throw Error('Use 3–30 lowercase letters, numbers or underscores for your handle.');}
      const {error}=await db.from('profiles').update(payload).eq('id',session.user.id);if(error)throw error;
      me={...me,...payload};close();await refresh();show('Profile saved.');return;
    }
    if(kind==='avatar'){
      if(!avatarReady)throw Error('Run the Supabase profile photo migration first.');
      const file=formEl.querySelector('[name=avatar_image]')?.files?.[0];if(!file)throw Error('Choose a photo first.');
      const old=me?.avatar_path;let path=null;
      try{
        path=await uploadClubImage(file);
        const {error}=await db.from('profiles').update({avatar_path:path}).eq('id',session.user.id);if(error)throw error;
        me.avatar_path=path;close();await refresh();
        if(old&&old!==path){const removed=await db.storage.from('club-media').remove([old]);if(removed.error)console.error(removed.error);}
        show('Profile photo updated.');return;
      }catch(error){if(path&&me?.avatar_path!==path)await db.storage.from('club-media').remove([path]);throw error;}
    }
    if(kind==='learningRemoval'){
      const material=(cache.learning_materials||[]).find(m=>m.id===payload.material_id);
      if(!canManageLearningMaterial(material)||!['true','false'].includes(payload.removed))throw Error('You cannot manage this learning material.');
      const removed=payload.removed==='true';
      const {error}=await db.rpc('set_learning_material_removed',{p_material:material.id,p_removed:removed});
      if(error?.code==='PGRST202'||error?.code==='42883')throw Error('Material deletion is not enabled yet. Apply the remove learning materials migration.');
      if(error)throw error;
      close();if(page==='teaching')teachingTab='materials';
      await refresh();show(removed?'Material deleted from SPACE. You can restore it in Teaching studio.':'Material restored.');return;
    }
    if(kind==='webLearningMaterial'){
      if(!teacher()||!learningReady)throw Error('Approved teacher access is required.');
      const target=resolveLearningMaterialTarget(payload.material_destination,false);
      const website=learningWebsite(payload.external_url);
      if(!website)throw Error('Enter a valid HTTPS website URL without a username or password.');
      const title=String(payload.title||'').trim();
      if(title.length<3||title.length>160)throw Error('Enter a title between 3 and 160 characters.');
      const {error}=await db.from('learning_materials').insert({
        ...target,external_library:!target.course_id&&!target.learning_track,
        uploaded_by:session.user.id,title,description:String(payload.description||'').trim(),
        kind:payload.kind,external_url:website.href
      });
      if(error?.code==='PGRST204'||error?.code==='42703')throw Error('Website links are not enabled yet. Ask an administrator to apply the external learning links migration.');
      if(error)throw error;
      close();if(page==='teaching')teachingTab='materials';
      await refresh();
      show('Website link shared '+(target.learning_track?'with '+target.learning_track:target.course_id?'with the workshop':'in the club learning library')+'.');
      return;
    }
    if(kind==='driveLearningMaterial'){
      if(!teacher()||!learningReady)throw Error('Approved teacher access is required.');
      const target=resolveLearningMaterialTarget(payload.material_destination,true);
      const drive=googleDriveMaterial(payload.drive_url);
      if(!drive)throw Error('Use the share link for a Google Drive file or folder, Google Slides presentation, Doc or Sheet.');
      const {error}=await db.from('learning_materials').insert({
        ...target,uploaded_by:session.user.id,title:String(payload.title).trim(),
        description:String(payload.description||'').trim(),kind:payload.kind,drive_url:drive.open
      });
      if(error?.code==='PGRST204'||error?.code==='42703')throw Error(target.learning_track
        ?'Track sharing is not enabled yet. Apply the learning track materials migration or choose a workshop.'
        :'Google Drive links are not enabled yet. Ask an administrator to apply the Drive learning materials migration, or upload the file instead.');
      if(!drive.preview&&error?.code==='23514'&&error.message?.includes('learning_materials_source_check')){
        throw Error('Folder links are not enabled yet. Apply the Drive folder migration, or share an individual file.');
      }
      if(error)throw error;
      close();if(page==='teaching')teachingTab='materials';
      await refresh();show(target.learning_track?'Google Drive link shared with '+target.learning_track+'.':'Google Drive link shared with the workshop.');return;
    }
    if(kind==='learningMaterial'){
      if(!teacher()||!learningReady)throw Error('Approved teacher access is required.');
      const target=resolveLearningMaterialTarget(payload.material_destination,false);
      const file=formEl.querySelector('[name=learning_file]')?.files?.[0];
      const ext=file?.name.split('.').pop()?.toLowerCase();
      const mime={pdf:'application/pdf',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}[ext];
      if(!file||!mime||file.size<1||file.size>20971520||file.name.length>240)throw Error('Choose a PDF, PPT, PPTX, DOC or DOCX file up to 20 MB.');
      if(file.type&&file.type!=='application/octet-stream'&&file.type!==mime)throw Error('The selected file type does not match its extension.');
      const path=`${session.user.id}/${crypto.randomUUID()}.${ext}`;
      const {error:uploadError}=await monitoredUpload('club-learning',path,file,{upsert:false,contentType:mime});
      if(uploadError)throw uploadError;
      const record={...target,uploaded_by:session.user.id,title:String(payload.title).trim(),description:String(payload.description||'').trim(),kind:payload.kind,file_name:file.name,storage_path:path,file_size:file.size};
      try{
        const {error}=await db.from('learning_materials').insert(record);
        if(target.learning_track&&(error?.code==='PGRST204'||error?.code==='42703'))throw Error('Track sharing is not enabled yet. Apply the learning track materials migration or choose a workshop.');
        if(error)throw error;
      }catch(error){const removed=await db.storage.from('club-learning').remove([path]);if(removed.error)console.error(removed.error);throw error;}
      close();await refresh();show(target.learning_track?'Learning material shared with '+target.learning_track+'.':'Learning material published.');return;
    }
    if(kind==='feedPost'){
      if(!feedReady)throw Error('Activate the activity feed migration first.');
      payload.body=String(payload.body).trim();payload.link_url=payload.link_url?cleanUrl(payload.link_url):null;
      if(values.link_url&&!payload.link_url)throw Error('Enter a valid HTTPS link.');
      payload.document_id=payload.document_id||null;payload.author_id=session.user.id;
      const file=formEl.querySelector('[name=post_image]')?.files?.[0];delete payload.post_image;
      let path=null;try{if(file)path=await uploadClubImage(file);if(mediaReady)payload.image_path=path;const {error}=await db.from('activity_posts').insert(payload);if(error)throw error;close();await refresh();show('Update shared with the club.');return;}
      catch(error){if(path)await db.storage.from('club-media').remove([path]);throw error;}
    }
    if(kind==='feedEdit'){
      const {error}=mediaReady?await db.rpc('edit_activity_post_details',{p_id:payload.post_id,p_body:String(payload.body).trim(),p_title:payload.title||'',p_category:payload.category}):await db.rpc('edit_activity_post',{p_id:payload.post_id,p_body:String(payload.body).trim()});if(error)throw error;
      close();await refresh();show('Update edited.');return;
    }
    if(kind==='feedReply'){
      const {error}=await db.from('activity_comments').insert({post_id:payload.post_id,parent_id:payload.parent_id,author_id:session.user.id,body:String(payload.body).trim()});if(error)throw error;
      close();await refresh();show('Reply posted.');return;
    }
    if(kind==='editMessage'){
      const {error}=await db.rpc('edit_channel_message',{p_id:payload.message_id,p_body:String(payload.body).trim()});if(error)throw error;
      close();await refreshChat();show('Message edited.');return;
    }
    if(kind==='threadReply'){
      const parent=channelHistoryRows.find(m=>m.id===activeThreadId)||(cache.channel_messages||[]).find(m=>m.id===activeThreadId);if(!parent)throw Error('Thread not found.');
      const {error}=await db.from('channel_messages').insert({channel_id:parent.channel_id,parent_id:parent.id,author_id:session.user.id,body:String(payload.body).trim()});if(error)throw error;
      await refreshChat();threadDialog(parent.id);return;
    }
    if(kind==='searchChat'){
      const term=String(payload.term).trim();if(term.length<2)throw Error('Search with at least two characters.');
      const {data,error}=await db.from('channel_messages').select('*').ilike('body',`%${term.replace(/[%_]/g,'\\$&')}%`).limit(30);
      if(error)throw error;
      modal(`<span class="eyebrow">CHANNEL SEARCH</span><h2>Results for “${esc(term)}”</h2><div class="thread-scroll">${(data||[]).map(m=>`<div class="list-item"><div><strong># ${esc((cache.channels||[]).find(c=>c.id===m.channel_id)?.name||'Channel')} · ${esc(memberName(m.author_id))}</strong><p>${esc(m.body)}</p><small>${dateTime(m.created_at)}</small></div><button class="text-button" data-action="openChannel" data-id="${esc(m.channel_id)}">Open</button></div>`).join('')||empty('No matches','Try a different word or phrase.')}</div>`);return;
    }
    if(kind==='report'){
      if(!activeReportTarget)throw Error('Content to report not found.');
      const {error}=await db.from('reports').insert({reporter_id:session.user.id,target_type:activeReportTarget.type,target_id:activeReportTarget.id,reason:String(payload.reason).trim()});if(error)throw error;
      activeReportTarget=null;close();show('Report sent to club administrators.');return;
    }
    if(kind==='projectMember')return await mutate(()=>db.from('project_members').insert({project_id:activeProject,user_id:payload.user_id}));
    if(kind==='milestone')return await mutate(()=>db.from('project_milestones').insert({project_id:activeProject,title:payload.title,due_at:payload.due_at}));
    if(kind==='assignTask')return await mutate(()=>db.rpc('assign_project_task',{p_task:payload.task_id,p_assignee:payload.assignee_id||null,p_milestone:payload.milestone_id||null}));
    if(kind==='channel'){
      if(!admin())throw Error('Only an administrator can create channels.');
      payload.slug=String(payload.name).toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
      if(payload.slug.length<2)throw Error('Choose a channel name with at least two letters or numbers.');
      return await mutate(()=>db.from('channels').insert(payload));
    }
    if(kind==='news'){
      payload.url=cleanUrl(payload.url);
      if(!payload.url)throw Error('Enter a valid HTTPS article URL.');
      payload.submitted_by=session.user.id;payload.status='pending';
      return await mutate(()=>db.from('news_posts').insert(payload));
    }
    if(kind==='founderInvite'){
      if(!admin())throw Error('Only an administrator can invite founders.');
      return await mutate(()=>db.from('founder_invites').insert({email:String(payload.email).trim().toLowerCase(),invited_by:session.user.id}));
    }
    if(kind==='founderMeeting'){
      if(!founder())throw Error('Founder access is required.');
      if(new Date(payload.ends_at)<=new Date(payload.starts_at))throw Error('End time must be after start time.');
      if(payload.meet_url && !cleanUrl(payload.meet_url))throw Error('Enter a valid HTTPS Google Meet URL.');
      payload.meet_url=payload.meet_url||null;payload.host_id=session.user.id;
      return await mutate(()=>db.from('founder_meetings').insert(payload));
    }
    if(kind==='revision'){
      const doc=(cache.documents||[]).find(d=>d.id===payload.document_id);
      if(!doc||doc.author_id!==session.user.id)throw Error('Document owner access required.');
      const file=formEl.querySelector('[name=revision_file]').files[0],ext=file?.name.split('.').pop().toLowerCase();
      if(!file||file.size<1||file.size>10485760||!['pdf','doc','docx','ppt','pptx','xls','xlsx','txt','csv','zip','png','jpg','jpeg','stl'].includes(ext))throw Error('Choose a supported file up to 10 MB.');
      const path=`${session.user.id}/${crypto.randomUUID()}.${ext}`;
      const {error:uploadError}=await monitoredUpload('club-documents',path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
      if(uploadError)throw uploadError;
      const {error:updateError}=await db.from('documents').update({storage_path:path,file_size:file.size,file_type:ext.toUpperCase()}).eq('id',doc.id);
      if(updateError){await db.storage.from('club-documents').remove([path]);throw updateError;}
      close();await refresh();show('New document version uploaded.');return;
    }
    if(kind==='document'){
      const file=formEl.querySelector('[name=upload]').files[0];
      const ext=file?.name.split('.').pop().toLowerCase();
      if(!file||file.size<1||file.size>10485760||!['pdf','doc','docx','ppt','pptx','xls','xlsx','txt','csv','zip','png','jpg','jpeg','stl'].includes(ext))throw Error('Choose a supported file up to 10 MB.');
      const path=`${session.user.id}/${crypto.randomUUID()}.${ext}`;
      const {error:uploadError}=await monitoredUpload('club-documents',path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
      if(uploadError)throw uploadError;
      const channel_id=payload.channel_id||null;
      const {data:doc,error:docError}=await db.from('documents').insert({channel_id,author_id:session.user.id,title:file.name,storage_path:path,file_type:ext.toUpperCase(),file_size:file.size}).select('id').single();
      if(docError){await db.storage.from('club-documents').remove([path]);throw docError;}
      if(channel_id){const {error:messageError}=await db.from('channel_messages').insert({channel_id,author_id:session.user.id,body:`Shared a document: ${file.name}`,document_id:doc.id});if(messageError)fail(messageError);}
      close();await refresh();show('Document shared with the club.');return;
    }
    if(kind==='project'){payload.owner_id=session.user.id;return await mutate(()=>db.from('projects').insert(payload));}
    if(kind==='projectEdit'){payload.progress=Math.min(100,Math.max(0,Number(payload.progress)||0));return await mutate(()=>db.from('projects').update(payload).eq('id',activeProject));}
    if(kind==='task'){payload.project_id=activeProject;if('assignee_id' in payload)payload.assignee_id=payload.assignee_id||null;if('milestone_id' in payload)payload.milestone_id=payload.milestone_id||null;return await mutate(()=>db.from('project_tasks').insert(payload));}
    if(kind==='topic'){payload.author_id=session.user.id;payload.project_id=payload.project_id||null;return await mutate(()=>db.from('topics').insert(payload));}
    if(kind==='reply'){payload.author_id=session.user.id;payload.topic_id=activeProject;return await mutate(()=>db.from('replies').insert(payload));}
    if(kind==='founder'||kind==='founderEdit'){
      if(!admin())throw Error('Only an administrator can publish founder profiles.');
      const file=formEl.querySelector('[name=portrait_file]')?.files?.[0];
      const ext=file&&{'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];
      if(file&&(!founderPortraitReady||!ext||file.size<1||file.size>5242880))throw Error('Choose a JPG, PNG or WebP portrait up to 5 MB after setting up founder portraits.');
      if(file&&payload.remove_portrait)throw Error('Choose either a replacement portrait or removal.');
      if(formEl.elements.link_url.value&&!payload.link_url)throw Error('Enter a valid HTTPS profile URL.');
      const fields={name:String(payload.name).trim(),role:String(payload.role).trim(),bio:String(payload.bio).trim(),link_url:payload.link_url||null,sort_order:Number(payload.sort_order)||1};
      const existing=kind==='founderEdit'?(cache.founders||[]).find(f=>f.id===payload.card_id):null;
      if(kind==='founderEdit'&&(!founderPortraitReady||!existing))throw Error('Refresh the founder profiles and try again.');
      let id=existing?.id||'',uploaded='',created=false,oldPath=existing?.portrait_path||'';
      try{
        if(!existing){
          const {data,error}=await db.from('founders').insert(fields).select('id').single();
          if(error)throw error;
          id=data.id;created=true;
        }
        if(file){
          uploaded=`${id}/${crypto.randomUUID()}.${ext}`;
          const {error}=await monitoredUpload('club-founder-portraits',uploaded,file,{upsert:false,contentType:file.type});
          if(error)throw error;
        }
        if(existing||uploaded){
          if(uploaded||payload.remove_portrait)fields.portrait_path=uploaded||null;
          const {error}=await db.from('founders').update(fields).eq('id',id).select('id').single();
          if(error)throw error;
        }
      }catch(error){
        if(uploaded){const cleanup=await db.storage.from('club-founder-portraits').remove([uploaded]);if(cleanup.error)console.error('Portrait cleanup',cleanup.error);}
        if(created){const cleanup=await db.from('founders').delete().eq('id',id);if(cleanup.error)console.error('Founder rollback',cleanup.error);}
        throw error;
      }
      let cleanupFailed=false;
      if(oldPath&&(uploaded||payload.remove_portrait)){
        const {error}=await db.storage.from('club-founder-portraits').remove([oldPath]);
        if(error){console.error('Old founder portrait cleanup',error);cleanupFailed=true;}
      }
      close();await refresh();show(cleanupFailed?'Profile saved. Remove the old portrait from Storage manually.':'Founder profile saved.');return;
    }
    if(kind==='course'||kind==='event'||kind==='announcement'){
      if(kind==='course'){
        if(!teacher())throw Error('Only approved teachers and administrators can publish courses.');
        if(!courseTracks.some(t=>t.name===payload.category))throw Error('Choose one of the four learning tracks.');
        payload.description=`Build: ${String(payload.build_goal).trim()}\n\nPractice: ${String(payload.practice_steps).trim()}\n\nTools: ${String(payload.tools).trim()}`;
        delete payload.build_goal;delete payload.practice_steps;delete payload.tools;
        if(payload.starts_at){
          const start=new Date(payload.starts_at);
          if(!Number.isFinite(start.getTime()))throw Error('Choose a valid workshop start date.');
          payload.starts_at=start.toISOString();
        }else payload.starts_at=null;
        if(coursePlanningReady){
          if(payload.submission_due_at){
            const due=new Date(payload.submission_due_at);
            if(!Number.isFinite(due.getTime())||!payload.starts_at||due<=new Date(payload.starts_at))throw Error('Set the project deadline after the workshop start.');
            payload.submission_due_at=due.toISOString();
          }else payload.submission_due_at=null;
        }else delete payload.submission_due_at;
        payload.resource_url=payload.resource_url?cleanUrl(payload.resource_url):null;
        if(formEl.querySelector('[name=resource_url]').value&&!payload.resource_url)throw Error('Enter a valid HTTPS resource URL.');
        courseTrack=payload.category;
        if(page==='teaching')teachingTab='workshops';
        if(page==='courses')courseView='explore';
      }else if(!admin())throw Error('Only an administrator can publish this item.');
      if(kind==='event'&&new Date(payload.ends_at)<=new Date(payload.starts_at))throw Error('End time must be after start time.');
      const table={course:'courses',event:'events',announcement:'announcements'}[kind];
      return await mutate(()=>db.from(table).insert(payload));
    }
  }catch(error){if(['login','verify','passwordResetRequest'].includes(kind))authFeedback(formEl,error.message||'Unable to continue. Please try again.');else if(kind==='courseReview'&&formEl.querySelector('[data-certificate-feedback]')){const output=formEl.querySelector('[data-certificate-feedback]');output.textContent=error.message||'The course review could not save.';output.hidden=false;}else fail(error);}finally{submitBtn.disabled=false;}
}
async function createMeetFor(kind,id) {
  const meeting=kind==='meeting',item=(cache[meeting?'founder_meetings':'events']||[]).find(x=>x.id===id);
  if(!item||item.meet_url||!(meeting?(founder()&&(item.host_id===session.user.id||admin())):admin()))return;
  if(!cfg.googleClientId)return show('Google Calendar connection is being set up. Add a Meet link manually for now.');
  if(!window.google?.accounts?.oauth2)return show('Google Calendar is still loading. Try again shortly.');
  try {
    const token=await new Promise((resolve,reject)=>{
      const client=window.google.accounts.oauth2.initTokenClient({client_id:cfg.googleClientId,
        scope:'https://www.googleapis.com/auth/calendar.events',
        callback:response=>response.error?reject(Error(response.error)):resolve(response.access_token),
        error_callback:()=>reject(Error('Google authorization was not completed.'))});
      client.requestAccessToken({prompt:'consent'});
    });
    const api='https://www.googleapis.com/calendar/v3/calendars/primary/events';
    const body={summary:item.title,description:meeting?item.agenda:item.description,
      start:{dateTime:new Date(item.starts_at).toISOString()},end:{dateTime:new Date(item.ends_at).toISOString()},
      conferenceData:{createRequest:{requestId:crypto.randomUUID(),conferenceSolutionKey:{type:'hangoutsMeet'}}}};
    const response=await fetch(`${api}?conferenceDataVersion=1`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
    let event=await response.json();if(!response.ok)throw Error(event.error?.message||'Google Calendar could not create the meeting.');
    const meetLink=()=>event.hangoutLink||event.conferenceData?.entryPoints?.find(p=>p.entryPointType==='video')?.uri;
    for(let attempt=0;!meetLink()&&attempt<4;attempt++){
      await new Promise(resolve=>setTimeout(resolve,850));
      const retry=await fetch(`${api}/${encodeURIComponent(event.id)}?conferenceDataVersion=1`,{headers:{Authorization:`Bearer ${token}`}});
      if(retry.ok)event=await retry.json();
    }
    if(!meetLink())throw Error('The Calendar event was created, but Google Meet is still preparing its link. Open Google Calendar to find the event.');
    const table=meeting?'founder_meetings':'events';
    const {error}=await db.from(table).update({meet_url:meetLink()}).eq('id',item.id);
    if(error){modal(`<h2>Meet created in Google Calendar</h2><p>The link could not be saved to the club yet. Keep this link and add it to the meeting:</p><p><a class="link" href="${esc(cleanUrl(meetLink()))}" target="_blank" rel="noopener noreferrer">${esc(meetLink())}</a></p>`);throw error;}
    await refresh();show('Google Meet created and added to the club calendar.');
  }catch(e){fail(e);}
}
function calendarEventForm(date=null){
  if(!admin())return;
  const day=date?calendarDayKey(date):'',start=day?day+'T09:00':'',end=day?day+'T10:00':'';
  return form('Schedule club event','Choose the date, time, location and meeting link.','event',field('Title','title')+area('Description','description')+field('Start','starts_at','datetime-local',start)+field('End','ends_at','datetime-local',end)+field('Location','location','text','',false)+field('Google Meet URL','meet_url','url','',false));
}
function calendar(e,download=false){
  if(!e?.starts_at||!Number.isFinite(new Date(e.starts_at).getTime()))return show('This item needs a valid start time.');
  const item={kind:'event',...e};if(download)return calendarDownload([item],'space-event.ics');
  const fmt=d=>new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const url=new URL('https://calendar.google.com/calendar/render');url.searchParams.set('action','TEMPLATE');url.searchParams.set('text',item.title);url.searchParams.set('dates',`${fmt(item.starts_at)}/${fmt(calendarEnd(item))}`);url.searchParams.set('details',[item.description,item.meet_url].filter(Boolean).join('\n'));url.searchParams.set('location',item.location||item.meet_url||'');window.open(url.href,'_blank','noopener,noreferrer');
}

// Advanced club workflows. Missing migrations leave existing features usable.
let advancedReady=false,advancedChecked=false,advancedPreferenceTask=null,advancedPreferences={muted_categories:[],popups:true,sound:false,push_enabled:true},advancedTab='lessons',advancedClassPage=0,advancedSessionPage=0,activeMeetingId=null,advancedMeetingPage=0,advancedNotificationFilter='all',advancedNotificationPage=0,advancedFileSearch='',advancedFileType='all',advancedFilePage=0,advancedProjectPage=0,dmAssets={peer:null,pins:[],files:[],total:0},dmAssetsPage=0;
const advancedTables={calendar:['space_class_sessions','space_meetings','space_meeting_actions','space_event_registrations'],home:['space_meeting_actions','space_class_sessions','space_event_registrations'],office:['space_meetings','space_meeting_actions'], 'meeting-room':['space_meetings','space_meeting_revisions','space_meeting_attendance','space_meeting_actions'],classroom:['space_course_lessons','space_lesson_checkins','space_class_sessions','space_class_attendance','space_practical_grades','space_grade_history','space_certificates'],courses:['space_certificates'],teaching:['space_practical_grades'], 'project-board':['space_project_updates'],events:['space_event_settings','space_event_registrations','space_event_feedback'],finance:['space_finance_followups']};
const advancedSetup=()=>'<div class="notice"><strong>Advanced workspace setup</strong><p>Activate these tools by running <code>supabase/upgrade_advanced_platform.sql</code> after the officer/finance migration. Your existing workspaces remain available.</p><button class="button button-outline button-sm" data-action="spaceReload">Check setup again</button></div>';
const advancedStaff=()=>clubAccess()&&(admin()||ownOfficerRoles.includes('events_coordinator'));
const advancedSecretary=()=>clubAccess()&&(admin()||ownOfficerRoles.includes('secretary'));
const courseManager=c=>clubAccess()&&(admin()||teacher()&&c?.instructor_id===session?.user.id);
const advancedPageButtons=(action,current,total,size=24)=>total>size?`<div class="records-pagination"><button class="text-button" data-action="${action}" data-page="${current-1}" ${current===0?'disabled':''}>Previous</button><span>Page ${current+1} · ${total} records</span><button class="text-button" data-action="${action}" data-page="${current+1}" ${(current+1)*size>=total?'disabled':''}>Next</button></div>`:'';
async function readAdvancedRows(table,filters={}){
 const rows=[],seen=new Set();let expected=null;for(let offset=0;;){let q=db.from(table).select('*',{count:'exact'});for(const [key,value]of Object.entries(filters.eq||{}))q=q.eq(key,value);for(const [key,value]of Object.entries(filters.neq||{}))q=q.neq(key,value);for(const [key,value]of Object.entries(filters.gte||{}))q=q.gte(key,value);for(const [key,value]of Object.entries(filters.in||{})){if(!value.length)return [];q=q.in(key,value);}q=q.order(filters.order||'created_at',{ascending:!!filters.order}).order('id',{ascending:true});const result=await(filters.limit?q.limit(filters.limit):q.range(offset,offset+499));if(result.error)throw result.error;if(!filters.limit){if(expected!==null&&expected!==result.count)throw Error('The record list changed during loading. Please retry.');expected=result.count;for(const row of result.data||[]){if(seen.has(row.id))throw Error('The record order changed during loading. Please retry.');seen.add(row.id);}}rows.push(...(result.data||[]));if(filters.limit)return rows;if(!Number.isSafeInteger(result.count)||result.count<0||!result.data?.length&&result.count>rows.length)throw Error('The complete workspace list could not load. Please retry.');if(rows.length>=result.count)return rows;offset=rows.length;}
}
async function loadAdvancedPage(target,generation=authGeneration){
 const owner=session?.user.id,version=workspacePageVersions.get(target),valid=()=>session?.user.id===owner&&authGeneration===generation&&workspacePageVersions.get(target)===version;if(!owner||!clubAccess())return;
 try{
  if(!advancedPreferenceTask)advancedPreferenceTask=requestWithDeadline(()=>db.from('space_notification_preferences').select('*').eq('user_id',owner).maybeSingle(),6000,'Notification preferences could not load.').finally(()=>{if(authGeneration===generation)advancedPreferenceTask=null;});
  const pref=await advancedPreferenceTask;if(!valid())return;if(pref.error){if(schemaUnavailable(pref.error)){advancedChecked=true;advancedReady=false;}return;}advancedChecked=true;advancedReady=true;advancedPreferences={muted_categories:[],popups:true,sound:false,push_enabled:true,...pref.data};
  const tables=[...(advancedTables[target]||[])];if(['meeting-room','office'].includes(target)&&!profilesComplete)tables.push('profiles');
  if(target==='classroom'){const course=activeCourseId?advancedCourses().find(c=>c.id===activeCourseId):advancedCourses()[0];if(course)activeCourseId=course.id;}
  if(target==='project-board')activeProject=(cache.projects||[]).find(p=>p.id===activeProject)?.id||(cache.projects||[])[0]?.id||null;
  const scopeCourse=advancedCourses().some(c=>c.id===activeCourseId)?activeCourseId:null,scopeProject=activeProject,rowsFor=async n=>{
   if(target==='classroom'&&['space_lesson_checkins','space_class_attendance'].includes(n))return null;
   if(target==='classroom'&&n.startsWith('space_'))return scopeCourse?readAdvancedRows(n,{eq:{course_id:scopeCourse,...(!courseManager((cache.courses||[]).find(c=>c.id===scopeCourse))&&['space_practical_grades','space_grade_history','space_certificates'].includes(n)?{learner_id:owner}:{})}}):[];
   if(target==='project-board'&&n==='space_project_updates')return scopeProject?readAdvancedRows(n,{eq:{project_id:scopeProject}}):[];
   if(target==='home'&&n==='space_meeting_actions')return readAdvancedRows(n,{eq:{assignee_id:owner},neq:{status:'done'},limit:20,order:'due_at'});
   if(target==='home'&&n==='space_class_sessions')return readAdvancedRows(n,{gte:{ends_at:new Date().toISOString()},limit:20,order:'starts_at'});
   if(['home','calendar'].includes(target)&&n==='space_event_registrations')return readAdvancedRows(n,{eq:{user_id:owner},neq:{status:'cancelled'},limit:30});
   if(target==='events'&&n.startsWith('space_event_'))return readAdvancedRows(n,{in:{event_id:visibleSpaceEvents().rows.map(e=>e.id)}});
   return readRecords(n);
  };
  const results=await settledMapLimit(tables,4,n=>requestWithDeadline(()=>rowsFor(n),10000,'Workspace records could not load.'));if(!valid())return;
  const failed=[];results.forEach((r,i)=>{if(r.status==='fulfilled'){if(r.value!==null)cache[tables[i]]=r.value;}else failed.push(tables[i]);});advancedLoadError=failed.length?'Some advanced records could not load. Use Reload workspace to retry.':'';
  if(target==='classroom'){
   const childTables=[['space_lesson_checkins','lesson_id',(cache.space_course_lessons||[]).filter(l=>l.course_id===scopeCourse).map(l=>l.id)],['space_class_attendance','session_id',(cache.space_class_sessions||[]).filter(l=>l.course_id===scopeCourse).map(l=>l.id)]];
   const children=await settledMapLimit(childTables,2,async([table,key,ids])=>{const rows=[];for(let i=0;i<ids.length;i+=100)rows.push(...await requestWithDeadline(()=>readAdvancedRows(table,{in:{[key]:ids.slice(i,i+100)},...(!courseManager((cache.courses||[]).find(c=>c.id===scopeCourse))?{eq:{learner_id:owner}}:{})}),8000,'Classroom progress could not load.'));return rows;});if(!valid()||activeCourseId!==scopeCourse)return;children.forEach((r,i)=>{if(r.status==='fulfilled')cache[childTables[i][0]]=r.value;else advancedLoadError='Some attendance or lesson progress could not load. Reload the workspace to retry.';});
  }
  if(target==='messages'&&activePeerId)await loadAdvancedDmAssets(false);
  if(target==='events')await loadSpaceEventSummaries();
 }catch(error){if(valid()&&!schemaUnavailable(error))advancedLoadError='Advanced workspace data is temporarily unavailable. Reload the workspace to retry.';}
}
let advancedLoadError='';
function notificationCategory(n){const kind=n?.kind||'';return ['direct_message','mention','reply','channel_message','message'].includes(kind)?'messages':/(course|class|lesson|learning|feedback|submission|enroll)/.test(kind)?'learning':/(project|task|milestone)/.test(kind)?'projects':/(event|rsvp|attendance)/.test(kind)?'events':/(officer|meeting|role|office)/.test(kind)?'office':'club';}
function advancedAlertAllowed(n){return !advancedReady||advancedPreferences.popups&&!advancedPreferences.muted_categories.includes(notificationCategory(n));}
function advancedMyDay(){
 if(!advancedReady||!clubAccess())return '';const now=Date.now(),uid=session.user.id,items=[];
 for(const a of cache.space_meeting_actions||[])if(a.assignee_id===uid&&a.status!=='done')items.push({title:a.title,detail:'Meeting action'+(a.due_at?' · due '+date(a.due_at):''),href:'#meeting-room/'+a.meeting_id,at:a.due_at?new Date(a.due_at).getTime():Infinity});
 for(const s of cache.space_class_sessions||[])if(new Date(s.ends_at)>now&&(courseManager((cache.courses||[]).find(c=>c.id===s.course_id))||(cache.course_enrollments||[]).some(e=>e.course_id===s.course_id&&e.learner_id===uid)))items.push({title:s.title,detail:'Class session · '+dateTime(s.starts_at),href:'#classroom/'+s.course_id+'/sessions',at:new Date(s.starts_at).getTime()});
 for(const w of cache.officer_work_items||[])if(w.assignee_id===uid&&w.status!=='done')items.push({title:w.title,detail:officerTitle(w.position)+' · '+w.status.replaceAll('_',' '),href:'#office',at:w.due_at?new Date(w.due_at).getTime():Infinity});
 if(teacher()){const waiting=managedClasswork().flatMap(a=>(cache.classroom_assignment_submissions||[]).filter(s=>s.assignment_id===a.id&&s.review_status==='submitted'&&s.learner_id!==uid));if(waiting.length)items.unshift({title:waiting.length+' classwork submissions need feedback',detail:'Teaching studio · review student work',href:'#teaching',at:0});}
 if(admin()&&adminPendingCount)items.unshift({title:adminPendingCount+' membership applications',detail:'Administrator · review applications',href:'#applications',at:0});
 if(admin()){const reviews=cache.finance_monthly_reviews||[],month=financeMonth;const review=reviews.find(r=>String(r.month).slice(0,7)===month);if(!review)items.push({title:'Review '+month+' finances',detail:'Resolve pending records and compare the actual balance',href:'#finance',at:1});}
 items.sort((a,b)=>a.at-b.at);return `<section class="space-my-day card"><div class="section-heading"><div><span class="eyebrow">YOUR NEXT ACTIONS</span><h2>Today & next</h2></div><a class="link" href="#calendar">Full schedule →</a></div>${items.length?items.slice(0,6).map(i=>`<a class="space-action-row" href="${esc(i.href)}"><span class="space-action-dot ${i.at<now?'urgent':''}"></span><span><strong>${esc(i.title)}</strong><small>${esc(i.detail)}</small></span><span aria-hidden="true">↗</span></a>`).join(''):'<p class="subtle">Your immediate work is clear. Explore your classroom, projects or the calendar for your next activity.</p>'}</section>`;
}
let classroomView='overview',classroomPeoplePage=0,classroomProjectPage=0,classroomWorkPage=0,classroomTaskPage=0;
const classroomTabAliases={lessons:'learn',materials:'learn',classwork:'work',submit:'work',feedback:'work',grades:'work'};
function navigateClassroom(id,tab='overview'){
 if(!clubAccess()||!advancedCourses().some(c=>c.id===id))return;
 activeCourseId=id;advancedClassPage=0;advancedSessionPage=0;classroomView=['overview','learn','work','sessions','students','certificates'].includes(tab)?tab:'overview';classroomPeoplePage=0;classroomProjectPage=0;classroomWorkPage=0;classroomTaskPage=0;
 const hash='#classroom/'+id+'/'+classroomView;
 if(location.hash===hash)render();else location.hash=hash;
}
function classroomWorkspace(){
 if(!clubAccess())return '';
 const choices=advancedCourses(),c=choices.find(x=>x.id===activeCourseId)||(!activeCourseId?choices[0]:null);
 const top=head('LEARNING','Classroom','Your course, teaching resources and progress in one place.',`<a class="button button-outline" href="${teacher()?'#teaching':'#courses'}">${teacher()?'Teaching studio':'My learning'} →</a>`);
 if(!c)return top+empty('Choose a classroom','Open a workshop you have joined or teach. If a shared link is unavailable, ask its teacher to check your enrollment.')+`<div class="profile-buttons"><a class="button" href="#courses">My learning</a>${teacher()?'<a class="button button-outline" href="#teaching">Teaching studio</a>':''}</div>`;
 activeCourseId=c.id;
 const manage=courseManager(c),enrollment=(cache.course_enrollments||[]).find(e=>e.course_id===c.id&&e.learner_id===session.user.id);
 const tabs=[['overview','Overview'],['learn','Lessons & files'],['work','Work & feedback'],['sessions','Sessions'],...(manage?[['students','Students']]:[]),['certificates','Certificates']];
 if(!tabs.some(([key])=>key===classroomView))classroomView='overview';
 const brief=courseBrief(c),materials=(cache.learning_materials||[]).filter(m=>m.course_id===c.id&&!m.hidden_at);
 const track=courseTrackFor(c),trackFiles=(cache.learning_materials||[]).filter(m=>m.learning_track&&m.learning_track===track&&!m.hidden_at);
 const courseSubmissions=(cache.course_submissions||[]).filter(x=>x.course_id===c.id&&(manage||x.learner_id===session.user.id));
 let content='';
 if(classroomView==='overview')content=`<article class="card journey-course-brief"><h2>What you will build</h2><p class="space-preserve">${esc(brief.goal||'Your teacher will share the course brief here.')}</p>${brief.practice?`<h3>Practice and testing</h3><p class="space-preserve">${esc(brief.practice)}</p>`:''}${brief.tools?`<h3>Tools and components</h3><p class="space-preserve">${esc(brief.tools)}</p>`:''}<div class="profile-buttons"><a class="button" href="#classroom/${esc(c.id)}/learn">${manage?'Prepare lessons & files':'Start learning'} →</a><a class="button button-outline" href="#classroom/${esc(c.id)}/work">${manage?'Review student work':'My work & feedback'} →</a></div></article><section class="journey-course-steps" aria-label="Course journey"><span>1. Learn & practice</span><span>2. Submit work</span><span>3. Improve with feedback</span><span>4. Teacher confirms completion</span></section>${manage?`<details class="card journey-course-settings"><summary>Course settings & enrollment</summary><div class="profile-buttons">${courseOpen(c)?`<button class="button button-outline" data-action="editCourseContentForm" data-id="${esc(c.id)}">Edit course brief</button><button class="button button-outline" data-action="editCourseScheduleForm" data-id="${esc(c.id)}">Set dates</button>`:""}${courseOpen(c)?`<button class="text-button" data-action="endCourseForm" data-id="${esc(c.id)}">End enrollment</button>`:''}${courseLifecycleReady&&c.status!=='archived'?`<button class="text-button" data-action="deleteCourseForm" data-id="${esc(c.id)}">${enrollment||courseSubmissions.length?'Archive / remove':'Remove course'}</button>`:''}</div></details>`:''}`;
 if(classroomView==='learn')content=`<section class="card journey-course-files"><div class="section-heading"><div><h2>Materials & slides</h2><p>Resources for this course.</p></div>${manage&&learningReady?learningMaterialButtons(c.id):''}</div>${learningResourceLink(c.resource_url,'Open course resource ↗')}${materials.map(m=>materialRow(m,manage)).join('')||'<p class="subtle">Your teacher will share files and links here.</p>'}</section>${trackFiles.length?trackMaterialSection(track,trackFiles,manage):''}${classroomRecords(c,'lessons')}`;
 if(classroomView==='work'){
  if(manage){const pending=courseSubmissions.filter(s=>s.review_status==='submitted'&&s.learner_id!==session.user.id),reviewed=courseSubmissions.filter(s=>s.review_status!=='submitted');classroomProjectPage=Math.min(classroomProjectPage,Math.max(0,Math.ceil(pending.length/24)-1));
   content=`${learningHubReady?teacherClassworkPanel(c.id):'<div class="notice">Classwork is being prepared. Course completion projects remain below.</div>'}<section class="journey-final-project"><div class="section-heading"><div><h2>Course completion projects</h2><p>Accept a completed project with your saved signature to issue its certificate.</p></div><button class="button button-outline" data-action="certificateSettings">My certificate signature</button></div><div class="grid grid-2">${pending.slice(classroomProjectPage*24,(classroomProjectPage+1)*24).map(s=>courseSubmissionCard(s,true)).join('')||empty('No projects awaiting review','Student course completion projects will appear here.')}</div>${advancedPageButtons('classroomProjectPage',classroomProjectPage,pending.length)}<details class="card journey-reviewed-projects"><summary>Reviewed projects · ${reviewed.length}</summary>${reviewed.slice(0,24).map(s=>courseSubmissionCard(s,false)).join('')||'<p>No reviewed projects yet.</p>'}${reviewed.length>24?'<p>Latest 24 shown. Full project history remains in Teaching studio → To review.</p>':''}</details></section><details class="card journey-practical-assessment"><summary>Practical assessment & grade history</summary>${classroomRecords(c,'grades')}</details>`;
  }else content=`${learningHubReady?studentClassworkPanel(c.id):'<div class="notice">Assigned classwork will appear here once course setup is complete.</div>'}<section class="journey-final-project"><div class="section-heading"><div><h2>Course completion project</h2><p>Share your final build or learning evidence here when your teacher asks. Their completion confirmation issues your certificate.</p></div></div>${courseJourney(c)}${courseFeedback(c)}</section><details class="card journey-practical-assessment"><summary>My practical assessments</summary>${classroomRecords(c,'grades')}</details>`;
 }
 if(classroomView==='sessions')content=classroomRecords(c,'sessions');
 if(classroomView==='certificates')content=classroomRecords(c,'certificates');
 if(classroomView==='students'&&manage){const rows=(cache.course_roster||[]).filter(r=>r.course_id===c.id),ids=new Set(rows.map(r=>r.learner_id));for(const item of cache.course_enrollments||[])if(item.course_id===c.id&&!ids.has(item.learner_id)){rows.push({...item,full_name:courseLearnerName(c.id,item.learner_id)});ids.add(item.learner_id);}classroomPeoplePage=Math.min(classroomPeoplePage,Math.max(0,Math.ceil(rows.length/24)-1));content=`<div class="section-heading"><div><h2>Enrolled students</h2><p>${rows.length} in this course</p></div>${courseOpen(c)?`<button class="button button-sm" data-action="assignLearnerForm" data-id="${esc(c.id)}">+ Add student</button>`:''}</div><div class="grid grid-2">${rows.slice(classroomPeoplePage*24,(classroomPeoplePage+1)*24).map(r=>`<article class="card"><strong>${esc(r.full_name||'Student')}</strong><small class="subtle">${esc(r.status||'Enrolled')}</small><div class="profile-buttons">${courseOpen(c)&&learningHubReady?`<button class="button button-outline button-sm" data-action="classworkForm" data-id="${esc(c.id)}" data-learner="${esc(r.learner_id)}">Assign work</button>`:''}<button class="text-button" data-action="certificateComplete" data-course="${esc(c.id)}" data-learner="${esc(r.learner_id)}">Confirm completion</button></div></article>`).join('')||empty('No students enrolled yet','Add an approved learner or invite members to join this workshop.')}</div>${advancedPageButtons('classroomPeoplePage',classroomPeoplePage,rows.length)}`;}
 content=content.replaceAll(' id="course-detail-panel"','');
 return top+`<header class="journey-classroom-heading"><div><span class="eyebrow">${esc(courseTrackFor(c))} · ${manage?'TEACHING':'MY CLASSROOM'}</span><h2>${esc(c.title)}</h2><p>${manage?'You manage this course.':`Teacher: ${esc(c.instructor_id?memberName(c.instructor_id):'To be assigned')}`}${!courseOpen(c)?' · Closed to new enrollment':''}</p></div><form id="spaceCoursePicker"><label class="sr-only" for="journeyCourse">Switch classroom</label><select id="journeyCourse" name="course">${choices.map(x=>`<option value="${esc(x.id)}" ${x.id===c.id?'selected':''}>${esc(x.title)}</option>`).join('')}</select><button class="button button-outline button-sm" type="submit">Switch</button></form></header><nav class="journey-classroom-tabs" aria-label="Inside this classroom">${tabs.map(([key,label])=>`<a href="#classroom/${esc(c.id)}/${key}" ${key===classroomView?'aria-current="page"':''}>${label}</a>`).join('')}</nav>${advancedLoadError?`<div class="notice">Some lesson records could not load. <button class="text-button" data-action="spaceReload">Retry</button></div>`:''}<div class="journey-classroom-content">${content}</div>`;
}
function advancedCourses(){return (cache.courses||[]).filter(c=>courseManager(c)||(cache.course_enrollments||[]).some(e=>e.course_id===c.id&&e.learner_id===session?.user.id));}
function classroomRecords(c,recordTab){
 if(!advancedReady)return '<div class="notice">Lesson records and sessions are being prepared. Materials and work are available in this classroom.</div>';
 const manage=courseManager(c),advancedTab=recordTab;
 const lessons=(cache.space_course_lessons||[]).filter(l=>l.course_id===c.id).sort((a,b)=>a.position-b.position),checks=cache.space_lesson_checkins||[],sessions=(cache.space_class_sessions||[]).filter(s=>s.course_id===c.id).sort((a,b)=>new Date(b.starts_at)-new Date(a.starts_at)),grades=(cache.space_practical_grades||[]).filter(g=>g.course_id===c.id&&(manage||g.learner_id===session.user.id));
 advancedSessionPage=Math.min(Math.max(0,advancedSessionPage),Math.max(0,Math.ceil(sessions.length/24)-1));
 let content='';
 if(advancedTab==='lessons')content=`<div class="section-heading"><div><h2>Learn, build, test</h2><p class="subtle">Lesson checkmarks track personal progress. Your teacher confirms final completion.</p></div>${manage?`<button class="button button-sm" data-action="spaceLessonForm" data-course="${esc(c.id)}">+ Lesson</button>`:''}</div><div class="space-stack">${lessons.map(l=>{const done=checks.some(x=>x.lesson_id===l.id&&x.learner_id===session.user.id&&x.done);const resource=learningResourceLink(l.resource_url,'Open lesson resource ↗');return `<article class="card space-lesson"><span class="eyebrow">LESSON ${l.position}</span><h3>${esc(l.title)}</h3><p><strong>Build outcome</strong> ${esc(l.outcome)}</p><div class="space-preserve">${esc(l.instructions)}</div>${resource?`<p>${resource}</p>`:''}<div class="profile-buttons">${manage?`<button class="text-button" data-action="spaceLessonForm" data-id="${esc(l.id)}" data-course="${esc(c.id)}">Edit lesson</button>`:`<button class="button button-outline button-sm" data-action="spaceLessonCheck" data-id="${esc(l.id)}" data-done="${!done}">${done?'✓ Finished this lesson':'Mark lesson finished'}</button>`}</div></article>`;}).join('')||empty('The lesson plan is being prepared',manage?'Add the first lesson with a practical outcome and clear instructions.':'Your teacher will publish lessons here. Materials and classwork remain available in My learning.')}</div>`;
 if(advancedTab==='sessions')content=`<div class="section-heading"><h2>Class sessions</h2>${manage?`<button class="button button-sm" data-action="spaceSessionForm" data-course="${esc(c.id)}">+ Schedule session</button>`:''}</div><div class="space-stack">${sessions.slice(advancedSessionPage*24,(advancedSessionPage+1)*24).map(s=>`<article class="card"><div class="section-heading"><div><h3>${esc(s.title)}</h3><p>${dateTime(s.starts_at)} – ${dateTime(s.ends_at)}</p></div>${manage?`<button class="button button-outline button-sm" data-action="spaceAttendance" data-id="${esc(s.id)}">Attendance register</button>`:`<span class="tag">${esc((cache.space_class_attendance||[]).find(a=>a.session_id===s.id&&a.learner_id===session.user.id)?.status||'Not recorded')}</span>`}</div>${cleanUrl(s.meet_url)?`<a class="link" href="${esc(cleanUrl(s.meet_url))}" target="_blank" rel="noopener noreferrer">Join class meeting ↗</a>`:''}</article>`).join('')||empty('No class sessions scheduled','Session dates and attendance will appear here.')} ${advancedPageButtons('spaceSessionPage',advancedSessionPage,sessions.length)}</div>`;
 if(advancedTab==='grades'){
  const attempts=(cache.classroom_assignment_submissions||[]).filter(s=>(cache.classroom_assignments||[]).some(a=>a.id===s.assignment_id&&a.course_id===c.id)&&(manage||s.learner_id===session.user.id)).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));advancedClassPage=Math.min(advancedClassPage,Math.max(0,Math.ceil(attempts.length/24)-1));
  content=`<div class="notice"><strong>Practical rubric</strong> Working demonstration 40% · testing and evidence 40% · explanation 20%. Scores support feedback; final course completion still requires the teacher’s project review.</div><div class="records-table-wrap"><table class="records-table"><thead><tr>${manage?'<th>Student</th>':''}<th>Practical</th><th>Review</th><th>Score</th><th>Feedback</th><th>Action</th></tr></thead><tbody>${attempts.slice(advancedClassPage*24,(advancedClassPage+1)*24).map(s=>{const g=grades.find(g=>g.submission_id===s.id),assignment=(cache.classroom_assignments||[]).find(a=>a.id===s.assignment_id);return `<tr>${manage?`<td>${esc(courseLearnerName(c.id,s.learner_id))}</td>`:''}<td>${esc(assignment?.title||'Practical')}<small>${date(s.created_at)}</small></td><td>${esc(s.review_status.replaceAll('_',' '))}</td><td>${g?Math.round(g.demonstration*.4+g.testing*.4+g.explanation*.2)+' / 100':'Not graded'}</td><td>${g?esc(g.feedback):'Awaiting assessment'}</td><td>${manage&&s.learner_id!==session.user.id?`<button class="text-button" data-action="spaceGradeForm" data-id="${esc(s.id)}" ${s.review_status==='submitted'?'disabled':''}>${g?'Update grade':'Assess practical'}</button>`:''}${g?`<button class="text-button" data-action="spaceGradeHistory" data-id="${esc(g.id)}">History</button>`:''}</td></tr>`;}).join('')||`<tr><td colspan="6">No practical submissions yet. Submit work from My learning → Classwork.</td></tr>`}</tbody></table></div>${advancedPageButtons('spaceClassPage',advancedClassPage,attempts.length)}`;
 }
 if(advancedTab==='certificates'){
  const completions=(cache.course_completions||[]).filter(x=>x.course_id===c.id&&(manage||x.learner_id===session.user.id));
  content=`<div class="notice">Your teacher confirms course completion. A certificate is issued automatically, with the member’s name, completion date and the teacher’s saved signature. Public verification remains optional.</div>${manage?`<div class="certificate-completion-actions"><button class="button button-sm" data-action="certificateComplete" data-course="${esc(c.id)}">Confirm a course completion</button><button class="text-button" data-action="certificateSettings">My certificate signature</button></div>`:''}<div class="space-stack">${completions.map(x=>{const cert=(cache.space_certificates||[]).find(v=>v.completion_id===x.id);return `<article class="card"><div class="section-heading"><div><h3>${esc(courseLearnerName(c.id,x.learner_id))}</h3><p>Completed ${date(x.completed_at)}${cert?.revoked_at?' · Certificate revoked':''}</p></div><div class="profile-buttons">${cert?`<button class="button button-outline button-sm" data-action="certificateView" data-id="${esc(cert.id)}">View and download certificate</button>${x.learner_id===session.user.id?`<button class="text-button" data-action="spaceCertificateForm" data-course="${esc(c.id)}">Sharing settings</button>`:''}${admin()&&!cert.revoked_at?`<button class="text-button" data-action="spaceCertificateRevoke" data-id="${esc(cert.id)}">Revoke</button>`:''}`:'<span class="subtle">Awaiting teacher certificate confirmation.</span>'}${manage&&!cert?.signed_by&&!cert?.revoked_at?`<button class="text-button" data-action="certificateComplete" data-course="${esc(c.id)}" data-learner="${esc(x.learner_id)}">Confirm and sign this completion</button>`:''}</div></div></article>`;}).join('')||empty('Your completion certificate will appear here','Complete the learning or practical requirements. Your teacher will confirm completion and issue your certificate.')}</div>`;
 }

 return content;
}

function advancedMeetingWorkspace(){
 const top=head('CLUB RECORDS','Meetings & actions','Agendas, attendance, decisions and clear follow-up.',advancedSecretary()?button('+ Plan meeting','spaceMeetingForm'):'');if(!advancedReady)return top+advancedSetup();
 const meetings=(cache.space_meetings||[]).slice().sort((a,b)=>new Date(b.starts_at)-new Date(a.starts_at)),selected=meetings.find(m=>m.id===activeMeetingId)||meetings[0];if(selected)activeMeetingId=selected.id;const manage=advancedSecretary();
 advancedMeetingPage=Math.min(advancedMeetingPage,Math.max(0,Math.ceil(meetings.length/24)-1));
 return top+`<div class="space-meeting-layout"><aside class="card space-meeting-list" aria-label="Choose a meeting">${meetings.slice(advancedMeetingPage*24,(advancedMeetingPage+1)*24).map(m=>`<button class="space-action-row ${selected?.id===m.id?'selected':''}" data-action="spaceOpenMeeting" data-id="${esc(m.id)}"><span><strong>${esc(m.title)}</strong><small>${dateTime(m.starts_at)} · ${esc(m.status.replaceAll('_',' '))}</small></span></button>`).join('')||'<p>No club meetings recorded.</p>'}${advancedPageButtons('spaceMeetingPage',advancedMeetingPage,meetings.length)}</aside><section>${selected?`<article class="card"><span class="tag">${esc(selected.status.replaceAll('_',' '))}</span><h2>${esc(selected.title)}</h2><p>${dateTime(selected.starts_at)}</p><div class="profile-buttons">${manage?`<button class="button button-outline button-sm" data-action="spaceMeetingForm" data-id="${esc(selected.id)}">Edit agenda / minutes</button><button class="text-button" data-action="spaceMeetingAttendance" data-id="${esc(selected.id)}">Attendance</button>`:''}<button class="text-button" data-action="spacePrintMeeting" data-id="${esc(selected.id)}">Print / save record</button>${cleanUrl(selected.meet_url)?`<a class="link" href="${esc(cleanUrl(selected.meet_url))}" target="_blank" rel="noopener noreferrer">Join meeting ↗</a>`:''}</div><h3>Agenda</h3><p class="space-preserve">${esc(selected.agenda)}</p><h3>Minutes & decisions</h3><p class="space-preserve">${esc(selected.minutes||'Minutes will be recorded after the discussion.')}</p>${manage?`<details><summary>Revision history</summary>${(cache.space_meeting_revisions||[]).filter(r=>r.meeting_id===selected.id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).map(r=>`<article class="officer-history"><strong>${dateTime(r.created_at)} · ${esc(memberName(r.actor_id))}</strong><p class="space-preserve">${esc(r.snapshot.minutes||r.snapshot.agenda)}</p></article>`).join('')}</details>`:''}</article><div class="section-heading"><h2>${manage?'Meeting actions':'My meeting actions'}</h2>${manage?`<button class="button button-sm" data-action="spaceMeetingActionForm" data-meeting="${esc(selected.id)}">+ Action item</button>`:''}</div><div class="space-stack">${(cache.space_meeting_actions||[]).filter(a=>a.meeting_id===selected.id&&(manage||a.assignee_id===session.user.id)).map(a=>`<article class="card"><div class="section-heading"><div><h3>${esc(a.title)}</h3><small>${esc(memberName(a.assignee_id))} · ${a.due_at?'Due '+date(a.due_at):'No deadline'} · ${esc(a.status.replaceAll('_',' '))}</small></div><button class="text-button" data-action="spaceMeetingActionForm" data-id="${esc(a.id)}" data-meeting="${esc(selected.id)}">Update</button></div></article>`).join('')||'<p class="subtle">No action items assigned.</p>'}</div>`:empty('Start with a clear agenda',manage?'Plan the first meeting and assign actions after recording decisions.':'Club meetings will appear here when scheduled.')}</section></div>`;
}
function advancedProjectWorkspace(){
 const projects=cache.projects||[],p=projects.find(p=>p.id===activeProject)||projects[0],top=head('BUILD TOGETHER','Project workspace','A shared board, milestone checks and evidence of progress.',`<a class="button button-outline" href="#projects">All projects →</a>`);if(!advancedReady)return top+advancedSetup();if(!p)return top+empty('Create a project first','Start a plan on Projects, then bring its tasks and evidence here.');activeProject=p.id;
 const can=admin()||p.owner_id===session.user.id||(cache.project_members||[]).some(m=>m.project_id===p.id&&m.user_id===session.user.id),tasks=(cache.project_tasks||[]).filter(t=>t.project_id===p.id),updates=(cache.space_project_updates||[]).filter(u=>u.project_id===p.id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));advancedProjectPage=Math.min(advancedProjectPage,Math.max(0,Math.ceil(updates.length/24)-1));
 return top+`<form id="spaceProjectPicker" class="officer-toolbar"><label class="field">Project<select name="project">${projects.map(x=>`<option value="${esc(x.id)}" ${x.id===p.id?'selected':''}>${esc(x.title)}</option>`).join('')}</select></label><button class="button button-outline" type="submit">Open project</button></form><div class="section-heading"><div><h2>${esc(p.title)}</h2><p>${esc(p.summary||'')}</p></div><button class="button button-outline button-sm" data-action="projectDetail" data-id="${esc(p.id)}">Team, tasks & milestones</button></div><div class="space-board" role="group" aria-label="Project task board">${[['todo','To do'],['in_progress','In progress'],['review','To review'],['done','Done']].map(([status,label])=>`<section class="space-board-column"><h3>${label} <small>${tasks.filter(t=>t.status===status).length}</small></h3>${tasks.filter(t=>t.status===status).map(t=>`<article class="card"><strong>${esc(t.title)}</strong><p class="subtle">${t.assignee_id?esc(memberName(t.assignee_id)):'Unassigned'}${t.due_at?' · '+date(t.due_at):''}</p>${can||t.assignee_id===session.user.id?`<label class="field">Move to<select data-space-task="${esc(t.id)}">${[['todo','To do'],['in_progress','In progress'],['review','To review'],['done','Done']].map(([v,l])=>`<option value="${v}" ${status===v?'selected':''}>${l}</option>`).join('')}</select></label>`:''}</article>`).join('')||'<p class="subtle">No tasks in this column.</p>'}</section>`).join('')}</div><div class="section-heading"><h2>Build updates & evidence</h2>${can?button('+ Share progress','spaceProjectUpdateForm','button-sm'):''}</div><div class="space-stack">${updates.slice(advancedProjectPage*24,(advancedProjectPage+1)*24).map(u=>`<article class="card"><small>${esc(memberName(u.author_id))} · ${dateTime(u.created_at)}</small><p class="space-preserve">${esc(u.body)}</p>${u.document_id?`<button class="text-button" data-action="downloadDoc" data-id="${esc(u.document_id)}">Open linked club file ↗</button>`:''}${cleanUrl(u.evidence_url)?`<a class="link" href="${esc(cleanUrl(u.evidence_url))}" target="_blank" rel="noopener noreferrer">Open build evidence ↗</a>`:''}</article>`).join('')||'<p class="subtle">Document the next test, result or working prototype.</p>'}</div>${advancedPageButtons('spaceProjectPage',advancedProjectPage,updates.length)}`;
}
function advancedNotificationSettings(){return !advancedReady?'':`<details class="card space-preferences"><summary>Notification preferences</summary><form id="spaceNotificationPreferences" class="form-stack"><p class="subtle">All updates remain in your inbox. Choose which categories can interrupt you with popups or push alerts.</p><fieldset class="space-checks"><legend>Alert me about</legend>${['messages','learning','projects','events','office','club'].map(c=>`<label><input type="checkbox" name="category" value="${c}" ${advancedPreferences.muted_categories.includes(c)?'':'checked'}> ${c[0].toUpperCase()+c.slice(1)}</label>`).join('')}</fieldset><label><input type="checkbox" name="popups" ${advancedPreferences.popups?'checked':''}> Show in-app popups</label><label><input type="checkbox" name="sound" ${advancedPreferences.sound?'checked':''}> Play a short sound for in-app updates</label><label><input type="checkbox" name="push" ${advancedPreferences.push_enabled?'checked':''}> Allow push delivery on devices already subscribed</label><button class="button button-sm" type="submit">Save preferences</button></form></details>`;}
function advancedNotifications(){
 if(!enhancedReady)return head('CLUB INBOX','Notifications','Updates for your workspaces.')+communityNotice();const categories=['all','unread','messages','learning','projects','events','office','club'],all=cache.notifications||[],rows=all.filter(n=>advancedNotificationFilter==='all'||advancedNotificationFilter==='unread'&&!n.read_at||notificationCategory(n)===advancedNotificationFilter);advancedNotificationPage=Math.min(advancedNotificationPage,Math.max(0,Math.ceil(rows.length/30)-1));
 return head('YOUR INBOX','Notifications','Open the work that needs your attention.')+pushSettingsCard()+advancedNotificationSettings()+`<div class="records-tabs" role="group" aria-label="Notification category">${categories.map(c=>`<button class="${c===advancedNotificationFilter?'active':''}" data-action="spaceNotificationFilter" data-filter="${c}">${c[0].toUpperCase()+c.slice(1)}${c==='unread'?' ('+all.filter(n=>!n.read_at).length+')':''}</button>`).join('')}</div><div class="grid notification-list">${rows.slice(advancedNotificationPage*30,(advancedNotificationPage+1)*30).map(n=>`<article class="card notification-item ${n.read_at?'':'unread'}"><div class="notification-copy"><div class="notification-meta"><span class="tag">${notificationCategory(n)}</span><time datetime="${esc(n.created_at)}">${dateTime(n.created_at)}</time></div><h3>${esc(notificationTitle(n))}</h3>${commerce?.notificationExtra(n)||''}</div><div class="notification-actions"><button class="text-button" data-action="openNotification" data-id="${esc(n.id)}">Open →</button>${!n.read_at?`<button class="text-button" data-action="readNotification" data-id="${esc(n.id)}">Mark read</button>`:''}</div></article>`).join('')||empty('You’re caught up','Updates in this category will appear here.')}</div>${advancedPageButtons('spaceNotificationPage',advancedNotificationPage,rows.length,30)}`;
}
function advancedLibrary(){
 if(!communityReady)return head('FILES','Shared files','Files for the club.')+communityNotice();const all=cache.documents||[],rows=all.filter(d=>(!advancedFileSearch||[d.title,memberName(d.author_id),d.file_type].join(' ').toLowerCase().includes(advancedFileSearch.toLowerCase()))&&(advancedFileType==='all'||(d.file_type||'').includes(advancedFileType)));advancedFilePage=Math.min(advancedFilePage,Math.max(0,Math.ceil(rows.length/24)-1));
 return head('LEARNING & PROJECTS','Shared files','Search club documents, open resources and follow revision history.',button('+ Share document','shareDoc'))+`<form id="spaceLibrarySearch" class="space-filter-bar"><label class="field">Find a file<input name="search" type="search" value="${esc(advancedFileSearch)}" placeholder="Title, author or type"></label><label class="field">Type<select name="type">${[['all','All files'],['pdf','PDF'],['image','Images'],['presentation','Slides'],['spreadsheet','Spreadsheets'],['wordprocessing','Documents']].map(([v,l])=>`<option value="${v}" ${v===advancedFileType?'selected':''}>${l}</option>`).join('')}</select></label><button class="button button-outline" type="submit">Find files</button></form><p class="subtle">${rows.length} matching files · available to approved club members · maximum 10 MB each</p><div class="officer-member-grid">${rows.slice(advancedFilePage*24,(advancedFilePage+1)*24).map(d=>`<article class="card document-card"><span class="tag">${esc((d.file_type||'Document').split('/').at(-1).slice(0,35))}</span><h3>${esc(d.title)}</h3><small>${esc(memberName(d.author_id))} · ${date(d.created_at)} · ${fileSize(d.file_size)}</small><div class="profile-buttons"><button class="text-button" data-action="downloadDoc" data-id="${esc(d.id)}">Open file ↗</button>${enhancedReady?`<button class="text-button" data-action="documentVersions" data-id="${esc(d.id)}">Versions</button>${d.author_id===session.user.id?`<button class="text-button" data-action="uploadRevision" data-id="${esc(d.id)}">Revise</button>`:''}<button class="text-button" data-action="report" data-type="document" data-id="${esc(d.id)}">Report</button>`:''}</div></article>`).join('')||empty('No files match','Try a different title, author or file type.')}</div>${advancedPageButtons('spaceFilePage',advancedFilePage,rows.length)}`;
}
let advancedBoardPages={},spaceEventPage=0,spaceEventSummaries=new Map(),spaceEventRosterPage=0,spaceEventRosterSearch='';
function visibleSpaceEvents(){const rows=(cache.events||[]).slice().sort((a,b)=>Number(new Date(a.ends_at)<new Date())-Number(new Date(b.ends_at)<new Date())||new Date(a.starts_at)-new Date(b.starts_at));spaceEventPage=Math.min(spaceEventPage,Math.max(0,Math.ceil(rows.length/24)-1));return {all:rows,rows:rows.slice(spaceEventPage*24,(spaceEventPage+1)*24)};}
async function loadSpaceEventSummaries(){const owner=session?.user.id,generation=authGeneration,p=spaceEventPage,ids=visibleSpaceEvents().rows.map(e=>e.id);if(!ids.length)return;try{const r=await requestWithDeadline(()=>db.rpc('space_event_summaries',{p_events:ids}),8000,'Event places could not load.');if(r.error)throw r.error;if(owner!==session?.user.id||generation!==authGeneration||p!==spaceEventPage)return;spaceEventSummaries=new Map((r.data||[]).map(v=>[v.event_id,v]));}catch(error){if(owner===session?.user.id&&generation===authGeneration)advancedLoadError='Event capacity could not be checked. Open an event and reload before reserving.';}}
function advancedEvents(){const {all,rows}=visibleSpaceEvents();return head('CLUB ACTIVITIES','Events & experiences','Reserve a place, prepare your build and follow up after the session.',advancedStaff()?button('+ Schedule event','spaceEventForm'):'')+`<div class="officer-work-grid">${rows.map(e=>{const s=spaceEventSummaries.get(e.id),registration=(cache.space_event_registrations||[]).find(r=>r.event_id===e.id&&r.user_id===session.user.id),settings=(cache.space_event_settings||[]).find(x=>x.event_id===e.id),past=new Date(e.ends_at)<=new Date();return `<article class="card"><div class="row"><span class="tag ${past?'gold':''}">${past?'Past event':'Upcoming'}</span>${registration?`<span class="tag blue">${esc(registration.status)}</span>`:''}</div><h3>${esc(e.title)}</h3><p>${esc(e.description||'')}</p><small>${dateTime(e.starts_at)} · ${esc(e.location||'Online')}</small><p class="subtle">${s?(s.capacity?`${s.confirmed} / ${s.capacity} places reserved`:`${s.confirmed} registered`)+` · ${s.waiting} waiting`:'Loading registration summary…'}</p>${settings?.resources?`<p class="space-preserve"><strong>Preparation</strong> ${esc(settings.resources)}</p>`:''}<div class="profile-buttons">${!past?`<button class="button button-sm" data-action="spaceRegisterEvent" data-id="${esc(e.id)}" data-cancel="${['confirmed','waitlisted'].includes(registration?.status)}">${['confirmed','waitlisted'].includes(registration?.status)?'Cancel my place':s?.capacity&&s.confirmed>=s.capacity?'Join waiting list':'Reserve my place'}</button>`:''}<button class="button button-outline button-sm" data-action="spaceEventDesk" data-id="${esc(e.id)}">${advancedStaff()?'Manage event':'Event details'}</button><button class="text-button" data-action="calendar" data-id="${esc(e.id)}">Add to calendar</button>${cleanUrl(e.meet_url)?`<a class="link" href="${esc(cleanUrl(e.meet_url))}" target="_blank" rel="noopener noreferrer">Join Meet ↗</a>`:''}</div></article>`;}).join('')||empty('Plan the first experience','Workshops, meetings and demo days will appear here.')}</div>${advancedPageButtons('spaceEventPage',spaceEventPage,all.length)}`;}
function spaceLocalTime(value){const d=new Date(value||Date.now());return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
const spaceHidden=(name,value)=>`<input type="hidden" name="${name}" value="${esc(value||'')}">`;
function spacePeopleOptions(selected=''){return (cache.profiles||[]).filter(p=>p.membership_status==='approved'&&p.role!=='investor').map(p=>`<option value="${esc(p.id)}" ${selected===p.id?'selected':''}>${esc(p.full_name)}</option>`).join('');}
function spaceOpenEventDesk(id){const e=(cache.events||[]).find(x=>x.id===id);if(!e||!advancedReady||!clubAccess())return;const mine=(cache.space_event_registrations||[]).find(r=>r.event_id===id&&r.user_id===session.user.id),staff=advancedStaff(),feedback=(cache.space_event_feedback||[]).filter(f=>f.event_id===id),all=(cache.space_event_registrations||[]).filter(r=>r.event_id===id&&(!spaceEventRosterSearch||memberName(r.user_id).toLowerCase().includes(spaceEventRosterSearch.toLowerCase())));spaceEventRosterPage=Math.min(spaceEventRosterPage,Math.max(0,Math.ceil(all.length/24)-1));
 modal(`<span class="eyebrow">EVENT DESK</span><h2>${esc(e.title)}</h2><p>${dateTime(e.starts_at)} · ${esc(e.location)}</p>${staff?`<div class="profile-buttons"><button class="text-button" data-action="spaceEventForm" data-id="${esc(id)}">Edit event & resources</button><button class="text-button" data-action="spaceEventCsv" data-id="${esc(id)}">Export attendance CSV</button></div><form id="spaceEventSearch" class="officer-toolbar">${spaceHidden('event',id)}<label class="field">Find a registrant<input name="search" value="${esc(spaceEventRosterSearch)}"></label><button class="button button-outline" type="submit">Find</button></form><div class="space-stack">${all.slice(spaceEventRosterPage*24,(spaceEventRosterPage+1)*24).map(r=>`<div class="space-action-row"><span><strong>${esc(memberName(r.user_id))}</strong><small>${esc(r.status)}${r.checked_in?' · checked in':''}</small></span>${r.status==='confirmed'?`<button class="text-button" data-action="spaceEventCheckin" data-id="${esc(id)}" data-user="${esc(r.user_id)}" data-present="${!r.checked_in}">${r.checked_in?'Undo check-in':'Check in'}</button>`:''}</div>`).join('')||'<p>No matching registrations.</p>'}</div>${all.length>24?`<div class="records-pagination"><button class="text-button" data-action="spaceEventRosterPage" data-id="${esc(id)}" data-page="${spaceEventRosterPage-1}" ${spaceEventRosterPage===0?'disabled':''}>Previous</button><span>Page ${spaceEventRosterPage+1}</span><button class="text-button" data-action="spaceEventRosterPage" data-id="${esc(id)}" data-page="${spaceEventRosterPage+1}" ${(spaceEventRosterPage+1)*24>=all.length?'disabled':''}>Next</button></div>`:''}<h3>Event feedback</h3>${feedback.length?`<p>Average rating ${(feedback.reduce((sum,f)=>sum+f.rating,0)/feedback.length).toFixed(1)} / 5 · ${feedback.length} responses</p>${feedback.slice(0,50).map(f=>`<blockquote><strong>${f.rating} / 5</strong> ${esc(f.comment)}</blockquote>`).join('')}`:'<p>No feedback yet.</p>'}`:`<p>Your registration: <strong>${esc(mine?.status||'Not registered')}</strong>${mine?.checked_in?' · attendance confirmed':''}</p>`}${mine?.checked_in&&new Date(e.ends_at)<=new Date()?`<button class="button button-outline" data-action="spaceEventFeedbackForm" data-id="${esc(id)}">Leave event feedback</button>`:''}<p class="subtle">Waiting members receive an in-app update when a cancellation opens a place.</p>`);
}
function advancedFinanceFollowupPanel(){if(!advancedReady||!admin())return '';const review=financeReport?.review;if(!review)return '';const notes=(cache.space_finance_followups||[]).filter(n=>n.review_id===review.id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))||String(b.id).localeCompare(String(a.id))),status=notes[0]?.status||Number(review.difference)!==0&&'open'||'clear';return `<section class="card space-finance-followups"><div class="section-heading"><div><span class="eyebrow">MONTHLY FOLLOW-UP</span><h3>${esc(status==='clear'?'No discrepancy recorded':status==='resolved'?'Follow-up resolved':'Review needs follow-up')}</h3><p>Recorded difference: ${recordMoney(Math.round(Number(review.difference)*100))}</p></div><button class="button button-outline button-sm" data-action="spaceFinanceFollowupForm" data-id="${esc(review.id)}">Add follow-up</button></div>${notes.map(n=>`<div class="officer-history"><span class="tag">${esc(n.status)}</span> <small>${dateTime(n.created_at)}</small><p class="space-preserve">${esc(n.note)}</p></div>`).join('')}<button class="text-button" data-action="spacePrintFinanceMonth">Print / save monthly summary</button></section>`;}
function spacePrintView(html){modal(`<article class="space-print-document">${html}</article><button class="button no-print" data-action="spacePrintDocument">Print / save PDF</button>`);}
function spaceCertificateView(id){if(certification)return certification.action('certificateView',id);show('Reload SPACE to open certificates.');}
function spaceMeetingPrint(id){const m=(cache.space_meetings||[]).find(x=>x.id===id);if(!m)return;const actions=(cache.space_meeting_actions||[]).filter(a=>a.meeting_id===id),attendance=(cache.space_meeting_attendance||[]).filter(a=>a.meeting_id===id);spacePrintView(`<span class="eyebrow">SPACE · MEETING RECORD</span><h2>${esc(m.title)}</h2><p>${dateTime(m.starts_at)} · ${esc(m.status)}</p><h3>Agenda</h3><p class="space-preserve">${esc(m.agenda)}</p><h3>Minutes & decisions</h3><p class="space-preserve">${esc(m.minutes||'Not yet recorded')}</p>${advancedSecretary()?`<h3>Attendance</h3><ul>${attendance.map(a=>`<li>${esc(memberName(a.user_id))} · ${esc(a.status)}</li>`).join('')||'<li>Not recorded</li>'}</ul>`:''}<h3>${advancedSecretary()?'Action items':'My action items'}</h3><ul>${actions.map(a=>`<li>${esc(a.title)} · ${esc(memberName(a.assignee_id))} · ${esc(a.status)}${a.due_at?' · '+date(a.due_at):''}</li>`).join('')||'<li>No actions recorded</li>'}</ul>`);}
function spaceMonthlyPrint(){if(!admin()||!financeReport)return;const r=financeReport,review=r.review;spacePrintView(`<span class="eyebrow">SPACE · MONTHLY FINANCE SUMMARY · GHS</span><h2>${esc(financeMonth)}</h2><p>${review?'Reviewed '+dateTime(review.created_at):'PROVISIONAL · monthly review not closed'}</p><dl><dt>Opening balance</dt><dd>${recordMoney(Math.round(Number(r.opening_balance)*100))}</dd><dt>Approved income</dt><dd>${recordMoney(Math.round(Number(r.income)*100))}</dd><dt>Approved expenses</dt><dd>${recordMoney(Math.round(Number(r.expense)*100))}</dd><dt>Closing balance</dt><dd>${recordMoney(Math.round(Number(r.closing_balance)*100))}</dd>${review?`<dt>Actual balance</dt><dd>${recordMoney(Math.round(Number(review.actual_balance)*100))}</dd><dt>Difference</dt><dd>${recordMoney(Math.round(Number(review.difference)*100))}</dd>`:''}</dl><h3>Category totals</h3><ul>${(r.categories||[]).map(c=>`<li>${esc(c.entry_type)} · ${esc(c.category)} · ${recordMoney(Math.round(Number(c.amount)*100))}</li>`).join('')}</ul>${review?`<h3>Review note</h3><p class="space-preserve">${esc(review.note)}</p><h3>Follow-up history</h3>${(cache.space_finance_followups||[]).filter(n=>n.review_id===review.id).map(n=>`<p>${dateTime(n.created_at)} · ${esc(n.status)} · ${esc(n.note)}</p>`).join('')||'<p>No follow-up notes.</p>'}`:''}<p>Approved transactions: ${r.approved_count}. Export the approved monthly CSV for the complete transaction list. Supporting receipts remain in the private ledger.</p>`);}
function spaceCsv(name,columns,rows){const safe=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"',text='\ufeff'+columns.join(',')+'\r\n'+rows.map(r=>columns.map(c=>safe(r[c])).join(',')).join('\r\n'),url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function spaceFormAction(action,id,el){
 const courseId=el.dataset.course||activeCourseId,c=(cache.courses||[]).find(c=>c.id===courseId);
 if(action==='spaceLessonForm'){if(!courseManager(c))return;const l=(cache.space_course_lessons||[]).find(l=>l.id===id);form(l?'Edit lesson':'Create practical lesson','State the build outcome, then give students clear steps.','spaceLesson',spaceHidden('id',id)+spaceHidden('course',courseId)+field('Lesson title','title','text',l?.title||'')+field('Lesson order','position','number',l?.position||((cache.space_course_lessons||[]).filter(l=>l.course_id===courseId).length+1))+area('Practical outcome','outcome',l?.outcome||'')+area('Instructions and test steps','instructions',l?.instructions||'')+field('Resource link (optional)','url','url',l?.resource_url||'',false));}
 if(action==='spaceSessionForm'){if(!courseManager(c))return;form('Schedule class session','Students see this date in their classroom, Home and calendar.','spaceSession',spaceHidden('course',courseId)+field('Session title','title')+field('Starts','start','datetime-local',spaceLocalTime())+field('Ends','end','datetime-local',spaceLocalTime(Date.now()+3600000))+field('Meeting link (optional)','url','url','',false));}
 if(action==='spaceGradeForm'){if(!teacher())return;const s=(cache.classroom_assignment_submissions||[]).find(s=>s.id===id),a=(cache.classroom_assignments||[]).find(a=>a.id===s?.assignment_id),course=(cache.courses||[]).find(c=>c.id===a?.course_id),g=(cache.space_practical_grades||[]).find(g=>g.submission_id===id);if(!s||!courseManager(course)||s.learner_id===session.user.id||s.review_status==='submitted')return;form('Assess practical work','Score each criterion out of 100. Weighted total: demonstration 40%, testing 40%, explanation 20%.','spaceGrade',spaceHidden('submission',id)+`<p><strong>${esc(courseLearnerName(a.course_id,s.learner_id))} · ${esc(a.title)}</strong></p><p class="space-preserve">${esc(s.details)}</p>${cleanUrl(s.evidence_url)?`<a class="link" href="${esc(cleanUrl(s.evidence_url))}" target="_blank" rel="noopener noreferrer">Open submitted evidence ↗</a>`:''}`+['demonstration','testing','explanation'].map(k=>`<label class="field">${k[0].toUpperCase()+k.slice(1)} / 100<input name="${k}" type="number" min="0" max="100" step="1" required value="${g?.[k]??''}"></label>`).join('')+area('Assessment and next steps (at least 10 characters)','feedback',g?.feedback||''));}
 if(action==='spaceCertificateForm'){const own=(cache.course_completions||[]).find(x=>x.course_id===courseId&&x.learner_id===session.user.id);if(!own)return;const cert=(cache.space_certificates||[]).find(v=>v.completion_id===own.id);form('My completion certificate','Your full name appears on the certificate. Public verification is optional and displays only initials and course details.','spaceCertificate',spaceHidden('course',courseId)+`<label><input type="checkbox" name="public" ${cert?.public_verification?'checked':''}> Allow public verification using a unique certificate link</label>`);}
 if(action==='spaceCertificateRevoke'){if(!admin())return;form('Revoke certificate','The original record remains and public verification shows revoked.','spaceCertificateRevoke',spaceHidden('id',id)+area('Reason (at least 10 characters)','reason'));}
 if(action==='spaceMeetingForm'){if(!advancedSecretary())return;const m=(cache.space_meetings||[]).find(m=>m.id===id);form(m?'Update meeting record':'Plan a club meeting','Record an agenda before the meeting and clear decisions afterward. Founder meetings remain in the Founder room.','spaceMeeting',spaceHidden('id',id)+field('Meeting title','title','text',m?.title||'')+field('Meeting date','start','datetime-local',spaceLocalTime(m?.starts_at))+area('Agenda (at least 10 characters)','agenda',m?.agenda||'')+`<label class="field">Minutes and decisions<textarea name="minutes" maxlength="16000">${esc(m?.minutes||'')}</textarea></label>`+select('Status','status',['planned','in_progress','completed'],m?.status||'planned')+field('Meeting link (optional)','url','url',m?.meet_url||'',false));}
 if(action==='spaceMeetingActionForm'){const a=(cache.space_meeting_actions||[]).find(a=>a.id===id);if(!advancedSecretary()&&a?.assignee_id!==session.user.id)return;form('Meeting action','Give this action an owner, a deadline and a clear result.','spaceMeetingAction',spaceHidden('id',id)+spaceHidden('meeting',el.dataset.meeting||a?.meeting_id)+(advancedSecretary()?field('Action','title','text',a?.title||'')+`<label class="field">Owner<select name="assignee">${spacePeopleOptions(a?.assignee_id)}</select></label>`+field('Due (optional)','due','date',a?.due_at||'',false):spaceHidden('title',a?.title)+spaceHidden('assignee',a?.assignee_id)+spaceHidden('due',a?.due_at))+select('Progress','status',['todo','in_progress','done'],a?.status||'todo'));}
 if(action==='spaceProjectUpdateForm'){const p=(cache.projects||[]).find(p=>p.id===activeProject),can=p&&(admin()||p.owner_id===session.user.id||(cache.project_members||[]).some(m=>m.project_id===p.id&&m.user_id===session.user.id));if(!can)return;form('Share a build update','Describe the result, the next test and any blocker.','spaceProjectUpdate',spaceHidden('project',p.id)+area('Progress and test results','body')+`<label class="field">Link a club file (optional)<select name="document"><option value="">No linked file</option>${(cache.documents||[]).map(d=>`<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('')}</select></label>`+field('Evidence link (optional)','url','url','',false));}
 if(action==='spaceEventForm'){if(!advancedStaff())return;const e=(cache.events||[]).find(e=>e.id===id),settings=(cache.space_event_settings||[]).find(s=>s.event_id===id);form(e?'Update event':'Plan an event','Reserve places, share preparation materials and record attendance.','spaceEvent',spaceHidden('id',id)+field('Event title','title','text',e?.title||'')+area('Description','description',e?.description||'')+field('Starts','start','datetime-local',spaceLocalTime(e?.starts_at))+field('Ends','end','datetime-local',spaceLocalTime(e?.ends_at||Date.now()+3600000))+field('Location','location','text',e?.location||'Online')+field('Meet link (optional)','url','url',e?.meet_url||'',false)+`<label class="field">Capacity (leave blank for unlimited)<input name="capacity" type="number" min="1" max="100000" step="1" value="${settings?.capacity??''}"></label><label class="field">Preparation, material links and build outcome<textarea name="resources" maxlength="5000">${esc(settings?.resources||'')}</textarea></label>`);}
 if(action==='spaceEventFeedbackForm'){form('Event feedback','Share what worked and what should improve.','spaceEventFeedback',spaceHidden('event',id)+select('Rating / 5','rating',['5','4','3','2','1'])+`<label class="field">Comment (optional)<textarea name="comment" maxlength="1500"></textarea></label>`);}
 if(action==='spaceFinanceFollowupForm'){if(!admin())return;form('Monthly finance follow-up','Add an append-only note explaining a discrepancy, next action or resolution.','spaceFinanceFollowup',spaceHidden('review',id)+select('Status','status',['open','resolved'])+area('Follow-up note (at least 10 characters)','note'));}
}
function spaceAttendanceForm(id,meeting=false){if(meeting&&!advancedSecretary())return;const s=meeting?(cache.space_meetings||[]).find(s=>s.id===id):(cache.space_class_sessions||[]).find(s=>s.id===id),c=(cache.courses||[]).find(c=>c.id===s?.course_id);if(!s||!meeting&&!courseManager(c))return;const people=meeting?(cache.profiles||[]).filter(p=>p.membership_status==='approved'&&p.role!=='investor'):(cache.course_enrollments||[]).filter(e=>e.course_id===c.id).map(e=>({id:e.learner_id,full_name:courseLearnerName(c.id,e.learner_id)}));form('Record attendance',esc(s.title)+' · Save one person at a time; existing records remain visible below.','spaceAttendance',spaceHidden('id',id)+spaceHidden('meeting',meeting?'yes':'no')+`<label class="field">${meeting?'Member':'Student'}<select name="user">${people.map(p=>`<option value="${esc(p.id)}">${esc(p.full_name)}</option>`).join('')}</select></label>`+select('Attendance','status',meeting?['present','absent','excused']:['present','late','absent','excused'])+`<details><summary>Recorded attendance</summary>${(cache[meeting?'space_meeting_attendance':'space_class_attendance']||[]).filter(a=>(meeting?a.meeting_id:a.session_id)===id).map(a=>`<p>${esc(memberName(a.user_id||a.learner_id))} · ${esc(a.status)}</p>`).join('')||'<p>Not yet recorded.</p>'}</details>`);}
const dmFileTypes={pdf:'application/pdf',txt:'text/plain',csv:'text/csv',zip:'application/zip',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};
function validateDmFile(file){const ext=String(file?.name||'').split('.').at(-1).toLowerCase(),mime=dmFileTypes[ext];if(!file||!mime||file.size<1||file.size>10485760||file.name.length>160)throw Error('Choose PDF, TXT, CSV, ZIP, DOCX, XLSX or PPTX up to 10 MB.');return {ext,mime};}
async function loadAdvancedDmAssets(renderAfter=false){if(!advancedReady||!activePeerId||!clubAccess())return;const owner=session.user.id,peer=activePeerId,generation=authGeneration,p=dmAssetsPage;try{const {data,error}=await requestWithDeadline(()=>db.rpc('space_conversation_assets',{p_peer:peer,p_offset:p*40,p_limit:40}),8000,'Shared files could not load.');if(error)throw error;if(session?.user.id!==owner||activePeerId!==peer||generation!==authGeneration||p!==dmAssetsPage)return;dmAssets={peer,pins:data?.pins||[],files:data?.files||[],total:Number(data?.total)||0};if(renderAfter&&page==='messages')render();}catch(error){if(session?.user.id===owner&&peer===activePeerId){dmAssets={peer,pins:[],files:[],total:0};show('Shared conversation files could not load. Reopen the conversation to retry.');}}}
function spaceDmTools(peer){return !advancedReady?'':`<button class="text-button" data-action="spaceDmAssets">Files & pins</button>${dmAssets.peer===peer.id&&dmAssets.pins.length?`<span class="tag">${dmAssets.pins.length} pinned</span>`:''}`;}
function spaceDmFileMarkup(message){if(!advancedReady)return '';const f=dmAssets.peer===activePeerId?dmAssets.files.find(f=>f.message_id===message.id):null;return f?`<button class="space-dm-file" data-action="spaceDmDownload" data-id="${esc(f.id)}"><span aria-hidden="true">▤</span><span><strong>${esc(f.file_name)}</strong><small>${fileSize(f.file_size)} · Open file ↗</small></span></button>`:message.has_document?`<button class="space-dm-file" data-action="spaceDmMessageFile" data-id="${esc(message.id)}">▤ Open shared document ↗</button>`:'';}
function spaceDmDocumentPreview(draft){return advancedReady&&draft.document?`<div class="dm-reply-preview"><span><strong>File attachment</strong><small>${esc(draft.document.name)} · ${fileSize(draft.document.size)}</small></span><button type="button" class="text-button" data-action="spaceDmClearFile">Remove</button></div>`:'';}
function spaceDmAssetsModal(){if(!activePeerId||!advancedReady||!clubAccess())return;const state=dmAssets.peer===activePeerId?dmAssets:{files:[],pins:[],total:0};modal(`<span class="eyebrow">PRIVATE CONVERSATION</span><h2>Shared files & pinned messages</h2><p>Visible only to the two conversation participants.</p><h3>Pinned messages</h3>${state.pins.map(m=>`<article class="officer-history"><strong>${esc(memberName(m.sender_id))} · ${dateTime(m.created_at)}</strong><p class="space-preserve">${esc(m.body)}</p>${m.has_document?`<button class="text-button" data-action="spaceDmMessageFile" data-id="${esc(m.id)}">Open pinned file ↗</button>`:''}${m.image_path?`<button class="text-button" data-action="viewImage" data-media-path="${esc(m.image_path)}" data-caption="Pinned private image">View image</button>`:''}<button class="text-button" data-action="spaceDmPin" data-id="${esc(m.id)}" data-pin="false">Unpin</button></article>`).join('')||'<p>No pinned messages. Use Pin on an important message.</p>'}<h3>Files · ${state.total}</h3>${state.files.map(f=>`<div class="space-action-row"><span><strong>${esc(f.file_name)}</strong><small>${dateTime(f.created_at)} · ${fileSize(f.file_size)}</small></span><button class="text-button" data-action="spaceDmDownload" data-id="${esc(f.id)}">Open ↗</button></div>`).join('')||'<p>No documents shared yet. Use the file button beside the message composer.</p>'}${advancedPageButtons('spaceDmAssetPage',dmAssetsPage,state.total,40)}`);}
async function spaceDownloadDmFile(id){if(!clubAccess()||dmAssets.peer!==activePeerId)return;const f=dmAssets.files.find(f=>f.id===id);if(!f)return;const owner=session.user.id;try{const {data,error}=await db.storage.from('club-direct-files').createSignedUrl(f.storage_path,90,{download:f.file_name});if(error)throw error;if(session?.user.id!==owner)return;const a=document.createElement('a');a.href=data.signedUrl;a.rel='noopener noreferrer';a.target='_blank';a.click();}catch(error){fail(error);}}
async function spaceDownloadMessageFile(id){if(!clubAccess()||!advancedReady)return;const owner=session.user.id,generation=authGeneration;try{const {data,error}=await db.rpc('space_message_file',{p_message:id});if(error)throw error;if(!data)throw Error('This message has no available file.');if(session?.user.id!==owner||generation!==authGeneration)return;const result=await db.storage.from('club-direct-files').createSignedUrl(data.storage_path,90,{download:data.file_name});if(result.error)throw result.error;if(session?.user.id!==owner||generation!==authGeneration)return;const a=document.createElement('a');a.href=result.data.signedUrl;a.rel='noopener noreferrer';a.target='_blank';a.click();}catch(error){if(session?.user.id===owner)fail(error);}}
function spaceDraftKey(form){if(!session||!form?.dataset?.kind?.startsWith('space'))return '';const values=[...new FormData(form)].filter(([key])=>['id','course','project','meeting','submission','review','event'].includes(key)).map(([k,v])=>k+'='+v).join('&');return 'space.draft.'+session.user.id+'.'+form.dataset.kind+'.'+values;}
function spaceSaveFormDraft(form){const key=spaceDraftKey(form);if(!key)return;const values=[...new FormData(form)].filter(([,value])=>typeof value==='string');authTabStorage.setItem(key,JSON.stringify({at:Date.now(),values}));}
function spaceRestoreFormDraft(){const form=$('#editor'),key=spaceDraftKey(form);if(!key)return;try{const saved=JSON.parse(authTabStorage.getItem(key)||'null');if(!saved||Date.now()-saved.at>DRAFT_MAX_AGE_MS)return;for(const [name,value]of saved.values){const input=form.elements.namedItem?.(name)||form.elements[name];if(input&&input.type!=='hidden'&&input.type!=='file'&&input.type!=='checkbox'&&input.type!=='radio')input.value=value;}const hint=document.createElement('p');hint.className='hint';hint.textContent='Draft restored from this signed-in tab.';form.prepend(hint);}catch{}}
function spaceSaveDmDraft(peer,draft){if(!session)return;const key='space.draft.'+session.user.id+'.dm.'+peer;if(!draft.text&&!draft.reply){authTabStorage.removeItem(key);return;}authTabStorage.setItem(key,JSON.stringify({at:Date.now(),text:draft.text,reply:draft.reply?{id:draft.reply.id,body:String(draft.reply.body||'').slice(0,3000),sender_id:draft.reply.sender_id,recipient_id:draft.reply.recipient_id}:null,token:draft.token||null}));}
function spaceReadDmDraft(peer){if(!session)return {};try{const data=JSON.parse(authTabStorage.getItem('space.draft.'+session.user.id+'.dm.'+peer)||'null');return data&&Date.now()-data.at<DRAFT_MAX_AGE_MS?{text:String(data.text||'').slice(0,3000),reply:data.reply||null,token:data.token||null}:{};}catch{return {};}}
function spaceClearDrafts(owner){if(owner)clearTabEntries('space.draft.'+owner+'.');}
async function sendAdvancedDm(form){
 const peer=form.dataset.peer,input=form.elements.body,draft=dmDraftFor(peer),owner=session?.user.id,body=input.value.trim(),send=form.querySelector('[type=submit]');
 if(!clubAccess()||!dmReady||peer!==activePeerId||dmSendingPeers.has(peer)||!body&&!draft.file&&!draft.document)return;
 const image=draft.file,documentFile=draft.document,reply=draft.reply,sentText=input.value;draft.text=sentText;draft.token||=crypto.randomUUID();const token=draft.token;
 let imagePath=draft.imagePath||null,documentPath=draft.documentPath||null,documentMime=null,data,sent=false;spaceSaveDmDraft(peer,draft);dmSendingPeers.add(peer);send.disabled=true;
 try{
  if(documentFile){const {ext,mime}=validateDmFile(documentFile);documentMime=mime;if(!documentPath){documentPath=owner+'/'+peer+'/'+crypto.randomUUID()+'.'+ext;const result=await monitoredUpload('club-direct-files',documentPath,documentFile,{upsert:false,contentType:mime});if(result.error)throw result.error;if(draft.document===documentFile){draft.documentPath=documentPath;draft.documentMime=mime;}}}
  if(image&&!imagePath){imagePath=await uploadClubImage(image);if(draft.file===image)draft.imagePath=imagePath;}
  if(session?.user.id!==owner)return;
  const result=await db.rpc('space_send_dm',{p_peer:peer,p_body:body||(documentFile?'Shared a file: '+documentFile.name:'Shared an image'),p_reply:reply?.id||null,p_image:imagePath,p_token:token,p_path:documentPath,p_name:documentFile?.name||null,p_size:documentFile?.size||null,p_mime:documentMime});if(result.error)throw result.error;
  data=Array.isArray(result.data)?result.data[0]:result.data;sent=true;if(session?.user.id!==owner)return;
  if(draft.file===image){clearDmDraftFile(draft);draft.imagePath=null;}
  if(draft.document===documentFile){draft.document=null;draft.documentPath=null;draft.documentMime=null;}
  if(draft.text===sentText)draft.text='';if(draft.reply===reply)draft.reply=null;if(draft.token===token)draft.token=null;spaceSaveDmDraft(peer,draft);
  dmLatestMessages.set(peer,data);cache.direct_messages=[data,...(cache.direct_messages||[]).filter(m=>m.id!==data.id)].slice(0,120);
  if(activePeerId===peer&&page==='messages'){if(input.value===sentText)input.value='';dmEmojiOpen=false;await Promise.all([loadDmThread(false),loadAdvancedDmAssets(false)]);if(session?.user.id!==owner||activePeerId!==peer)return;render();$('#dmBody')?.focus({preventScroll:true});dmShowThreadUpdate(true);}
 }catch(error){if(session?.user.id===owner)show(sent?'Message sent. Reopen the conversation to refresh it.':'Message not confirmed. Your draft is saved; retrying this unchanged message will not duplicate it. '+String(error.message||''));}
 finally{dmSendingPeers.delete(peer);if(send.isConnected){send.disabled=false;send.innerHTML=dmIcon('send');}if(session?.user.id===owner&&activePeerId===peer){const current=$('#dmComposer [type=submit]');if(current)current.disabled=false;}}
}
async function advancedMutation(name,args,after=null){if(!clubAccess()||!advancedReady)return;const owner=session.user.id,generation=authGeneration;try{const result=await db.rpc(name,args);if(result.error)throw result.error;if(owner!==session?.user.id||generation!==authGeneration)return;await refresh();if(after)after(result.data);else render();}catch(error){if(owner===session?.user.id)fail(error);}}
async function advancedSubmit(e){const f=e.target;if(f.id==='dmComposer'&&advancedReady&&dmReady){e.preventDefault();await sendAdvancedDm(f);return true;}if(!clubAccess())return false;
 const simple=['spaceCoursePicker','spaceProjectPicker','spaceLibrarySearch','spaceNotificationPreferences','spaceEventSearch'];if(simple.includes(f.id)){e.preventDefault();const data=[...new FormData(f)],v=Object.fromEntries(data);if(f.id==='spaceCoursePicker'){navigateClassroom(v.course,'overview');}if(f.id==='spaceProjectPicker'){activeProject=v.project;advancedProjectPage=0;location.hash='#project-board/'+v.project;render();}if(f.id==='spaceLibrarySearch'){advancedFileSearch=String(v.search||'').slice(0,120).trim();advancedFileType=v.type||'all';advancedFilePage=0;render();}if(f.id==='spaceEventSearch'){spaceEventRosterSearch=String(v.search||'').slice(0,120).trim();spaceEventRosterPage=0;spaceOpenEventDesk(v.event);}if(f.id==='spaceNotificationPreferences'){const selected=data.filter(([key])=>key==='category').map(([,value])=>value);await advancedMutation('space_save_notification_preferences',{p_muted:['messages','learning','projects','events','office','club'].filter(c=>!selected.includes(c)),p_popups:!!v.popups,p_sound:!!v.sound,p_push:!!v.push},()=>show('Notification preferences saved.'));}return true;}
 const kind=f.dataset.kind;if(f.id!=='editor'||!kind?.startsWith('space'))return false;e.preventDefault();if(!advancedReady)return true;const v=Object.fromEntries(new FormData(f)),send=f.querySelector('[type=submit]'),draftKey=spaceDraftKey(f);if(send.disabled)return true;send.disabled=true;
 try{let name,args;const dateTimeValue=value=>{const d=new Date(value);if(!value||!Number.isFinite(d.getTime()))throw Error('Choose a valid date and time.');return d.toISOString();};
  if(kind==='spaceLesson'){name='space_save_lesson';args={p_id:v.id||null,p_course:v.course,p_title:v.title,p_position:Number(v.position),p_outcome:v.outcome,p_instructions:v.instructions,p_url:v.url||null};}
  if(kind==='spaceSession'){name='space_save_class_session';args={p_course:v.course,p_title:v.title,p_start:dateTimeValue(v.start),p_end:dateTimeValue(v.end),p_url:v.url||null};}
  if(kind==='spaceGrade'){if(['demonstration','testing','explanation'].some(k=>v[k]===''||!Number.isInteger(Number(v[k]))||Number(v[k])<0||Number(v[k])>100))throw Error('Enter a whole-number score from 0 to 100 for each criterion.');name='space_grade_practical';args={p_submission:v.submission,p_demo:Number(v.demonstration),p_testing:Number(v.testing),p_explanation:Number(v.explanation),p_feedback:v.feedback};}
  if(kind==='spaceCertificate'){name='space_issue_certificate';args={p_course:v.course,p_public:!!v.public};}
  if(kind==='spaceCertificateRevoke'){name='space_revoke_certificate';args={p_certificate:v.id,p_reason:v.reason};}
  if(kind==='spaceMeeting'){name='space_save_meeting';args={p_id:v.id||null,p_title:v.title,p_start:dateTimeValue(v.start),p_agenda:v.agenda,p_minutes:v.minutes||'',p_status:v.status,p_url:v.url||null};}
  if(kind==='spaceMeetingAction'){name='space_save_meeting_action';args={p_id:v.id||null,p_meeting:v.meeting,p_assignee:v.assignee,p_title:v.title,p_due:v.due||null,p_status:v.status};}
  if(kind==='spaceAttendance'){name=v.meeting==='yes'?'space_record_meeting_attendance':'space_record_class_attendance';args=v.meeting==='yes'?{p_meeting:v.id,p_user:v.user,p_status:v.status}:{p_session:v.id,p_learner:v.user,p_status:v.status};}
  if(kind==='spaceProjectUpdate'){name='space_post_project_update';args={p_project:v.project,p_body:v.body,p_url:v.url||null,p_document:v.document||null};}
  if(kind==='spaceEvent'){name='space_save_event_program';args={p_event:v.id||null,p_title:v.title,p_description:v.description,p_start:dateTimeValue(v.start),p_end:dateTimeValue(v.end),p_location:v.location,p_url:v.url||null,p_capacity:v.capacity?Number(v.capacity):null,p_resources:v.resources||''};}
  if(kind==='spaceEventFeedback'){name='space_review_event';args={p_event:v.event,p_rating:Number(v.rating),p_comment:v.comment||''};}
  if(kind==='spaceFinanceFollowup'){name='space_finance_followup';args={p_review:v.review,p_status:v.status,p_note:v.note};}
  if(!name)throw Error('This form is unavailable. Reopen the workspace.');const owner=session.user.id,generation=authGeneration,result=await db.rpc(name,args);if(result.error)throw result.error;if(owner!==session?.user.id||generation!==authGeneration)return true;authTabStorage.removeItem(draftKey);close();await refresh();if(kind==='spaceCertificate'&&result.data)spaceCertificateView(result.data);else if(kind==='spaceMeeting'&&result.data){activeMeetingId=result.data;render();}show('Saved successfully.');
 }catch(error){spaceSaveFormDraft(f);fail(error);}finally{if(send.isConnected)send.disabled=false;}return true;
}
function advancedActions(action,id,el){if(!action.startsWith('space'))return false;if(action==='spaceReload'&&clubAccess()){advancedPreferenceTask=null;void refreshVisiblePage({force:true}).then(render);return true;}if(!clubAccess()||!advancedReady)return true;
 if(action.endsWith('Form')){spaceFormAction(action,id,el);spaceRestoreFormDraft();return true;}
 const pages={spaceClassPage:'advancedClassPage',spaceMeetingPage:'advancedMeetingPage',spaceNotificationPage:'advancedNotificationPage',spaceFilePage:'advancedFilePage',spaceProjectPage:'advancedProjectPage'};
 if(Object.hasOwn(pages,action)){const p=Math.max(0,Number(el.dataset.page)||0);if(action==='spaceClassPage')advancedClassPage=p;if(action==='spaceMeetingPage')advancedMeetingPage=p;if(action==='spaceNotificationPage')advancedNotificationPage=p;if(action==='spaceFilePage')advancedFilePage=p;if(action==='spaceProjectPage')advancedProjectPage=p;render();return true;}
 if(action==='spaceSessionPage'){advancedSessionPage=Math.max(0,Number(el.dataset.page)||0);render();}
 if(action==='spaceClassTab'){if(['lessons','sessions','grades','certificates'].includes(el.dataset.tab)){advancedTab=el.dataset.tab;advancedClassPage=0;navigateClassroom(activeCourseId,classroomTabAliases[el.dataset.tab]||el.dataset.tab);}}
 if(action==='spaceOpenMeeting'){activeMeetingId=id;location.hash='#meeting-room/'+id;render();}
 if(action==='spaceOpenClassroom'){navigateClassroom(id,'overview');}
 if(action==='spaceOpenProject'){advancedBoardPages={};activeProject=id;location.hash='#project-board/'+id;close();}
 if(action==='spaceLessonCheck')void advancedMutation('space_check_lesson',{p_lesson:id,p_done:el.dataset.done==='true'});
 if(action==='spaceAttendance'){spaceAttendanceForm(id);spaceRestoreFormDraft();}
 if(action==='spaceMeetingAttendance'){spaceAttendanceForm(id,true);spaceRestoreFormDraft();}
 if(action==='spaceGradeHistory'){const g=(cache.space_practical_grades||[]).find(g=>g.id===id);if(g)modal(`<span class="eyebrow">ASSESSMENT HISTORY</span><h2>Practical feedback</h2>${(cache.space_grade_history||[]).filter(h=>h.grade_id===id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).map(h=>`<article class="officer-history"><strong>${dateTime(h.created_at)} · ${Math.round(h.snapshot.demonstration*.4+h.snapshot.testing*.4+h.snapshot.explanation*.2)} / 100</strong><p>${esc(h.snapshot.feedback)}</p></article>`).join('')}`);}
 if(action==='spaceCertificateView')spaceCertificateView(id);
 if(action==='spacePrintMeeting')spaceMeetingPrint(id);
 if(action==='spacePrintFinanceMonth')spaceMonthlyPrint();
 if(action==='spacePrintDocument'){document.body.classList.add('space-document-printing');window.print();document.body.classList.remove('space-document-printing');}
 if(action==='spaceNotificationFilter'){if(['all','unread','messages','learning','projects','events','office','club'].includes(el.dataset.filter)){advancedNotificationFilter=el.dataset.filter;advancedNotificationPage=0;render();}}
 if(action==='spaceEventPage'){spaceEventPage=Math.max(0,Number(el.dataset.page)||0);void loadAdvancedPage('events').then(render);}
 if(action==='spaceEventDesk'){spaceEventRosterPage=0;spaceEventRosterSearch='';spaceOpenEventDesk(id);}
 if(action==='spaceEventRosterPage'){spaceEventRosterPage=Math.max(0,Number(el.dataset.page)||0);spaceOpenEventDesk(id);}
 if(action==='spaceRegisterEvent'){el.disabled=true;void advancedMutation('space_register_event',{p_event:id,p_cancel:el.dataset.cancel==='true'},data=>{if(page==='calendar'&&$('#modal').open)calendarItem('event',id);show(data==='waitlisted'?'You are on the waiting list. We’ll notify you when a place opens.':data==='confirmed'?'Your place is confirmed.':'Your registration was cancelled.');}).finally(()=>{if(el.isConnected)el.disabled=false;});}
 if(action==='spaceEventCheckin'&&advancedStaff())void advancedMutation('space_checkin_event',{p_event:id,p_user:el.dataset.user,p_present:el.dataset.present==='true'},()=>spaceOpenEventDesk(id));
 if(action==='spaceEventCsv'&&advancedStaff()){const owner=session.user.id;el.disabled=true;void(async()=>{try{const records=await readAdvancedRows('space_event_registrations',{eq:{event_id:id},order:'id'});if(session?.user.id!==owner||!advancedStaff())return;const rows=records.map(r=>({name:memberName(r.user_id),status:r.status,checked_in:r.checked_in,checked_in_at:r.checked_in_at,registered_at:r.created_at}));spaceCsv('space-event-attendance',['name','status','checked_in','checked_in_at','registered_at'],rows);}catch(error){fail(error);}finally{if(el.isConnected)el.disabled=false;}})();}
 if(action==='spaceDmAssets')spaceDmAssetsModal();
 if(action==='spaceDmAssetPage'){dmAssetsPage=Math.max(0,Number(el.dataset.page)||0);void loadAdvancedDmAssets().then(spaceDmAssetsModal);}
 if(action==='spaceDmDownload')void spaceDownloadDmFile(id);
 if(action==='spaceDmMessageFile')void spaceDownloadMessageFile(id);
 if(action==='spaceDmClearFile'&&activePeerId){const d=dmDraftFor(activePeerId);d.document=null;d.documentPath=null;d.documentMime=null;d.token=null;render();}
 if(action==='spaceDmPin'){void advancedMutation('space_pin_dm',{p_message:id,p_pin:el.dataset.pin!=='false'},()=>{if($('#modal').open)spaceDmAssetsModal();});}
 return true;
}
function advancedChange(e){if(e.target.dataset.spaceTask){const select=e.target;select.disabled=true;void advancedMutation('space_move_project_task',{p_task:select.dataset.spaceTask,p_status:select.value}).finally(()=>{if(select.isConnected)select.disabled=false;});return true;}
 if(e.target.name==='dm_document'&&advancedReady&&activePeerId&&e.target.form?.dataset.peer===activePeerId){const file=e.target.files?.[0];if(!file)return true;try{validateDmFile(file);const d=dmDraftFor(activePeerId);clearDmDraftFile(d);d.document=file;d.documentPath=null;d.imagePath=null;d.token=null;render();}catch(error){e.target.value='';fail(error);}return true;}return false;}
function advancedInput(e){if(e.target.form?.dataset.kind?.startsWith('space'))spaceSaveFormDraft(e.target.form);if(e.target.id==='dmBody'&&activePeerId){const d=dmDraftFor(activePeerId);d.text=e.target.value;d.token=null;spaceSaveDmDraft(activePeerId,d);}}
async function spacePlayNotificationSound(){if(!advancedReady||!advancedPreferences.sound||document.hidden)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ctx=new C(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);gain.gain.setValueAtTime(.035,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.12);osc.frequency.value=660;osc.start();osc.stop(ctx.currentTime+.12);osc.onended=()=>void ctx.close();}catch{}}

async function refreshCurrentAccess(){
  const currentSession=session;if(!currentSession)return;
  await signedIn(currentSession);
  if(session?.user.id!==currentSession.user.id)return;
  await loadOwnOfficerAccess(authGeneration);updateWorkspaceNavigation();render();
}
function memberIdState(){
 const teaches=me?.role==='teacher'||me?.role==='founder'&&teacher();
 return {id:session?.user.id||'',generation:authGeneration,page,approved:!!session&&!sessionEnding&&approved(),teacher:teaches,tracks:teaches?allowedTeachingTracks():ownLearningTracks,profile:me?{id:me.id,full_name:me.full_name,role:me.role,handle:me.handle,created_at:me.created_at}:null};
}
adminSecurity=createAdminSecurity({db,current:()=>({id:session?.user.id||''}),changed:()=>{if(adminSecurity?.blocked)render();},verified:async owner=>{const {data,error}=await db.auth.getSession();if(error)throw error;if(session?.user.id===owner&&data.session?.user.id===owner)await signedIn(data.session);},signOut});
adminSecurity.bind();
dataCenter=createDataCenter({
  rpc:(name,args)=>requestWithDeadline(()=>db.rpc(name,args),15000,'The Data Center request timed out. Try a shorter date range.'),
  current:()=>({id:session?.user.id||'',generation:authGeneration,page,admin:!!db&&!sessionEnding&&admin()}),
  redraw:render,authFailure:fail
});
dataCenter.bind(document);
chapters=createChapterWorkspace({db,esc,head,render,modal,close,show,fail,deadline:requestWithDeadline,missing:schemaUnavailable,
 get:()=>{const slug=location.hash.slice(1).split('/')[1]||'';return {page,id:session?.user.id,generation:authGeneration,admin:admin(),allowed:!sessionEnding&&!workspaceHydrating&&!workspaceLoading&&!workspaceLoadError&&clubAccess(),slug:/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&slug.length<=48?slug:''};}
});
orgChart=createSpaceOrgChart({
  get:()=>({id:session?.user.id,generation:authGeneration,allowed:page==='org-chart'&&clubAccess()&&!adminSecurity?.blocked,admin:admin(),dm:dmReady}),
  call:async(name,args)=>{const {data,error}=await requestWithDeadline(()=>db.rpc(name,args),10000,'Org chart request timed out. Try again.');if(error)throw error;return data;},
  esc,photo:mediaUrl,hydrate:hydrateMedia,missing:schemaUnavailable,reauth:()=>{void adminSecurity?.check(me,{force:true});}
});
chapterOps=createChapterOperations({db,esc,head,render,modal,close,show,fail,deadline:requestWithDeadline,missing:schemaUnavailable,
 get:()=>{const target=location.hash.slice(1).split('/')[1]||'';return {page,id:session?.user.id,generation:authGeneration,admin:admin(),allowed:!sessionEnding&&!workspaceHydrating&&!workspaceLoading&&!workspaceLoadError&&clubAccess(),chapter:memberProfileId(target)?target:''};}
});
analytics=window.SpaceAnalytics?.create({db,get:()=>({id:session?.user.id||'',generation:authGeneration,page,admin:admin(),allowed:!!session&&!sessionEnding&&clubAccess()})})||null;
metrics=window.SpaceMetrics?.create({db,get:()=>({id:session?.user.id||'',generation:authGeneration,page,peer:activePeerId||'',channel:activeChannelId||'',course:activeCourseId||'',admin:admin(),teacher:teacher(),reportAllowed:financeReportAccess(),financeReport,financeMonth,financeReportError,managesCourse:!!activeCourseId&&courseManager((cache.courses||[]).find(c=>c.id===activeCourseId)),allowed:!!session&&!sessionEnding&&clubAccess()})})||null;
avatarStudio=window.SpaceAvatars?.create({db,get:()=>({id:session?.user.id||'',generation:authGeneration,page,allowed:!!session&&!sessionEnding&&clubAccess()}),fallback:(id,large)=>{const p=(cache.profiles||[]).find(x=>x.id===id);return avatar(p?.full_name||'Member',large,p?.avatar_path);}})||null;
spaceMap=window.SpaceMap?.create({db,tiles:cfg.mapTiles,get:()=>({id:session?.user.id||'',generation:authGeneration,page,admin:admin(),allowed:!!session&&!sessionEnding&&clubAccess()}),message:id=>{location.hash='#messages/'+id;},profile:id=>{location.hash='#members/'+id;}})||null;
sharedGlow=window.SpaceSharedGlow?.create({db,get:()=>({id:session?.user.id||'',generation:authGeneration,page,peer:activePeerId||'',allowed:!!session&&!sessionEnding&&clubAccess()})})||null;
memberId=window.SpaceMemberID?.create({modal,close,get:memberIdState,photo:async()=>{
 const owner=session?.user.id,generation=authGeneration,path=me?.avatar_path;if(!owner||!approved())return '';
 const illustrated=await avatarStudio?.idImage();if(session?.user.id!==owner||authGeneration!==generation||!approved())return '';if(illustrated)return illustrated;if(!mediaReady||!path)return '';
 const saved=mediaUrls.get(path);if(saved&&saved.expires>Date.now()+60000)return saved.url;
 const {data,error}=await db.storage.from('club-media').createSignedUrl(path,900);
 if(error||session?.user.id!==owner||authGeneration!==generation||!approved())return '';return data?.signedUrl||'';
}})||null;
cardSwap=window.SpaceCardSwap?.create({get:()=>({id:session?.user.id||'guest',generation:authGeneration,page})})||null;
bento=window.SpaceBento?.create({get:()=>({id:session?.user.id||'guest',generation:authGeneration,page})})||null;
memberWall=window.SpaceMemberWall?.create({esc,get:()=>({id:session?.user.id||'',generation:authGeneration,allowed:clubAccess(),page}),photo:id=>{const p=directoryResults().find(p=>p.id===id);return p?mediaUrl(p.avatar_path):'';}})||null;
guidance=window.SpaceGuidance?.create({db,esc,deadline:requestWithDeadline,render,show,get:guidanceState,dashboard:configured?'https://supabase.com/dashboard/project/'+new URL(cfg.supabaseUrl).hostname.split('.')[0]:'https://supabase.com/dashboard',runbook:'https://github.com/Turkson225/Turk-Innovation-CLUB/blob/main/docs/system_health.md'})||null;
certification=window.SpaceCertificates?.create({db,esc,modal,close,show,refresh,memberName,report:(category,error,owner)=>guidance?.report(category,error,owner),
 get:()=>({session,me,generation:authGeneration,club:clubAccess(),teacher:teacher(),admin:admin(),cache})
})||null;
commerce=window.SpaceClubShop?.create({db,esc,report:(category,error,owner)=>guidance?.report(category,error,owner),deadline:requestWithDeadline,modal,close,show,fail,render,
 get:()=>({session,me,page,admin:admin(),approved:approved(),club:clubAccess(),offices:ownOfficerRoles}),
 viewPrintPhoto:(path,title,trigger)=>openImageViewer(path,title,trigger,'club-print-gallery'),
 openOrderId:()=>$('#modal').open?$('#modalContent .shop-order-detail[data-shop-order-id]')?.dataset.shopOrderId:'',
 go:target=>{setSidebarOpen(false);location.hash='#'+target;route();},refreshAccess:refreshCurrentAccess
})||null;
init();

