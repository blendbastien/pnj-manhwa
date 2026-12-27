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
        loc=root.locator((f'.pm-t[data-id="{who}"] ' if who else '')+f'[data-a="{name}"]:visible')
        loc.click()
        page.wait_for_timeout(40)
    def state():
        return ev("JSON.stringify([api.getData(),api.getScene()])")
    def branch(gid):
        return root.locator(f'.rg-tree .pm-g[data-g="{gid}"]')
    def group(gid):
        branch(gid).click()
        page.wait_for_function('gid=>manager.groupId===gid',arg=gid)
        check(f"document.querySelector('.rg-tree .pm-g.sel').dataset.g==='{gid}'")
    def drop_at(locator, payload):
        transfer=page.evaluate_handle("""payload=>{
            const data=new DataTransfer();
            data.setData("text/plain",JSON.stringify(payload));
            return data;
        }""",payload)
        locator.dispatch_event('drop', {'dataTransfer':transfer})
        transfer.dispose()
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
        window.mod=game.modules.get('pnj-manhwa').api;
        window.members=gid=>api.readData().groups.find(g=>g.id===gid).members;
        window.cards=(scope)=>Array.from(manager.element.querySelectorAll('.rg-'+scope+' .pm-t:not([hidden])')).map(e=>e.dataset.id);
        window.watchTiles=()=>window.lastTiles=[...manager.element.querySelectorAll('.pm-t, .pm-t img, .pm-t button')];
        window.viewText=()=>document.querySelector('.rg-audience')?.textContent || '';
        window.shownToPlayers=()=>Array.from(document.querySelectorAll('.rg-audience .rg-name'), n=>n.textContent);
    }""")
    check("document.querySelectorAll('#pm-manager .pm-regie').length===1")
    check("!manager.element.querySelector('[data-a=classic],.pm-cols,select[name=group]')")
    check("manager.element.querySelectorAll('.rg-tree').length===1")
    check("manager.element.querySelectorAll('.rg-modes [data-a=mode]').length===3")
    for cmd in ('live','nospk','clear','preview','style','montrer','byworld','gadd','import','options','add','gon','goff'):
        check(f"manager.element.querySelectorAll('[data-a={cmd}]').length===1")
    check("manager.groupId==='castleblack' && game.user===gm")
    check("""(()=>{
        const controls={tokens:{tools:{}}};
        Hooks.callAll('getSceneControlButtons',controls);
        return Object.keys(controls.tokens.tools).join(',')==='pnjManhwa' && mod.montrer && mod.quickShow;
    })()""")
    check("shown().join(',')==='lysandre,dorian,amara'")
    check("api.getScene().speakers.join(',')==='lysandre'")
    check("api.readData().groups.find(g=>g.id===manager.groupId).members.length===8")
    check("!api.npcView('dorian').revealed && api.npcView('lysandre').revealed")
    check("game.users.filter(u=>!u.isGM).length===2")
    check("!api.readData().groups.some(g=>!g.name)")
    check("manager.element.scrollWidth<=manager.element.clientWidth+1")
    check("""(()=>{
        const ui=manager.element.querySelector('.pm-regie');
        const boxes=[...ui.querySelectorAll('.rg-bar,.rg-library,.rg-screen,.rg-back,.rg-foot')]
            .map(el=>el.getBoundingClientRect());
        return boxes.length===5 && ui.scrollWidth<=ui.clientWidth+1 &&
            boxes.every((a,i)=>a.width>0 && a.height>0 && boxes.slice(i+1).every(b=>
                a.right<=b.left+1 || b.right<=a.left+1 || a.bottom<=b.top+1 || b.bottom<=a.top+1));
    })()""")
    check("manager.element.querySelectorAll('.pm-t[data-id]').length>=8")
    check("Array.from(manager.element.querySelectorAll('.pm-t img')).every(i=>!i.src||i.naturalWidth>0)")
    scene=ev("api.getScene()")
    data=ev("api.getData()")
    initial=state()
    before=mark()
    q=root.locator('[name=q]:visible')
    q.fill('ron')
    page.wait_for_function("""() => manager.q.toLowerCase()==='ron'""")
    page.wait_for_timeout(70)
    check("manager.element.querySelector('.pm-t[data-id=ronan]')")
    check("cards('deck').join(',')==='lysandre,dorian,amara' && cards('list').join(',')==='ronan'")
    q.fill('  kAEL ')
    check("cards('list').join(',')==='kael'")
    q.fill('jamais trouvé')
    check("!cards('list').length && !document.querySelector('.rg-list + .rg-empty').hidden")
    check("document.activeElement.name==='q'")
    q.fill('')
    page.wait_for_function("() => manager.q===''")
    page.wait_for_timeout(70)
    check("manager.element.querySelectorAll('.pm-t[data-id]').length>=8")
    preserve(before)
    check("cards('list').join(',')==='ronan,silas,yuna,kael,iris'")
    check("document.querySelector('.rg-tree .pm-g.sel').dataset.g==='castleblack'")
    check("document.querySelector('.rg-tree .pm-g[data-g=cour]').textContent.includes('Cour royale')")
    check("document.querySelectorAll('.rg-tree .pm-w[data-w]').length===2")
    check("!document.querySelector('.rg-tree [data-g=nova]')?.getClientRects().length")
    check("document.querySelectorAll('.rg-deck .talk [aria-pressed=true]').length===1")
    check("document.querySelector('.rg-deck [data-id=dorian] [aria-label=\"Nom masqué\"]')")
    q.fill('kael')
    group('millionbell')
    check("manager.q==='' && cards('list').includes('silas') && cards('deck').length===3")
    check("cards('list').join(',')==='silas,iris'")
    group('cour')
    check("!cards('list').length")
    group('castleblack')
    check("cards('list').length===5")
    preserve(before)

    # Le tri et les mondes repliés sont propres au compte du MJ.
    nova=root.locator('.rg-tree .pm-w[data-w=Novastella]')
    nova.click()
    check("!values.worldShut.length && document.querySelector('.rg-tree [data-g=nova]')?.getClientRects().length")
    group('nova')
    check("cards('list').join(',')==='silas'")
    group('castleblack')
    nova.click()
    check("values.worldShut.join(',')==='Novastella'")
    action('byworld')
    check("!values.byWorld && !document.querySelector('.rg-tree .pm-w') && document.querySelectorAll('.rg-tree .pm-g').length===6")
    action('byworld')
    check("values.byWorld && !document.querySelector('.rg-tree [data-g=nova]')?.getClientRects().length")
    assert state()==initial

    # Glisser un groupe sur son propre descendant ne doit pas créer de cycle.
    before=mark()
    branch('castleblack').drag_to(branch('cour'))
    preserve(before)
    root.locator('.rg-member[data-id=ronan]').drag_to(branch('cour'))
    check("members('cour').includes('ronan') && members('castleblack').includes('ronan')")
    drop_at(branch('cour'),{'type':'Actor','uuid':'Actor.kael'})
    drop_at(branch('cour'),{'type':'Folder','documentName':'Actor','uuid':'Folder.guests'})
    check("members('cour').join(',')==='lysandre,dorian,amara,ronan,kael,silas,iris'")
    group('cour')
    root.locator('.rg-member[data-id=ronan]').click(button='middle')
    check("!members('cour').includes('ronan') && members('castleblack').includes('ronan') && game.actors.has('ronan')")
    group('castleblack')
    ev("d=>api.setData(d)",data)
    assert state()==initial

    # Une exception de groupe se transmet aux enfants, jamais au mode global.
    menu=page.locator('#pm-menu a')
    action('options')
    menu.filter(has_text='Affichage du groupe').click()
    menu.filter(has_text='Devant').click()
    check("api.showOf(api.readData(),api.readScene(),'cour')==='panels'")
    check("api.readScene().pan.style.display==='vn' && document.querySelectorAll('#pm-panels .pm-card').length===3")
    branch('castleblack').click(button='right')
    menu.filter(has_text='Personnaliser le groupe').click()
    check("lastDialog.content.includes('name=\"parent\"') && !lastDialog.content.includes('name=\"show\"')")
    branch('castleblack').click(button='right')
    menu.filter(has_text='Affichage du groupe').click()
    menu.filter(has_text='Hériter du mode général').click()
    check("api.showOf(api.readData(),api.readScene(),'cour')==='vn' && !document.querySelector('#pm-panels .pm-card')")
    assert state()==initial

    # Un ancien lien circulaire ne doit ni bloquer la régie ni provoquer de migration.
    ev("()=>api.updateData(d=>{d.groups[0].parent='cour'})")
    before=mark()
    group('cour')
    group('castleblack')
    check("document.querySelectorAll('.pm-g[data-g=cour]').length===1 && api.readData().groups[0].parent==='cour'")
    preserve(before)
    ev("d=>api.setData(d)",data)

    # L'éditeur unique du portrait prévisualise sur le poste du MJ avant validation.
    ev("""()=>api.updateData(d=>{
        d.npcs.lysandre.look={crop:{x:44,y:39,z:137,ar:83},extension:21};
    })""")
    before=mark()
    ev("""async()=>{
        const {editPortrait}=await import('/scripts/style.js');
        window.promptFields=form=>{
            const t=form.querySelector('[data-adjust=scale]');
            t.value=141; t.dispatchEvent(new Event('input',{bubbles:true}));
            window.liveScale=document.querySelector('#pm-stage [data-id=lysandre]').style.getPropertyValue('--os');
            window.liveNumber=form.elements.scale.value;
            return false;
        };
        await editPortrait('lysandre');
    }""")
    check("window.liveScale==='1.41' && window.liveNumber==='141'")
    check("document.querySelector('#pm-stage [data-id=lysandre]').style.getPropertyValue('--os')==='1'")
    preserve(before)
    ev("""async()=>{
        const {editPortrait}=await import('/scripts/style.js');
        window.promptFields={scale:123,x:23,slot:2};
        await editPortrait('lysandre');
    }""")
    check("api.readData().npcs.lysandre.look.scale===123 && api.readData().npcs.lysandre.look.x===23")
    check("api.readData().npcs.lysandre.look.crop.z===137 && api.readData().npcs.lysandre.look.extension===21")
    ev("d=>api.setData(d)",data)
    assert state()==initial

    # Affichage du véritable moteur de scène lors d'une connexion joueur.
    ev("() => {game.user=player;game.modules.get('pnj-manhwa').api.refresh()}")
    page.wait_for_function("document.querySelector('#pm-stage .pm-slot[data-id=dorian]')?.dataset.nm==='???'")
    check("api.npcView('dorian').name==='???' && api.npcView('amara').name==='Amara'")
    check("!document.getElementById('pm-stage').textContent.includes('Dorian')")
    ev("() => {game.user=gm;game.modules.get('pnj-manhwa').api.refresh()}")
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
    # La fusion tient compte de l'audience avant de dédupliquer les images.
    for separators in (True,False):
        ev("""separators=>api.updateScene(s=>{
            Object.assign(s.pan.style,{display:'panels',merge:'always',separators});
        })""",separators)
        check("document.querySelectorAll('#pm-panels .pm-card').length===4")
        check("document.querySelectorAll('#pm-panels [data-id=lysandre]').length===1")
        before=mark()
        action('preview')
        check("shownToPlayers().sort().join(',')==='Iris,Lysandre'")
        audience('player')
        check("shownToPlayers().sort().join(',')==='???,Amara,Iris,Lysandre'")
        check("!document.querySelector('.rg-audience').innerHTML.match(/Dorian|testfaces[/]1[.]svg/)")
        audience('')
        action('preview')
        preserve(before)
    ev("async ([s,d])=>{delete globalThis.MANHWA; await api.setData(d); await api.setScene(s)}",[scene,data])
    assert state()==initial
    action('live')
    check('!api.getScene().active && shown().length===3')
    # Utiliser un acteur partagé depuis un autre groupe doit préserver la pause.
    group('millionbell')
    shared=root.locator('.rg-card[data-id=lysandre]')
    shared.click(button='right')
    page.locator('#pm-menu a').filter(has_text='Afficher via').click()
    check("api.sceneGroup(api.readScene(),'millionbell')?.shown.includes('lysandre') && !api.readScene().active")
    check("cards('deck').length===3 && !cards('list').includes('lysandre')")
    shared.click(button='middle')
    check("!members('millionbell').includes('lysandre') && members('castleblack').includes('lysandre')")
    check("api.npcView('lysandre').speaker && !api.readScene().active && cards('deck').length===3")
    ev("d=>api.setData(d)",data)
    group('castleblack')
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
    group('millionbell')
    action('gon')
    check("!api.readScene().active && shown().length===4")
    action('goff')
    group('castleblack')
    action('enter','ronan')
    check("!api.getScene().active && shown().join(',')==='ronan'")
    ev("s=>api.setScene({...s, active:false})",scene)
    action('live')
    check('api.getScene().active && shown().length===3')
    ev('() => {watchTiles()}')
    action('nospk')
    check("api.getScene().speakers.length===0 && shown().length===3")
    check("lastTiles.length>0 && lastTiles.every(el=>el.isConnected)")
    check("document.querySelector('[data-a=nospk]').disabled")
    for mode in ('panels','both','vn'):
        loc=root.locator(f'[data-a=mode][data-m={mode}]:visible')
        loc.click()
        check(f"api.getScene().pan.style.display==='{mode}' && shown().length===3")
        check(f"document.querySelector('.rg-modes [aria-pressed=true]').dataset.m==='{mode}'")
        # La transition ne laisse pas un ancien portrait superposé à son panneau.
        for selector, active in (('#pm-stage .pm-slot',mode!='panels'),('#pm-panels .pm-card',mode!='vn')):
            check(f"document.querySelectorAll('{selector}[data-id=lysandre]').length==={int(active)}")
            if active:
                page.locator(selector+'[data-id=lysandre]').dispatch_event('contextmenu')
                check("document.querySelectorAll('#pm-menu').length===1 && !document.getElementById('pm-quick')")
                page.keyboard.press('Escape')
        before=mark()
        action('preview')
        check("!viewText().includes('Dorian') && viewText().includes('???')")
        check(f"document.querySelectorAll('.rg-aarea').length==={2 if mode=='both' else 1}")
        action('preview')
        preserve(before)
    action('enter','ronan')
    check("shown().length===4 && shown().includes('ronan')")
    action('exit','ronan')
    action('enter','ronan')
    check("document.querySelectorAll('#pm-stage .pm-slot[data-id=ronan]').length===1")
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
    group('millionbell')
    action('gon')
    check("shown().length===5 && shown().includes('iris') && shown().includes('lysandre')")
    check("api.getScene().groups.length===2")
    check("cards('deck').length===5 && new Set(cards('deck')).size===5 && !cards('list').length")
    action('speak','lysandre')
    action('goff')
    check("shown().length===3 && shown().includes('lysandre') && !shown().includes('iris')")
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
    check("document.querySelector('[data-a=clear]').disabled && !cards('deck').length && cards('list').length===8")
    ev('s=>api.setScene(s)',scene)
    page.wait_for_timeout(110)
    assert state()==initial

    # Une seule fenêtre pour les réglages, quel que soit le point d'entrée.
    before=mark()
    check("menus.get('portrait')?.restricted===true")
    check("registrations.get('playerScale').config && registrations.get('playerScale').scope==='client'")
    check("registrations.get('gmClickSpeaker').scope==='user'")
    action('style')
    ev("""async()=>{
        await mod.style();
        await mod.settings();
        await new (menus.get('portrait').type)().render(true);
    }""")
    settings=page.locator('#pm-style')
    check("document.querySelectorAll('#pm-style').length===1")
    for tab in ('vn','panels','general'):
        settings.locator(f'[data-a=tab][data-tab={tab}]').click()
        check("!document.querySelector('#pm-style [data-p=display], #pm-style [data-k=display], #pm-style [data-a=mode]')")
        check(f"document.querySelector('#pm-style [data-sc={tab}][data-k]')")
    for key in ('sound','soundVolume','personalLayout','gmClickSpeaker','hideHotbar','hidePlayers','xDim','xBlur','xSfxDir','xSelf'):
        check(f"registrations.get('{key}').config===false && document.querySelectorAll('#pm-style [data-k={key}]').length===1")
    check("Number(document.querySelector('#pm-style [data-k=soundVolume]').value)===0.35")
    preserve(before)
    checkbox=settings.locator('[data-k=gmClickSpeaker]')
    checkbox.click()
    check("!values.gmClickSpeaker && !document.querySelector('#pm-style [data-k=gmClickSpeaker]').checked")
    checkbox.click()
    check("values.gmClickSpeaker && values.playerScale===0.95 && values.soundVolume===0.35")
    check("writes.slice(-2).every(([key])=>key==='gmClickSpeaker')")
    ev("()=>foundry.applications.instances.get('pm-style').close()")
    check("!document.getElementById('pm-style')")
    assert state()==initial

    # « Par défaut » dans l'onglet Devant ne change pas le mode de la régie.
    root.locator('[data-a=mode][data-m=both]').click()
    action('style')
    settings.locator('[data-tab=panels]').click()
    settings.locator('[data-a=reset]').click()
    check("api.readScene().pan.style.display==='both'")
    ev("()=>foundry.applications.instances.get('pm-style').close()")
    ev("()=>{game.user=player; mod.style(); mod.settings()}")
    check("!document.getElementById('pm-style')")
    ev("s=>{game.user=gm; return api.setScene(s)}",scene)
    assert state()==initial

    # Monde vide. Aucun changement de vue pour importer, créer, peupler et diffuser.
    ev("""async()=>{
        await api.setScene({active:false,groups:[],speakers:[]});
        await api.updateData(d=>{d.groups=[];d.fav=''});
    }""")
    check("!manager.groupId && !cards('list').length && !cards('deck').length")
    check("!manager.element.querySelector('[data-a=gon], [data-a=goff]')")
    before=mark()
    action('import')
    check("document.querySelectorAll('#pm-menu a').length===3")
    page.keyboard.press('Escape')
    preserve(before)
    ev("window.promptFields={v:'  Étoiles & vents  '}")
    action('gadd')
    check("api.readData().groups.length===1 && api.readData().groups[0].name==='Étoiles & vents'")
    check("document.querySelector('.pm-g.sel').dataset.g===manager.groupId")
    drop_at(root.locator('.rg-back'),{'type':'Folder','documentName':'Actor','uuid':'Folder.guests'})
    check("cards('list').join(',')==='silas,iris' && !api.readScene().active")
    action('enter','silas')
    check("api.readScene().active && cards('deck').join(',')==='silas' && cards('list').join(',')==='iris'")
    ev("async ([s,d])=>{await api.setData(d);await api.setScene(s)}",[scene,data])
    assert state()==initial
    check("manager.groupId==='castleblack' && values.byWorld && values.worldShut.join(',')==='Novastella'")

    print(f'OK {n} contrôles, scène et données restaurées')

def bottom_checks(page):
    """Rejouer les réglages d'un monde existant, puis piloter le véritable formulaire MJ."""
    ev=page.evaluate
    settings=page.locator('#pm-style')
    n=0
    def check(code):
        nonlocal n
        assert ev('Boolean('+code+')'), (code, ev('api.getScene().style.look'))
        n+=1

    original=ev("structuredClone([values.scene,values.playerScale])")
    ev("""async()=>{
        await game.settings.set(api.MOD,'playerScale',1);
        const scene=structuredClone(values.scene);
        Object.assign(scene.style.look,{
            layout:'compact',slotW:220,slotH:45,count:1,side:10,y:30,gap:12,
            frame:'square',frColor:'#32546b',accent:'#eab731',dur:0,
            spriteFit:'contain',boxAR:75,fold:false,foldOpen:false,mirror:false,extension:23
        });
        scene.groups=[{id:'castleblack',shown:['lysandre','dorian']}];
        scene.up=[];
        scene.speakers=['lysandre'];
        await game.settings.set(api.MOD,'scene',scene);
        window.look=()=>api.readScene().style.look;
        window.legacyScene=structuredClone(scene);
        window.legacyData=JSON.stringify(values.data);
        window.stage=document.querySelector('#pm-stage');
        window.slot=()=>stage.querySelector('.pm-slot[data-id=lysandre]');
        window.measure=()=>{
            const image=slot().querySelector('.pm-spr');
            const frame=slot().querySelector('.pm-frm').getBoundingClientRect();
            const box=image.getBoundingClientRect();
            // Une balise haute reste trompeuse si « contain » maintient l'image à sa taille initiale.
            const height=getComputedStyle(image).objectFit==='contain'
                ? Math.min(box.height,box.width*image.naturalHeight/image.naturalWidth) : box.height;
            return {height,bottom:box.bottom,frameHeight:frame.height,frameBottom:frame.bottom};
        };
        window.writeCount=writes.length;
    }""")
    page.locator('#pm-manager [data-a=style]').click()
    settings.locator('[data-tab=vn]').click()
    check("look().layout==='slots' && api.lookOf().layout==='slots' && api.LOOK_DEFAULT.layout==='slots'")
    check("JSON.stringify(values.scene)===JSON.stringify(legacyScene) && writes.length===writeCount")
    check("Object.entries(legacyScene.style.look).every(([key,v])=>key==='layout'||look()[key]===v)")
    check("look().slotW===220 && look().count===1 && !look().foldOpen && look().gap===12")
    check("!document.querySelector('#pm-style [data-k=layout], #pm-style option[value=compact]')")
    check("stage.querySelector('.pm-col [data-id=dorian]') && !slot().classList.contains('out')")
    for key in ('slotH','spriteFit','boxAR','spriteY'):
        check(f"""document.querySelectorAll('#pm-style [data-k={key}]').length===1 &&
            document.querySelector('#pm-style [data-k={key}]').closest('section')
            .querySelector('h4').textContent.trim()==='Disposition'""")
    check("document.querySelector('#pm-style [data-k=fold]').closest('label').textContent.trim()==='Mode Dépli'")

    # Vérifier les pixels affichés pendant l'aperçu et après validation, pas seulement la valeur du curseur.
    height=settings.locator('[data-k=slotH]')
    for fit in ('contain','cover'):
        if fit=='cover':
            settings.locator('[data-k=spriteFit]').select_option('cover')
            settings.locator('[data-k=mirror]').check()
            height.fill('45')
        ev("window.low=measure(); window.writeCount=writes.length")
        check("Math.abs(low.height-innerHeight*.45)<2 && Math.abs(low.frameHeight-low.height)<2")
        height.evaluate("""async el=>{
            el.value=75;
            el.dispatchEvent(new Event('input',{bubbles:true}));
            await new Promise(resolve=>requestAnimationFrame(resolve));
        }""")
        ev("window.high=measure()")
        check("writes.length===writeCount && look().slotH===45")
        check("Math.abs(high.height-innerHeight*.75)<2 && Math.abs(high.frameHeight-high.height)<2")
        check("Math.abs(high.bottom-low.bottom)<2 && Math.abs(high.frameBottom-low.frameBottom)<2")
        height.dispatch_event('change')
        check("writes.length===writeCount+1 && values.scene.style.look.slotH===75")
        check("Math.abs(measure().height-high.height)<2 && Math.abs(measure().frameHeight-high.frameHeight)<2")
        check("look().slotW===220 && look().layout==='slots' && look().count===1")

    # Les palettes et leurs nuances agissent uniquement sur le réglage choisi.
    def colors(loc):
        return loc.evaluate_all('els=>els.map(el=>el.dataset.color)')
    for key,other,css,custom in (('frColor','accent','--pm-frc','#000000'),('accent','frColor','--pm-acc','#ffffff')):
        palette=settings.locator(f'[data-palette={key}]')
        field=palette.locator(f'input[type=color][data-k={key}]')
        expand=palette.locator('[data-a=shades]')
        base=palette.locator('.pm-swatches [data-a=swatch][data-color]')
        shades=palette.locator('.pm-shades [data-a=swatch][data-color]')
        check(f"'{field.input_value()}'===look().{key}")
        assert len(set(colors(base)))==16
        original_other=ev(f'look().{other}')
        main=base.first.get_attribute('data-color')
        base.first.click()
        check(f"look().{key}==='{main}' && stage.style.getPropertyValue('{css}').trim()==='{main}'")
        check(f"'{field.input_value()}'==='{main}' && '{base.first.get_attribute('aria-pressed')}'==='true'")
        ev("window.writeCount=writes.length")
        base.first.click(button='right')
        assert expand.get_attribute('aria-expanded')=='true' and shades.first.is_visible()
        variants=colors(shades)
        assert len(set(variants))==8 and main not in variants
        base.first.click(button='right')
        assert not shades.first.is_visible()
        base.nth(1).click(button='right')
        assert shades.first.is_visible() and colors(shades)!=variants
        page.keyboard.press('Escape')
        assert not shades.first.is_visible()
        expand.click()
        check("writes.length===writeCount && document.querySelectorAll('#pm-style .pm-shades:not([hidden])').length===1")
        check("document.querySelector('#pm-style .pm-options').scrollWidth<=document.querySelector('#pm-style .pm-options').clientWidth+1")
        shade=shades.first.get_attribute('data-color')
        shades.first.click()
        check(f"writes.length===writeCount+1 && look().{key}==='{shade}' && look().{other}==='{original_other}'")
        check(f"'{field.input_value()}'==='{shade}' && stage.style.getPropertyValue('{css}').trim()==='{shade}'")
        expand.click()
        field.fill(custom)
        check(f"look().{key}==='{custom}' && look().{other}==='{original_other}'")
        expand.click()
        assert len(set(colors(shades)))==8 and custom not in colors(shades)
        expand.click()

    # Le nom reste cliquable en mode Dépli, sans affecter l'orateur.
    settings.locator('[data-k=fold]').check()
    ev("()=>foundry.applications.instances.get('pm-style').close()")
    ev("manager.element.style.visibility='hidden'")
    check("stage.classList.contains('fold') && slot().classList.contains('dn')")
    label=page.locator('#pm-stage .pm-slot[data-id=lysandre] .pm-nm')
    label.click()
    check("!slot().classList.contains('dn') && api.readScene().up.includes('lysandre')")
    label.click()
    check("slot().classList.contains('dn') && !api.readScene().up.length && api.readScene().speakers.join()==='lysandre'")
    # Le retrait des non-orateurs ne doit jamais faire descendre les onglets.
    ev("""async()=>{
        await api.updateScene(s=>{
            Object.assign(s.style.look,{count:2,sink:24,mirror:true});
            s.up=['lysandre','dorian'];
        });
        window.tabs=()=>Array.from(stage.querySelectorAll('.pm-slot:not(.out):not(.leave) .pm-nm'),
            el=>el.getBoundingClientRect().bottom);
    }""")
    check("tabs().length===2 && Math.abs(tabs()[0]-tabs()[1])<1 && tabs()[0]<=innerHeight")
    check("!stage.classList.contains('mirror') && look().mirror")
    check("JSON.stringify(values.data)===legacyData && JSON.stringify(values.scene.pan)===JSON.stringify(legacyScene.pan)")
    check("values.scene.style.look.layout==='slots' && look().extension===23 && look().slotW===220 && !look().foldOpen")
    ev("""async ([scene,scale])=>{
        manager.element.style.removeProperty('visibility');
        await game.settings.set(api.MOD,'playerScale',scale);
        await game.settings.set(api.MOD,'scene',scene);
    }""",original)
    assert ev('[values.scene,values.playerScale]')==original
    print(f'OK {n} contrôles des portraits en bas, réglages restaurés')

