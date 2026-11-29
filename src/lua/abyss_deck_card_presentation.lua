-- Read-only rules text, appearance projection and painting for deck cards.
local Combat=require('abyss_combat')
local CardDisplay=require('abyss_card_display')
local CardSkin=require('abyss_card_skin')
local Browser=require('abyss_deck_browser')
local typeNames=require('abyss_deck_grid').typeNames
local Theme=require('abyss_theme')
local M={}
local noPlayPreview={}

-- Live combat adapters change effects, costs and playability, not printed grouping.
function M.printedField(printed,instance,field)
    local upgraded=instance.upgraded and printed.upgrade
    if upgraded and upgraded[field]~=nil then return upgraded[field] end
    return printed[field]
end

function M.body(pileKind,display,definition,instance,battle)
    if not battle then return CardDisplay.permanentText(display,definition,instance) end
    -- V4 simulations require a hand card; a pile still gets live rules text.
    local preview=pileKind and definition.originalV4 and noPlayPreview
        or Combat.cardPreview(battle,instance,nil,definition)
    return CardDisplay.combatText(display,definition,instance,preview,battle)
end

local function sameCard(a,b)
    -- A freshly copied table field requires another projection.
    for key,value in pairs(a)do if b[key]~=value then return false end end
    for key in pairs(b)do if a[key]==nil then return false end end
    return true
end

local function permanentInput(display)
    return {display.name,display.text or false,display.upgradeText or false,
        display.combatText or false,display.upgradeCombatText or false}
end

local function warmModel(previous,catalog,display,input,instance)
    return previous and previous.catalog==catalog and previous.display==display
        and Browser.sameLook(previous.copyInput,input) and sameCard(previous.instance,instance)
end

local function look(deck,definition,display,instance,base,text)
    return {definition.id,definition.type,definition.rarity or false,definition.color or false,
        definition.originalV4 and definition.originalV4.role or false,display.name,not not instance.upgraded,
        definition.repeatable and (instance.upgrades or 1) or false,definition.cost,definition.costMode or false,
        base or false,not not deck.pileView,not not deck.browserShell,text}
end

function M.browserModel(deck,presentation,instance,previous)
    local battle=deck.pileKind and deck.battle
    local display=assert(presentation[instance.cardId],'missing browser presentation')
    local input=not battle and permanentInput(display)
    if not battle and warmModel(previous,deck.catalog,display,input,instance) then return previous end
    local definition=Combat.cardDefinition(battle or {catalog=deck.catalog},instance)
    local printed=deck.catalog.cards[instance.cardId]
    local base=M.printedField(printed,instance,'cost')
    local text=M.body(deck.pileKind,display,definition,instance,battle)
    return {definition=definition,display=display,instance=instance,text=text,base=base,
        catalog=not battle and deck.catalog,copyInput=input,
        look=look(deck,definition,display,instance,base,text)}
end

local function paintText(entry,model,current,fit)
    local face,definition,instance=entry.face,model.definition,model.instance
    CardDisplay.writeTitle(face:GetChild('name'),model.display.name,instance.upgraded,
        definition.repeatable and (instance.upgrades or 1) or nil,face:GetChild('type'),typeNames[definition.type] or definition.type,fit)
    if not current() then return false end
    if entry.bodyText~=model.text then
        local _,accepted=CardDisplay.writeBody(face:GetChild('label'),model.text,face,fit,entry.parts)
        assert(accepted~=false,'deck browser body geometry rejected')
        if not current() then return false end
        entry.bodyText=model.text
    end
    return true
end

function M.browserPainter(deck,platform,colour,picture,palette)
    local function paintFace(entry,model,current,fit)
        local face,definition=entry.face,model.definition
        if entry.qualityTier and not entry.qualityBound then
            CardSkin.bindBrowserTier(face,entry.qualityTier)
            entry.qualityBound=true
        end
        if not paintText(entry,model,current,fit) then return false end
        face:GetChild('name').fontColor=colour(Theme.cardSkin.text.title)
        if Theme.cardSkin.text.body then face:GetChild('label').fontColor=colour(Theme.cardSkin.text.body) end
        face:GetChild('cost').text=definition.cost==-2 and '' or definition.costMode=='all_energy' and 'X' or tostring(definition.cost)
        palette(face,definition)
        assert(CardDisplay.writeArt(entry.art,definition,picture,face)~=false,'deck browser art geometry rejected')
        if not current() then return false end
        CardSkin.apply(face,definition,platform,{cost=definition.cost,baseCost=model.base,
            surfaceScope=deck.pileView and 'battle' or 'deck',staticCost=deck.browserShell,referenceParts=entry.parts,
            templateKind=deck.browserShell and 'attack' or nil,templateMaterials=deck.browserShell})
        return true
    end
    return function(entry,model,unchanged,current,fit)
        if not unchanged and not paintFace(entry,model,current,fit) then return end
        if not current() then return end
        if model.display.nativeArt then
            entry.nativeArt=true
            CardDisplay.writeNativeArt(entry.face,model.definition,model.display.nativeArt,platform,entry.art,model.instance.uid)
        elseif entry.art.visible~=true then
            entry.art:SetVisible(true)
        end
    end
end

return M
