"""Banc Chromium/Foundry V13 local pour le gestionnaire Portrait."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json, mimetypes
from urllib.parse import urlparse
base=Path(__file__).resolve().parent
repo=base.parent
def html():
    css=''.join('<link rel="stylesheet" href="/'+x+'">' for x in json.loads((repo/'module.json').read_text())['styles'])
    return f'''<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
      *{{box-sizing:border-box}}html,body{{padding:0;margin:0;width:100%;height:100%;background:#151923;color:#edeff7;font:14px Inter,sans-serif;overflow:hidden}}
      body{{display:grid;place-items:center}}h1,h2,h3,h4,p,ol,ul{{margin:0;padding:0}}ul,ol{{list-style:none}}
      .application{{position:relative;display:flex;flex-direction:column;z-index:200;grid-area:1/1;border-radius:6px;overflow:hidden;background:#171928;max-width:100vw;max-height:100vh}}
      .window-header{{display:flex;align-items:center;gap:12px;padding:0 12px;flex:0 0 34px;border-bottom:1px solid #fff2;background:#141721}}
      .window-header .window-title{{flex:1;font:600 14px Inter,sans-serif;color:#f2f4ff}}
      .window-content{{flex:1 1 auto;min-height:0;min-width:0;overflow:hidden;display:flex;flex-direction:column;position:relative;}}
      a,button{{cursor:pointer}}button,input,select{{font:inherit;color:inherit}}select option{{background:#171928}}button{{border:1px solid #fff2;border-radius:4px;background:#1a2030}}input,select{{background:#0b0c11;border:1px solid #fff2;border-radius:3px}}
      :root{{color-scheme:dark;--font-primary:Inter,sans-serif;--font-body:Inter,sans-serif}}
      </style>{css}</head><body></body></html>'''
def route(r):
    url=urlparse(r.request.url)
    if url.hostname!='localhost':return r.abort()
    path=url.path.lstrip('/')
    if not path:return r.fulfill(content_type='text/html',body=html())
    path=path.removeprefix('modules/pnj-manhwa/')
    if path.startswith("testfaces/"):
        return r.fulfill(content_type="image/svg+xml", body='<svg xmlns="http://www.w3.org/2000/svg" width="72" height="96"><rect width="72" height="96" fill="#354b50"/></svg>')
    if not path.startswith(("scripts/", "styles/")):
        return r.abort()
    fp=repo/path
    if not fp.is_file() or '..' in fp.parts:return r.abort()
    return r.fulfill(path=fp,content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def start(br,width=0,height=0,errors=None):
    dims={k:v for k,v in [('width',width),('height',height)] if v}
    page=br.new_page(viewport={'width':max(360,width+80) if width else 1460,'height':max(360,height+70) if height else 980})
    errs=errors if errors is not None else []
    page.on('pageerror',lambda e:(errs.append(str(e)[:320]),print('PAGE ERROR:',str(e)[:320],flush=True)))
    def log(m):
        if m.type=='error':errs.append(m.text[:250]);print(m.type,m.text[:250])
    page.on('console',log);page.set_default_timeout(3900)
    page.route('**/*',route);page.goto('http://localhost/')
    page.evaluate('v=>{window.mockDimensions=v}',dims)
    page.evaluate('async()=>{'+(base/'mock-manager.js').read_text()+'}')
    page.wait_for_selector('#pm-manager .pm-t[data-id]')
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(500)
    return page
def checks(page):
    root=page.locator('#pm-manager')
    ev=page.evaluate
    n=0
    def check(code):
        nonlocal n
        assert ev('Boolean('+code+')'), (code, ev('api.getScene()'))
        n+=1
    def action(name,who=None):
        loc=root.locator((f'.pm-t[data-id="{who}"] ' if who else '')+f'[data-a="{name}"]:visible').first
        loc.click()
        page.wait_for_timeout(40)
    def state():
        return ev("JSON.stringify([api.getData(),api.getScene()])")
    def group(gid):
        if root.locator('select[name=group]').count():
            root.locator('select[name=group]').select_option(gid)
        else:
            gl=root.locator(f'.pm-g[data-g="{gid}"]')
            gl.first.click(position={'x':18,'y':14})
        page.wait_for_function('gid=>manager.groupId===gid',arg=gid)
        page.wait_for_timeout(60)
    def audience(uid):
        root.locator('.rg-audience select[name=audience]').select_option(uid)
        page.wait_for_function('id=>manager.regie.audience===id',arg=uid)
        check(f'document.querySelector(".rg-audience select[name=audience]").value==="{uid}"')
    def mark():
        return state(),ev('writes.length')
    def preserve(previous):
        nonlocal n
        assert mark()==previous, 'Changement inattendu des paramètres en mode consultation'
        n+=1
    ev("""() => {
        window.cards=(scope)=>Array.from(manager.element.querySelectorAll('.rg-'+scope+' .pm-t:not([hidden])')).map(e=>e.dataset.id);
        window.watchTiles=()=>window.lastTiles=[...manager.element.querySelectorAll('.pm-t, .pm-t img, .pm-t button')];
        window.viewText=()=>document.querySelector('.rg-audience')?.textContent || '';
        window.shownToPlayers=()=>Array.from(document.querySelectorAll('.rg-audience .rg-name'), n=>n.textContent);
    }""")
    regie=bool(root.locator('.pm-regie').count())
    assert regie, "La vue Régie doit être ouverte par défaut"
    check("manager.groupId==='castleblack' && game.user===gm")
    check("shown().join(',')==='lysandre,dorian,amara'")
    check("api.getScene().speakers.join(',')==='lysandre'")
    check("api.readData().groups.find(g=>g.id===manager.groupId).members.length===8")
    check("!api.npcView('dorian').revealed && api.npcView('lysandre').revealed")
    check("game.users.filter(u=>!u.isGM).length===2")
    check("!api.readData().groups.some(g=>!g.name)")
    check("manager.element.scrollWidth<=manager.element.clientWidth+1")
    check("manager.element.querySelectorAll('.pm-t[data-id]').length>=8")
    check("Array.from(manager.element.querySelectorAll('.pm-t img')).every(i=>!i.src||i.naturalWidth>0)")
    scene=ev("api.getScene()")
    data=ev("api.getData()")
    initial=state()
    before=mark()
    q=root.locator('[name=q]:visible')
    if q.count():
        q.first.fill('ron')
        page.wait_for_function("""() => manager.q.toLowerCase()==='ron'""")
        page.wait_for_timeout(70)
        check("manager.element.querySelector('.pm-t[data-id=ronan]')")
        if regie:
            check("cards('deck').join(',')==='lysandre,dorian,amara' && cards('list').join(',')==='ronan'")
            q.first.fill('  kAEL ')
            check("cards('list').join(',')==='kael'")
            q.first.fill('jamais trouvé')
            check("!cards('list').length && !document.querySelector('.rg-list + .rg-empty').hidden")
            check("document.activeElement.name==='q'")
        q.first.fill('')
        page.wait_for_function("() => manager.q===''")
        page.wait_for_timeout(70)
        check("manager.element.querySelectorAll('.pm-t[data-id]').length>=8")
        preserve(before)
    if regie:
        check("cards('list').join(',')==='ronan,silas,yuna,kael,iris'")
        check("document.querySelector('[name=group] optgroup[label=Éos] [value=cour]').textContent.includes('Castleblack')")
        check("document.querySelector('[name=group] optgroup[label=Novastella] [value=nova]')")
        check("document.querySelectorAll('.rg-deck .talk [aria-pressed=true]').length===1")
        check("document.querySelector('.rg-deck [data-id=dorian] [aria-label=\"Nom masqué\"]')")
        q.first.fill('kael')
        group('millionbell')
        check("manager.q==='' && cards('list').includes('silas') && cards('deck').length===3")
        action('classic')
        check("manager.classic && document.querySelector('.pm-m .pm-g.sel').dataset.g==='millionbell'")
        group('castleblack')
        check("manager.classic && document.querySelectorAll('.pm-m .pm-t.on').length===3")
        action('classic')
        check("!manager.classic && document.querySelector('[name=group]').value==='castleblack' && cards('list').length===5")
        preserve(before)
    # Affichage du véritable moteur de scène lors d'une connexion joueur.
    ev("() => {game.user=player;game.modules.get('pnj-manhwa').api.refresh()}")
    page.wait_for_function("document.querySelector('#pm-stage .pm-slot[data-id=dorian]')?.dataset.nm==='???'")
    check("api.npcView('dorian').name==='???' && api.npcView('amara').name==='Amara'")
    check("!document.getElementById('pm-stage').textContent.includes('Dorian')")
    ev("() => {game.user=gm;game.modules.get('pnj-manhwa').api.refresh()}")
    if root.locator('[data-a=preview]:visible').count():
        before=mark()
        action('preview')
        page.wait_for_timeout(120)
        check("!document.querySelector('.rg-audience').innerHTML.includes('Dorian')")
        check("shownToPlayers().join(',')==='Lysandre,???,Amara'")
        check("Array.from(document.querySelectorAll('[name=audience] option')).map(e=>e.value).join(',')===',player,other'")
        audience('player')
        check("shownToPlayers().join(',')==='Lysandre,???,Amara'")
        audience('')
        action('preview')
        preserve(before)
        ev("""async()=>{
            globalThis.MANHWA={gmGroups:{list:()=>[{id:'aud',name:'Test MJ'}],ofUser:u=>u.id==='player'?[{id:'aud'}]:[]}};
            await api.updateData(d=>{
              d.groups.find(g=>g.id==='castleblack').gmg='aud';
              d.npcs.dorian.hidePortrait=true;
            });
        }""")
        check("api.visibleFor(api.getData(),api.getData().groups.find(g=>g.id==='cour'),player)")
        check("!api.visibleFor(api.getData(),api.getData().groups.find(g=>g.id==='cour'),other)")
        # Restriction héritée par un sous-groupe et un second groupe ouvert à tous.
        ev("""()=>api.setScene({groups:[
            {id:'cour',shown:['lysandre','dorian','amara']},
            {id:'millionbell',shown:['iris','lysandre']}
        ]})""")
        before=mark()
        action('preview')
        check("shownToPlayers().sort().join(',')==='Iris,Lysandre'")
        audience('player')
        check("shownToPlayers().sort().join(',')==='???,Amara,Iris,Lysandre'")
        check("document.querySelectorAll('.rg-audience .masked').length===1")
        check("!document.querySelector('.rg-audience').innerHTML.match(/Dorian|testfaces[/]1[.]svg/)")
        audience('other')
        check("shownToPlayers().sort().join(',')==='Iris,Lysandre'")
        audience('')
        action('preview')
        preserve(before)
        ev("async ([s,d])=>{delete globalThis.MANHWA; await api.setData(d); await api.setScene(s)}",[scene,data])
        assert state()==initial
    action('live')
    check('!api.getScene().active && shown().length===3')
    if regie:
        action('enter','ronan')
        check("!api.getScene().active && shown().length===4 && cards('deck').includes('ronan')")
        before=mark()
        action('preview')
        check("!shownToPlayers().length && viewText().includes('masquée')")
        action('preview')
        preserve(before)
        action('exit','ronan')
        check("!api.getScene().active && shown().length===3")
        action('gon')
        check("!api.getScene().active && shown().length===8")
        action('goff')
        check("!api.getScene().active && !shown().length")
        action('enter','ronan')
        check("!api.getScene().active && shown().join(',')==='ronan'")
        ev("s=>api.setScene({...s, active:false})",scene)
    action('live')
    check('api.getScene().active && shown().length===3')
    if regie:ev('() => {watchTiles()}')
    action('nospk')
    check("api.getScene().speakers.length===0 && shown().length===3")
    if regie:
        check("lastTiles.length>0 && lastTiles.every(el=>el.isConnected)")
        check("document.querySelector('[data-a=nospk]').disabled")
    for mode in ('panels','both','vn'):
        loc=root.locator(f'[data-a=mode][data-m={mode}]:visible')
        if loc.count():
            loc.first.click()
            check(f"api.getScene().pan.style.display==='{mode}' && shown().length===3")
            if regie:
                check(f"document.querySelector('.rg-modes [aria-pressed=true]').dataset.m==='{mode}'")
                before=mark()
                action('preview')
                check("!viewText().includes('Dorian') && viewText().includes('???')")
                check(f"document.querySelectorAll('.rg-aarea').length==={2 if mode=='both' else 1}")
                action('preview')
                preserve(before)
    if root.locator('.pm-t[data-id=ronan] [data-a=enter]').count():
        action('enter','ronan')
        check("shown().length===4 && shown().includes('ronan')")
        ev('() => {watchTiles()}')
        action('speak','ronan')
        check("api.getScene().speakers.includes('ronan')")
        check("lastTiles.length>0 && lastTiles.every(el=>el.isConnected)")
        check("document.querySelector('.rg-deck .talk[data-id=ronan] [data-a=speak]').ariaPressed==='true'")
        action('speak','ronan')
        check("!api.getScene().speakers.includes('ronan') && !document.querySelector('.rg-deck .talk')")
        action('speak','ronan')
        action('exit','ronan')
        check("!api.getScene().speakers.includes('ronan')&&!shown().includes('ronan')&&shown().length===3")
    else:
        print('Vue classique, actions directes non disponibles')
    if regie or root.locator('.pm-g[data-g=millionbell]:visible').count():
        group('millionbell')
        action('gon')
        check("shown().length===5 && shown().includes('iris') && shown().includes('lysandre')")
        check("api.getScene().groups.length===2")
        if regie:
            check("cards('deck').length===5 && new Set(cards('deck')).size===5 && !cards('list').length")
            action('speak','lysandre')
        action('goff')
        check("shown().length===3 && shown().includes('lysandre') && !shown().includes('iris')")
        if regie:
            check("api.getScene().speakers.includes('lysandre')")
            action('gon')
            action('exit','lysandre')
            check("!api.getScene().speakers.includes('lysandre') && api.getScene().groups.every(g=>!g.shown.includes('lysandre'))")
            action('goff')
        group('castleblack')
    action('gon')
    check('shown().length===8')
    action('goff')
    check("!shown().length && !api.getScene().speakers.length")
    action('gon')
    action('clear')
    check('!shown().length && !api.getScene().speakers.length')
    if regie:
        check("document.querySelector('[data-a=clear]').disabled && !cards('deck').length && cards('list').length===8")
    ev('s=>api.setScene(s)',scene)
    page.wait_for_timeout(110)
    assert state()==initial
    print(f'OK {n} contrôles, scène et données restaurées')

if __name__ == '__main__':
    with sync_playwright() as pl:
        browser = pl.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        for width, height in ((1080, 640), (420, 540)):
            errors = []
            page = start(browser, width, height, errors)
            checks(page)
            assert not errors, errors
            page.close()
        browser.close()
