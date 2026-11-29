-- Pointer ownership for modal return controls and focused-card dismissal.
local Pointer=require('abyss_pointer_input')
local RoundedButton=require('abyss_rounded_button')
local Theme=require('abyss_theme')
local M={}

function M.bindPileReturn(deck, button, platform, cursor, clickEvent, revision)
    local hit,art=button:GetChild('hit'),button:GetChild('art')
    local chrome=art:GetChild('roundedButton')
    local palette=Theme.officialAssets.pileReturnPalette
    local held,released,observed,hovered
    local painted='normal'
    local function available()
        return deck.visible and deck.browserShell and not deck.choiceToken and not deck.detailOnly
    end
    local function current(token)
        return token and available() and token.generation==deck.generation and token.run==deck.run
            and token.revision==revision()
    end
    local function paint(state)
        if painted==state then return end
        painted=state
        RoundedButton.paint(chrome,palette[state],platform.color)
        local scale=state=='pressed' and Theme.layout.deckView.pressedScale or 1
        art:SetLocalScale(scale,scale,1)
    end
    local function reset()
        held,released,hovered=nil,nil,nil
        paint('normal')
    end
    local function touch(event) return event and event.touchId end
    if cursor.CursorEnter then
        hit:AddCursorEventListener(cursor.CursorEnter,function()
            if not available() or Pointer.blocked(platform) then return end
            hovered=true
            if not held then paint('hover') end
        end)
    end
    for _,kind in pairs({cursor.CursorExit,cursor.CursorEndDrag})do
        hit:AddCursorEventListener(kind,function(event)
            local owner=held or released
            if not owner or not event or owner.touch==touch(event) then reset() end
        end)
    end
    if cursor.CursorDown and cursor.CursorUp then
        hit:AddCursorEventListener(cursor.CursorDown,function(event)
            if current(held) and held.touch~=touch(event) then return end
            observed,held,released=true,nil,nil
            if not available() or Pointer.blocked(platform) then reset();return end
            if touch(event)~=nil then hovered=nil end
            held={generation=deck.generation,run=deck.run,revision=revision(),touch=touch(event)}
            paint('pressed')
        end)
        hit:AddCursorEventListener(cursor.CursorUp,function(event)
            if not held or held.touch~=touch(event) then return end
            released,held=current(held) and held or nil,nil
            paint(released and hovered and 'hover' or 'normal')
        end)
    end
    hit:AddCursorEventListener(clickEvent,function(event)
        if not available() or Pointer.blocked(platform) then return false end
        if observed or cursor.CursorDown and cursor.CursorUp and touch(event)~=nil then
            if not current(released) or released.touch~=touch(event) then return false end
            released=nil
        end
        return deck:back()
    end)
    return reset
end

local function focusPointer(deck,platform)
    local token
    local function current()
        return deck.focusRead and token and token.generation==deck.generation
    end
    local function matching(event)
        return current() and token.touch==(event and event.touchId)
    end
    return {
        down=function(event)
            if not deck.focusRead or Pointer.blocked(platform) then return end
            if current() and not token.released and not matching(event) then return end
            token={generation=deck.generation,touch=event and event.touchId}
        end,
        up=function(event)
            if not matching(event) then return end
            if Pointer.dragged(event,Theme.layout.cardDrag.threshold) then token=nil
            else token.released=true end
        end,
        cancel=function(event)
            if not event or matching(event) then token=nil end
        end,
        consume=function(event)
            if not matching(event) or not token.released or Pointer.dragged(event,Theme.layout.cardDrag.threshold) then return false end
            token=nil
            return true
        end,
    }
end

function M.bindOutside(deck,blocker,platform,cursor,clickEvent,onClose)
    local outsideHeld,outsideReleased,outsideObserved
    local focusOutside=focusPointer(deck,platform)
    if cursor.CursorDown and cursor.CursorUp then
        blocker:AddCursorEventListener(cursor.CursorDown,function(event)
            if deck.focusRead then return focusOutside.down(event) end
            outsideObserved=true;outsideReleased=nil
            outsideHeld=deck.visible and deck.closeOnOutside and {generation=deck.generation,touch=event and event.touchId} or nil
        end)
        blocker:AddCursorEventListener(cursor.CursorUp,function(event)
            if deck.focusRead then return focusOutside.up(event) end
            outsideReleased=outsideHeld and outsideHeld.touch==(event and event.touchId) and outsideHeld or nil
            outsideHeld=nil
        end)
        for _,event in pairs({cursor.CursorExit,cursor.CursorEndDrag})do
            if event then blocker:AddCursorEventListener(event,function(pointer)
                if deck.focusRead then return focusOutside.cancel(pointer) end
                outsideHeld,outsideReleased=nil,nil
            end)end
        end
    end
    blocker:AddCursorEventListener(clickEvent,function(event)
        local token=outsideReleased;outsideHeld,outsideReleased=nil,nil
        if Pointer.blocked(platform) or not deck.visible or not deck.closeOnOutside then return true end
        if deck.focusRead and cursor.CursorDown and cursor.CursorUp then
            if not focusOutside.consume(event) then return true end
        elseif outsideObserved or event and event.touchId~=nil then
            if not token or token.generation~=deck.generation or token.touch~=(event and event.touchId) then return true end
        end
        onClose();return true
    end)
end

function M.bindClose(deck,close,platform,cursor,clickEvent)
    local focusClose=focusPointer(deck,platform)
    if cursor.CursorDown and cursor.CursorUp then
        close:AddCursorEventListener(cursor.CursorDown,focusClose.down)
        close:AddCursorEventListener(cursor.CursorUp,focusClose.up)
        for _,kind in pairs({cursor.CursorExit,cursor.CursorEndDrag})do
            close:AddCursorEventListener(kind,focusClose.cancel)
        end
    end
    close:AddCursorEventListener(clickEvent,function(event)
        if deck.focusRead and cursor.CursorDown and cursor.CursorUp and not focusClose.consume(event) then return true end
        local swallow=deck.visible and deck.browserShell
        if Pointer.blocked(platform)then return swallow or false end
        local result=deck:back()
        return swallow or result
    end)
end

return M
