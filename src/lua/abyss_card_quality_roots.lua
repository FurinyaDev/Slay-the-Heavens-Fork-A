-- Permanent slot handles keep their original draw order and input identity.
local M={}
local slots=setmetatable({},{__mode='k'})
function M.bind(box,slot)
    slots[box]=slot
end
function M.get(box,name)
    local slot=slots[box]
    return slot and slot.roots[name] or box:GetChild(name)
end
function M.ensure(box)
    local slot=slots[box]
    if slot then assert(slot.ensure(),'card quality material creation failed') end
end
function M.release(box)
    local slot=slots[box]
    return not slot or slot.release()
end
return M
