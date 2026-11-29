local GameUI=require('abyss_game_ui')
local make=GameUI.new
GameUI.new=function(root,data,presentation,event,platform)
    assert(platform.touchScreen and platform.touchScreen()==true,'Forethought regression needs the touchscreen input path')
    platform.presentationReady=function()return true end
    return make(root,data,presentation,event,platform)
end
local H=dofile('tests/lua/support/battle_gesture_fixture.lua')
local Combat=require('abyss_combat')
local Random=require('abyss_sts_random')
local Reveal=require('abyss_page_reveal')

local function settle(host)
    for _=1,6 do
        if not host.pageReveal:covered() then break end
        host:update(0.06)
        if host.pageReveal:step(Reveal.intent(host)) then host:refresh() end
    end
    assert(not host.pageReveal:covered(),'ready page remained covered')
end

local function randomStreams(battle)
    local snapshots={}
    for _,name in ipairs({'cardRandomRng','cardRng','shuffleRng','monsterHpRng','aiRng','miscRng'}) do
        if battle[name] then
            local state=Random.snapshot(battle[name])
            snapshots[#snapshots+1]=name..':'..state.counter..':'..table.concat(state.words,':')
        end
    end
    assert(#snapshots>=3,'Forethought fixture needs card and shuffle streams')
    return table.concat(snapshots,';')
end

local function press(hit,event)
    if hit.listeners.down then hit.listeners.down(event) end
    if hit.listeners.up then hit.listeners.up(event) end
    return hit.click(event)
end

local deckIds={'forethought','bludgeon','defend','defend'}
local enemies={'raven_adept'}
local host,_,_,_,tap,drain,_,root=H.setup(deckIds,enemies,{touchScreen=function()return true end})
host:resize(650,360)

local function selectAndConfirm(amount)
    if amount>0 then
        host.run.combat=Combat.new(H.F.Data,{deck=deckIds,enemies=enemies})
    end
    local battle=host.run.combat
    battle.shuffleRng=Random.fromSeed('41')
    local topCard
    for i,card in ipairs(battle.hand) do
        if card.cardId=='bludgeon' then topCard=table.remove(battle.hand,i);break end
    end
    assert(topCard and #battle.draw==0)
    battle.draw[1]=topCard
    local randomness=randomStreams(battle)
    local slot
    local expected={}
    for i,card in ipairs(battle.hand) do
        if card.cardId=='forethought' then slot=i;card.upgraded=true end
        if card.cardId=='defend' then expected[#expected+1]=card end
    end
    local firstCard,secondCard=expected[1],expected[2]
    assert(slot and #expected==2 and firstCard.uid~=secondCard.uid)
    host:refresh()
    settle(host)
    tap('card'..slot,70);tap('playArea',71);drain();settle(host)
    local pending=assert(battle.pendingChoice)
    assert(pending.multiple and #pending.uids==2 and host.deckUI.visible)
    assert(pending.uids[1]==firstCard.uid and pending.uids[2]==secondCard.uid,'choice order must follow the original hand UIDs')

    local deck=root:GetChild('deckPanel')
    local grid=deck:GetChild('grid')
    local close=deck:GetChild('close'):GetChild('hit')
    for _,state in ipairs({'normal','hover','pressed','disabled'}) do
        assert(close:GetChild(state):GetChild('label').text=='确认选择')
    end
    local first,second=assert(grid.items[0]),assert(grid.items[1])
    local session,epoch=host.deckUI.openSession,host.pageReveal.epoch
    local function assertOpen(count)
        assert(battle.pendingChoice==pending and #pending.selected==count)
        assert(deck:GetChild('title').text:find('已选'..count,1,true))
        assert(#battle.draw==1 and battle.draw[1]==topCard,'selection moved a card before confirmation')
        assert(randomStreams(battle)==randomness,'Forethought changed RNG before confirmation')
        assert(not host.pageReveal:covered() and host.pageReveal.epoch==epoch
            and host.deckUI.openSession==session,'selection restarted page preparation')
    end
    local function toggle(cell,touch,count,feedback)
        press(cell:GetChild('hit'),{touchId=touch})
        assertOpen(count)
        assert(cell:GetChild('uid').text==feedback)
    end

    assertOpen(0)
    toggle(first,100,1,'已选择')
    assert(pending.selected[1]==firstCard.uid and second:GetChild('uid').text=='')
    local stale=pending.token
    assert(not press(second:GetChild('hit'),{touchId=101,dragging=true}),'a cancelled drag must not select a card')
    assert(pending.token==stale and second:GetChild('uid').text=='')
    assert(not host:closeDeck(),'Back must leave the mandatory choice open')
    assert(not host:openMenu(),'navigation must not submit or dismiss a mandatory choice')
    assertOpen(1)
    if amount==2 then
        toggle(second,102,2,'已选择')
        assert(pending.selected[1]==firstCard.uid and pending.selected[2]==secondCard.uid)
    elseif amount==0 then
        toggle(first,103,0,'')
    end
    if amount~=1 then assert(not H.Run.chooseCard(host.run,stale,0),'superseded tokens cannot confirm') end

    local handSize=#battle.hand
    press(close,{touchId=105})
    assert(not host.deckUI.visible and not battle.pendingChoice and #battle.hand==handSize-amount)
    assert(#battle.draw==amount+1 and battle.draw[amount+1]==topCard,'selected cards belong below the existing draw pile')
    local remaining={}
    for _,card in ipairs(battle.hand) do remaining[card.uid]=card end
    if amount==0 then
        assert(remaining[firstCard.uid]==firstCard and not firstCard.freeToPlayOnce)
    else
        assert(not remaining[firstCard.uid])
    end
    if amount<2 then
        assert(remaining[secondCard.uid]==secondCard and not secondCard.freeToPlayOnce,'an unselected duplicate must stay in hand unmodified')
    else
        assert(not remaining[secondCard.uid])
    end
    local drawCount,eventCount=#battle.draw,#battle.events
    assert(not close.click({touchId=105}),'duplicate confirmation must not retake control')
    assert(#battle.draw==drawCount and #battle.events==eventCount and randomStreams(battle)==randomness)

    if amount>0 then
        assert(battle.draw[amount]==firstCard and firstCard.freeToPlayOnce,'the selected UID must move to the draw pile with its free flag')
        if amount==2 then assert(battle.draw[1]==secondCard and secondCard.freeToPlayOnce) end
        local drawn=Combat.draw(battle,amount+1)
        assert(drawn[1]==topCard and drawn[2]==firstCard and Combat.cardDefinition(battle,firstCard).cost==0)
        if amount==2 then assert(drawn[3]==secondCard) end
        local energy=battle.energy
        assert(Combat.play(battle,firstCard.uid))
        assert(battle.energy==energy and not firstCard.freeToPlayOnce and Combat.cardDefinition(battle,firstCard).cost==1)
        assert(randomStreams(battle)==randomness,'the displaced card draw and free play changed RNG')
    end
    print('FORETHOUGHT_TRACE selected='..amount..' session='..session..' epoch='..epoch)
end

for amount=0,2 do selectAndConfirm(amount) end
print('FORETHOUGHT_SELECTION_HOST_PASS')
