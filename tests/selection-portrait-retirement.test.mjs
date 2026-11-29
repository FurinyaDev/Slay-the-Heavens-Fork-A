import test from 'node:test';
import {withPortraitVm} from './helpers/portrait-runtime-vm.mjs';

const official={runtimeV2:true,officialAssets:true};
const surface=`
local panel=stage.children.characterPanel
local selectionHost=tree()
local background=tree()
local note=tree()
note.text=''
panel.children.lumineSelectionBackground=selectionHost
panel.children.v25Background=background
panel.children.details=tree({portraitNote=note})
panel:SetVisible(true)
traveler:SetVisible(false)
os.clock=function()return 0 end
local owner=Portraits.new(stage,nil,{selectionAvatar=true,battlePortrait=true})

local function selectRole()
 assert(owner:sync('menu',true,false,'ironclad',false,nil,false))
end

local function waitFor(phase,role)
 for _=1,120 do
  owner:tick(1/60)
  if owner:status()[role].phase==phase then return end
 end
 error('portrait did not reach '..phase..' '..role)
end
`;

test('cancel keeps the one in-flight selection but a published run destroys it before building battle art',()=>withPortraitVm(surface+`
selectRole()
owner:tick(1/60)
local partial=owner:status().selection
assert(partial.phase=='building' and partial.owned>0)
assert(owner:sync('menu',false,false,nil,false,nil,false))
owner:tick(1/60)
assert(LiveCount()==partial.owned and owner:status().selection.nextIndex==partial.nextIndex)
selectRole()
waitFor('ready','selection')
local complete=owner:status().selection
assert(complete.owned==1628 and selectionHost.visible)
assert(owner:sync('node',false,false,'ironclad',false,'ironclad',true))
assert(not selectionHost.visible and not selectionHost.active)
assert(LiveCount()==0 and owner:status().selection.phase=='released')
for _=1,15 do
 owner:warmSelection(true,1/60,0)
 owner:tick(1/60)
end
assert(LiveCount()==0,'a run may not rewarm an unowned selection')
assert(owner:sync('battle',false,false,'ironclad',false,nil,true))
waitFor('ready','battle')
assert(LiveCount()==473 and owner:status().selection.owned==0)
selectRole()
owner:tick(1/60)
assert(owner:status().selection.phase=='building' and not selectionHost.visible)
waitFor('ready','selection')
assert(selectionHost.visible and owner:status().selection.owned==1628)
assert(owner:release() and LiveCount()==0)
`,official));

test('run selection retirement keeps rejected native ownership and retries it at a bounded cadence',()=>withPortraitVm(surface+`
selectRole()
owner:tick(1/60)
local destroy=game.DestroyClientUIControl
local rejected
local failures=0
game.DestroyClientUIControl=function(control)
 if not control.isGroup and (not rejected or control==rejected) then
  rejected=control;failures=failures+1;return false
 end
 return destroy(control)
end
assert(owner:sync('node',false,false,'ironclad',false,nil,true))
local pending=owner:status().selection
assert(failures==1 and pending.phase=='release_failed' and pending.retained==LiveCount())
assert(not selectionHost.visible and not selectionHost.active)
owner:tick(.20)
assert(failures==1 and rejected.alive)
game.DestroyClientUIControl=destroy
owner:tick(.06)
assert(not rejected.alive and LiveCount()==0 and owner:status().selection.phase=='released')
assert(owner:release())
`,official));

test('the committed-run flag survives a native setter queuing a newer portrait sync',()=>withPortraitVm(surface+`
selectRole()
owner:tick(1/60)
local setter=selectionHost.SetVisible
local queued=false
selectionHost.SetVisible=function(self,value)
 if value and not queued then
  queued=true
  assert(not owner:sync('node',false,false,'ironclad',false,nil,true))
 end
 return setter(self,value)
end
for _=1,120 do
 owner:tick(1/60)
 if queued then break end
end
assert(queued and not selectionHost.visible and LiveCount()==0)
assert(owner:status().selection.phase=='released')
`,official));
