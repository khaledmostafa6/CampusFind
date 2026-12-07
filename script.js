// CampusFind standalone browser edition. Open index.html to start.

(async () => {

const config={mode:'demo',emailDomain:'horus.example'};

// Domain rules and matching

const categories = {electronics:'Electronics', accessories:'Accessories', stationery:'Stationery', identification:'Identification', bags:'Bags'};
const locations = ['Central Library','Engineering Building','Student Center','Main Entrance','Cafeteria','AI Lab'];
const stamp=()=>new Date().toISOString();
const today=()=>stamp().slice(0,10);
const uid=()=>crypto.randomUUID();
const tokens=s=>new Set((s||'').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]);
function similarity(a,b){
  const x=tokens(a),y=tokens(b), n=new Set([...x,...y]).size;
  return n?[...x].filter(k=>y.has(k)).length/n:0;
}
function score(a,b){
  if(a.reportType===b.reportType||a.status==='Resolved'||b.status==='Resolved') return {score:0,reasons:[]};
  const lost=a.reportType==='Lost'?a:b, found=lost===a?b:a;
  const days=(Date.parse(found.itemDate)-Date.parse(lost.itemDate))/86400000;
  const parts=[[35*similarity(a.title,b.title),'Similar names'],[a.categoryId===b.categoryId?25:0,'Same category'],[15*similarity(a.description,b.description),'Similar descriptions'],[15*similarity(a.location,b.location),'Shared location terms'],[days>=0&&days<=21?10*(1-days/22):0,'Compatible dates']];
  return {score:Math.round(parts.reduce((sum,[weight])=>sum+weight,0)),reasons:parts.filter(([weight])=>weight>=3).map(([,reason])=>reason)};
}
const matches=(item,reports)=>reports.filter(x=>x.id!==item.id).map(x=>({...score(item,x),item:x})).filter(x=>x.score>=45).sort((a,b)=>b.score-a.score).slice(0,5);
function reportsFor(reports, filters={}){
  const {q='',category='',location='',type='',status='',sort='new'}=filters;
  const words=[...tokens(q)];
  return reports.filter(r=>(!category||r.categoryId===category)&&(!location||r.location===location)&&(!type||r.reportType===type)&&(!status||r.status===status)&&words.every(w=>[r.title,r.location,r.description].join(' ').toLowerCase().includes(w))).sort((a,b)=>(sort==='old'?1:-1)*(a.itemDate.localeCompare(b.itemDate)||a.id.localeCompare(b.id)));
}
function reportData(data){
  const r=Object.fromEntries(['title','description','categoryId','reportType','location','itemDate','contactPreference'].map(k=>[k,String(data[k]||'').trim()]));
  if(r.title.length<3||r.title.length>80||r.description.length<10||r.description.length>1000||!r.categoryId||!locations.includes(r.location)||!['Lost','Found'].includes(r.reportType)||!['Messages','Claims only'].includes(r.contactPreference)||!/^\d{4}-\d\d-\d\d$/.test(r.itemDate)||!Number.isFinite(Date.parse(r.itemDate))||new Date(r.itemDate).toISOString().slice(0,10)!==r.itemDate||r.itemDate>today()) throw Error('Please check the report fields.');
  return r;
}
async function checkImage(file){
  if(!file?.size)return false;
  if(file.size>1500000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP image up to 1.5 MB.');
  const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const sig=file.type==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:file.type==='image/png'?[137,80,78,71,13,10,26,10].every((v,i)=>v===b[i]):String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';
  if(!sig)throw Error('The selected file does not have a valid image signature.');
  return true;
}
const emailAllowed=(email,domain)=>email.trim().toLowerCase().split('@').length===2&&email.trim().toLowerCase().endsWith('@'+domain.toLowerCase());
const escapeHtml=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const e=escapeHtml;

// Fictional fixtures and browser persistence

const types=['Lost','Found'];
const items=[
 ['Midnight wireless headphones','electronics','Central Library','Black over-ear headphones with a soft carrying case.','headphones'],
 ['Brown leather wallet','accessories','Student Center','Brown bifold wallet found near the seating area.','wallet'],
 ['Scientific calculator','stationery','Engineering Building','Graphing calculator with dark slide cover.','calculator'],
 ['Blue campus ID holder','identification','Main Entrance','Blue plastic holder with a retractable clip.','id'],
 ['Silver laptop','electronics','AI Lab','Silver laptop in a grey padded sleeve.','laptop'],
 ['Keys with orange tag','accessories','Cafeteria','Three brass keys with a small orange tag.','keys'],
 ['Navy backpack','bags','Central Library','Navy backpack with two front pockets.','bag'],
 ['Intro to algorithms book','stationery','AI Lab','Blue hardback textbook with a bookmark.','book'],
 ['Black smartphone','electronics','Student Center','Black smartphone with a clear case.','phone'],
 ['White USB-C charger','electronics','Engineering Building','White charger and braided USB-C cable.','charger'],
 ['Black wireless headphones','electronics','Central Library','Black over-ear headphones in a carrying case.','headphones'],
 ['Pencil case','stationery','Cafeteria','Olive fabric case containing stationery.','book']
];
const date=i=>new Date(Date.now()-86400000*(i+1)).toISOString().slice(0,10);
const makeUser=(id,fullName,role='student')=>({id,userId:id,fullName,role,email:id+'@horus.example',studentId:'DEMO-'+id,faculty:'Artificial Intelligence',profileImage:'',accountStatus:'active',createdAt:date(20),notify:true});
function seed(){
  const reports=items.map(([title,categoryId,location,description,art],i)=>{const id='demo-'+i;return {id,reportId:id,userId:i%3===0?'mariam':'youssef',title,categoryId,location,description,art,itemDate:date(i===0?2:i===10?0:i),reportType:i===10?'Found':types[i%2],contactPreference:'Messages',status:i===8?'Resolved':'Open',createdAt:date(i),updatedAt:date(i),imageUrl:''};});
  return {reports,categories:Object.entries(categories).map(([id,name])=>({id,name,active:true})),users:[makeUser('mariam','Mariam Fawzy'),makeUser('youssef','Youssef Adel'),makeUser('admin-demo','Campus Moderator','admin')],claims:[],conversations:[],messages:[],notifications:[],auditLogs:[],flags:[]};
}

const key='campusfind-demo-v1', session='campusfind-session-v1';
const digest=async (s,salt)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+s))),x=>x.toString(16).padStart(2,'0')).join('');
function demoStore(storage,sessionStorage){
  let state=JSON.parse(storage.getItem(key)||'null')||seed();
  const read=()=>{state=JSON.parse(storage.getItem(key)||'null')||state;return state;};
  const save=()=>storage.setItem(key,JSON.stringify(state));
  const current=()=>read().users.find(x=>x.id===sessionStorage.getItem(session)&&x.accountStatus==='active')||null;
  return {
    demo:true, uploads:true,current:async()=>current(),
    list:async (table,field,value,op='==')=>read()[table].filter(x=>!field||(op==='array-contains'?x[field]?.includes(value):x[field]===value)),
    get:async (table,id)=>read()[table].find(x=>x.id===id),
    commit:async changes=>{read();for(const [table,id,data,remove] of changes){const rows=state[table], index=rows.findIndex(x=>x.id===id);if(remove){if(index>=0)rows.splice(index,1);}else if(index<0){rows.push({...data,id});}else{rows[index]={...rows[index],...data,id};}}save();},
    demoLogin:async id=>sessionStorage.setItem(session,id),
    logout:async()=>sessionStorage.removeItem(session),
    login:async(email,password)=>{
      const u=read().users.find(x=>x.email===email.toLowerCase());
      if(!u?.salt||u.accountStatus!=='active'||u.hash!==await digest(password,u.salt))throw Error('Email or password is incorrect.');
      sessionStorage.setItem(session,u.id);
    },
    register:async (u,password,domain)=>{
      if(!emailAllowed(u.email,domain)||read().users.some(x=>x.email===u.email))throw Error('Use a new university email address.');
      const salt=crypto.randomUUID();
      const hash=await digest(password,salt);
      read().users.push({...u,salt,hash});save();sessionStorage.setItem(session,u.id);
    },
    password:async (old,next)=>{
      const u=current();
      if(!u?.salt||u.hash!==await digest(old,u.salt))throw Error('Current password is incorrect. One-click demo accounts have no password.');
      u.hash=await digest(next,u.salt);save();
    },
    reset:async()=>{throw Error('Email delivery requires Firebase. Demo accounts use this browser only.');},
    upload:async(file)=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);})
  };
}

