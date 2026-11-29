// Project only exact reviewed card and deck writers into the v2.2.0
// predecessor. Descending offsets address lines in the candidate source.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=text=>createHash('sha256').update(text).digest('hex');
const changes=new Map([
 ['src/lua/abyss_card_skin.lua',{
  after:'0fa7bcb1f97ac21c2504040db10db978a315b2a14905b425db5c42bf7d6d4be6',
  before:'6ed79b9a09a85782f448f0a20db9c38002ff6d83cd405f80e987e56753fbbf1a',
  inverse:[
   [507, 1, []],
   [502, 0, ["    referencePortrait(state,definition,tint)\n"]],
   [495, 6, ["    referenceKind(state,definition,look.templateKind,look.templateMaterials)\n"]],
   [479, 1, ["    local profiles=Theme.officialAssets.stsCardReference.geometry.frameProfiles\n"]],
   [280, 1, []],
   [238, 1, []],
   [215, 1, []],
   [175, 1, ["    for _,part in ipairs(banner:GetChildren())do collectReferenceLeaves(part,state.banner[part.name=='front'and'front'or'fold'])end\n"]],
   [172, 2, ["    local plaque=root:GetChild('plaqueFace');state.materials.plaque={plaque}\n", "    local bodyKinds={bodyFit='outer',paperWell='body',topBevel='shade',leftBevel='shade',rightBevel='outer',bottomBevel='outer',innerLight='bevel',cornerBevel='bevel'}\n", "    for _,part in ipairs(back:GetChild('body'):GetChildren())do\n", "        local key=bodyKinds[part.name];state.bodyMaterials[key]=state.bodyMaterials[key]or{};collectReferenceLeaves(part,state.bodyMaterials[key])\n", "    end\n"]],
   [169, 2, ["    local back=parts and parts.AbyssDeckBrowserBack or box:GetChild('stsReferenceBack')\n", "    discoverReferencePortraits(state,back:GetChild('portraits'))\n"]],
   [162, 2, ["    if state then return state end\n", "    state={root=root,groups={},materials={},wells={},banner={front={},fold={}},bodyMaterials={},frameParts={}}\n"]],
   [160, 1, []],
   [136, 20, ["            state.frameParts[i]=part;state.materials.frame[i]=part\n"]],
   [129, 1, ["    local capacity=#Theme.officialAssets.stsCardReference.geometry.frameProfiles.power\n"]],
   [89, 17, ["    return referenceRoot(box)and Theme.officialAssets.stsCardReference.geometry or nil\n"]],
   [77, 11, []],
   [71, 2, ["    if root==nil then\n", "        local ok,value=pcall(box.GetChild,box,'stsReferenceChrome')\n"]],
   [69, 1, []],
   [63, 1, []],
   [2, 1, []],
  ],
 }],
 ['src/lua/abyss_deck_ui.lua',{
  after:'8bb36fa734129fa1c4d3b681fa73f7c98570723ce605a3893cafed1ef81a2de7',
  before:'0b263921e73c8c0f3ce27c71db22c355855f5e3bec9d74d658ed6d3349036710',
  inverse:[
   [1195, 3, ["        local hit=root:GetChild('sort'..mode):GetChild('hit')\n"]],
   [1052, 1, ["            for _,name in ipairs({'pileChrome','pileReturn'})do root:GetChild(name):SetVisible(false)end\n"]],
   [1049, 1, ["        root:GetChild('veil'):SetVisible(true)\n"]],
   [1046, 2, ["        if pileGrid then pileGrid:SetVisible(false) end\n", "        root:GetChild('header'):SetVisible(true)\n"]],
   [1042, 1, ["        details:SetVisible(false);detailHit:SetVisible(false)\n"]],
   [1040, 1, ["        upgradePreview:SetVisible(false)\n"]],
   [1025, 1, ["            if empty then empty:SetVisible(false) end\n"]],
   [1021, 2, ["            self.savedPage={entry=self.entry,battle=self.pileKind and self.battle,page=self.pageIndex}\n", "            pool:cancel()\n"]],
   [978, 4, []],
   [908, 13, ["        paintDeckOpening(choice,pileKind,cards)\n", "        paintDeckClosing(choice)\n"]],
   [903, 2, ["        upgradePreview:SetVisible(false)\n", "        grid:SetVisible(not self.paged);details:SetVisible(false);detailHit:SetVisible(false)\n"]],
   [889, 1, ["        if Theme.presentationProfile=='official-assets-first' then root:GetChild('pileChrome'):GetChild('empty'):SetVisible(self.browserShell and #cards==0)end\n"]],
   [888, 0, ["        self.paged=pool~=nil and choice==nil\n", "        if self.paged and not self.previewInfo then self:syncRun(run) end\n"]],
   [884, 1, ["            cards,catalog=permanentOrChoiceCards(run,choice)\n"]],
   [878, 2, []],
   [871, 1, ["        root:GetChild('header'):SetVisible(not self.browserShell)\n", "    end\n", "    local function paintDeckOpening(choice,pileKind,cards)\n", "        local prompts=choicePrompts(choice)\n", "        self.listTitle=browserHeading(pileKind)..\" · \"..#cards..\" 张\"\n", "        if self.browseEnabled then projectCards() end\n", "        root:GetChild(\"title\").text = choice and prompts[choice.op] or self.listTitle\n", "        if Theme.presentationProfile=='official-assets-first' then\n", "            root:GetChild('pileReturn'):SetVisible(self.browserShell)\n", "        end\n", "        if self.multiple then root:GetChild('title').text=root:GetChild('title').text..' · 已选'..#choice.selected..(choice.required and '/'..choice.required or '') end\n", "    end\n", "    local function paintDeckClosing(choice)\n", "        root:GetChild(\"close\"):SetVisible(not choice or self.multiple == true or self.optional==true)\n", "        if self.browserShell then root:GetChild('close'):SetVisible(false)end\n", "        local close=root:GetChild('close'):GetChild('hit')\n", "        close.interactable=not choice or self.optional==true or self.multiple and (not choice.required or #choice.selected==choice.required) or false;close.raycastTarget=close.interactable\n", "        for _,state in ipairs({'normal','hover','pressed','disabled'}) do close:GetChild(state):GetChild('label').text=self.optional and '跳过' or self.multiple and '确认选择' or '关闭' end\n"]],
   [868, 2, ["            local chrome=root:GetChild('pileChrome')\n", "            chrome:SetVisible(self.browserShell)\n", "            root:GetChild('veil'):SetVisible(not self.browserShell)\n"]],
   [865, 2, ["        browserGrid:SetVisible(not self.paged and grid==browserGrid)\n", "        if pileGrid then pileGrid:SetVisible(not self.paged and grid==pileGrid) end\n"]],
   [776, 12, []],
   [771, 1, ["        if empty then empty:SetVisible(#cards==0) end\n"]],
   [753, 6, ["        previousHit.interactable,previousHit.raycastTarget=before,before\n", "        nextHit.interactable,nextHit.raycastTarget=after,after\n", "        pageHint.text='第 '..page..'/'..pages..' 页 · '..total..' 张'\n"]],
   [748, 3, ["        previousControl:SetVisible(shown)\n", "        nextControl:SetVisible(shown)\n", "        pageHint:SetVisible(shown)\n"]],
   [704, 1, []],
   [699, 1, []],
   [658, 4, []],
   [653, 1, ["                base or false,not not self.pileView,text}}\n"]],
   [649, 1, []],
   [640, 5, []],
   [639, 0, ["        local definition=Combat.cardDefinition(battle or {catalog=self.catalog},instance)\n"]],
   [637, 1, ["    local function browserModel(instance)\n"]],
   [358, 2, ["        heading:SetVisible(legacySort==true)\n", "        if legacySort then heading.text=self.listTitle end\n"]],
   [345, 12, ["        description:SetVisible(active==true)\n", "        if active then description.text=browseDescriptions[self.pileKind or 'deck'] end\n", "        rarityTip:SetVisible(active==true and self.pileKind=='draw' and not frozenEye(self.run))\n", "        root:GetChild('title'):SetVisible(not sorting and not self.browserShell and not self.cardDetail)\n", "        NativeGrid.paintPileHeading(root,self,active,pileNames)\n", "        local heading=root:GetChild('browseTitle')\n"]],
   [343, 1, ["        deckSort:SetVisible(showSort)\n"]],
   [331, 2, ["                local label=sortNames[mode]..(selected and (self.sortAscending and ' ↑' or ' ↓') or '')\n"]],
   [324, 3, ["            local control=root:GetChild('sort'..mode)\n"]],
   [320, 1, []],
   [303, 3, ["        local role=self.previewInfo and self.previewInfo.id or self.run.character\n"]],
   [299, 2, []],
   [263, 2, []],
   [249, 8, ["    local pool,browserRun\n"]],
   [192, 13, []],
   [190, 1, ["    return cards,catalog\n"]],
   [180, 2, ["    if not choice then return Combat.copy(run.deck),catalog end\n", "    if choice.cards then return Combat.copy(choice.cards),catalog end\n"]],
   [173, 6, ["    for _,status in ipairs(run.data.statuses and run.data.statuses.statuses or {})do catalog.statuses[status.id]=status end\n", "    for _,card in ipairs(run.data.cards.cards) do catalog.cards[card.id]=card end\n"]],
   [171, 1, ["local function permanentOrChoiceCards(run,choice)\n"]],
  ],
 }],
]);
export function beforeCardQuality(path,source){
 const change=changes.get(path);
 if(!change||typeof source!=='string')return source;
 const current=source.replaceAll('\r\n','\n');
 if(current.includes('\r')||(source!==current&&source!==current.replaceAll('\n','\r\n'))||hash(current)!==change.after)return source;
 const lines=current.match(/[^\n]*\n|[^\n]+$/g);
 for(const [start,removed,prior]of change.inverse)lines.splice(start,removed,...prior);
 const previous=lines.join('');
 assert.equal(hash(previous),change.before,'pre-quality source: '+path);
 return source.includes('\r\n')?previous.replaceAll('\n','\r\n'):previous;
}

// Keep linked observations in their original epoch before projecting either
// file. Older callers may already supply both predecessor sources.
export function cardQualityReader(path,source,read){
 const observations=new Map();
 const current=beforeCardQuality(path,source)!==source;
 if(current){
  observations.set(path,source.replaceAll('\r\n','\n'));
  for(const owner of changes.keys())observe(owner,'utf8');
 }
 return observe;
 function observe(owner,encoding){
  const raw=read(owner,encoding??'utf8');
  if(!changes.has(owner))return raw;
  const prior=beforeCardQuality(owner,raw);
  if(current)assert.notEqual(prior,raw,'card quality linked owner identity: '+owner);
  const observed=typeof raw==='string'?raw.replaceAll('\r\n','\n'):raw;
  if(observations.has(owner))assert.equal(observed,observations.get(owner),'card quality linked owner identity: '+owner);
  else observations.set(owner,observed);
  return prior;
 }
}
