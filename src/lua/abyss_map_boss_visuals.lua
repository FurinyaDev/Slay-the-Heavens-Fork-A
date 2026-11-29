-- Native Boss art and extended routes share the same clipped map viewport.
local MapLayout = require('abyss_map_layout')
local M = {}
local function child(control,name)
    return assert(control:GetChild(name), "missing map UI control " .. name)
end

-- STS MapEdge/MapDot: sample the centreline from the destination back,
-- with a fixed phase and small deterministic jitter on interior strokes.
function M.bossRouteDashes(x1,y1,x2,y2,seed)
    local style=MapLayout.bossRoute
    local dx,dy=x1-x2,y1-y2
    local length=math.sqrt(dx*dx+dy*dy)
    local first=style.bossReserve+style.pitch*(seed%101)/200
    local count=1+math.floor((length-style.sourceReserve-first)/style.pitch)
    local dashes={}
    local slope=math.atan(-dy,-dx)
    for i=1,count do
        local distance=first+(i-1)*style.pitch
        local x,y=x2+dx*distance/length,y2+dy*distance/length
        local angle=slope
        if i>1 and i<count then
            seed=(seed*31+17)%997
            local offset=(seed%11-5)*.25
            x,y=x-dy/length*offset,y+dx/length*offset
            angle=angle+(seed%19-9)*math.pi/180
        end
        local half=style.length/2
        dashes[i]={x=x,y=y,dx=half*math.cos(angle),dy=half*math.sin(angle),angle=angle*180/math.pi}
    end
    return dashes
end
-- Clip the straight dash chords in the existing world-to-viewport transform.
function M.clipBossDash(x1,y1,x2,y2,left,bottom,right,top)
    local first,last=0,1
    local function clip(v,d,lo,hi)
        if math.abs(d)<1e-9 then return v>=lo and v<=hi end
        local a,b=(lo-v)/d,(hi-v)/d
        if a>b then a,b=b,a end
        first,last=math.max(first,a),math.min(last,b)
        return last>first
    end
    local dx,dy=x2-x1,y2-y1
    if not clip(x1,dx,left,right) or not clip(y1,dy,bottom,top) then return end
    return x1+first*dx,y1+first*dy,x1+last*dx,y1+last*dy
end
local function visibleBossDash(mark,scroll,v,margin)
    local x,y=mark.x,mark.y-scroll
    local x1,y1,x2,y2=x-mark.dx,y-mark.dy,x+mark.dx,y+mark.dy
    local left,bottom,right,top=v.left+margin,v.bottom+margin,v.right-margin,v.top-margin
    local minX,maxX=math.min(x1,x2),math.max(x1,x2)
    if maxX<left or minX>right or y2<bottom or y1>top then return end
    if minX>=left and maxX<=right and y1>=bottom and y2<=top then return x1,y1,x2,y2 end
    return M.clipBossDash(x1,y1,x2,y2,left,bottom,right,top)
end