// Interface components

const ar={
'Home':'الرئيسية','Browse items':'تصفح الأغراض','Dashboard':'لوحة التحكم','My reports':'بلاغاتي','Messages':'الرسائل','Notifications':'الإشعارات','Profile':'الملف الشخصي','Admin':'الإدارة','Log in':'تسجيل الدخول','Log out':'تسجيل الخروج','Report lost item':'أبلغ عن غرض مفقود','Report found item':'أبلغ عن غرض معثور عليه','Find what matters.':'اعثر على ما يهمك.','Campus lost and found':'مفقودات الحرم الجامعي','Report misplaced belongings, search campus listings, and arrange a safe return.':'أبلغ عن المفقودات وابحث في البلاغات ورتّب لاستعادة أغراضك بأمان.','Recent reports':'أحدث البلاغات','All reports':'جميع البلاغات','How it works':'كيف يعمل النظام','Report an item':'أبلغ عن غرض','Search and match':'ابحث وطابق','Arrange a return':'رتّب الاستلام','Lost':'مفقود','Found':'معثور عليه','Open':'مفتوح','Claimed':'تم قبول مطالبة','Resolved':'تم الاسترداد','View details':'عرض التفاصيل','Search':'بحث','Category':'الفئة','Location':'الموقع','Type':'النوع','Status':'الحالة','Sort':'ترتيب','Load more':'عرض المزيد','No matching reports.':'لا توجد بلاغات مطابقة.','Newest first':'الأحدث أولاً','Oldest first':'الأقدم أولاً','Email':'البريد الإلكتروني','Password':'كلمة المرور','Register':'إنشاء حساب','Forgot password':'نسيت كلمة المرور','Save':'حفظ','Cancel':'إلغاء','Confirm':'تأكيد','Edit':'تعديل','Delete':'حذف','Mark resolved':'تم الاسترداد','Title':'الاسم','Description':'الوصف','Item date':'تاريخ الواقعة','Image':'الصورة','Contact preference':'وسيلة التواصل','Claims only':'المطالبات فقط','Claim item':'المطالبة بالغرض','Flag content':'إبلاغ الإدارة','Suggested matches':'المطابقات المقترحة','No results yet.':'لا توجد نتائج بعد.','Full name':'الاسم الكامل','Student ID':'الرقم الجامعي','Faculty':'الكلية','Send':'إرسال','Mark read':'تحديد كمقروء','Horus University':'جامعة حورس','Local demo · fictional campus data':'عرض محلي · بيانات تجريبية','Pending':'قيد المراجعة','Accepted':'مقبولة','Rejected':'مرفوضة','Activity':'النشاط','Users':'المستخدمون','Reports':'البلاغات','Categories':'الفئات','Claims':'المطالبات','Flags':'البلاغات الإدارية','Change password':'تغيير كلمة المرور','Language':'اللغة','Theme':'المظهر','Profile image':'الصورة الشخصية','Dark':'داكن','Light':'فاتح','Contact':'التواصل','Skip to content':'تجاوز إلى المحتوى'};
Object.assign(ar,{
  'All':'الكل','Electronics':'إلكترونيات','Accessories':'إكسسوارات','Stationery':'أدوات مكتبية','Identification':'بطاقات الهوية','Bags':'حقائب',
  'Central Library':'المكتبة المركزية','Engineering Building':'مبنى الهندسة','Student Center':'مركز الطلاب','Main Entrance':'المدخل الرئيسي','Cafeteria':'الكافتيريا','AI Lab':'معمل الذكاء الاصطناعي',
  'Report unavailable':'البلاغ غير متاح','Page unavailable':'الصفحة غير متاحة','Unable to load this page':'تعذّر تحميل الصفحة','Try again':'حاول مرة أخرى','Access denied':'الدخول غير مسموح',
  'Edit report':'تعديل البلاغ','Ownership evidence':'دليل الملكية','Submit claim':'إرسال المطالبة','Reason':'السبب','Message':'الرسالة','Conversations':'المحادثات','Select a conversation.':'اختر محادثة.','Other participant':'الطرف الآخر','You':'أنت',
  'Confirm password':'تأكيد كلمة المرور','Current password':'كلمة المرور الحالية','New password':'كلمة المرور الجديدة','Send reset link':'إرسال رابط إعادة التعيين',
  'Report saved.':'تم حفظ البلاغ.','Claim sent.':'تم إرسال المطالبة.','Message sent.':'تم إرسال الرسالة.','Profile saved.':'تم حفظ الملف الشخصي.','Password updated.':'تم تحديث كلمة المرور.',
  'Show matching suggestions':'عرض اقتراحات المطابقة','New private message':'رسالة خاصة جديدة','New claim received':'مطالبة جديدة','Claim accepted':'تم قبول المطالبة','Claim rejected':'تم رفض المطالبة','Report marked resolved':'تم إغلاق البلاغ بعد الاسترداد',
  'Share the item, date and campus location.':'اذكر الغرض والتاريخ والموقع داخل الحرم.','Browse reports and compare suggested matches.':'تصفّح البلاغات وقارن المطابقات المقترحة.','Use private messages or submit a claim.':'تواصل برسالة خاصة أو قدّم مطالبة.',
  'Reports by date':'البلاغات حسب التاريخ','Reports by category':'البلاغات حسب الفئة','Category name':'اسم الفئة','Add category':'إضافة فئة','Mark reviewed':'تحديد كمُراجَع','Reviewed':'تمت المراجعة','Remove':'إزالة','Suspend':'إيقاف','Restore':'إعادة تفعيل','Enable':'تفعيل','Disable':'تعطيل','Accept':'قبول','Reject':'رفض',
  'Delete this report?':'هل تريد حذف هذا البلاغ؟','Mark this report as resolved?':'هل تم استرداد الغرض؟','Accept this claim?':'هل تريد قبول هذه المطالبة؟','Reject this claim?':'هل تريد رفض هذه المطالبة؟',
  'Suggested matches are leads. Verify ownership before arranging a handover.':'المطابقات مؤشرات أولية. تحقّق من الملكية قبل ترتيب التسليم.',
  'Account suspended':'الحساب موقوف','Contact the university for assistance.':'تواصل مع الجامعة للحصول على المساعدة.',
  'Verify your university email':'تحقّق من بريدك الجامعي','Open the verification link, then refresh your verification status.':'افتح رابط التحقق ثم حدّث حالة التحقق.','Check verification':'تحقق من الحالة','Resend verification':'أعد إرسال رابط التحقق',
  'For an item, open its report and use the private message or claim form.':'للاستفسار عن غرض، افتح البلاغ واستخدم الرسائل الخاصة أو نموذج المطالبة.','General university enquiries':'الاستفسارات العامة للجامعة','Official university contact page':'صفحة التواصل الرسمية للجامعة'
});
const t=s=>document.documentElement.lang==='ar'&&Object.hasOwn(ar,s)?ar[s]:s;
const tx=s=>e(t(s));
const link=(hash,label,style='')=>'<a '+(style?'class="btn '+style+'" ':'')+'href="#'+hash+'">'+tx(label)+'</a>';
const button=(action,label,style='',id='')=>'<button type="button" data-action="'+action+'" data-id="'+e(id)+'" class="'+style+'">'+tx(label)+'</button>';
const artIcons={headphones:'🎧',wallet:'👛',calculator:'🧮',id:'🪪',laptop:'💻',keys:'🔑',bag:'🎒',book:'📘',phone:'📱',charger:'🔌'};
function imageUrl(url){
  return /^(data:image\/(png|jpeg|webp);base64,|https:\/\/firebasestorage\.googleapis\.com\/|http:\/\/127\.0\.0\.1:9199\/)/.test(url||'')?e(url):'';
}
function art(r){
  const src=imageUrl(r.imageUrl);
  return '<div class="art '+e(r.art||'')+'">'+(src?'<img alt="'+e(r.title)+'" src="'+src+'">':'<span aria-hidden="true">'+(artIcons[r.art]||'📦')+'</span>')+'</div>';
}
const badge=(label)=>'<span class="tag '+e(label)+'">'+tx(label)+'</span>';
const empty=(label='No results yet.')=>'<div class="panel empty">'+tx(label)+'</div>';
const stats=rows=>'<div class="stats">'+rows.map(([label,value])=>'<div class="stat"><b>'+e(value)+'</b><small>'+tx(label)+'</small></div>').join('')+'</div>';
const cards=(rows,cat)=>rows.length?'<div class="grid">'+rows.map(r=>'<article class="card">'+art(r)+'<div class="card-content">'+badge(r.reportType)+badge(r.status)+'<h3>'+e(r.title)+'</h3><p class="muted">'+tx(cat(r.categoryId))+' · '+tx(r.location)+'<br><time>'+e(r.itemDate)+'</time></p>'+link('item/'+encodeURIComponent(r.id),'View details','secondary')+'</div></article>').join('')+'</div>':empty('No matching reports.');
const field=(name,label,attrs='',value='',type='text')=>'<label>'+tx(label)+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'" '+attrs+'></label>';
const select=(name,label,options,value='',attrs='')=>'<label>'+tx(label)+'<select name="'+name+'" '+attrs+'>'+options.map(x=>{const [id,label]=Array.isArray(x)?x:[x,x];return '<option value="'+e(id)+'" '+(value===id?'selected':'')+'>'+tx(label)+'</option>';}).join('')+'</select></label>';
const area=(name,label,attrs='',value='')=>'<label>'+tx(label)+'<textarea name="'+name+'" '+attrs+'>'+e(value)+'</textarea></label>';
const row=(body,actions='')=>'<div class="row"><div>'+body+'</div>'+(actions?'<div class="actions">'+actions+'</div>':'')+'</div>';
const title=s=>'<h1 class="page-title">'+tx(s)+'</h1>';
const submit=s=>'<button class="primary" type="submit">'+tx(s)+'</button>';
const form=(id,body,action='Save',cls='stack')=>'<form id="'+id+'" class="'+cls+'">'+body+'<div class="actions wide">'+submit(action)+'</div></form>';


