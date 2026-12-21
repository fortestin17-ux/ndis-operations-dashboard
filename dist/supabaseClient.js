// Company NDIS Operations — Supabase client wrapper (pilot, schema=ndis)
// Same pattern as Construction's supabaseClient.js. See
// sites/app-construction-dashboard/supabase/README.md for the full
// design rationale, mode semantics, and rollback recipe.
(function(){
  'use strict';
  var WORKSPACE     = 'ndis';
  var LOCAL_KEY     = 'vs_ndis_state';
  var MIGRATED_KEY  = 'vs_ndis:migratedToSupabase';
  var MIGRATING_KEY = 'vs_ndis:migratingDualWrite';
  var CONFIG_URL    = '/api/public-config';
  var SDK_URL       = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.46.1/dist/umd/supabase.min.js';
  var listeners = { 'mode-changed': [], 'sync-error': [], 'pending-changed': [] };
  var mode = 'booting', sb = null, cache = null;
  var currentActor = null, auditApi = null, auditQueue = [];
  var pendingApi = null, errorApi = null;
  import('./vendor/skills/data-audit-log.js').then(function (mod) {
    auditApi = mod.createAuditLog({
      write: function (rows) {
        if (mode !== 'connected' || !sb) return Promise.resolve(); // local/demo mode: same as legacy log(), silently not persisted
        return Promise.all(rows.map(function (r) {
          return schemaFrom('audit_log').insert({
            workspace: WORKSPACE, category: r.module, action: r.action,
            message: JSON.stringify({ label: r.label, targetId: r.targetId, actor: r.actorName, before: r.before, after: r.after }),
            at: r.at,
          }).then(function (res) { if (res && res.error) throw res.error; });
        }));
      },
      scope: function () { return { workspaceId: WORKSPACE, appKey: 'ndis' }; },
      user: function () { return currentActor || {}; },
      onDrop: function (err) { emit('sync-error', err); },
    });
    auditQueue.forEach(function (e) { auditApi.push(e); });
    auditQueue = [];
  }).catch(function () { /* offline — audit entries queue locally and are dropped on reload, same as before this skill existed */ });
  // data-pending-queue: app_state writes that fail to reach the server (a network
  // blip, not a conflict) are retried on reconnect instead of silently dropped.
  import('./vendor/skills/data-pending-queue.js').then(function (mod) {
    pendingApi = mod.createPendingQueue({
      key: 'vs_ndis:pending:' + WORKSPACE,
      upsert: function (_module, payload) { return pushRemoteState(payload.data); },
      online: function () { return navigator.onLine; },
      signedIn: function () { return mode === 'connected' || mode === 'migrating'; },
      onChange: function (s) { emit('pending-changed', s); },
    });
    addEventListener('online', function () { pendingApi.flush().catch(function () {}); });
  }).catch(function () { /* offline — writes stay local-only, same as before this skill existed */ });
  // data-client-errors: best-effort browser error reporting, gated to connected mode
  // so nothing is written before the workspace (and therefore the row's scope) is known.
  import('./vendor/skills/data-client-errors.js').then(function (mod) {
    errorApi = mod.createErrorReporter({
      write: function (rows) {
        return Promise.all(rows.map(function (r) {
          return schemaFrom('client_errors').insert({
            workspace: r.workspaceId, app_key: r.appKey, at: r.at, actor: currentActor && currentActor.id,
            name: r.name, message: r.message, stack: r.stack, fingerprint: r.fingerprint,
            url: r.url, route: r.route, version: r.version, language: r.language, user_agent: r.userAgent,
          }).then(function (res) { if (res && res.error) throw res.error; });
        }));
      },
      scope: function () { return mode === 'connected' ? { workspaceId: WORKSPACE, appKey: 'ndis' } : null; },
      user: function () { return currentActor || {}; },
      context: function () {
        return { url: location.href, route: location.hash, version: document.documentElement.getAttribute('data-app-version') || '',
          language: document.documentElement.lang || '', userAgent: navigator.userAgent };
      },
    });
    errorApi.install(window);
  }).catch(function () { /* offline — errors are simply not reported, same as before this skill existed */ });
  function emit(e,p){(listeners[e]||[]).forEach(function(f){try{f(p)}catch(_){}})}
  function setMode(n){if(mode===n)return;mode=n;emit('mode-changed',n);if((n==='connected'||n==='migrating')&&pendingApi)pendingApi.flush().catch(function(){})}
  function readLocal(){try{var r=localStorage.getItem(LOCAL_KEY);return r?JSON.parse(r):null}catch(_){return null}}
  function writeLocal(s){try{localStorage.setItem(LOCAL_KEY,JSON.stringify(s));return true}catch(_){return false}}
  function fetchConfig(){return fetch(CONFIG_URL,{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null})}
  function loadSdk(){if(window.supabase)return Promise.resolve(window.supabase);return new Promise(function(res,rej){var s=document.createElement('script');s.src=SDK_URL;s.async=true;s.onload=function(){res(window.supabase)};s.onerror=function(){rej(new Error('SDK load failed'))};document.head.appendChild(s)})}
  function ensureAnonymousSession(client){return client.auth.getSession().then(function(r){if(r.error)throw r.error;if(r.data&&r.data.session)return r.data.session;return client.auth.signInAnonymously().then(function(a){if(a.error)throw a.error;return a.data&&a.data.session})})}
  // One Supabase client for the whole page. The sign-in client (vendor/skills/_bootstrap.js) owns the login session,
  // so reuse it: the data store then acts as the signed-in person and never signs in anonymously over their session.
  // Only if it does not appear (offline / not configured) do we create our own, as before.
  function sharedClient(ms){return new Promise(function(res){var t0=Date.now();(function poll(){var c=window.APP_SKILLS&&window.APP_SKILLS.supabaseAuth;if(c)return res(c);if(Date.now()-t0>ms)return res(null);setTimeout(poll,100)})()})}
  function getClient(url,key){
    return sharedClient(5000).then(function(shared){
      if(shared)return shared.auth.getSession().then(function(r){if(r.error)throw r.error;if(!r.data||!r.data.session)throw new Error('not signed in');return shared});
      return loadSdk().then(function(sdk){var c=sdk.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true}});return ensureAnonymousSession(c).then(function(){return c})});
    });
  }
  function schemaFrom(t){return sb.from(t)}  // public.<table>
  function fetchRemoteState(){if(!sb)return Promise.resolve(null);return schemaFrom('app_state').select('data').eq('workspace',WORKSPACE).maybeSingle().then(function(r){if(r.error)throw r.error;return r.data?r.data.data:null})}
  function pushRemoteState(s){if(!sb)return Promise.resolve();return schemaFrom('app_state').upsert({workspace:WORKSPACE,data:s,updated_at:new Date().toISOString()},{onConflict:'workspace'}).then(function(r){if(r.error)throw r.error})}
  var api={
    mode:function(){return mode},isReady:function(){return mode!=='booting'},
    on:function(e,f){if(listeners[e])listeners[e].push(f)},
    get:function(){return cache||readLocal()||{}},
    set:function(n){
      cache=n;writeLocal(n);
      if(mode!=='connected'&&mode!=='migrating')return;
      if(!pendingApi){pushRemoteState(n).catch(function(e){emit('sync-error',e)});return}
      pendingApi.add('app_state','upsert',{id:WORKSPACE,data:n});
      pendingApi.flush().then(function(r){if(r&&r.dropped)emit('sync-error',new Error('app_state write dropped after retries'))}).catch(function(){});
    },
    pendingState:function(){return pendingApi?pendingApi.state:{pending:0,oldest:null,flushing:false}},
    reportError:function(err,extra){return errorApi?errorApi.report(err,extra):Promise.resolve({ok:false,reason:'noScope'})},
    log:function(c,a,m){var entry={module:c,action:a,label:m};if(auditApi)auditApi.push(entry);else auditQueue.push(entry)},
    denied:function(c,targetId,label){var entry={module:c,action:'denied',targetId:targetId||'',label:label||''};if(auditApi)auditApi.denied(c,targetId||'',label||'');else auditQueue.push(entry)},
    setActor:function(id,name){currentActor={id:id,name:name||id}},
    flushAudit:function(){return auditApi?auditApi.flush():Promise.resolve({ok:true,sent:0})},
    migrateFromLocal:function(){if(mode!=='migrating')return Promise.reject(new Error('Not in migrating mode'));var snap=readLocal();if(!snap)return Promise.resolve({migrated:0});return pushRemoteState(snap).then(function(){try{localStorage.setItem(MIGRATED_KEY,new Date().toISOString())}catch(_){}try{localStorage.removeItem(MIGRATING_KEY)}catch(_){}setMode('connected');return {migrated:1}})}
  };
  function init(){
    cache=readLocal();
    var migrating=false;try{migrating=!!localStorage.getItem(MIGRATING_KEY)}catch(_){}
    fetchConfig().then(function(cfg){
      var url=cfg&&(cfg.SUPABASE_URL||cfg.supabaseUrl);
      var anonKey=cfg&&(cfg.SUPABASE_ANON_KEY||cfg.supabaseAnonKey);
      if(!url||!anonKey){setMode('fallback');return}
      return getClient(url,anonKey).then(function(c){
        sb=c;
        return Promise.resolve().then(function(){setMode(migrating?'migrating':'connected');if(!migrating){return fetchRemoteState().then(function(r){if(r){cache=r;writeLocal(r)}})}});
      }).catch(function(e){emit('sync-error',e);setMode('fallback')});
    }).catch(function(){setMode('fallback')});
  }
  addEventListener('pagehide',function(){if(auditApi)auditApi.close()});
  window.AppStore=api;
  // Back-compat shim: the previous dist/supabaseClient.js (v1.5-0) exposed
  // window.__loadSupabase(url,key) -> Promise<SupabaseClient|null>, and
  // app.js still calls it. Keep that signature so the legacy call site
  // continues to work after this file is overwritten.
  window.__loadSupabase=function(url,key){
    if(!url||!key)return Promise.resolve(null);
    return getClient(url,key);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