def height_checks(page):
    """Un groupe peut imposer 95 % quand la hauteur générale vaut 35 %."""
    ev=page.evaluate
    settings=page.locator('#pm-style')
    height=settings.locator('[data-k=slotH]')
    inherit=settings.locator('[data-a=inherit-height]')
    n=0
    def check(code):
        nonlocal n
        assert ev('Boolean('+code+')'), (code, ev('[api.lookOf().slotH, portraitHeight()]'))
        n+=1
    def open_settings():
        page.locator('#pm-manager [data-a=style]').click()
        settings.locator('[data-tab=vn]').click()
    def close_settings():
        ev("()=>foundry.applications.instances.get('pm-style').close()")

    original=ev("structuredClone([values.data,values.scene,values.playerScale])")
    ev("""async()=>{
        await game.settings.set(api.MOD,'playerScale',1);
        await api.updateScene(s=>{
            Object.assign(s.style.look,{slotH:35,mirror:false,dur:0,fold:false,y:0});
            s.groups=[{id:'castleblack',shown:['lysandre']}];
        });
        await api.updateData(d=>{
            Object.assign(d.groups.find(g=>g.id==='castleblack').look,{slotH:95,gap:12,extension:23});
            const panel=d.groups.find(g=>g.id==='larmes');
            panel.show='panels';
            panel.look.slotH=68;
        });
        window.portraitHeight=()=>document.querySelector('#pm-stage .pm-slot[data-id=lysandre] .pm-spr').getBoundingClientRect().height;
        window.slider=()=>document.querySelector('#pm-style [data-k=slotH]');
        window.matchesHeight=h=>+slider().value===h && slider().nextElementSibling.textContent===h+'%' &&
            Math.abs(portraitHeight()-innerHeight*h/100)<2;
        window.expectedData=structuredClone(values.data);
        window.expectedLook=expectedData.groups.find(g=>g.id==='castleblack').look;
        window.initialScene=JSON.stringify(values.scene);
        window.writeCount=writes.length;
    }""")
    open_settings()
    check("slider().dataset.owner==='castleblack' && matchesHeight(95) && writes.length===writeCount")
    assert inherit.is_visible()
    # Un vrai glissement distingue l'aperçu local de l'enregistrement au lâcher.
    b=height.bounding_box()
    y=b['y']+b['height']/2
    page.mouse.move(b['x']+b['width']-8,y)
    page.mouse.down()
    page.mouse.move(b['x']+b['width']/2,y,steps=4)
    ev("()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()))")
    ev("window.picked=+slider().value; window.previewHeight=portraitHeight()")
    check("Math.abs(picked-55)<=1 && matchesHeight(picked) && writes.length===writeCount")
    page.mouse.up()
    check("matchesHeight(picked) && portraitHeight()===previewHeight && api.lookOf().slotH===picked")
    check("writes.length===writeCount+1 && JSON.stringify(values.scene)===initialScene")
    ev("expectedLook.slotH=picked")
    check("JSON.stringify(values.data)===JSON.stringify(expectedData)")
    close_settings()
    open_settings()
    check("slider().dataset.owner==='castleblack' && matchesHeight(picked)")
    # En pause, le réglage général redevient accessible sans effacer la hauteur du groupe.
    ev("()=>api.updateScene(s=>{s.active=false})")
    check("slider().dataset.owner==='' && +slider().value===35")
    ev("()=>api.updateScene(s=>{s.active=true})")
    check("slider().dataset.owner==='castleblack' && matchesHeight(picked)")
    check("JSON.stringify(values.data)===JSON.stringify(expectedData)")

    # Si un autre MJ fait entrer un groupe pendant le glissement, le lâcher
    # ne doit changer ni l'ancien groupe, ni le nouveau, ni le réglage général.
    height.evaluate("""el=>{
        el.value=80;
        el.dispatchEvent(new Event('input',{bubbles:true}));
    }""")
    ev("()=>api.updateScene(s=>{s.groups=[{id:'millionbell',shown:['lysandre']}]})")
    ev("window.writeCount=writes.length")
    height.dispatch_event('change')
    check("slider().dataset.owner==='' && matchesHeight(35)")
    check("writes.length===writeCount && JSON.stringify(values.data)===JSON.stringify(expectedData)")
    assert not inherit.is_visible()
    # Un panneau ne pilote pas le bandeau.
    ev("""()=>api.updateScene(s=>{
        s.groups=[{id:'larmes',shown:['amara']},{id:'cour',shown:['lysandre']}];
    })""")
    check("slider().dataset.owner==='castleblack' && matchesHeight(picked)")
    ev("window.initialScene=JSON.stringify(values.scene)")
    # Même si la valeur choisie égale le réglage général, le groupe doit être mis à jour.
    height.fill('35')
    ev("expectedLook.slotH=35")
    check("matchesHeight(35) && JSON.stringify(values.data)===JSON.stringify(expectedData)")
    height.fill('63')
    check("matchesHeight(63) && api.lookOf().slotH===63")
    inherit.click()
    ev("delete expectedLook.slotH")
    check("slider().dataset.owner==='' && matchesHeight(35) && JSON.stringify(values.scene)===initialScene")
    check("JSON.stringify(values.data)===JSON.stringify(expectedData)")
    height.fill('50')
    check("matchesHeight(50) && values.scene.style.look.slotH===50 && JSON.stringify(values.data)===JSON.stringify(expectedData)")
    close_settings()
    ev("""async ([data,scene,scale])=>{
        await game.settings.set(api.MOD,'data',data);
        await game.settings.set(api.MOD,'scene',scene);
        await game.settings.set(api.MOD,'playerScale',scale);
    }""",original)
    assert ev('[values.data,values.scene,values.playerScale]')==original
    print(f'OK {n} contrôles de hauteur par groupe, réglages restaurés')

if __name__ == '__main__':
    with sync_playwright() as pl:
        browser = pl.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        for width, height in ((1080, 640), (420, 540)):
            errors = []
            page = start(browser, width, height, errors)
            checks(page)
            bottom_checks(page)
            height_checks(page)
            assert not errors, errors
            page.close()
        browser.close()
