-- Install the same generated card templates that the production entry binds
-- before constructing GameUI. The existing fixtures own the monster setup.
local F=dofile('tests/lua/support/game_ui_fixture.lua')
local GameUI=require('abyss_game_ui')
local Factory=require('abyss_card_quality_factory')
local binding=require('abyss_card_quality_binding')
local templates={}
for _,parts in pairs(assert(binding.tiers))do
    for _,part in ipairs(parts)do templates[part.templateIndex]=part.name end
end
local native=F.deckBrowser()
local function instantiate(index,parent,name)
    assert(templates[index]==name,'wrong refined quality material binding')
    return native.create(parent,{name=name})
end
return function(fixture)
    local original=GameUI.new
    GameUI.new=function(root,data,presentation,click,platform)
        assert(not platform.visualQualityFactory)
        platform.visualQualityFactory=Factory.new(root,instantiate,native.destroy,binding)
        return original(root,data,presentation,click,platform)
    end
    local ok,reason=xpcall(dofile,debug.traceback,fixture)
    GameUI.new=original
    if not ok then error(reason,0)end
end