function M.new(panel,layout,colour,imageSource,seedFor)
    local viewport = panel:GetChild("bossViewport")
    if not viewport then return end
    local host = child(viewport,"bossInkHost")
    local ring = child(viewport,"bossRing")
    local overflow = child(panel,"bossRouteOverflow")
    local viewportBounds = layout.viewport
    local originX,originY = (viewportBounds.left+viewportBounds.right)/2,(viewportBounds.bottom+viewportBounds.top)/2
    viewport:SetAnchoredPosition(originX,originY)
    viewport:SetSizeDelta(viewportBounds.right-viewportBounds.left,viewportBounds.top-viewportBounds.bottom)
    local self = {ring=ring}

    function self.art(_,name)
        return MapLayout.bossInk.variants[name]
    end
    function self.placeRing(_,fx)
        ring:SetAnchoredPosition(fx.x-originX,fx.y-originY)
    end
    function self.hideInk(_)
        host:SetVisible(false)
        ring:SetVisible(false)
    end

    function self.roomVisible(_,fx,roomRadius)
        local bounds,r = layout.viewport,MapLayout.bossInk.size/2
        if fx.state=='current' or fx.state=='visited' then r=math.max(r,roomRadius(fx)) end
        local x,y = fx.x,fx.y
        return x+r>bounds.left and x-r<bounds.right and y+r>bounds.bottom and y-r<bounds.top
    end
    local shiftedHits = {}
    function self.fitHit(_,hit,fx)
        local bounds,r = layout.viewport,fx.size/2
        local left,right = math.max(bounds.left,fx.x-r),math.min(bounds.right,fx.x+r)
        local bottom,top = math.max(bounds.bottom,fx.y-r),math.min(bounds.top,fx.y+r)
        if not (right>left and top>bottom) then return false end
        local x,y = (left+right)/2-fx.x,(bottom+top)/2-fx.y
        hit:SetAnchoredPosition(x,y)
        hit:SetSizeDelta(right-left,top-bottom)
        shiftedHits[hit] = (x~=0 or y~=0) and true or nil
        return true
    end
    function self.restoreHit(_,hit)
        if not shiftedHits[hit] then return end
        hit:SetAnchoredPosition(0,0)
        shiftedHits[hit] = nil
    end

    local inkSlots, inkColours, paintedBossInk
    function self.paintInk(_,art,fx)
        if art ~= paintedBossInk then
            if not inkSlots then
                inkSlots, inkColours = {}, {}
                for i = 1, MapLayout.bossInk.cap do
                    inkSlots[i] = child(host, string.format("ink%02d", i - 1))
                end
                for i, c in ipairs(MapLayout.bossInk.palette) do inkColours[i] = colour(c[1],c[2],c[3],255) end
            end
            for i, image in ipairs(inkSlots) do
                local shape = art[i]
                if shape then
                    image:SetImage(imageSource,shape[1])
                    image.imageColor = inkColours[shape[2]]
                    image:SetAnchoredPosition(shape[3],shape[4])
                    image:SetSizeDelta(shape[5],shape[6])
                    image:SetLocalRotation(shape[7],shape[8],shape[9])
                end
                image:SetVisible(shape ~= nil)
            end
            paintedBossInk = art
        end
        host:SetAnchoredPosition(fx.x-originX,fx.y-originY)
        host:SetVisible(true)
    end

    local routeMarks, overflowSlots, overflowUsed = {}, {}, 0
    function self.resetRoutes(_)
        routeMarks = {}
    end
    local function paintBossDash(dash,mark,ax,ay,bx,by,width,ink)
        dash:SetAnchoredPosition((ax+bx)/2,(ay+by)/2)
        dash:SetSizeDelta(math.sqrt((bx-ax)^2+(by-ay)^2),width)
        dash.localRotationZ=mark.angle
        dash.imageColor=ink
        dash:SetVisible(true)
    end
    function self.hideOverflow(_,used)
        for i=used+1,overflowUsed do overflowSlots[i]:SetVisible(false) end
        overflowUsed=used
    end
    function self.paintRoute(_,control,source,target,width,ink,used,mapState,worldPosition)
        local style,v=layout.bossRoute,layout.viewport
        local x1,y1=worldPosition(source)
        local x2,y2=worldPosition(target,style.lift)
        if y2<v.bottom+mapState.scroll or y1>v.top+mapState.scroll then control:SetVisible(false);return used end
        local key=source.id..":"..target.id
        local marks=routeMarks[key]
        if not marks then
            marks=M.bossRouteDashes(x1,y1,x2,y2,seedFor(key))
            routeMarks[key]=marks
        end
        local slots=style.sharedSlots
        local any=false
        for i,mark in ipairs(marks) do
            local ax,ay,bx,by=visibleBossDash(mark,mapState.scroll,v,width/2)
            if i<=slots then
                local dash=child(control,'routeInk'..i)
                if ax then
                    any=true
                    paintBossDash(dash,mark,ax,ay,bx,by,width,ink)
                else dash:SetVisible(false) end
            elseif ax then
                used=used+1
                assert(used<=style.overflow,"map UI Boss route capacity exceeded")
                local dash=overflowSlots[used] or child(overflow,'dash'..used)
                overflowSlots[used]=dash
                paintBossDash(dash,mark,ax,ay,bx,by,width,ink)
            end
        end
        if any then
            for i=#marks+1,slots do child(control,'routeInk'..i):SetVisible(false) end
            control:SetAnchoredPosition(0,0)
            control:SetSizeDelta(1,width)
            control.localRotationZ=0
        end
        control:SetVisible(any)
        return used
    end

    return self
end
return M
