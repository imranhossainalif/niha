'use client';
// Connect accounts: Facebook + Instagram (one-click Facebook login, or the Meta system-user token),
// YouTube (Google login), TikTok (TikTok login), Pinterest, LinkedIn and X/Twitter (their own logins).
// Each card shows what is connected and the one-time setup.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, NET_NAME, NetLogo, type Net } from './icons';
import { api, Avatar, compact, Modal, useToast, type Account } from './ui';
import { bizName } from '@/lib/business';

type Found = { network: 'facebook' | 'instagram'; ext_id: string; name: string; username?: string; picture?: string; followers?: number; page_id?: string };
type Prov = { metaSystem?: boolean; meta: boolean; metaApp: boolean; metaUser: boolean; youtube: boolean; tiktok: boolean; pinterest: boolean; linkedin: boolean; twitter: boolean };
const DESC: Record<Net, string> = {
  facebook: 'Page e post (chobi, album, video, link) · reach, react, comment, share',
  instagram: 'Chobi, Reel, Carousel · reach, like, save · competitor research',
  youtube: 'Video / Shorts upload · view, like, comment, subscriber',
  tiktok: 'Video post ba TikTok app e draft · view, like, comment, share',
  pinterest: 'Chobi pin board e · impression, save, click',
  linkedin: 'Nijer profile e text, chobi, video post (company Page na) · token ~60 din',
  twitter: 'Nijer X (Twitter) account e text post · ekhon text only (chobi/video pore)',
};

