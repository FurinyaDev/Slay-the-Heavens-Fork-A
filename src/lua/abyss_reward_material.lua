-- The preset button owns the four interactive states. Their gold bags are
-- identical passive art. Mount all four before publishing the first row.
local Batches=require('abyss_title_material')
local M={}
local function row(stage,name,part,instantiate,destroy)
    local groups={}
    for _,state in ipairs({'normal','hover','pressed','disabled'})do
        groups[#groups+1]={path={'battlePanel',name,state,'rewardIcon'},parts={part}}
    end
    return Batches.new(stage,{groups=groups},instantiate,destroy)
end
function M.new(stage,part,instantiate,destroy)
    if not part then return end
    local owners={}
    for _,name in ipairs({'goldReward','stolenGold'})do owners[name]=row(stage,name,part,instantiate,destroy)end
    local page=false
    local material={}
    function material:setPage(value)
        page=value
        if not page then
            for _,owner in pairs(owners)do owner:request(false)end
        end
    end
    function material:setRow(name,show)
        local owner=owners[name]
        if not owner then return end
        owner:request(page and show)
        if page and show then
            owner:step();owner:step()
        end
    end
    function material:ready()
        for name,owner in pairs(owners)do
            local ok,why,cursor=owner:ready()
            if not ok then return false,why,name..':'..cursor end
        end
        return true
    end
    function material:release()
        page=false
        local clean=true
        for _,owner in pairs(owners)do clean=owner:release() and clean end
        return clean
    end
    return material
end
return M