// Routes and application actions

const $=s=>document.querySelector(s), main=$('#main'), demo=config.mode==='demo';
const state={user:null,reports:[],categories:[],filters:{},limit:6};
const protectedRoutes=new Set(['dashboard','mine','report','edit','messages','notifications','profile','admin']);
let store, routeVersion=0, toastTimer, nextRoute='';
const defaultPrefs={language:'en',theme:'light'};
const prefs={...defaultPrefs,...JSON.parse(localStorage.getItem('cf-preferences')||'{}')};
function preference(key,value){prefs[key]=value;localStorage.setItem('cf-preferences',JSON.stringify(prefs));applyPrefs();}
function applyPrefs(){document.documentElement.lang=prefs.language;document.documentElement.dir=prefs.language==='ar'?'rtl':'ltr';document.documentElement.dataset.theme=prefs.theme;}
applyPrefs();
const route=()=>location.hash.slice(1).split('/').map(x=>decodeURIComponent(x));
const go=page=>location.hash=page;
const user=()=>state.user;
const my=()=>state.reports.filter(r=>r.userId===user().id);
const cat=id=>state.categories.find(c=>c.id===id)?.name||id;
const eligible=()=>user()?.accountStatus==='active'&&(demo||user()?.verified);
const admin=()=>eligible()&&user()?.role==='admin';
const report=id=>state.reports.find(r=>r.id===id);
const mustOwn=id=>{const r=report(id);if(!r||!eligible()||r.userId!==user().id)throw Error('You do not own this report.');return r;};
const requireSession=()=>{if(!eligible()){nextRoute=location.hash.slice(1);go('login');return false;}return true;};
const wrap=html=>'<div class="shell section">'+html+'</div>';
const panel=html=>'<section class="panel">'+html+'</section>';
const list=html=>html.length?'<div class="list">'+html.join('')+'</div>':empty();
const imgField=(label='Image')=>store.uploads?'<label class="wide">'+tx(label)+'<input name="image" type="file" accept="image/png,image/jpeg,image/webp"><small>JPEG, PNG or WebP · 1.5 MB</small></label><img id="preview" alt="Image preview" hidden>':'';
const count=(rows,type)=>rows.filter(x=>x.reportType===type).length;
function toast(message){$('#toast').textContent=t(message);clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',4300);}
function confirmAction(message){
  const dialog=$('#confirm');$('#confirm-title').textContent=t(message);dialog.querySelector('[value=no]').textContent=t('Cancel');dialog.querySelector('[value=yes]').textContent=t('Confirm');dialog.returnValue='no';
  return new Promise(resolve=>{dialog.addEventListener('close',()=>resolve(dialog.returnValue==='yes'),{once:true});dialog.showModal();});
}
function chrome(){
  $('.skip').textContent=t('Skip to content');
  $('#header').innerHTML='<div class="nav shell"><a class="brand" href="#home"><span class="mark"><span aria-hidden="true">⌕</span></span>CampusFind</a><nav class="actions" aria-label="Main navigation">'+link('home','Home')+link('browse','Browse items')+(eligible()?link('dashboard','Dashboard'):'')+'</nav><div class="actions">'+button('language',prefs.language==='en'?'العربية':'English')+button('theme',prefs.theme==='light'?'◐':'☀')+(eligible()?link('profile','Profile','secondary'):link('login','Log in','primary'))+'</div></div>'+(demo?'<div class="demo">'+tx('Local demo · fictional campus data')+'</div>':'');
  $('#footer').innerHTML='<div class="shell section-head"><div><b>CampusFind</b><br>'+tx('Horus University')+' · '+tx('Campus lost and found')+'</div><div class="actions">'+link('browse','Browse items')+link('contact','Contact')+'<a href="mailto:info@horus.edu.eg">info@horus.edu.eg</a></div></div>';
}
function home(){
  return '<section class="shell hero"><div class="eyebrow">'+tx('Horus University')+' / '+tx('Campus lost and found')+'</div><h1>'+tx('Find what matters.')+'</h1><p>'+tx('Report misplaced belongings, search campus listings, and arrange a safe return.')+'</p><div class="actions">'+link('report/Lost','Report lost item','primary')+link('report/Found','Report found item','secondary')+'</div></section><div class="shell">'+stats([['All reports',state.reports.length],['Lost',count(state.reports,'Lost')],['Found',count(state.reports,'Found')],['Resolved',state.reports.filter(x=>x.status==='Resolved').length]])+'<section class="section"><div class="section-head"><h2>'+tx('Recent reports')+'</h2>'+link('browse','Browse items','secondary')+'</div>'+form('search',field('q','Search','placeholder="Headphones, library, keys…"'),'Search')+cards(reportsFor(state.reports).slice(0,3),cat)+'</section><section class="section"><h2>'+tx('How it works')+'</h2><div class="grid">'+[['Report an item','Share the item, date and campus location.'],['Search and match','Browse reports and compare suggested matches.'],['Arrange a return','Use private messages or submit a claim.']].map(([a,b])=>panel('<h3>'+tx(a)+'</h3><p>'+tx(b)+'</p>')).join('')+'</div></section></div>';
}
function filtered(){
  const rows=reportsFor(state.reports,state.filters);
  $('#results').innerHTML=cards(rows.slice(0,state.limit),cat)+(rows.length>state.limit?'<p class="section">'+button('more','Load more')+'</p>':'');
}
function browse(){
  const f=state.filters, all=[['','All']];
  return wrap(title('Browse items')+'<form id="filters" class="filters">'+field('q','Search','autocomplete="off"',f.q)+select('category','Category',[...all,...state.categories.map(x=>[x.id,x.name])],f.category)+select('location','Location',[...all,...locations],f.location)+select('type','Type',[...all,'Lost','Found'],f.type)+select('status','Status',[...all,'Open','Claimed','Resolved'],f.status)+select('sort','Sort',[['new','Newest first'],['old','Oldest first']],f.sort)+'</form><div id="results"></div>');
}
function authPage(page){
  const email=field('email','Email','required maxlength="254" autocomplete="email" placeholder="name@'+e(config.emailDomain)+'"','','email');
  const password=field('password','Password','required minlength="8" maxlength="128" autocomplete="'+(page==='login'?'current-password':'new-password')+'"','','password');
  const demoButtons=demo?'<p class="muted">Use a fictional demo account</p><div class="actions">'+button('demo','Mariam (student)','','mariam')+button('demo','Youssef (student)','','youssef')+button('demo','Moderator','','admin-demo')+'</div>':'';
  const views={
    login:[title('Log in'),email+password,'Log in','<div class="actions">'+link('register','Register')+link('reset','Forgot password')+'</div>'+demoButtons],
    register:[title('Register'),field('fullName','Full name','required minlength="3" maxlength="80"')+email+field('studentId','Student ID','required maxlength="30"')+field('faculty','Faculty','required maxlength="80"')+password+field('confirm','Confirm password','required minlength="8" maxlength="128" autocomplete="new-password"','','password'),'Register',link('login','Log in')],
    reset:[title('Forgot password'),email,'Send reset link',link('login','Log in')]
  };
  if(page==='login'&&user()?.accountStatus==='suspended')return '<div class="shell auth">'+title('Account suspended')+'<p>'+tx('Contact the university for assistance.')+'</p>'+button('logout','Log out')+'</div>';
  const [heading,body,action,extra]=views[page];return '<div class="shell auth">'+heading+form(page,body,action)+'<hr>'+extra+'</div>';
}
function editor(type,id){
  const r=id?mustOwn(id):{};
  if(id&&r.status!=='Open')return empty('Only open reports can be edited.');
  const kind=r.reportType||(type==='Found'?'Found':'Lost');
  return title(id?'Edit report':kind==='Lost'?'Report lost item':'Report found item')+panel(form('report',field('title','Title','required minlength="3" maxlength="80"',r.title)+select('categoryId','Category',state.categories.filter(x=>x.active!==false||x.id===r.categoryId).map(x=>[x.id,x.name]),r.categoryId,'required')+select('location','Location',locations,r.location,'required')+field('itemDate','Item date','required max="'+today()+'"',r.itemDate||today(),'date')+select('contactPreference','Contact preference',kind==='Lost'?['Messages']:['Messages','Claims only'],r.contactPreference)+imgField()+'<div class="wide">'+area('description','Description','required minlength="10" maxlength="1000"',r.description)+'</div><input type="hidden" name="reportType" value="'+kind+'"><input type="hidden" name="id" value="'+e(id||'')+'">','Save','form-grid'));
}
function details(id){
  const r=report(id);
  if(!r)return wrap(title('Report unavailable')+empty('This report could have been removed.'));
  const owns=user()?.id===r.userId, possible=matches(r,state.reports);
  const approvedClaim=r.acceptedClaim===r.id+'_'+user()?.id;
  const contact=!owns&&r.status!=='Resolved'&&(r.contactPreference!=='Claims only'||approvedClaim)?button('contact','Messages','secondary',r.id):'';
  const claim=!owns&&r.reportType==='Found'&&r.status==='Open'?'<details><summary>'+tx('Claim item')+'</summary>'+form('claim','<input type="hidden" name="id" value="'+e(r.id)+'">'+area('evidence','Ownership evidence','required minlength="12" maxlength="1000"'),'Submit claim')+'</details>':'';
  const flag=!owns?'<details><summary>'+tx('Flag content')+'</summary>'+form('flag','<input type="hidden" name="id" value="'+e(r.id)+'">'+area('reason','Reason','required minlength="8" maxlength="500"'),'Send')+'</details>':'';
  return wrap(link('browse','Browse items')+'<div class="detail section"><div class="large">'+art(r)+'</div>'+panel(badge(r.reportType)+badge(r.status)+title(r.title)+'<p class="muted">'+e(cat(r.categoryId))+' · '+e(r.location)+' · '+e(r.itemDate)+'</p><p class="screening">'+e(r.description)+'</p><div class="stack">'+contact+claim+flag+'</div>')+'</div><h2>'+tx('Suggested matches')+'</h2><p class="muted">Suggested matches are leads. Verify ownership before arranging a handover.</p>'+list(possible.map(x=>row('<b>'+e(x.item.title)+'</b> · '+x.score+'%<p class="muted">'+e(x.reasons.join(' · '))+'</p>',link('item/'+encodeURIComponent(x.item.id),'View details','secondary')))));
}
function workspace(content){
  return wrap('<div class="dashboard"><aside class="sidebar panel" aria-label="Workspace"><details open><summary>'+tx('Dashboard')+'</summary><div class="sidebar">'+['dashboard','mine','messages','notifications','profile',...(admin()?['admin']:[])].map((v,i)=>link(v,['Dashboard','My reports','Messages','Notifications','Profile','Admin'][i])).join('')+'</div></details></aside><div>'+content+'</div></div>');
}
const ownNotifications=()=>store.list('notifications','userId',user().id);
async function dashboard(){
  const rows=my(), view=await ownNotifications();
  return title((prefs.language==='ar'?'مرحباً، ':'Welcome, ')+(user().fullName||user().email))+'<div class="actions">'+link('report/Lost','Report lost item','primary')+link('report/Found','Report found item','secondary')+'</div>'+stats([['My reports',rows.length],['Lost',count(rows,'Lost')],['Found',count(rows,'Found')],['Resolved',rows.filter(x=>x.status==='Resolved').length],['Notifications',view.filter(x=>!x.read).length]])+'<h2>'+tx('Recent reports')+'</h2>'+cards(reportsFor(rows).slice(0,3),cat)+'<div class="section"><h2>'+tx('Activity')+'</h2>'+list(view.slice(-4).reverse().map(n=>row(e(n.text),noticeLink(n))))+'</div>';
}
async function mine(){
  const incoming=await store.list('claims','ownerId',user().id), outgoing=await store.list('claims','claimantId',user().id);
  return title('My reports')+list(my().map(r=>row('<b>'+e(r.title)+'</b> '+badge(r.status),link('item/'+encodeURIComponent(r.id),'View details','secondary')+(r.status==='Open'?link('edit/'+encodeURIComponent(r.id),'Edit','secondary'):'')+(r.status!=='Resolved'?button('resolve','Mark resolved','',r.id):'')+button('delete','Delete','danger',r.id))))+'<div class="section"><h2>'+tx('Claims')+'</h2>'+list([...incoming,...outgoing].map(c=>row('<b>'+e(report(c.reportId)?.title||'Removed report')+'</b> '+badge(c.status)+'<p class="screening">'+e(c.evidenceDescription)+'</p>',c.ownerId===user().id&&c.status==='Pending'&&report(c.reportId)?.status==='Open'?button('accept','Accept','primary',c.id)+button('reject','Reject','danger',c.id):'')))+'</div>';
}
const noticeLink=n=>n.kind==='message'?link('messages/'+encodeURIComponent(n.target),'Messages','secondary'):n.kind==='claim'?link('mine','Claims','secondary'):link('item/'+encodeURIComponent(n.target),'View details','secondary');
async function notifications(){
  const notices=(await ownNotifications()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const suggestions=user().notify===false?[]:my().flatMap(r=>matches(r,state.reports).map(x=>row('<b>'+e(r.title)+'</b><p>'+e(x.item.title)+' · '+x.score+'%</p>',link('item/'+encodeURIComponent(x.item.id),'View details','secondary'))));
  return title('Notifications')+list(notices.map(n=>row('<b>'+e(n.text)+'</b><p class="muted">'+e(n.createdAt.slice(0,10))+'</p>',noticeLink(n)+(!n.read?button('read','Mark read','',n.id):''))))+'<div class="section"><h2>'+tx('Suggested matches')+'</h2>'+list(suggestions)+'</div>';
}
async function messages(id){
  const threads=await store.list('conversations','participants',user().id,'array-contains');
  const selected=threads.find(x=>x.id===id);
  const rows=selected?(await store.list('messages','conversationId',id)).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)):[];
  return title('Messages')+'<div class="detail">'+panel('<h3>'+tx('Conversations')+'</h3>'+list(threads.map(x=>row(e(report(x.reportId)?.title||'Removed report'),link('messages/'+encodeURIComponent(x.id),'Open','secondary')))))+panel(selected?'<h3>'+e(report(selected.reportId)?.title||'Conversation')+'</h3>'+list(rows.map(m=>row('<small>'+tx(m.senderId===user().id?'You':'Other participant')+' · '+e(m.createdAt.slice(0,16).replace('T',' '))+'</small><p class="screening">'+e(m.body)+'</p>')))+form('message','<input type="hidden" name="id" value="'+e(id)+'">'+area('body','Message','required maxlength="1000"'),'Send'):empty('Select a conversation.'))+'</div>';
}
async function profile(){
  const u=user();
  let photo=imageUrl(u.profileImage);
  if(store.profilePhoto&&u.profileImage?.startsWith('profiles/')){
    if(state.photoPath!==u.profileImage){
      if(state.photoUrl)URL.revokeObjectURL(state.photoUrl);
      state.photoPath=u.profileImage;
      state.photoUrl='';
      try{state.photoUrl=await store.profilePhoto(u.profileImage);}catch{/* Profile details can still be edited. */}
    }
    photo=e(state.photoUrl);
  }
  return title('Profile')+panel((photo?'<img class="profile-image" src="'+photo+'" alt="">':'')+form('profile',field('fullName','Full name','required minlength="3" maxlength="80"',u.fullName)+field('studentId','Student ID','required maxlength="30"',u.studentId)+field('faculty','Faculty','required maxlength="80"',u.faculty)+field('email','Email','readonly',u.email,'email')+imgField('Profile image')+select('language','Language',[['en','English'],['ar','العربية']],prefs.language)+select('theme','Theme',[['light','Light'],['dark','Dark']],prefs.theme)+'<label class="check"><input type="checkbox" name="notify" '+(u.notify!==false?'checked':'')+'> '+tx('Show matching suggestions')+'</label>','Save','form-grid'))+'<div class="section">'+panel('<h3>'+tx('Change password')+'</h3>'+form('password',field('old','Current password','required autocomplete="current-password"','','password')+field('next','New password','required minlength="8" maxlength="128" autocomplete="new-password"','','password'),'Change password'))+'</div>'+button('logout','Log out','danger');
}
async function adminPage(){
  if(!admin())return title('Access denied')+empty('An administrator account is required.');
  const [users,claims,flags,logs]=await Promise.all(['users','claims','flags','auditLogs'].map(x=>store.list(x)));
  const rs=state.reports, group=(key)=>Object.entries(rs.reduce((a,r)=>(a[r[key]]=(a[r[key]]||0)+1,a),Object.create(null))).sort();
  state.chart=[group('categoryId').map(([id,n])=>[cat(id),n]),group('itemDate')];
  const bars=rows=>'<div class="bars">'+rows.map(([label,n])=>'<p>'+e(label)+' · '+n+'</p><div style="width:'+((n/Math.max(...rows.map(x=>x[1])))*100)+'%"></div>').join('')+'</div>';
  return title('Admin')+stats([['Users',users.length],['Reports',rs.length],['Lost',count(rs,'Lost')],['Found',count(rs,'Found')],['Resolved',rs.filter(r=>r.status==='Resolved').length],['Pending',claims.filter(c=>c.status==='Pending').length]])+'<div class="detail">'+state.chart.map((x,i)=>panel('<h3>'+tx(i?'Reports by date':'Reports by category')+'</h3><div class="chart" hidden><canvas id="chart-'+i+'" aria-label="Reports chart"></canvas></div><div id="bars-'+i+'">'+bars(x)+'</div>')).join('')+'</div><div class="section stack">'+panel('<h2>'+tx('Users')+'</h2>'+list(users.map(u=>row(e(u.fullName)+' <small>'+e(u.accountStatus)+'</small>',u.id===user().id?'':button('toggleUser',u.accountStatus==='active'?'Suspend':'Restore','',u.id)))))+panel('<h2>'+tx('Reports')+'</h2>'+list(rs.map(r=>row(e(r.title)+' '+badge(r.status),link('item/'+encodeURIComponent(r.id),'View details','secondary')+button('moderate','Remove','danger',r.id)))))+panel('<h2>'+tx('Categories')+'</h2>'+form('category',field('name','Category name','required minlength="2" maxlength="45"'),'Add category')+list(state.categories.map(c=>row(e(c.name),button('toggleCategory',c.active===false?'Enable':'Disable','',c.id)))))+panel('<h2>'+tx('Flags')+'</h2>'+list(flags.map(f=>row(e(report(f.reportId)?.title||'Removed report')+' · '+e(f.reason),f.status==='Open'?button('review','Mark reviewed','',f.id):badge(f.status)))))+panel('<h2>'+tx('Claims')+'</h2>'+list(claims.map(c=>row(e(report(c.reportId)?.title||'Removed report')+' '+badge(c.status)))))+panel('<h2>'+tx('Activity')+'</h2>'+list(logs.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,25).map(l=>row(e(l.action)+' · '+e(l.target)+'<br><small>'+e(l.createdAt)+'</small>'))))+'</div>';
}
async function render(){
  const v=++routeVersion;
  const [page='home',id]=route(), key=page||'home';
  chrome();main.setAttribute('aria-busy','true');
  try {
    let html;
    if(protectedRoutes.has(key)&&!eligible()){nextRoute=key+(id?'/'+encodeURIComponent(id):'');html=authPage('login');}
    else switch(key){
      case 'home':html=home();break;
      case 'browse':html=browse();break;
      case 'item':html=details(id);break;
      case 'contact':html=wrap(title('Contact')+panel('<p>'+tx('For an item, open its report and use the private message or claim form.')+'</p><h2>'+tx('General university enquiries')+'</h2><p><a href="mailto:info@horus.edu.eg">info@horus.edu.eg</a> · <a dir="ltr" href="tel:+201144455582">+20 11 444 555 82</a></p><a href="https://horus.edu.eg/contact-us/">'+tx('Official university contact page')+'</a>'));break;
      case 'login':case 'register':case 'reset':html=authPage(key);break;
      case 'dashboard':html=workspace(await dashboard());break;
      case 'mine':html=workspace(await mine());break;
      case 'report':html=workspace(editor(id));break;
      case 'edit':html=workspace(editor(null,id));break;
      case 'messages':html=workspace(await messages(id));break;
      case 'notifications':html=workspace(await notifications());break;
      case 'profile':html=workspace(await profile());break;
      case 'admin':html=workspace(await adminPage());break;
      default:html=wrap(title('Page unavailable')+link('home','Home','primary'));
    }
    if(v!==routeVersion)return;
    main.innerHTML=html;main.dataset.route=key+(id?'/'+id:'');
    if(key==='browse')filtered();
  }catch(error){if(v===routeVersion){main.dataset.route=key+(id?'/'+id:'');main.innerHTML=wrap(title('Unable to load this page')+empty(error.message)+button('retry','Try again'));}}
  finally{if(v===routeVersion)main.setAttribute('aria-busy','false');}
}
async function reload(){
  [state.user,state.reports,state.categories]=await Promise.all([store.current(),store.list('reports'),store.list('categories')]);
}
async function refresh(){await reload();await render();}
const change=(table,id,data)=>[table,id,data], remove=(table,id)=>[table,id,null,true];
function notice(userId,kind,target,text,source){
  return change('notifications',kind+'_'+source+'_'+user().id,{userId,kind,target,text,source,actorId:user().id,read:false,createdAt:stamp()});
}
function log(action,target){return change('auditLogs',uid(),{actorId:user().id,action,target,createdAt:stamp()});}
async function enter(){
  const next=nextRoute||'dashboard';
  await reload();
  const destination=eligible()?next:'login';
  if(eligible())nextRoute='';
  if(location.hash.slice(1)===destination)await render();
  else go(destination);
}
function getFilters(){state.filters=Object.fromEntries(new FormData($('#filters')));state.limit=6;filtered();}
main.addEventListener('input',ev=>{if(ev.target.closest('#filters'))getFilters();});
main.addEventListener('change',async ev=>{
  if(ev.target.closest('#filters'))getFilters();
  if(ev.target.name==='image'){
    const img=$('#preview');img.hidden=true;
    try{const f=ev.target.files[0];if(await checkImage(f)){if(img.src.startsWith('blob:'))URL.revokeObjectURL(img.src);img.src=URL.createObjectURL(f);img.hidden=false;}}
    catch(error){ev.target.value='';toast(error.message);}
  }
});
main.addEventListener('submit',async ev=>{
  ev.preventDefault();
  const f=ev.target, formId=f.getAttribute('id'), values=Object.fromEntries(new FormData(f)), submitter=ev.submitter;
  if(submitter)submitter.disabled=true;
  try{
    const email=String(values.email||'').trim().toLowerCase();
    switch(formId){
      case 'search':state.filters={q:values.q};state.limit=6;go('browse');return;
      case 'login':await store.login(email,values.password);await enter();return;
      case 'register':{
        if(!emailAllowed(email,config.emailDomain)||values.password!==values.confirm||values.fullName.trim().length<3||!values.studentId.trim()||!values.faculty.trim())throw Error('Enter valid university details and matching passwords.');
        const id=uid();await store.register({id,userId:id,email,fullName:values.fullName.trim(),studentId:values.studentId.trim(),faculty:values.faculty.trim(),profileImage:'',role:'student',accountStatus:'active',createdAt:stamp(),notify:true},values.password,config.emailDomain);
        toast(demo?'Demo account created.':'Check your email for the verification link.');await enter();return;
      }
      case 'reset':await store.reset(email);toast('If the account exists, a reset email was requested.');return;
    }
    if(!requireSession())return;
    switch(formId){
      case 'report':{
        const data=reportData(values), previous=values.id?mustOwn(values.id):null,id=previous?.id||uid();
        if(previous&&previous.status!=='Open')throw Error('Only open reports can be edited.');
        let photo=previous?.imageUrl||'';
        if(await checkImage(values.image))photo=await store.upload(values.image,user().id);
        const rowData={...data,reportId:id,userId:user().id,imageUrl:photo,status:previous?.status||'Open',createdAt:previous?.createdAt||stamp(),updatedAt:stamp()};
        await store.commit([change('reports',id,rowData),log(previous?'report.edit':'report.create',id)]);
        toast('Report saved.');await reload();go('item/'+encodeURIComponent(id));return;
      }
      case 'claim':{
        const r=report(values.id), evidence=values.evidence.trim();
        if(!r||r.userId===user().id||r.reportType!=='Found'||r.status!=='Open'||evidence.length<12)throw Error('This claim cannot be submitted.');
        const id=r.id+'_'+user().id;
        if((await store.list('claims','claimantId',user().id)).some(c=>c.id===id))throw Error('You have already submitted a claim.');
        await store.commit([change('claims',id,{claimId:id,reportId:r.id,claimantId:user().id,ownerId:r.userId,evidenceDescription:evidence,status:'Pending',createdAt:stamp(),updatedAt:stamp()}),notice(r.userId,'claim',r.id,'New claim received',id),log('claim.create',id)]);
        toast('Claim sent.');f.reset();return;
      }
      case 'flag':{
        const r=report(values.id),reason=values.reason.trim();
        if(!r||r.userId===user().id||reason.length<8)throw Error('Enter a reason for the flag.');
        const id=r.id+'_'+user().id;
        await store.commit([change('flags',id,{reportId:r.id,reporterId:user().id,reason,status:'Open',createdAt:stamp()})]);toast('Report sent to moderators.');f.reset();return;
      }
      case 'message':{
        const thread=await store.get('conversations',values.id), body=values.body.trim();
        if(!thread?.participants.includes(user().id)||!body)throw Error('Enter a message for this conversation.');
        const id=uid(), recipient=thread.participants.find(x=>x!==user().id);
        await store.commit([change('messages',id,{conversationId:values.id,senderId:user().id,body,createdAt:stamp()}),notice(recipient,'message',values.id,'New private message',id)]);
        toast('Message sent.');await render();return;
      }
      case 'profile':{
        if(values.fullName.trim().length<3||!values.studentId.trim()||!values.faculty.trim())throw Error('Complete the profile fields.');
        let photo=user().profileImage||'';
        if(await checkImage(values.image))photo=await store.upload(values.image,user().id,'profiles');
        await store.commit([change('users',user().id,{fullName:values.fullName.trim(),studentId:values.studentId.trim(),faculty:values.faculty.trim(),notify:values.notify==='on',profileImage:photo})]);
        preference('theme',values.theme);preference('language',values.language);toast('Profile saved.');await refresh();return;
      }
      case 'password':await store.password(values.old,values.next);f.reset();toast('Password updated.');return;
      case 'category':{
        if(!admin())throw Error('Access denied.');
        const name=values.name.trim();if(name.length<2||state.categories.some(c=>c.name.toLowerCase()===name.toLowerCase()))throw Error('Enter a unique category name.');
        const id=uid();await store.commit([change('categories',id,{name,active:true}),log('category.create',id)]);await refresh();return;
      }
    }
  }catch(error){toast(error.message);}
  finally{if(submitter)submitter.disabled=false;}
});
document.addEventListener('click',async ev=>{
  const target=ev.target.closest('[data-action]');if(!target)return;
  const {action,id}=target.dataset;
  target.disabled=true;
  try{
    switch(action){
      case 'retry':if(!store){await start();return;}await refresh();return;
      case 'language':preference('language',prefs.language==='en'?'ar':'en');await render();return;
      case 'theme':preference('theme',prefs.theme==='light'?'dark':'light');await render();return;
      case 'more':state.limit+=6;filtered();return;
      case 'demo':if(demo){await store.demoLogin(id);await enter();}return;
      case 'logout':await store.logout();if(state.photoUrl)URL.revokeObjectURL(state.photoUrl);state.photoUrl='';state.photoPath='';nextRoute='';await reload();go('home');return;
    }
    if(!requireSession())return;
    switch(action){
      case 'contact':{
        const r=report(id);
        if(!r||r.userId===user().id||r.status==='Resolved'||(r.contactPreference!=='Messages'&&r.acceptedClaim!==id+'_'+user().id))throw Error('Messaging is unavailable for this report.');
        const thread=id+'_'+user().id;
        const existing=await store.list('conversations','participants',user().id,'array-contains');
        if(!existing.some(x=>x.id===thread))await store.commit([change('conversations',thread,{reportId:id,ownerId:r.userId,initiatorId:user().id,participants:[r.userId,user().id],createdAt:stamp()})]);
        go('messages/'+encodeURIComponent(thread));return;
      }
      case 'resolve':case 'delete':{
        const r=mustOwn(id);if(!await confirmAction(action==='delete'?'Delete this report?':'Mark this report as resolved?'))return;
        const changes=[action==='delete'?remove('reports',id):change('reports',id,{status:'Resolved',updatedAt:stamp()}),log('report.'+action,id)];
        if(action==='resolve')changes.push(notice(user().id,'status',id,'Report marked resolved',id));
        await store.commit(changes);await refresh();return;
      }
      case 'accept':case 'reject':{
        const claim=await store.get('claims',id),r=report(claim?.reportId);
        if(claim?.ownerId!==user().id||claim.status!=='Pending'||r?.status!=='Open')throw Error('This claim can no longer be decided.');
        if(!await confirmAction(action==='accept'?'Accept this claim?':'Reject this claim?'))return;
        const next=action==='accept'?'Accepted':'Rejected';
        const changes=[change('claims',id,{status:next,updatedAt:stamp()}),notice(claim.claimantId,'claim',r.id,'Claim '+next.toLowerCase(),id),log('claim.'+action,id)];
        if(action==='accept')changes.push(change('reports',r.id,{status:'Claimed',acceptedClaim:id,updatedAt:stamp()}));
        await store.commit(changes);await refresh();return;
      }
      case 'read':await store.commit([change('notifications',id,{read:true})]);await render();return;
    }
    if(!admin())throw Error('Access denied.');
    const changes=[];
    if(action==='moderate'){if(!await confirmAction('Remove this report?'))return;changes.push(remove('reports',id));}
    if(action==='toggleUser'){
      if(id===user().id)throw Error('You cannot suspend your own administrator account.');
      const u=await store.get('users',id);changes.push(change('users',id,{accountStatus:u.accountStatus==='active'?'suspended':'active'}));
    }
    if(action==='review')changes.push(change('flags',id,{status:'Reviewed'}));
    if(action==='toggleCategory')changes.push(change('categories',id,{active:state.categories.find(c=>c.id===id).active===false}));
    if(changes.length)await store.commit([...changes,log(action,id)]);
    await refresh();
  }catch(error){toast(error.message);}
  finally{target.disabled=false;}
});
window.addEventListener('hashchange',()=>{if(store){render();window.scrollTo(0,0);}});
async function start(){
  try{store=demoStore(localStorage,sessionStorage);await refresh();}
  catch(error){main.setAttribute('aria-busy','false');main.innerHTML=wrap(title('CampusFind could not connect')+empty(error.message)+button('retry','Try again'));}
}
await start();

})();