export function Accounts({ business, accounts, canAdmin, onChange }: { business: string; accounts: Account[]; canAdmin: boolean; onChange: () => void }) {
  const toast = useToast();
  const [prov, setProv] = useState<Prov | null>(null); const [cb, setCb] = useState('');
  const [found, setFound] = useState<Found[] | null>(null); const [owners, setOwners] = useState<Record<string, string>>({}); const [pick, setPick] = useState<string[]>([]); const [busy, setBusy] = useState('');
  const key = (f: Found) => f.network + '_' + f.ext_id;
  useEffect(() => { api<{ providers: Prov; callbackBase: string }>(`/api/social/${business}/accounts`).then((r) => { setProv(r.providers); setCb(r.callbackBase); }).catch(() => {}); }, [business, accounts.length]);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin === location.origin && e.data && e.data.bosSocialConnected != null) { toast(e.data.bosSocialConnected ? (e.data.bosSocialPick ? 'Login hoyeche — ebar account bachai korun' : 'Connect hoyeche ✓') : 'Connect hoyni', e.data.bosSocialConnected ? 'ok' : 'err'); onChange(); if (e.data.bosSocialPick) void discoverRef.current(); } };
    window.addEventListener('message', on); return () => window.removeEventListener('message', on);
  }, [onChange, toast]);

  const discover = async () => {
    setBusy('meta');
    try { const r = await api<{ found: Found[]; error: string | null; owners?: Record<string, string> }>(`/api/social/${business}/accounts?discover=1`); if (r.error) toast(r.error, 'err'); setFound(r.found); setOwners(r.owners ?? {}); setPick([]); }
    catch (e) { toast((e as Error).message, 'err'); }
    setBusy('');
  };
  const discoverRef = useRef(discover); discoverRef.current = discover;
  const connectMeta = async () => {
    setBusy('save');
    try { await api(`/api/social/${business}/accounts`, { method: 'POST', json: { accounts: (found ?? []).filter((f) => pick.includes(key(f))) } }); toast('Connect hoyeche ✓ — Analytics e "Ekhon data anun" chapun'); setFound(null); onChange(); }
    catch (e) { toast((e as Error).message, 'err'); }
    setBusy('');
  };
  const oauth = (p: 'youtube' | 'tiktok' | 'meta' | 'pinterest' | 'linkedin' | 'twitter') => {
    const w = window.open(`/api/social/oauth/${p}/start?business=${business}`, 'bos-oauth', 'width=540,height=760');
    if (!w) toast('Popup bondho — browser e popup allow korun', 'err');
  };
  const remove = async (a: Account) => { if (!confirm(a.name + ' disconnect korben? Ager post o data thakbe.')) return; try { const r = await api<{ waiting?: number }>(`/api/social/${business}/accounts?id=${encodeURIComponent(a.id)}`, { method: 'DELETE' }); toast(r.waiting ? 'Disconnect hoyeche — kintu ' + r.waiting + ' ta schedule kora post ei account e jabe na (fail hobe). Calendar e dekhe thik korun.' : 'Disconnect hoyeche', r.waiting ? 'err' : 'ok'); onChange(); } catch (e) { toast((e as Error).message, 'err'); } };

  const card = (net: Net, action: ReactNode) => {
    const list = accounts.filter((a) => a.network === net);
    return (
      <section key={net} className="sm-card sm-plat sm-fade">
        <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <NetLogo net={net} size={40} />
          <div className="grow stack" style={{ gap: 2 }}><h3>{NET_NAME[net]}</h3><span className="muted xs">{DESC[net]}</span></div>
          {list.length ? <span className="sm-badge" style={{ background: 'color-mix(in srgb, var(--good) 14%, transparent)', color: 'var(--good)' }}><Icon name="check" size={12} />{list.length} connect</span> : <span className="sm-badge">Connect kora nai</span>}
        </div>
        {list.map((a) => (
          <div key={a.id} className="sm-acc">
            <Avatar a={a} size={36} />
            <div className="grow stack" style={{ gap: 0 }}><b>{a.name}</b><span className="muted xs">{a.username ? '@' + a.username + ' · ' : ''}{compact(a.followers)} {net === 'youtube' ? 'subscriber' : 'follower'}</span>{a.error && <span className="xs" style={{ color: 'var(--bad)' }}>{a.error}</span>}</div>
            {canAdmin && <button className="sm-btn sm ghost danger" onClick={() => remove(a)}>Disconnect</button>}
          </div>
        ))}
        {canAdmin ? action : !list.length && <span className="muted xs">Owner/admin connect korte paren.</span>}
      </section>
    );
  };

  const metaBtn = <button className="sm-btn primary" onClick={discover} disabled={busy === 'meta' || prov?.meta === false}>{busy === 'meta' ? <span className="sm-spin" /> : <Icon name="search" size={14} />}Page / Instagram khujun</button>;
  const metaDiscoverGhost = <button className="sm-btn" onClick={discover} disabled={busy === 'meta'}>{busy === 'meta' ? <span className="sm-spin" /> : <Icon name="search" size={14} />}Aro Page khujun</button>;
  const metaConnectBtn = <button className="sm-btn primary" onClick={() => oauth('meta')}><NetLogo net="facebook" size={16} />Facebook diye connect</button>;
  // System user token set: no Facebook login at all (never expires, one business never knocks out another)
  const fbAction = prov?.metaSystem ? metaBtn : prov?.metaApp
    ? <div className="row" style={{ flexWrap: 'wrap' }}>{metaConnectBtn}{prov.meta && metaDiscoverGhost}</div>
    : prov?.meta === false
      ? <span className="sm-warn"><Icon name="alert" />Age Settings e Meta App ID boshan (nicher guide) — tarpor ek click ei connect hobe.</span>
      : metaBtn;
  const igAction = prov?.metaSystem ? metaBtn : prov?.metaApp ? metaConnectBtn : prov?.meta === false
    ? <span className="muted xs">Facebook er sathe eki connect — Facebook card theke connect korun.</span>
    : metaBtn;
  const ytBtn = prov?.youtube ? <button className="sm-btn primary" onClick={() => oauth('youtube')}><NetLogo net="youtube" size={16} />Google diye connect</button> : <span className="sm-warn"><Icon name="alert" />Age nicher "YouTube setup" korun (Google client ID lagbe).</span>;
  const ttBtn = prov?.tiktok ? <button className="sm-btn primary" onClick={() => oauth('tiktok')}><NetLogo net="tiktok" size={16} />TikTok diye connect</button> : <span className="sm-warn"><Icon name="alert" />Age nicher "TikTok setup" korun (TikTok client key lagbe).</span>;
  const pinBtn = prov?.pinterest ? <button className="sm-btn primary" onClick={() => oauth('pinterest')}><NetLogo net="pinterest" size={16} />Pinterest diye connect</button> : <span className="sm-warn"><Icon name="alert" />Age nicher "Pinterest setup" korun (Pinterest App ID lagbe).</span>;
  const liBtn = prov?.linkedin ? <button className="sm-btn primary" onClick={() => oauth('linkedin')}><NetLogo net="linkedin" size={16} />LinkedIn diye connect</button> : <span className="sm-warn"><Icon name="alert" />Age nicher "LinkedIn setup" korun (LinkedIn Client ID lagbe).</span>;
  const twBtn = prov?.twitter ? <button className="sm-btn primary" onClick={() => oauth('twitter')}><NetLogo net="twitter" size={16} />X diye connect</button> : <span className="sm-warn"><Icon name="alert" />Age nicher "X (Twitter) setup" korun (X OAuth 2.0 Client ID lagbe).</span>;

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="sm-grid sm-g2">
        {card('facebook', fbAction)}
        {card('instagram', igAction)}
        {card('youtube', ytBtn)}
        {card('tiktok', ttBtn)}
        {card('pinterest', pinBtn)}
        {card('linkedin', liBtn)}
        {card('twitter', twBtn)}
      </div>

      <section className="sm-card stack">
        <h2>Ekbar setup: ki ki korte hobe</h2>
        <span className="muted sm-t">Protita platform er nijer app/permission lage. Ekbar korle bar bar lagbe na.</span>
        <Guide net="facebook" title="Facebook + Instagram: System User token (best — kokhono disconnect hoy na)">
          <li><b>Keno eta:</b> Facebook login er token 60 din por shesh hoy, ar ek business er jonno login korle onno business er Page er access chole jete pare. System User token er meyad nai, ar kon Page access pabe seta Business Manager e apni thik kore den — tai ei duita somossa ar hoy na.</li>
          <li><a className="lnk" href="https://business.facebook.com/settings/system-users" target="_blank" rel="noreferrer">business.facebook.com → Settings → Users → System users</a> → <b>Add</b> → naam <i>EasyFounder</i>, role <b>Admin</b>.</li>
          <li>Oi system user → <b>Assign assets</b> → <i>Pages</i>: <b>shob business er Page</b> (Kids Care BD, Insafia, …) → <i>Full control</i>. Tarpor <i>Instagram accounts</i> o same bhabe. Tarpor <i>Apps</i> → apnar Meta app → Full control.</li>
          <li><b>Generate new token</b> → app bachai → <i>Token expiration</i>: <b>Never</b> → permission: <code>pages_show_list, pages_manage_posts, pages_read_engagement, read_insights, instagram_basic, instagram_content_publish, instagram_manage_insights, business_management</code> → Generate → copy.</li>
          <li>Dashboard → Admin → Integrations → <i>Meta</i> → <b>Social media token</b> e paste → Save. (Token kokhono chat e paste korben na.)</li>
          <li>Ekhane Facebook card e <b>"Page / Instagram khujun"</b> → ei business er Page ar Instagram tick → Connect. Protita business er page sudhu tar nijer workspace theke connect korun.</li>
          <li><b>Notun Page pore add korle:</b> age Business Manager e system user ke oi Page assign korun, tarpor "Page / Instagram khujun".</li>
        </Guide>
        <Guide net="facebook" title="Facebook + Instagram setup (one-click login — backup upay)">
          <li><b>Instagram ke professional account banan:</b> Instagram app → Settings → <i>Account type and tools</i> → <i>Switch to professional account</i> → Business.</li>
          <li><b>Instagram ke Page er sathe link:</b> Facebook e Kids Care BD Page → Settings → <i>Linked accounts</i> → Instagram → Connect. (Ei duita Meta er niyom — app diyeo lage.)</li>
          <li><b>Settings e Meta App ID boshan:</b> Dashboard → Settings → <i>Meta (InboxPilot)</i> → <i>Meta App ID</i> — ID ta <a className="lnk" href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer">developers.facebook.com/apps</a> → apnar app → <i>Settings → Basic</i> e paben. <i>App secret</i> o eki jaygay — jodi InboxPilot er jonno age theke bosano thake, ar lagbe na.</li>
          <li><b>Meta app e Facebook Login chalu:</b> oi app → <i>Add product</i> → <i>Facebook Login</i> → <i>Settings</i> → <i>Valid OAuth Redirect URIs</i> e eta din: <CopyCode text={cb + 'meta/callback'} /> → Save.</li>
          <li><b>Bas, ek click:</b> upore <b>"Facebook diye connect"</b> → Facebook login → <b>shob Page tick rakhun</b> (onno business er Page o) → Allow. <i>Kono Page un-tick korle Facebook oi Page er access tule ney ar tar post bondho hoye jay.</i> Login er por kon account kon business e jabe seta apni bachai korben. Page ar link-kora Instagram nijei connect hoye jabe — kono token copy/paste nai.</li>
          <li><b>Jene rakhun:</b> login token ~60 din thake; meyad shesh hole abar ek click e connect korlei hobe. Purono system-user token er upay o ache — Settings e <i>Social media token</i> boshaile setai age use hobe.</li>
        </Guide>
        <Guide net="youtube" title="YouTube setup (Google)">
          <li><a className="lnk" href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noreferrer">console.cloud.google.com</a> e notun project: naam <i>EasyFounder</i>.</li>
          <li><a className="lnk" href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">YouTube Data API v3</a> → <b>Enable</b>.</li>
          <li><i>Google Auth Platform</i> (OAuth consent screen) → Get started → App name <i>EasyFounder</i>, apnar email → Audience: <b>External</b> → Create. Tarpor <i>Audience</i> e <b>Publish app</b> chapun (na hole 7 din por por login abar lagbe).</li>
          <li><i>Clients</i> → Create client → <b>Web application</b> → <i>Authorized redirect URIs</i> e eta din: <CopyCode text={cb + 'youtube/callback'} /> → Create → <b>Client ID</b> ar <b>Client secret</b> copy.</li>
          <li>Dashboard → Settings → "YouTube + TikTok" → client ID ar secret boshan → Save.</li>
          <li>Upore <b>"Google diye connect"</b> → je Google account e Kids Care er channel ache seta bachai (brand channel hole channel ta bachai) → "Google hasn't verified this app" ashle <i>Advanced → Go to EasyFounder</i> → Allow.</li>
          <li><b>Jene rakhun:</b> Google er niyome audit na hoya porjonto API diye upload kora video <b>private</b> thake — YouTube Studio theke Public korte hobe. Audit er jonno <a className="lnk" href="https://support.google.com/youtube/contact/yt_api_form" target="_blank" rel="noreferrer">ei form</a> fill korun (free, 1-3 shoptah). Din e ~6 ta upload er limit (quota).</li>
        </Guide>
        <Guide net="tiktok" title="TikTok setup">
          <li><a className="lnk" href="https://developers.tiktok.com/" target="_blank" rel="noreferrer">developers.tiktok.com</a> e Kids Care er TikTok diye login → <i>Manage apps</i> → <b>Connect an app</b>.</li>
          <li>App details: naam <i>Kids Care BD Scheduler</i>, icon, category, description. Terms: <CopyCode text={(cb.split('/api/')[0] || '') + '/legal/terms'} /> Privacy: <CopyCode text={(cb.split('/api/')[0] || '') + '/legal/privacy'} /> Platform: <b>Web</b>, website: <CopyCode text={cb.split('/api/')[0] || ''} /></li>
          <li><b>Products</b> e add: <i>Login Kit</i> ar <i>Content Posting API</i> (Direct Post on korun). Login Kit e <i>Redirect URI</i>: <CopyCode text={cb + 'tiktok/callback'} /></li>
          <li><b>Scopes</b>: <code>user.info.basic</code> <code>user.info.profile</code> <code>user.info.stats</code> <code>video.list</code> <code>video.upload</code> <code>video.publish</code></li>
          <li>Ekhoni test korte: <b>Sandbox</b> → Create → <i>Target users</i> e Kids Care er TikTok add → sandbox er client key/secret nin. Live er jonno <b>Submit for review</b> (likhun: "Our own company account: scheduling and analytics") — 3-10 din lage.</li>
          <li><b>Client key</b> ar <b>Client secret</b> → Dashboard → Settings → "YouTube + TikTok" → Save → upore <b>"TikTok diye connect"</b>.</li>
          <li><b>Jene rakhun:</b> TikTok review/audit er age "Shorasori post" kevol <i>Only me</i> hoy — tai default e "TikTok app e draft" deya: video TikTok app e notification hoye ashe, sound diye okhan theke post korben.</li>
        </Guide>
        <Guide net="pinterest" title="Pinterest setup">
          <li><a className="lnk" href="https://developers.pinterest.com/" target="_blank" rel="noreferrer">developers.pinterest.com</a> e business er Pinterest account diye login → <i>My apps</i> → <b>Create app</b>: naam <i>EasyFounder</i>, website: <CopyCode text={cb.split('/api/')[0] || ''} /></li>
          <li>App e <i>Redirect links</i> e eta din: <CopyCode text={cb + 'pinterest/callback'} /></li>
          <li><b>App ID</b> ar <b>App secret</b> → Dashboard → Settings → <i>Pinterest</i> → Save → upore <b>"Pinterest diye connect"</b>.</li>
          <li>Connect er shomoy account er shob board save hoy — post korar shomoy pin account er <b>prothom board</b> e jabe (Composer theke board bodlano jay). Pinterest e age theke board na thakle ekta baniye nin.</li>
          <li><b>Jene rakhun:</b> notun app prothome <b>Trial access</b> e thake — tokhon pin shudhu ekta private sandbox board e jay, public e na. Public pin er jonno app er page theke <b>Standard access</b> er apply korun (Pinterest review kore, kichu din lage). Ekhon shudhu <b>chobi pin</b> supported — video pin pore asbe.</li>
        </Guide>
        <Guide net="twitter" title="X (Twitter) setup">
          <li><a className="lnk" href="https://developer.x.com/" target="_blank" rel="noreferrer">developer.x.com</a> e login → <i>Developer Portal</i> → <b>Projects &amp; Apps</b> → app create (ba existing app) → Project e app add korun.</li>
          <li>App → <i>User authentication settings</i> → <b>Set up</b>: OAuth 2.0 <b>on</b>, App type <b>Web App</b>, Callback URI: <CopyCode text={cb + 'twitter/callback'} />, Website URL: <CopyCode text={cb.split('/api/')[0] || ''} />, scopes: <code>tweet.read</code> <code>tweet.write</code> <code>users.read</code> <code>offline.access</code> → Save.</li>
          <li>App → <i>Keys and tokens</i> → <b>OAuth 2.0 Client ID</b> ar <b>Client Secret</b> copy korun.</li>
          <li>Dashboard → Settings → <i>X (Twitter)</i> → Client ID ar Client Secret boshan → Save.</li>
          <li>Upore <b>"X diye connect"</b> → X login → <b>Authorize app</b> → connect hoye jabe.</li>
          <li><b>Jene rakhun:</b> X API te posting limit ache (plan onujayi; free tier e din e koyekta post). Ekhon shudhu <b>text post</b> supported — chobi/video X API er alada media endpoint + paid tier lage, pore asbe. Token ~2 ghonta thake, refresh token diye nijei refresh hoy.</li>
        </Guide>
        <Guide net="linkedin" title="LinkedIn setup">
          <li><a className="lnk" href="https://www.linkedin.com/developers/apps" target="_blank" rel="noreferrer">linkedin.com/developers</a> e <i>Create app</i>: naam <i>EasyFounder</i>, ekta LinkedIn Page er sathe associate korun (jemon Local Revenue Flow) — app verify korte hole Page er admin diye verify korun.</li>
          <li>App er <i>Products</i> tab theke add korun: <b>Share on LinkedIn</b> ar <b>Sign In with LinkedIn using OpenID Connect</b>.</li>
          <li>App er <i>Auth</i> tab e <i>Authorised redirect URLs</i> e eta din: <CopyCode text={cb + 'linkedin/callback'} /></li>
          <li>Eki <i>Auth</i> tab er <b>Client ID</b> ar <b>Primary Client Secret</b> → Dashboard → Settings → <i>LinkedIn</i> → Save → upore <b>"LinkedIn diye connect"</b> → nijer LinkedIn diye login → Allow.</li>
          <li><b>Jene rakhun:</b> post jabe apnar <b>nijer profile</b> e (company Page e post korte LinkedIn er alada approval lage — ekhane nai). Text, <b>chobi (1–20 ta)</b> ba <b>ekta video</b> — kintu video ar chobi mishano jabe na. Link thakle lekhar sheshe jabe. Ek-i lekha duibar post korle LinkedIn nibe na. Login token <b>~60 din</b> thake ar refresh hoy na — meyad shesh hole abar ek click e connect korlei hobe.</li>
        </Guide>
      </section>

      {found && (
        <Modal onClose={() => setFound(null)} width={560}>
          <div className="stack" style={{ padding: 20 }}>
            <h2>Kon gulo {bizName(business)} e connect korben?</h2>
            <span className="muted xs">Ekta account ekta business e-i thake. Onno business e connect kora gulo ekhane niye neya jay na — age oikhane Disconnect korun.</span>
            {!found.length && <p className="muted">Kono page pawa jayni — upore Facebook setup er 3-5 step dekhun.</p>}
            {found.map((f) => (
              <label key={key(f)} className="sm-acc" style={{ cursor: owners[key(f)] || accounts.some((a) => a.id === key(f)) ? 'default' : 'pointer', opacity: owners[key(f)] ? 0.6 : 1 }}>
                <input type="checkbox" disabled={!!owners[key(f)] || accounts.some((a) => a.id === key(f))} checked={pick.includes(key(f))} onChange={(e) => setPick((p) => (e.target.checked ? [...p, key(f)] : p.filter((x) => x !== key(f))))} />
                <Avatar a={f} size={34} /><div className="grow"><b>{f.name}</b><div className="muted xs">{NET_NAME[f.network]}{f.username ? ' · @' + f.username : ''} · {compact(f.followers)} follower</div></div>
                {accounts.some((a) => a.id === key(f)) && <span className="sm-badge">ekhane connect ache</span>}
                {owners[key(f)] && <span className="sm-badge">{bizName(owners[key(f)])} e ache</span>}
              </label>
            ))}
            {found.length > 0 && !found.some((f) => f.network === 'instagram') && <span className="sm-warn"><Icon name="alert" />Instagram dekha jacche na — Instagram Page er sathe link kora ache kina ar token e instagram permission ache kina dekhun.</span>}
            <div className="row"><span className="grow" /><button className="sm-btn" onClick={() => setFound(null)}>Bad din</button><button className="sm-btn primary" disabled={!pick.length || busy === 'save'} onClick={connectMeta}>{busy === 'save' ? <span className="sm-spin" /> : <Icon name="check" size={14} />}{pick.length} ta connect korun</button></div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Guide({ net, title, children }: { net: Net; title: string; children: ReactNode }) {
  return (
    <details className="sm-acc-guide" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
      <summary><span className="chev"><Icon name="chevR" /></span><NetLogo net={net} size={20} />{title}</summary>
      <ol className="steps">{children}</ol>
    </details>
  );
}
function CopyCode({ text }: { text: string }) {
  const toast = useToast();
  return <button type="button" className="sm-chip plain" style={{ height: 'auto', padding: '2px 8px', fontFamily: 'monospace', fontSize: 12, maxWidth: '100%', overflowWrap: 'anywhere', textAlign: 'left' }} onClick={() => navigator.clipboard.writeText(text).then(() => toast('Copy hoyeche'), () => toast('Copy hoyni', 'err'))} title="Copy">{text} <Icon name="copy" size={12} /></button>;
}
