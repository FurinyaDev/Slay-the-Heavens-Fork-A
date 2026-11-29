-- The fixed face owns its input, labels and authored layer order. Only the
-- frame and background inside its two exclusive mount points are transient.
local Roots=require('abyss_card_quality_roots')
local Skin=require('abyss_card_skin')
local Display=require('abyss_card_display')
local M={}

function M.new(port,onRelease)
    local owner,slots={},{}
    local handles=setmetatable({},{__mode='k'})
    local generation,scope=0,nil
    local function key(box)return box.id or box end

    local function release(slot)
        if slot.box.alive==false then
            -- The engine already destroyed the entire grid item and its children.
            Roots.unbind(slot.box,slot)
            handles[slot.box],slots[slot.id]=nil,nil
            onRelease(slot.box)
            return
        end
        Skin.resetReference(slot.box)
        Display.resetReference(slot.box)
        for _,mount in ipairs(slot.mounts)do
            -- A failed instantiate can attach before it throws. Recover every
            -- child of these exclusively owned, generated-empty mounts.
            for _,root in ipairs(mount:GetChildren())do
                assert(port.destroy(root)~=false,'room card material destruction rejected')
            end
            assert(#mount:GetChildren()==0,'room card material still attached')
        end
        Roots.unbind(slot.box,slot)
        handles[slot.box],slots[slot.id]=nil,nil
        onRelease(slot.box)
    end
    function owner:drop(box)
        local slot=handles[box] or box.alive~=false and slots[key(box)]
        if slot then release(slot) end
    end
    function owner:touch(box)
        local slot=slots[key(box)]
        if slot then slot.generation=generation end
    end
    function owner:ensure(box,grid)
        local id=key(box)
        local tier,parts=port.readOnlyParts()
        assert(tier and parts and #parts==2,'unbound room card materials')
        local slot=slots[id]
        if slot and slot.box.alive~=false and slot.ready and slot.tier==tier then slot.generation=generation;return end
        if slot then release(slot) end
        slot={id=id,box=box,tier=tier,grid=grid,generation=generation,mounts={},roots={}}
        for i,part in ipairs(parts)do
            local mount=assert(box:GetChild(part.role),'missing room card material mount')
            assert(#mount:GetChildren()==0,'occupied room card material mount')
            slot.mounts[i]=mount
        end
        handles[box],slots[id]=slot,slot
        local ok,reason=pcall(function()
            for i,part in ipairs(parts)do
                local mount=slot.mounts[i]
                local root=assert(port.createReadOnlyPart(mount,part))
                local attached=mount:GetChildren()
                assert(#attached==1 and Roots.same(attached[1],root),'room card material identity mismatch')
                slot.roots[part.role]=root
            end
        end)
        if not ok then release(slot);error(reason,0) end
        Roots.bind(box,slot)
        slot.ready=true
    end
    function owner:switch(nextScope)
        if scope~=nextScope then
            for _,slot in pairs(slots)do if not slot.grid then release(slot) end end
            scope=nextScope
        end
    end
    function owner:beginRender()generation=generation+1 end
    function owner:finishRender()
        for _,slot in pairs(slots)do
            if not slot.grid and slot.generation~=generation then release(slot) end
        end
    end
    function owner:clear()
        for _,slot in pairs(slots)do release(slot) end
    end
    return owner
end
return M
