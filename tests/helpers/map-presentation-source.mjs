import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exactSourceMatches} from './source-fingerprint.mjs';
import {restoreExactFixtureHunks} from './exact-fixture-hunks.mjs';

const mapPath='src/lua/abyss_map_ui.lua';
const bossPath='src/lua/abyss_map_boss_visuals.lua';

// Continue the reviewed 7dded1e9 Boss scroll source through the map Hotfix
// and run retirement at e40094cc, then the b298e15f viewport extraction.
const bossIdentity={
 "sha256": "aeb09a0fcb42b750d4039114c27ec092636b5655eb77261fcf36f49de191eea1",
 "gitBlob": "d59078592093cf66b053ec27c60e83fa292ba553"
};
const viewport={
 "current": {
  "sha256": "36672ad0df8af847cb573c2e30606bcac117cfb72dc31c6b561d2de7845c3485",
  "gitBlob": "102fb3fc745d3d35d7ce595e0aef8f1d431a1134"
 },
 "previous": {
  "sha256": "3f255372db9e077efbc852f7a309958433f11e0bb8824fa68cd6c6b7afd4012c",
  "gitBlob": "de1235014842ca293e08bb5462218692a71cf1eb"
 },
 "hunks": [
  {
   "at": 7,
   "count": 5,
   "before": "local Pointer = require('abyss_pointer_input')\nlocal Viewport = require('abyss_viewport')\nlocal M = {}\n-- MapRoomNode.render sizes: glyph 128*scale, MAP_CIRCLE_5 192*(scale*.95+.2)."
  },
  {
   "at": 77,
   "count": 6,
   "before": "    return x1+(x2-x1)*t+bend*4*t*(1-t)+sway,y1+(y2-y1)*t\nend\n-- STS MapEdge/MapDot: sample the centreline from the destination back,\n-- with a fixed phase and small deterministic jitter on interior strokes.\nfunction M.bossRouteDashes(x1,y1,x2,y2,seed)\n    local style=MapLayout.bossRoute\n    local dx,dy=x1-x2,y1-y2\n    local length=math.sqrt(dx*dx+dy*dy)\n    local first=style.bossReserve+style.pitch*(seed%101)/200\n    local count=1+math.floor((length-style.sourceReserve-first)/style.pitch)\n    local dashes={}\n    local slope=math.atan(-dy,-dx)\n    for i=1,count do\n        local distance=first+(i-1)*style.pitch\n        local x,y=x2+dx*distance/length,y2+dy*distance/length\n        local angle=slope\n        if i>1 and i<count then\n            seed=(seed*31+17)%997\n            local offset=(seed%11-5)*.25\n            x,y=x-dy/length*offset,y+dx/length*offset\n            angle=angle+(seed%19-9)*math.pi/180\n        end\n        local half=style.length/2\n        dashes[i]={x=x,y=y,dx=half*math.cos(angle),dy=half*math.sin(angle),angle=angle*180/math.pi}\n    end\n    return dashes\nend\n-- Clip the straight dash chords in the existing world-to-viewport transform.\nfunction M.clipBossDash(x1,y1,x2,y2,left,bottom,right,top)\n    local first,last=0,1\n    local function clip(v,d,lo,hi)\n        if math.abs(d)<1e-9 then return v>=lo and v<=hi end\n        local a,b=(lo-v)/d,(hi-v)/d\n        if a>b then a,b=b,a end\n        first,last=math.max(first,a),math.min(last,b)\n        return last>first\n    end\n    local dx,dy=x2-x1,y2-y1\n    if not clip(x1,dx,left,right) or not clip(y1,dy,bottom,top) then return end\n    return x1+first*dx,y1+first*dy,x1+last*dx,y1+last*dy\nend\nlocal function visibleBossDash(mark,scroll,v,margin)\n    local x,y=mark.x,mark.y-scroll\n    local x1,y1,x2,y2=x-mark.dx,y-mark.dy,x+mark.dx,y+mark.dy\n    local left,bottom,right,top=v.left+margin,v.bottom+margin,v.right-margin,v.top-margin\n    local minX,maxX=math.min(x1,x2),math.max(x1,x2)\n    if maxX<left or minX>right or y2<bottom or y1>top then return end\n    if minX>=left and maxX<=right and y1>=bottom and y2<=top then return x1,y1,x2,y2 end\n    return M.clipBossDash(x1,y1,x2,y2,left,bottom,right,top)\nend\nfunction M.roomInk(node, state, currentFloor)\n    local palette = Theme.color.mapCanvas"
  },
  {
   "at": 290,
   "count": 28,
   "before": "end\n\n-- Standalone root holds mapBackdrop + stage/mapPanel from mapLayout(). With\n-- options.embedded, root is the host's mapPanel and the host alone scales stage."
  },
  {
   "at": 340,
   "count": 7,
   "before": "    local embedded = options.embedded == true\n    local stage,backdrop,panel=mapControls(root,embedded)\n    local bossViewport = panel:GetChild(\"bossViewport\")\n    local bossHost, bossRing, bossOverflow, bossOriginX, bossOriginY\n    if bossViewport then\n        bossHost = child(bossViewport,\"bossInkHost\")\n        bossRing = child(bossViewport,\"bossRing\")\n        bossOverflow = child(panel,\"bossRouteOverflow\")\n        local v=Layout.viewport\n        bossOriginX,bossOriginY=(v.left+v.right)/2,(v.bottom+v.top)/2\n        bossViewport:SetAnchoredPosition(bossOriginX,bossOriginY)\n        bossViewport:SetSizeDelta(v.right-v.left,v.top-v.bottom)\n    end\n    local function fittedBoss(bossName)\n        return bossHost and MapLayout.bossInk.variants[bossName]\n    end\n    local inkSlots, inkColours, paintedBossInk\n    local function paintBossInk(art, fx)\n        if art ~= paintedBossInk then\n            if not inkSlots then\n                inkSlots, inkColours = {}, {}\n                for i = 1, MapLayout.bossInk.cap do\n                    inkSlots[i] = child(bossHost, string.format(\"ink%02d\", i - 1))\n                end\n                for i, c in ipairs(MapLayout.bossInk.palette) do inkColours[i] = colour(c[1],c[2],c[3],255) end\n            end\n            for i, image in ipairs(inkSlots) do\n                local shape = art[i]\n                if shape then\n                    image:SetImage(imageSource,shape[1])\n                    image.imageColor = inkColours[shape[2]]\n                    image:SetAnchoredPosition(shape[3],shape[4])\n                    image:SetSizeDelta(shape[5],shape[6])\n                    image:SetLocalRotation(shape[7],shape[8],shape[9])\n                end\n                image:SetVisible(shape ~= nil)\n            end\n            paintedBossInk = art\n        end\n        bossHost:SetAnchoredPosition(fx.x-bossOriginX,fx.y-bossOriginY)\n        bossHost:SetVisible(true)\n    end\n"
  },
  {
   "at": 400,
   "count": 5,
   "before": "    end\n    local function tint(control, c) control.imageColor = colour(c.r, c.g, c.b, c.a) end\n    local function pathColour(ink, opacity)\n        return colour(ink.r, ink.g, ink.b, math.floor(ink.a * opacity))\n    end\n    local visual = Theme.layout.map.presentation\n    -- STS MapEdge/MapRoomNode contract: taken ink, reachable bright, unreachable recessive.\n    local routeMarks, overflowSlots, overflowUsed = {}, {}, 0\n    local pathColours = {\n        taken = pathColour(Theme.color.node.pathTaken, visual.takenOpacity),\n        next = pathColour(Theme.color.node.reachable, visual.nextOpacity),\n        future = pathColour(Theme.color.node.path, visual.futureOpacity),\n        far = pathColour(Theme.color.node.path, visual.farFutureOpacity),\n    }\n    if bossViewport then\n        -- MapRoomNode.java sets these steady inks for all MapEdges after update.\n        local palette=Theme.color.mapCanvas\n        if not palette.available then palette=Theme.v25Battle.color.mapCanvas end\n        local active,locked=pathColour(palette.available,1),pathColour(palette.far,1)\n        pathColours={taken=active,next=active,future=locked,far=locked}\n    end\n    local function routeInk(taken,reachable,far)\n        return taken and pathColours.taken or reachable and pathColours.next or far and pathColours.far or pathColours.future\n    end\n    local function bind(name, fn)\n        local hit=child(at(name),\"hit\")"
  },
  {
   "at": 423,
   "count": 5,
   "before": "        self.observedMap, self.observedContext, self.chapter = self.map, current, chapterFor(self.map)\n        self.entryError=nil\n        routeMarks={}\n        self:cancelReturnReveal()\n        self.observedNodeId, self.observedFloor = current.currentNodeId, current.floor"
  },
  {
   "at": 453,
   "count": 4,
   "before": "            end\n        end\n    end\n\n    local function paintBossDash(dash,mark,ax,ay,bx,by,width,ink)\n        dash:SetAnchoredPosition((ax+bx)/2,(ay+by)/2)\n        dash:SetSizeDelta(math.sqrt((bx-ax)^2+(by-ay)^2),width)\n        dash.localRotationZ=mark.angle\n        dash.imageColor=ink\n        dash:SetVisible(true)\n    end\n    local function hideBossOverflow(used)\n        for i=used+1,overflowUsed do overflowSlots[i]:SetVisible(false) end\n        overflowUsed=used\n    end\n    local function paintBossRoute(control,source,target,width,ink,used)\n        local style,v=Layout.bossRoute,Layout.viewport\n        local x1,y1=worldPosition(source)\n        local x2,y2=worldPosition(target,style.lift)\n        if y2<v.bottom+self.scroll or y1>v.top+self.scroll then control:SetVisible(false);return used end\n        local key=source.id..\":\"..target.id\n        local marks=routeMarks[key]\n        if not marks then\n            marks=M.bossRouteDashes(x1,y1,x2,y2,roomSeed(key))\n            routeMarks[key]=marks\n        end\n        local slots=style.sharedSlots\n        local any=false\n        for i,mark in ipairs(marks) do\n            local ax,ay,bx,by=visibleBossDash(mark,self.scroll,v,width/2)\n            if i<=slots then\n                local dash=child(control,'routeInk'..i)\n                if ax then\n                    any=true\n                    paintBossDash(dash,mark,ax,ay,bx,by,width,ink)\n                else dash:SetVisible(false) end\n            elseif ax then\n                used=used+1\n                assert(used<=style.overflow,\"map UI Boss route capacity exceeded\")\n                local dash=overflowSlots[used] or child(bossOverflow,'dash'..used)\n                overflowSlots[used]=dash\n                paintBossDash(dash,mark,ax,ay,bx,by,width,ink)\n            end\n        end\n        if any then\n            for i=#marks+1,slots do child(control,'routeInk'..i):SetVisible(false) end\n            control:SetAnchoredPosition(0,0)\n            control:SetSizeDelta(1,width)\n            control.localRotationZ=0\n        end\n        control:SetVisible(any)\n        return used\n    end\n"
  },
  {
   "at": 488,
   "count": 5,
   "before": "    local function hideInvalidChapter()\n        cancelDrag()\n        if bossHost then bossHost:SetVisible(false);bossRing:SetVisible(false);hideBossOverflow(0) end\n        self.navigationEnabled, self.slots, self.breathing = false, {}, {}\n        at(\"title\").text, at(\"notice\").text = \"\", \"地图章节信息无效 · 请重新启程\""
  },
  {
   "at": 532,
   "count": 5,
   "before": "                local far=M.isFar(target.floor,current.floor)\n                if fit and target.type=='boss' then\n                    used=paintBossRoute(control,node,target,M.pathWidth(walked,reachable),routeInk(walked,reachable,far),used)\n                else\n                    line(control,node,target,walked,reachable,far,current.currentNodeId)"
  },
  {
   "at": 538,
   "count": 24,
   "before": "            end\n        end end\n        hideBossOverflow(used)\n        for i = edge + 1, Layout.maxEdges do at(\"edge\" .. i):SetVisible(false) end\n    end\n    local bossInkVisible, shiftedBossHits = false, {}\n    local function paintVisibleRoom(i, node, fx, floor, bossName, fit)\n        local box, state, size = fx.box, fx.state, fx.size"
  },
  {
   "at": 565,
   "count": 12,
   "before": "        local icon = child(box, \"icon\")\n        if state ~= \"available\" then fx.alpha = 1 end\n        local ring = child(box, \"ring\")\n        if fit then\n            ring:SetVisible(false)\n            ring=bossRing\n        end\n        local circled = state == 'current' or state == 'visited'\n        ring:SetVisible(circled)\n        ring.localRotationZ = fx.angle\n        if circled then\n            if fit then ring:SetAnchoredPosition(fx.x-bossOriginX,fx.y-bossOriginY) end\n            local ink = state == 'current' and Theme.color.mapCanvas.currentRing or Theme.color.mapCanvas.visitedRing\n            tint(child(ring, 'outline'), ink)\n            tint(child(ring, 'brush'), ink)\n        end\n        local iconId = fx.boss and Theme.icon.mapBoss[bossName] or Theme.icon.node[node.type]\n        icon:SetVisible(not fit)\n        if fit then\n            paintBossInk(fit, fx)\n            bossInkVisible = true\n        else icon:SetImage(imageSource, iconId) end\n        -- color: NOT_TAKEN for locked rooms, AVAILABLE ink for taken/current/available.\n        fx.colour = colour\n        -- TASK-4.13: on the dark canvas, taken rooms share the gold path ink and\n        -- unreachable rooms recede by opacity, so current/visited/next read at a glance.\n        fx.ink = M.roomInk(node, state, floor)\n        M.paintRoom(fx)"
  },
  {
   "at": 578,
   "count": 8,
   "before": "        child(box,'emeraldLabel'):SetVisible(node.hasEmeraldKey==true)\n        local hit = child(box, \"hit\")\n        local hitVisible=true\n        if fit then\n            local v,r=Layout.viewport,size/2\n            local left,right=math.max(v.left,fx.x-r),math.min(v.right,fx.x+r)\n            local bottom,top=math.max(v.bottom,fx.y-r),math.min(v.top,fx.y+r)\n            hitVisible=right>left and top>bottom\n            if hitVisible then\n                local x,y=(left+right)/2-fx.x,(bottom+top)/2-fx.y\n                hit:SetAnchoredPosition(x,y)\n                hit:SetSizeDelta(right-left,top-bottom)\n                shiftedBossHits[hit]=(x~=0 or y~=0) and true or nil\n            end\n        else\n            if shiftedBossHits[hit] then hit:SetAnchoredPosition(0,0);shiftedBossHits[hit]=nil end\n            hit:SetSizeDelta(size,size)\n        end"
  },
  {
   "at": 590,
   "count": 27,
   "before": "        if clickable then self.breathing[#self.breathing + 1] = box end\n    end\n    local function paintMapRoom(i, current, bossName, bossArt)\n        local box, node = at(\"node\" .. i), current.nodes[i]\n        local visible = false\n        if node and node.roomKind ~= 'boss_treasure' then\n            local size = node.type == \"boss\" and Theme.layout.map.bossNode or Theme.layout.map.node\n            local fit=node.type=='boss' and bossArt\n            local x,y=worldPosition(node,fit and Layout.bossRoute.lift or 0)\n            y=y-self.scroll\n            local state = roomState(node, current.currentNodeId)\n            local fx = self.roomFx[node.id] or newRoomFx(node.id)\n            self.roomFx[node.id] = fx\n            -- A newly selected room adds a rotated ring. Retire its reachable\n            -- pulse first so focus never culls that ring at the first row.\n            if state == \"current\" and fx.state ~= state then fx.scale = Sts.baseScale end\n            fx.state,fx.size,fx.box,fx.x,fx.y,fx.emerald=state,size,box,x,y,node.hasEmeraldKey\n            fx.boss = node.type == 'boss'\n            fx.hovered,fx.pressed=false,false\n            fx.fittedRing=fit and bossRing or nil\n            if fit then\n                local v,r=Layout.viewport,MapLayout.bossInk.size/2\n                if state=='current' or state=='visited' then r=math.max(r,M.roomRadius(fx)) end\n                visible=x+r>v.left and x-r<v.right and y+r>v.bottom and y-r<v.top\n            else visible=roomVisible(fx,Layout.viewport) end\n            fx.visible=visible"
  },
  {
   "at": 654,
   "count": 5,
   "before": "        bossInkVisible = false\n        for i = 1, Layout.maxNodes do paintMapRoom(i,current,name,fit) end\n        if bossHost and not bossInkVisible then bossHost:SetVisible(false);bossRing:SetVisible(false) end\n        self:update(0)\n    end"
  },
  {
   "at": 667,
   "count": 15,
   "before": "        self.scale = scale\n        return true\n    end\n    function self.update(_, dt)"
  },
  {
   "at": 707,
   "count": 5,
   "before": "        local visibilityChanged=false\n        for _, fx in ipairs(self.activeFx or {}) do\n            do\n                local previousScale=fx.scale\n                if fx.state == \"available\" and not self.reducedMotion then oscillate(fx, dt)\n                elseif fx.state == \"available\" then fx.alpha, fx.scale = 1, .91\n                else fx.scale = scaleLerpSnap(fx.scale, Sts.baseScale, dt) end\n                -- Static rooms have no animation after the lerp snaps. A full\n                -- render still owns repaint after scroll/show/rebind. Avoid\n                -- resubmitting their unchanged colour on every stable frame.\n                if fx.visible and (fx.state==\"available\" or fx.scale~=previousScale) then M.paintRoom(fx)end\n                if dt>0 and not fx.fittedRing and roomVisible(fx,Layout.viewport)~=fx.visible then visibilityChanged=true end\n            end\n        end\n        if visibilityChanged then self:render()end"
  }
 ]
};
const hotfix={
 "current": {
  "sha256": "3f255372db9e077efbc852f7a309958433f11e0bb8824fa68cd6c6b7afd4012c",
  "gitBlob": "de1235014842ca293e08bb5462218692a71cf1eb"
 },
 "previous": {
  "sha256": "698a22b388fa5a48c01a8a9cb4f918011142338380eeee626f3a819e36eb185b",
  "gitBlob": "32f1b508c1d4c3097764f8fc581cd4b17fab515b"
 },
 "hunks": [
  {
   "at": 902,
   "count": 9,
   "before": "        if not enabled then\n            cancelDrag()\n            -- A covering deck already gates all map input and retains the map's\n            -- drawing. Repaint the navigation state when the map is uncovered.\n            if retainBackdrop and not self.visible then self.navigationEnabled=false;return end\n        end\n        -- An explicit coordinator grant acknowledges any external map advance."
  },
  {
   "at": 926,
   "count": 10,
   "before": "        self.visible = visible root:SetVisible(visible or retainPage==true)\n        if visible and not (retainPosition and atPaintedPosition()) then self:focusCurrent(false, renderByHost) end\n    end\n    function self.matchesEntryContext(_,context)"
  }
 ]
};

