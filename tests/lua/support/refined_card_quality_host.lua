-- Install the same generated card templates that the production entry binds
-- before constructing GameUI. The existing fixtures own the monster setup.
local F=dofile('tests/lua/support/game_ui_fixture.lua')
local GameUI=require('abyss_game_ui')
local Factory=require('abyss_card_quality_factory')
local binding=require('abyss_card_quality_binding')
local templates={}
for _,parts in pairs(binding.tiers or {})do
    for _,part in ipairs(parts)do templates[part.templateIndex]=part.name end
end
local native=F.deckBrowser()
local M={}
local function installFill(control)
    if control.kind=='image' then
        function control:SetFillHorizontal(direction,amount) self.enableMask=true;self.fill={direction,amount} end
        function control:SetFillUnused() self.enableMask=false;self.fill=nil end
    end
    for _,child in ipairs(control:GetChildren())do installFill(child)end
end
function M.instantiate(index,parent,expected)
    local name=templates[index]
    if expected then assert(name==expected,'wrong refined quality material binding')end
    if not name then return end
    local box=native.create(parent,{name=name})
    installFill(box)
    return box
end
function M.withGameUI(execute)
    assert(binding.tiers,'missing generated refined quality binding')
    local original=GameUI.new
    GameUI.new=function(root,data,presentation,click,platform)
        assert(not platform.visualQualityFactory)
        platform.visualQualityFactory=Factory.new(root,M.instantiate,native.destroy,binding)
        return original(root,data,presentation,click,platform)
    end
    local ok,reason=xpcall(execute,debug.traceback)
    GameUI.new=original
    if not ok then error(reason,0)end
end
return M
