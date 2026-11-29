local monsterControl=dofile('tests/lua/support/monster_control_fixture.lua')
local H=dofile('tests/lua/support/battle_gesture_fixture.lua')
do
  local h,u,p,e,_,drain=H.setup({'defend','defend'})
  e('card1','down',7);e('card1','drag',7,0,0);e('dragLayer','up',7,0,0)
  drain()
  assert(h.run.combat.energy==2 and h.run.combat.player.block==5 and u.suppressClick)
  -- A trailing touch Click is not an intentional anonymous button command.
  p:GetChild('endTurn').click({touchId=7})
  assert(h.run.combat.turn==1)
  p:GetChild('endTurn').click()
  assert(h.run.combat.turn==2,'click-only action must recover after real drag')
end
do
  local h,u,p,e,_,drain=H.setup({'bludgeon'},{'acid_slime_s'})
  local enemy=monsterControl(p,'enemy1')
  e('card1','down',7);e('card1','drag',7,enemy.x,enemy.y);e('dragLayer','up',7,enemy.x,enemy.y)
  drain()
  assert(h.run.phase=='reward' and u.rewardScreen=='list' and u.suppressClick)
  p:GetChild('cardReward').click();assert(u.rewardScreen=='cards')
  p:GetChild('skip').click();assert(u.rewardScreen=='list')
end

local function turnControls()
  local host,ui,panel,_,_,drain=H.setup(nil,nil,{touchScreen=function()return true end})
  local turn=panel:GetChild('endTurn')
  local discard=panel:GetChild('discardIcon')
  local hit=discard:GetChild('hit')
  -- The generated battle HUD anchors these controls to the right of the canvas.
  local turnPoint={ui.canvasWidth+turn.anchoredPositionX,ui.canvasHeight/2+turn.anchoredPositionY}
  local discardPoint={ui.canvasWidth+discard.anchoredPositionX+hit.anchoredPositionX,
    ui.canvasHeight/2+discard.anchoredPositionY+hit.anchoredPositionY}
  return host,turn,hit,turnPoint,discardPoint,drain
end
local function touch(id,point,origin)
  return {touchId=id,GetUIPos=function()return table.unpack(point)end,
    GetPressUIPos=origin and function()return table.unpack(origin)end}
end
do
  local host,turn,_,turnPoint,discardPoint,drain=turnControls()
  local inside=touch(7,turnPoint,turnPoint)
  turn.listeners.down(inside)
  turn.listeners.up(touch(7,discardPoint,turnPoint))
  turn.click(inside)
  assert(host.run.combat.turn==1,'a release on the discard pile must cancel end turn')
  turn.listeners.up(inside);turn.click(inside)
  assert(host.run.combat.turn==1,'a repeated touch cannot revive the rejected release')
  turn.listeners.down(inside);turn.listeners.up(inside);turn.click(inside);drain()
  assert(host.run.combat.turn==2,'a fresh same-touch gesture inside the button must work')
end
do
  local host,turn,discard,turnPoint,discardPoint,drain=turnControls()
  discard.listeners.down(touch(8,discardPoint,discardPoint))
  local foreign=touch(8,turnPoint,discardPoint)
  turn.listeners.up(foreign);turn.click(foreign)
  assert(host.run.combat.turn==1,'a click with a discard-pile origin must not use the end-turn fallback')
  turn.click(touch(9,turnPoint));drain()
  assert(host.run.combat.turn==2,'a click-only button may supply no press position')
end
print('LUA_MOBILE_CLICK_RECOVERY 4 passed')
