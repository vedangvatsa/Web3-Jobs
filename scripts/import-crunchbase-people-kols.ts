#!/usr/bin/env tsx
/**
 * Import famous Web3 KOLs from crunchbase_people_global.csv (streamed via Python).
 * Writes canonical short slugs only to content/kols.json — no legacy redirect map.
 * Optional --limit for dev/testing; default emits the full filtered set.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { CompanySocialLinks } from '../src/lib/company-socials';
type CsvPerson = { fullName:string; crunchbaseUrl:string; jobTitle:string; primaryOrganization:string; linkedin:string; twitter:string; location:string; shortDescription:string; fullDescription:string; foundedOrgs:string; investments:string; fameScore:number; };
type Web3Kol = { slug:string; name:string; xHandle:string; kolType:string; shortDescription:string; description:string; location:string; socialLinks:CompanySocialLinks; };
const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT,'content/kols.json');
const RUNTIME_PATH = path.join(ROOT,'content/kols-runtime.json');
const STREAM_PY = path.join(ROOT,'scripts/lib/stream-crunchbase-people-csv.py');
const RESERVED = new Set(['top100','jobs','kol','investors','binance','meow','cobie','cz','jack']);
const ONE_WORD = /^[a-z0-9]{2,32}$/;
function arg(n:string,f?:string){const eq=process.argv.find(a=>a.startsWith(`--${n}=`)); if(eq) return eq.slice(n.length+3); const i=process.argv.indexOf(`--${n}`); if(i>=0&&process.argv[i+1]&&!process.argv[i+1].startsWith('--')) return process.argv[i+1]; return f;}
const csvPath = arg('csv', `${process.env.HOME}/Downloads/crunchbase_people_global.csv`)!;
const limitArg = arg('limit'); const apply = process.argv.includes('--apply');
const normHandle=(h:string)=>(h||'').replace(/^@/,'').trim().toLowerCase().replace(/_/g,'');
function twitterHandleFromUrl(raw:string){ if(!raw||raw==='-')return''; try{const u=new URL(raw.includes('://')?raw:`https://${raw}`); const seg=u.pathname.split('/').filter(Boolean)[0]||''; if(!seg||['intent','share','home','i'].includes(seg.toLowerCase()))return''; return seg.replace(/^@/,''); }catch{return'';}}
function normalizeTwitterUrl(raw:string,handle:string){ if(raw&&raw!=='-'){try{const u=new URL(raw.includes('://')?raw:`https://${raw}`); u.hostname='x.com'; u.search=''; u.hash=''; return u.toString().replace(/\/$/,'');}catch{}} return handle?`https://x.com/${handle}`:undefined; }
function normalizeLinkedIn(raw:string){ if(!raw||raw==='-')return undefined; try{const u=new URL(raw.includes('://')?raw:`https://${raw}`); if(!u.hostname.includes('linkedin.com'))return undefined; u.search=''; u.hash=''; return u.toString().replace(/\/$/,'');}catch{return undefined;}}
function normalizeCrunchbasePerson(raw:string){ if(!raw||raw==='-')return undefined; const lower=raw.toLowerCase(); if(!lower.includes('crunchbase.com')||!lower.includes('/person/'))return undefined; try{const u=new URL(raw.includes('://')?raw:`https://${raw}`); u.search=''; u.hash=''; return u.toString().replace(/\/$/,'');}catch{return undefined;}}
function formatLocation(raw:string){ if(!raw||raw==='-')return 'Global'; const parts=raw.split(';').map(p=>p.trim()).filter(Boolean); const country=parts.find(p=>/united states|singapore|malta|switzerland|united kingdom|canada|germany|france|uae/i.test(p)); return (country||parts[parts.length-1]||'Global').replace(/North America|Europe|Asia|Africa|Oceania/i,'').trim()||'Global'; }
function kolTypeFromTitle(title:string,org:string){ const t=`${title} ${org}`.toLowerCase(); if(/\b(founder|co-founder|ceo|cto|coo|chief)\b/.test(t))return 'Founder, Industry'; if(/\b(general partner|managing partner|venture partner|investor|vc)\b/.test(t))return 'Investor'; if(/\b(research|scientist|professor)\b/.test(t))return 'Research'; if(/\b(journalist|author|host|media|editor)\b/.test(t))return 'Media, Education'; if(/\b(engineer|developer|protocol)\b/.test(t))return 'Engineering'; return 'Industry'; }
function collapseWs(s: string){ return s.replace(/\s+/g,' ').trim(); }
function normSnippet(s: string){ return collapseWs(s).toLowerCase().slice(0, 160); }
function splitListField(raw: string){ return raw.split(/[,;|]/).map((p)=>p.trim()).filter(Boolean); }
function buildDescription(row:CsvPerson){
  const chunks: string[] = [];
  const short = row.shortDescription ? collapseWs(row.shortDescription) : '';
  const full = row.fullDescription ? collapseWs(row.fullDescription) : '';
  if (short.length >= 40) chunks.push(short);
  else if (full.length >= 40) chunks.push(full.slice(0, 900));
  else if (full) chunks.push(full.slice(0, 320));
  if (full && short && normSnippet(full) !== normSnippet(short)) {
    const shortLower = short.toLowerCase();
    if (!full.toLowerCase().startsWith(shortLower.slice(0, Math.min(80, shortLower.length)))) {
      const tail = full.length > short.length ? full.slice(short.length).trim() : full;
      if (tail.length >= 50 && normSnippet(tail) !== normSnippet(short)) chunks.push(tail.slice(0, 700));
    }
  }
  const title = row.jobTitle?.trim();
  const org = row.primaryOrganization?.trim();
  if (title && title !== row.fullName) {
    const roleLine = org ? `${row.fullName} is ${title} at ${org}.` : `${row.fullName}'s listed role is ${title}.`;
    if (!chunks.some((c)=>c.toLowerCase().includes(title.toLowerCase()))) chunks.push(roleLine);
  }
  const founded = row.foundedOrgs?.trim();
  if (founded && founded !== '-') {
    const names = splitListField(founded).slice(0, 4);
    if (names.length === 1) chunks.push(`Founded ${names[0]}.`);
    else if (names.length > 1) chunks.push(`Founded ${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}.`);
  }
  const inv = row.investments?.trim();
  if (inv && inv !== '-' && inv.length > 50) {
    const names = splitListField(inv).slice(0, 3);
    if (names.length) {
      const suffix = inv.length > 140 ? ', among other Crunchbase-listed deals' : '';
      chunks.push(`Crunchbase investment history includes ${names.join(', ')}${suffix}.`);
    }
  }
  return chunks.filter(Boolean).join('\n\n').slice(0, 2400);
}
function meetsPageContentBar(kol: Web3Kol): boolean {
  const text = kol.description.trim();
  if (text.length < 90) return false;
  const sentences = text.split(/[.!?]+\s+/).filter((s)=>s.trim().length > 12);
  return sentences.length >= 2 || text.length >= 180;
}
function slugFromName(name:string){return name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');}
function loadOccupied(){const o=new Set(RESERVED); const companies=JSON.parse(fs.readFileSync(path.join(ROOT,'content/companies-runtime.json'),'utf8')) as Record<string,unknown>; for(const k of Object.keys(companies))o.add(k.toLowerCase()); const investors=JSON.parse(fs.readFileSync(path.join(ROOT,'content/investors-runtime.json'),'utf8')) as Array<{slug?:string}>; for(const inv of investors)if(inv.slug)o.add(inv.slug.toLowerCase()); const slugTypes=JSON.parse(fs.readFileSync(path.join(ROOT,'content/slug-types.json'),'utf8')) as Record<string,string[]>; for(const arr of Object.values(slugTypes))if(Array.isArray(arr))for(const s of arr)o.add(String(s).toLowerCase()); return o;}
function assignSlugs(kols: Web3Kol[], preferredByHandle: Map<string, string>): void{ const occupied=loadOccupied(); const assigned=new Set<string>(); for(const kol of kols){ const old=kol.slug.toLowerCase(); const handle=normHandle(kol.xHandle); const pref=preferredByHandle.get(handle); const candidates=[pref,ONE_WORD.test(old)&&old.length<=16?old:'',ONE_WORD.test(handle)&&handle.length<=16?handle:'',slugFromName(kol.name.split(/\s+/)[0]||kol.name)].filter((c):c is string=>Boolean(c)); let chosen=candidates.find(c=>!assigned.has(c)&&(!occupied.has(c)||preferredByHandle.get(handle)===c)); if(!chosen){const base=(handle||slugFromName(kol.name)).slice(0,16); let i=0; do{chosen=i===0?base:`${base.slice(0,Math.max(2,16-String(i).length))}${i}`; i+=1;}while(assigned.has(chosen)||(occupied.has(chosen)&&preferredByHandle.get(handle)!==chosen));} assigned.add(chosen); if(chosen!==old){kol.slug=chosen;} } return; }
function rowToKol(row:CsvPerson){ const handle=twitterHandleFromUrl(row.twitter); const description=buildDescription(row); const firstPara=description.split('\n\n')[0]||description; const social:CompanySocialLinks={}; const tw=normalizeTwitterUrl(row.twitter,handle); const li=normalizeLinkedIn(row.linkedin); const cb=normalizeCrunchbasePerson(row.crunchbaseUrl); if(li)social.linkedin=li; if(tw)social.twitter=tw; if(cb)social.crunchbase=cb; return {slug:slugFromName(row.fullName),name:row.fullName,xHandle:handle,kolType:kolTypeFromTitle(row.jobTitle,row.primaryOrganization),shortDescription:firstPara.length>200?`${firstPara.slice(0,197)}...`:firstPara,description,location:formatLocation(row.location),socialLinks:social}; }
function parseStreamStats(stderr:string){ const m=stderr.match(/# csv-stats rows_scanned=(\d+) web3_relevant=(\d+) famous_quality=(\d+) deduped_pool=(\d+) emitted=(\d+)/); return m?{rowsScanned:+m[1],web3Relevant:+m[2],famousQuality:+m[3],dedupedPool:+m[4],emitted:+m[5]}:undefined; }
function main(){ if(!fs.existsSync(csvPath)){console.error(`CSV not found: ${csvPath}`); process.exit(1);} const pyArgs=[STREAM_PY,csvPath]; if(limitArg)pyArgs.push(limitArg); const proc=spawnSync('python3',pyArgs,{encoding:'utf8',maxBuffer:1024*1024*256}); if(proc.status!==0){console.error(proc.stderr||proc.stdout); process.exit(proc.status??1);} const stats=parseStreamStats(proc.stderr||''); const people:CsvPerson[]=(proc.stdout||'').split('\n').filter(Boolean).map(l=>JSON.parse(l)); const preferredByHandle=new Map<string,string>(); if(fs.existsSync(KOLS_PATH)){for(const k of JSON.parse(fs.readFileSync(KOLS_PATH,'utf8')) as Web3Kol[]){const h=normHandle(k.xHandle); if(h)preferredByHandle.set(h,k.slug);}} const mapped=people.map(rowToKol); const skippedThin=mapped.filter((k)=>!meetsPageContentBar(k)).length; const kols=mapped.filter(meetsPageContentBar); assignSlugs(kols, preferredByHandle); const report={funnel:stats,streamedPeople:people.length,skippedThinContent:skippedThin,writtenKols:kols.length,withLinkedin:kols.filter(k=>k.socialLinks.linkedin).length,withTwitter:kols.filter(k=>k.socialLinks.twitter||k.xHandle).length,withCrunchbase:kols.filter(k=>k.socialLinks.crunchbase).length,exampleSlugs:kols.slice(0,10).map(k=>k.slug)}; console.log(JSON.stringify(report,null,2)); if(!apply){console.log('\nDry run. Pass --apply to write catalogs.'); return;} fs.writeFileSync(KOLS_PATH,`${JSON.stringify(kols,null,2)}\n`); fs.writeFileSync(RUNTIME_PATH,`${JSON.stringify(kols,null,2)}\n`); }
main();
