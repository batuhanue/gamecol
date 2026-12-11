// Opt-in, read-only deployment diagnostics. Never print credentials, response bodies,
// connection URLs, database names, user data or provider exception messages.
import { neon } from '@neondatabase/serverless';
const preview = process.env.VERCEL_ENV === 'preview';
if (!preview || process.env.VERCEL_GIT_COMMIT_REF !== 'feature/ludex-revision-1-1') process.exit(0);
const report = (service, result) => console.log('[ludex-probe] '+service+' '+JSON.stringify(result));
const get = async (url, init={}) => {
  const r=await fetch(url,{...init,redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!r.ok) throw Object.assign(new Error('HTTP'),{status:r.status});
  return r.json();
};
const safeError=e=>Number.isInteger(e?.status)?'HTTP_'+e.status:/^[A-Z0-9]{5}$/.test(e?.code??'')?'SQL_'+e.code:'CONNECTION_OR_RESPONSE_ERROR';
async function database(){
 if(!process.env.DATABASE_URL)return report('neon',{state:'NOT_CONFIGURED'});
 try {const sql=neon(process.env.DATABASE_URL,{fetchOptions:{signal:AbortSignal.timeout(12000)}});
 const [r]=await sql`SELECT 1 AS connected, to_regclass('public.libraries') IS NOT NULL AS legacy, to_regclass('public.rate_limits') IS NOT NULL AS rate_limits, to_regclass('public.schema_migrations') IS NOT NULL AS migration_ledger, to_regclass('ludex.users') IS NOT NULL AS relational, to_regprocedure('ludex.save_library(text,integer,jsonb)') IS NOT NULL AS save_function`;
 report('neon',{state:'CONNECTED_READ_ONLY',...r});
 if(r.migration_ledger){const rows=await sql`SELECT count(*)::int AS count FROM public.schema_migrations`;report('migrations',{appliedCount:rows[0].count});}
 }catch(e){report('neon',{state:'FAILED',reason:safeError(e)});}
}
async function catalog(){
 if(!process.env.IGDB_CLIENT_ID||!process.env.IGDB_CLIENT_SECRET)return report('igdb',{state:'NOT_CONFIGURED'});
 try {const auth=await get('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:process.env.IGDB_CLIENT_ID,client_secret:process.env.IGDB_CLIENT_SECRET,grant_type:'client_credentials'})});
 if(typeof auth.access_token!=='string')throw new Error('invalid');
 for(const title of ['Grand Theft Auto: San Andreas','Halo: Combat Evolved','Disco Elysium']) {
 const games=await get('https://api.igdb.com/v4/games',{method:'POST',headers:{'Client-ID':process.env.IGDB_CLIENT_ID,Authorization:'Bearer '+auth.access_token,'Content-Type':'text/plain'},body:`fields name,cover.image_id,first_release_date,platforms.name; search "${title}"; limit 24;`});
 const g=games.find(g=>g.name?.toLowerCase()===title.toLowerCase());
 report('igdb',{state:g?'MATCH':'NOT_FOUND',query:title,id:g?.id??null,cover:!!g?.cover?.image_id,platformCount:g?.platforms?.length??0});
 }
 }catch(e){report('igdb',{state:'FAILED',reason:safeError(e)});}
}
async function artwork(){
 if(!process.env.STEAMGRIDDB_API_KEY)return report('steamgriddb',{state:'NOT_CONFIGURED'});
 const sg=async p=>(await get('https://www.steamgriddb.com/api/v2'+p,{headers:{Authorization:'Bearer '+process.env.STEAMGRIDDB_API_KEY}})).data;
 const normalize=x=>x.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 for(const [title,year] of [['Ori and the Will of the Wisps',2020],['Red Dead Redemption 2',2018],['Grand Theft Auto: San Andreas',2004]]){
 try {const matches=await sg('/search/autocomplete/'+encodeURIComponent(title));const exact=matches.filter(g=>normalize(g.name)===normalize(title)&&g.release_date&&new Date(g.release_date*1000).getUTCFullYear()===year);
 if(exact.length!==1){report('steamgriddb',{state:'MATCH_REVIEW_REQUIRED',query:title,exactCount:exact.length});continue;}
 const g=exact[0], counts={}; for(const k of ['heroes','logos','grids']){const images=await sg(`/${k}/game/${g.id}?types=static&nsfw=false&humor=false&epilepsy=false`);counts[k]=images.filter(a=>a.nsfw!==true&&a.humor!==true&&typeof a.url==='string').length;}
 report('steamgriddb',{state:'MATCH',query:title,id:g.id,...counts});
 }catch(e){report('steamgriddb',{state:'FAILED',query:title,reason:safeError(e)});}
 }
}
report('configuration',{environment:'preview',ownerAuth:!!process.env.OWNER_PASSWORD_HASH&&(process.env.SESSION_SECRET?.length??0)>=32,neonAuthConfigured:!!process.env.NEON_AUTH_BASE_URL&&!!process.env.NEON_AUTH_JWKS_URL});
await Promise.all([database(),catalog(),artwork()]);