function uniformSource(raw){
 const text=Buffer.isBuffer(raw)?raw.toString('utf8'):raw;
 if(typeof text!=='string'||Buffer.isBuffer(raw)&&!Buffer.from(text).equals(raw))return;
 const lf=text.replaceAll('\r\n','\n');
 if(lf.includes('\r')||text!==lf&&text!==lf.replaceAll('\n','\r\n'))return;
 return {lf,crlf:lf!==text};
}

function restore(source,{current,previous,hunks}){
 const lines=source.split('\n');
 const proof=hunks.map(({at,count,before})=>({at,before,after:lines.slice(at,at+count).join('\n')}));
 const prior=restoreExactFixtureHunks({path:mapPath,afterSha256:current.sha256,beforeSha256:previous.sha256,hunks:proof},mapPath,source);
 assert(exactSourceMatches(prior,previous),'exact previous map presentation source');
 return prior;
}

export function beforeMapPresentation(path,raw,{readSource=owner=>readFileSync(owner)}={}){
 if(path!==mapPath)return raw;
 const text=uniformSource(raw);
 if(!text)return raw;
 let prior=text.lf;
 if(exactSourceMatches(prior,viewport.current)){
  let owner;
  try{owner=uniformSource(readSource(bossPath));}
  catch(error){assert.fail('missing map Boss viewport owner: '+String(error?.message??error));}
  assert(owner&&exactSourceMatches(owner.lf,bossIdentity),'invalid map Boss viewport owner: '+bossPath);
  prior=restore(prior,viewport);
 }
 if(exactSourceMatches(prior,hotfix.current))prior=restore(prior,hotfix);
 if(prior===text.lf)return raw;
 const result=text.crlf?prior.replaceAll('\n','\r\n'):prior;
 return Buffer.isBuffer(raw)?Buffer.from(result):result;
}
